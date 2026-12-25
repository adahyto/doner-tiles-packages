# A form field in Angular

[doner-tiles-ui](https://github.com/adahyto/doner_tiles_ui) is only CSS, so in Angular its classes work as they are. The one thing worth some
code is a form field: ids that connect the label, the hint and the error with the input, and `aria-invalid` at the right moment. Copy
[`field.ts`](field.ts) into your project and change the messages in it. There is no package, so nothing to update.

```ts
import { DNR_FIELD } from './field';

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

The error shows after the person has left the field or tried to send the form, also when it is set from code (`setErrors`, after an answer of
the server). It works with `formControl`, `formControlName`, `ngModel` and `formField` of Signal Forms (experimental in Angular 21), with
`OnPush` and without zone.js.

Good to know:

- One input in a field, in the same template as the field. The input gets the id of the field, do not give it one of your own.
- Do not swap the control of an input for another one (`[formControl]="a ? one : two"`); put the whole field in an `@if`.
- `<dnr-error>` is not a live region: a screen reader reads it with the input. After a failed submit move the focus to the first wrong field.
- The styles also give a red border to an input that the browser finds wrong (`:user-invalid`). For `type="email"` add `Validators.email`, for
  `min` and `max` their validators, or there will be a red border without a message.

`e2e/` tests this file on Angular 21 and 22 in three browsers: with the keyboard, the name and the description that a screen reader gets, and
axe. Not tried: a real screen reader and server-side rendering.

Why not a package: a field that works is these few lines, the rest of the library needs none. The package that was tried first is in the
history of [pull request 4](https://github.com/adahyto/doner-tiles-packages/pull/4).
