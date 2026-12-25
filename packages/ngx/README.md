# ngx-doner-tiles

Angular directives for [doner-tiles-ui](https://github.com/adahyto/doner_tiles_ui). Angular 21.2 or newer. Not published yet; so far it has
form fields.

## A field

```ts
import { DNR_FIELD } from 'ngx-doner-tiles/forms';

@Component({
  imports: [ReactiveFormsModule, DNR_FIELD],
  template: `
    <div dnrField>
      <label dnrLabel>E-mail</label>
      <input dnrInput type="email" [formControl]="email">
      <span dnrHint>For the invoice.</span>
      <dnr-error />
    </div>
  `,
})
```

The parts find each other: `for` and `id`, `aria-describedby` with the hint and the error, `aria-invalid` and the message after the person has
left the field or tried to send the form. It works with `formControl`, `formControlName`, `ngModel` and, from Angular 22, `formField` of Signal
Forms (in Angular 21 they are experimental; it works, without a promise). Also in zoneless applications and with `OnPush`.

- **Messages** for the whole application, by the name of the error; a function may read signals, for example the language:

  ```ts
  provideDonerTiles({ errors: { required: 'Fill this in.', minlength: (e) => `At least ${e.requiredLength} characters.`, other: 'Check this field.' } })
  ```

  For one field: `<dnr-error [messages]="{ required: 'Choose a pot.' }" />`, or a text inside `<dnr-error>`. A validator may bring its own:
  `{ taken: 'This name is taken.' }`.
- **Without a form** use `[aria-invalid]` on the input. An `id` and an `aria-describedby` of your own stay.
- `<dnr-error>` is not a live region: a screen reader reads it with the field. After a failed submit move the focus to the first wrong field.
- The styles also give a red border to a field that the browser finds wrong (`:user-invalid`). For `type="email"` add `Validators.email`, for
  `min` and `max` their validators, or there will be a red border without a message.
