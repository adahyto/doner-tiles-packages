import { type AfterContentInit, Component, computed, contentChild, contentChildren, DestroyRef, Directive, inject, signal } from '@angular/core';
import { ControlContainer, NgControl } from '@angular/forms';

// by the name of the error; a validator may also bring its own text: { taken: 'This name is taken.' }
const MESSAGES: Record<string, (error: any) => string> = {
  required: () => 'Fill this in.',
  email: () => 'This is not an e-mail address.',
  minlength: (error) => `At least ${error.requiredLength} characters.`,
};
let last = 0;

@Directive({ selector: '[dnrHint]', host: { class: 'dnr-field-hint', '[id]': 'id' } })
export class DnrHint {
  id = `dnr-hint-${++last}`;
}

@Directive({ selector: '[dnrField]', host: { class: 'dnr-field' } })
export class DnrField implements AfterContentInit {
  id = `dnr-field-${++last}`;
  private control = contentChild(NgControl, { descendants: true });
  private hints = contentChildren(DnrHint, { descendants: true });
  private form = inject(ControlContainer, { optional: true })?.formDirective as (ControlContainer & { submitted: boolean }) | undefined;
  private changed = signal(0);
  private destroyRef = inject(DestroyRef);

  // the first error, once the person has left the field or tried to send the form
  error = computed(() => {
    this.changed();
    const control = this.control();
    const [kind, error] = Object.entries(control?.errors ?? {})[0] ?? [];
    if (!kind || !(control?.touched || this.form?.submitted)) return null;
    return MESSAGES[kind]?.(error) ?? (typeof error === 'string' ? error : 'Check this field.');
  });
  describedBy = computed(() => [...this.hints().map(({ id }) => id), ...(this.error() ? [`${this.id}-error`] : [])].join(' ') || null);

  // reactive forms and ngModel tell about a change with an event; Signal Forms are signals already
  ngAfterContentInit() {
    for (const one of [this.control()?.control, this.form?.control]) {
      const subscription = one?.events?.subscribe(() => this.changed.update((n) => n + 1));
      this.destroyRef.onDestroy(() => subscription?.unsubscribe());
    }
  }
}

@Directive({ selector: 'label[dnrLabel]', host: { '[attr.for]': 'field.id' } })
export class DnrLabel {
  field = inject(DnrField);
}

@Directive({
  selector: 'input[dnrInput], select[dnrInput], textarea[dnrInput]',
  host: { class: 'dnr-input', '[id]': 'field.id', '[attr.aria-invalid]': '!!field.error() || null', '[attr.aria-describedby]': 'field.describedBy()' },
})
export class DnrInput {
  field = inject(DnrField);
}

@Component({
  selector: 'dnr-error',
  template: '{{ field.error() }}',
  host: { class: 'dnr-field-hint', 'data-dnr-tone': 'danger', '[id]': 'field.id + "-error"', '[hidden]': '!field.error()' },
})
export class DnrError {
  field = inject(DnrField);
}

export const DNR_FIELD = [DnrField, DnrLabel, DnrInput, DnrHint, DnrError] as const;
