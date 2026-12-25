import { APP_ID, Component, computed, DestroyRef, Directive, type DoCheck, inject, Injectable, input, signal, type WritableSignal } from '@angular/core';
import { ControlContainer, NgControl } from '@angular/forms';
import { DONER_TILES, type DnrErrorMessage } from 'ngx-doner-tiles';

// one counter per application, so the server gives every request the same ids as the browser
@Injectable({ providedIn: 'root' })
class Ids {
  private readonly app = inject(APP_ID);
  private last = 0;
  next = () => `dnr-${this.app}-${++this.last}`;
}

// a part is on the list as long as it is on the page
function register<T>(list: WritableSignal<T[]>, part: T): void {
  list.update((parts) => [...parts, part]);
  inject(DestroyRef).onDestroy(() => list.update((parts) => parts.filter((other) => other !== part)));
}

/** Around a label, a `dnrInput`, hints and a `<dnr-error>`: it connects them for a screen reader. */
@Directive({ selector: '[dnrField]', exportAs: 'dnrField', host: { class: 'dnr-field' } })
export class DnrField {
  /** @internal */
  readonly inputs = signal<DnrInput[]>([]);
  /** @internal */
  readonly hints = signal<{ id: string }[]>([]);
  /** @internal */
  readonly messages = signal<{ id: string }[]>([]);

  private readonly control = computed(() => this.inputs()[0]);
  /** The field has an error and the person has left it or tried to send the form. */
  readonly invalid = computed(() => this.control()?.invalid() ?? false);
  /** The errors of the control, also before they are shown. */
  readonly errors = computed(() => this.control()?.errors() ?? null);
  /** @internal */
  readonly controlId = computed(() => this.control()?.id() ?? null);
  /** @internal */
  readonly describedBy = computed(() => [...this.hints(), ...(this.invalid() ? this.messages() : [])].map(({ id }) => id));
}

@Directive({ selector: 'label[dnrLabel]', host: { '[attr.for]': 'field.controlId()' } })
export class DnrLabel {
  protected readonly field = inject(DnrField);
}

/** A native input, select or textarea, with `formControl`, `formControlName`, `ngModel`, `formField` (Signal Forms) or without a form. */
@Directive({
  selector: 'input[dnrInput], select[dnrInput], textarea[dnrInput]',
  exportAs: 'dnrInput',
  host: { class: 'dnr-input', '[id]': 'id()', '[attr.aria-invalid]': 'invalid() || null', '[attr.aria-describedby]': 'describedBy()' },
})
export class DnrInput implements DoCheck {
  readonly id = input(inject(Ids).next());
  /** Says it instead of the form, for a control without one. */
  readonly ariaInvalid = input<boolean | 'true' | 'false' | undefined>(undefined, { alias: 'aria-invalid' });
  /** Ids of other descriptions, read before the hints of the field. */
  readonly ariaDescribedBy = input('', { alias: 'aria-describedby' });

  private readonly field = inject(DnrField, { optional: true });
  private readonly control = inject(NgControl, { optional: true, self: true });
  private readonly container = inject(ControlContainer, { optional: true });

  // Controls of Signal Forms are read as signals. The other two kinds tell about a change with an event, which moves this one.
  private readonly changed = signal(0);
  private watched: unknown[] = [];
  private stop: () => void = () => undefined;

  readonly errors = computed(() => {
    this.changed();
    return this.control?.errors ?? null;
  });
  readonly invalid = computed(() => {
    this.changed();
    const own = this.ariaInvalid();
    if (own !== undefined) return String(own) === 'true';
    // nothing is wrong yet with a field that nobody has been to
    return !!this.control?.invalid && (!!this.control.touched || !!this.form()?.submitted);
  });
  protected readonly describedBy = computed(() => [this.ariaDescribedBy(), ...(this.field?.describedBy() ?? [])].filter(Boolean).join(' ') || null);

  constructor() {
    if (this.field) register(this.field.inputs, this);
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  // a template may give the same input another control or form
  ngDoCheck(): void {
    const now = [this.control?.control, this.form()?.control];
    if (now.every((one, index) => one === this.watched[index]) && this.watched.length) return;
    this.stop();
    this.watched = now;
    const subscriptions = now.map((one) => (one && 'events' in one ? one.events.subscribe(() => this.changed.update((n) => n + 1)) : undefined));
    this.stop = () => subscriptions.forEach((subscription) => subscription?.unsubscribe());
    this.changed.update((n) => n + 1);
  }

  private form() {
    return this.container?.formDirective as (ControlContainer & { submitted: boolean }) | null | undefined;
  }
}

@Directive({ selector: '[dnrHint]', host: { class: 'dnr-field-hint', '[id]': 'id' } })
export class DnrHint {
  readonly id = inject(Ids).next();

  constructor() {
    register(inject(DnrField).hints, this);
  }
}

/** The message of the first error, when it is time to show it. Text inside takes its place. */
@Component({
  selector: 'dnr-error',
  template: `@if (field.invalid()) {<ng-content>{{ message() }}</ng-content>}`,
  host: { class: 'dnr-field-hint', 'data-dnr-tone': 'danger', '[id]': 'id', '[hidden]': '!field.invalid()' },
})
export class DnrError {
  /** Messages of this field, before those of `provideDonerTiles()`. */
  readonly messages = input<Record<string, DnrErrorMessage>>({});

  readonly id = inject(Ids).next();
  protected readonly field = inject(DnrField);
  private readonly options = inject(DONER_TILES);

  protected readonly message = computed(() => {
    const [kind, error] = Object.entries(this.field.errors() ?? {})[0] ?? ['other', undefined];
    const find = (name: string) => this.messages()[name] ?? this.options.errors?.[name];
    // a validator may bring its own text: { taken: 'This name is taken' }, or message in Signal Forms
    const own = typeof error === 'string' ? error : error?.message;
    const message = find(kind) ?? (own || find('other')) ?? 'Check this field.';
    return typeof message === 'function' ? message(error) : message;
  });

  constructor() {
    register(this.field.messages, this);
  }
}
