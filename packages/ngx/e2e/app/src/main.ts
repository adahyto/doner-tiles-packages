import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { email, form, FormField, required, submit } from '@angular/forms/signals';
import { provideDonerTiles } from 'ngx-doner-tiles';
import { DNR_FIELD } from 'ngx-doner-tiles/forms';

const language = signal('en');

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

// the input is in the template of another component than its field
@Component({ selector: 'wrapped-input', imports: [DNR_FIELD, ReactiveFormsModule], template: `<input dnrInput [formControl]="control">` })
class Wrapped {
  control = new FormControl('', (control) => (control.value ? null : { taken: 'This name is taken.' }));
}

@Component({
  selector: 'app-root',
  imports: [Reactive, Model, Signals, Wrapped, DNR_FIELD, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Fields</h1>
      <reactive-form /><model-form /><signal-form />

      <div dnrField id="swap">
        <label dnrLabel>Pot</label>
        <select dnrInput [formControl]="which() === 'a' ? a : b"><option value="">Choose</option><option value="clay">Clay</option></select>
        @if (hint()) {<span dnrHint>Clay dries faster.</span>}
        <dnr-error [messages]="{ required: 'Choose a pot.' }" />
      </div>

      <div dnrField id="wrapped"><label dnrLabel>Name</label><wrapped-input /><dnr-error /></div>

      <div dnrField id="own">
        <label dnrLabel>Notes</label>
        <textarea dnrInput id="notes" aria-describedby="rules" [aria-invalid]="wrong()"></textarea>
        <span dnrHint>Up to 200 characters.</span>
        <dnr-error>Too long, <a href="#rules">see the rules</a>.</dnr-error>
      </div>
      <p id="rules">Be kind.</p>

      @if (gone()) {} @else {
        <div dnrField id="plain"><label dnrLabel>Browser only</label><input dnrInput type="email" [formControl]="plain"></div>
      }
    </main>
  `,
})
class App {
  which = signal('a');
  hint = signal(true);
  wrong = signal(false);
  gone = signal(false);
  a = new FormControl('', Validators.required);
  b = new FormControl('', { validators: Validators.required });
  plain = new FormControl('');
  constructor() {
    // for the tests: changes that come from code and not from the person
    Object.assign(globalThis, { app: this, language });
  }
}

void bootstrapApplication(App, {
  providers: [
    provideDonerTiles({
      errors: { required: () => (language() === 'en' ? 'Enter an address.' : 'Wpisz adres.'), email: 'This is not an address.' },
    }),
  ],
});
