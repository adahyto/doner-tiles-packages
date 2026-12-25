import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const problems = (page) => page.evaluate(() => axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)));

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto('/');
});
test.afterEach(() => expect(errors).toEqual([]));

for (const kind of ['Reactive', 'Model', 'Signals']) {
  test.describe(kind, () => {
    const parts = (page) => {
      const form = page.getByRole('form', { name: kind });
      return { form, field: form.getByLabel('E-mail'), message: form.locator('dnr-error') };
    };

    test('a field that nobody has been to has a name and a hint, and no error', async ({ page }) => {
      const { field, message } = parts(page);
      await expect(field).toHaveAccessibleName('E-mail');
      await expect(field).toHaveAccessibleDescription('For the invoice.');
      await expect(field).not.toHaveAttribute('aria-invalid');
      await expect(message).toBeHidden();
    });

    test('with the keyboard: no error while typing, an error after leaving, gone when it is right', async ({ page }) => {
      const { field, message } = parts(page);
      await field.focus();
      await page.keyboard.type('basil');
      await expect(field).not.toHaveAttribute('aria-invalid');
      await page.keyboard.press('Tab');
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      await expect(message).toHaveText('This is not an address.');
      await expect(field).toHaveAccessibleDescription('For the invoice. This is not an address.');
      await field.fill('');
      await expect(field).toHaveAccessibleDescription('For the invoice. Enter an address.');
      await field.fill('basil@example.org');
      await expect(field).not.toHaveAttribute('aria-invalid');
      await expect(field).toHaveAccessibleDescription('For the invoice.');
      await expect(message).toBeHidden();
    });

    test('sending an untouched form shows the error', async ({ page }) => {
      const { form, field } = parts(page);
      await form.getByRole('button').click();
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      await expect(field).toHaveAccessibleDescription('For the invoice. Enter an address.');
      expect(page.url()).toBe('http://127.0.0.1:4321/');
    });

    test('a message follows a signal it reads', async ({ page }) => {
      const { form, message } = parts(page);
      await form.getByRole('button').click();
      await page.evaluate(() => language.set('pl'));
      await expect(message).toHaveText('Wpisz adres.');
    });
  });
}

test('a control changed from code, reset, and replaced by another', async ({ page }) => {
  const pot = page.getByLabel('Pot');
  await page.evaluate(() => app.a.markAsTouched());
  await expect(pot).toHaveAttribute('aria-invalid', 'true');
  await expect(pot).toHaveAccessibleDescription('Clay dries faster. Choose a pot.');
  await page.evaluate(() => app.which.set('b'));
  await expect(pot).not.toHaveAttribute('aria-invalid');
  await page.evaluate(() => app.b.markAsTouched());
  await expect(pot).toHaveAttribute('aria-invalid', 'true');
  await page.evaluate(() => app.b.reset());
  await expect(pot).not.toHaveAttribute('aria-invalid');
  await page.evaluate(() => app.b.setErrors({ sold: 'Sold out.' }) ?? app.b.markAsTouched());
  await expect(pot).toHaveAccessibleDescription('Clay dries faster. Sold out.');
  await page.evaluate(() => app.b.disable());
  await expect(pot).not.toHaveAttribute('aria-invalid');
  // nobody listens to the one that is gone
  expect(await page.evaluate(() => [app.a._events.observed, app.b._events.observed])).toEqual([false, true]);
});

test('another error set from code, as after an answer of the server', async ({ page }) => {
  const pot = page.getByLabel('Pot');
  await page.evaluate(() => app.a.markAsTouched());
  await expect(pot).toHaveAccessibleDescription('Clay dries faster. Choose a pot.');
  await page.evaluate(() => app.a.setErrors({ sold: 'Sold out.' }));
  await expect(pot).toHaveAccessibleDescription('Clay dries faster. Sold out.');
});

test('a hint that comes and goes', async ({ page }) => {
  const pot = page.getByLabel('Pot');
  await page.evaluate(() => app.hint.set(false));
  await expect(pot).not.toHaveAttribute('aria-describedby');
  await page.evaluate(() => app.hint.set(true));
  await expect(pot).toHaveAccessibleDescription('Clay dries faster.');
});

test('an input in a component of its own, a message from its validator', async ({ page }) => {
  const name = page.getByLabel('Name');
  await name.focus();
  await name.blur();
  await expect(name).toHaveAccessibleDescription('This name is taken.');
});

test('without a form: own id, own description, own message', async ({ page }) => {
  const notes = page.getByLabel('Notes');
  await expect(notes).toHaveId('notes');
  await expect(notes).toHaveAccessibleDescription('Be kind. Up to 200 characters.');
  await page.evaluate(() => app.wrong.set(true));
  await expect(notes).toHaveAttribute('aria-invalid', 'true');
  await expect(notes).toHaveAccessibleDescription('Be kind. Up to 200 characters. Too long, see the rules.');
});

test('a field that is gone leaves nothing behind', async ({ page }) => {
  expect(await page.evaluate(() => app.plain._events.observed)).toBe(true);
  await page.evaluate(() => app.gone.set(true));
  await expect(page.locator('#plain')).toHaveCount(0);
  expect(await page.evaluate(() => app.plain._events.observed)).toBe(false);
});

test('ids are not repeated, axe finds nothing, with errors and without', async ({ page }) => {
  await page.evaluate(axe);
  expect(await problems(page)).toEqual([]);
  for (const name of ['Reactive', 'Model', 'Signals']) await page.getByRole('form', { name }).getByRole('button').click();
  await page.evaluate(() => app.wrong.set(true) ?? app.a.markAsTouched());
  await expect(page.locator('dnr-error:visible')).toHaveCount(5);
  expect(await problems(page)).toEqual([]);
  const ids = await page.locator('[id]').evaluateAll((all) => all.map((e) => e.id));
  expect(new Set(ids).size).toBe(ids.length);
});

// The CSS of the library also marks what the browser finds wrong (:user-invalid). Not a wish, a fact that README tells about.
test('a red border without an error when only the browser checks', async ({ page }) => {
  const plain = page.getByLabel('Browser only');
  await plain.focus();
  await page.keyboard.type('basil');
  await page.keyboard.press('Tab');
  await expect(plain).not.toHaveAttribute('aria-invalid');
  expect(await plain.evaluate((e) => e.matches(':user-invalid'))).toBe(true);
});
