import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { email, form, FormField, required, submit } from '@angular/forms/signals';
import { DNR_FIELD } from './field';

@Component({
  selector: 'reactive-form',
  imports: [ReactiveFormsModule, DNR_FIELD],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" aria-label="Reactive">
      <div dnrField>
        <label dnrLabel>E-mail</label>
        <input dnrInput type="email" formControlName="email">
        <span dnrHint>For the invoice.</span>
        <dnr-error />
      </div>
      <button class="dnr-btn">Send</button>
    </form>
  `,
})
class Reactive {
  form = new FormGroup({ email: new FormControl('', [Validators.required, Validators.email]) });
}

@Component({
  selector: 'model-form',
  imports: [FormsModule, DNR_FIELD],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form aria-label="Model">
      <div dnrField>
        <label dnrLabel>E-mail</label>
        <input dnrInput type="email" name="email" [(ngModel)]="email" required email>
        <span dnrHint>For the invoice.</span>
        <dnr-error />
      </div>
      <button class="dnr-btn">Send</button>
    </form>
  `,
})
class Model {
  email = signal('');
}

@Component({
  selector: 'signal-form',
  imports: [FormField, DNR_FIELD],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form novalidate aria-label="Signals" (submit)="send($event)">
      <div dnrField>
        <label dnrLabel>E-mail</label>
        <input dnrInput type="email" [formField]="form.email">
        <span dnrHint>For the invoice.</span>
        <dnr-error />
      </div>
      <button class="dnr-btn">Send</button>
    </form>
  `,
})
class Signals {
  form = form(signal({ email: '' }), (path) => {
    required(path.email);
    email(path.email);
  });
  send(event: Event) {
    event.preventDefault();
    void submit(this.form, async () => undefined);
  }
}

@Component({
  selector: 'app-root',
  imports: [Reactive, Model, Signals, DNR_FIELD, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Fields</h1>
      <reactive-form /><model-form /><signal-form />

      <div dnrField>
        <label dnrLabel>Pot</label>
        <select dnrInput [formControl]="pot"><option value="">Choose</option><option value="clay">Clay</option></select>
        @if (hint()) {<span dnrHint>Clay dries faster.</span>}
        <dnr-error />
      </div>

      @if (!gone()) {
        <div dnrField id="notes"><label dnrLabel>Notes</label><textarea dnrInput [formControl]="notes"></textarea><dnr-error /></div>
      }

      <div dnrField><label dnrLabel>Browser only</label><input dnrInput type="email" [formControl]="plain"></div>
    </main>
  `,
})
class App {
  hint = signal(true);
  gone = signal(false);
  pot = new FormControl('', Validators.required);
  notes = new FormControl('', Validators.minLength(5));
  plain = new FormControl('');
  constructor() {
    // for the tests: changes that come from code and not from the person
    Object.assign(globalThis, { app: this });
  }
}

void bootstrapApplication(App);
