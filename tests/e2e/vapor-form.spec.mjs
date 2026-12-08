import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

function field(form, name) {
  return form.getByTestId(`${name}-field`)
}

async function expectInvalid(form) {
  for (const name of ['name', 'city', 'zip']) {
    await expect(field(form, name).locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(1)
    await expect(field(form, name).locator('span.align-middle')).toBeVisible()
    await expect(field(form, name).locator('span.align-middle')).not.toHaveText('')
  }
}

async function fillValid(form) {
  await field(form, 'name').getByRole('textbox').fill('Jan Novák')
  await field(form, 'city').getByRole('textbox').fill('Praha')
  await field(form, 'zip').getByRole('textbox').fill('11000')
}

for (const [engine, route] of [['ArkType', '/vapor-form'], ['Zod', '/vapor-form-zod']]) {
  test.describe(engine, () => {
    test('Form validates nested schema paths, isolates scopes and submits the actual model', async ({ page }) => {
      await page.goto(route)
      await expect(page.getByTestId('vapor-form-page')).toHaveAttribute('data-ready', 'true')
      const base = page.getByTestId('form-base')
      const billing = page.getByTestId('form-billing')
      await expect(page.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)
      // A plain (non-ref) schema still drives the required marker
      await expect(field(base, 'name').locator('label[data-required]')).toHaveCount(1)
      await base.getByRole('button', { name: 'Uložit', exact: true }).click()
      await expectInvalid(base)
      // The first invalid field takes the focus after a failed submit
      await expect(field(base, 'name').getByRole('textbox')).toBeFocused()
      await expect(base.getByTestId('submissions')).toHaveText('0')
      await expect(billing.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)

      // Changing one nested path must not clear its sibling's error.
      await field(base, 'city').getByRole('textbox').fill('Praha')
      await expect(field(base, 'city').locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)
      await expect(field(base, 'zip').locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(1)
      await fillValid(base)
      await expect(base.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)
      await base.getByRole('button', { name: 'Uložit', exact: true }).click()
      await expect(base.getByTestId('submissions')).toHaveText('1')
      await expect(base.getByTestId('submitted')).toHaveText(JSON.stringify({
        name: 'Jan Novák',
        address: { city: 'Praha', zip: '11000' },
      }))
      await billing.getByRole('button', { name: 'Uložit', exact: true }).click()
      await expectInvalid(billing)
      await expect(billing.getByTestId('submissions')).toHaveText('0')
      await expect(base.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)
      await fillValid(billing)
      await billing.getByRole('button', { name: 'Uložit', exact: true }).click()
      await expect(billing.getByTestId('submissions')).toHaveText('1')
      await expect(billing.getByTestId('submitted')).toHaveText(await base.getByTestId('submitted').textContent())
    })

    test('scope reset preserves values and other errors; remount removes stale registrations', async ({ page }) => {
      await page.goto(route)
      await expect(page.getByTestId('vapor-form-page')).toHaveAttribute('data-ready', 'true')
      const base = page.getByTestId('form-base')
      const billing = page.getByTestId('form-billing')
      await field(billing, 'name').getByRole('textbox').fill('X')
      for (const form of [base, billing]) {
        await form.getByRole('button', { name: 'Uložit', exact: true }).click()
        await expectInvalid(form)
      }
      await billing.getByRole('button', { name: 'Skrýt chyby tohoto scope' }).click()
      await expect(billing.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)
      await expect(field(billing, 'name').getByRole('textbox')).toHaveValue('X')
      await expectInvalid(base)
      await billing.getByRole('button', { name: 'Uložit', exact: true }).click()
      await expectInvalid(billing)
      await expect(page.getByTestId('registrations')).toHaveText('2')
      for (let cycle = 0; cycle < 2; cycle++) {
        await page.getByTestId('toggle-billing').click()
        await expect(billing).toHaveCount(0)
        await expect(page.getByTestId('registrations')).toHaveText('1')
        await expectInvalid(base)
        await page.getByTestId('toggle-billing').click()
        await expect(page.getByTestId('registrations')).toHaveText('2')
        await expect(field(billing, 'name').getByRole('textbox')).toHaveValue('X')
      }
      await fillValid(billing)
      await billing.getByRole('button', { name: 'Uložit', exact: true }).click()
      await expect(billing.getByTestId('submissions')).toHaveText('1')
      await expect(billing.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)
      await expectInvalid(base)
    })

    test('both Forms and nested fields render on the server without JavaScript', async ({ browser, baseURL }) => {
      const context = await createObservedContext(browser, { javaScriptEnabled: false })
      try {
        const page = await context.newPage()
        await page.goto(new URL(route, baseURL).href)
        for (const scope of ['base', 'billing']) {
          const form = page.getByTestId(`form-${scope}`)
          for (const name of ['name', 'city', 'zip']) {
            await expect(field(form, name).getByRole('textbox')).toBeVisible()
          }
          await expect(form.getByRole('button', { name: 'Uložit', exact: true })).toBeVisible()
        }
        await expect(page.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)
      } finally {
        await context.close()
      }
    })
  })
}

test('ArkType › Form follows a schema swapped at runtime without registering it again', async ({ page }) => {
  await page.goto('/vapor-form?schema=dynamic')
  await expect(page.getByTestId('vapor-form-page')).toHaveAttribute('data-ready', 'true')
  const form = page.getByTestId('form-dynamic')
  const name = field(form, 'name')
  const required = name.locator('label[data-required]')
  const meta = form.getByTestId('name-meta')
  const registrations = page.getByTestId('registrations')
  const useSchema = label => form.getByRole('button', { name: label, exact: true }).click()
  const submit = () => form.getByRole('button', { name: 'Uložit', exact: true }).click()

  await expect(registrations).toHaveText('1')
  await expect(required).toHaveCount(1)
  await expect(meta).toHaveText(JSON.stringify({ required: true, errors: 0 }))
  await submit()
  await expect(form.getByTestId('submissions')).toHaveText('1')
  await expect(name.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)

  // "Jan" is too short for the optional schema; the scope is validated, so the error shows at once
  await useSchema('Volitelné jméno, alespoň 5 znaků')
  await expect(required).toHaveCount(0)
  await expect(meta).toHaveText(JSON.stringify({ required: false, errors: 1 }))
  await expect(name.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(1)
  await submit()
  await expect(form.getByTestId('submissions')).toHaveText('1')
  await expect(registrations).toHaveText('1')

  await useSchema('Povinné jméno')
  await expect(required).toHaveCount(1)
  await expect(meta).toHaveText(JSON.stringify({ required: true, errors: 0 }))
  await expect(name.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)

  for (let cycle = 0; cycle < 2; cycle++) {
    await page.getByTestId('toggle-dynamic').click()
    await expect(form).toHaveCount(0)
    await expect(registrations).toHaveText('0')
    await page.getByTestId('toggle-dynamic').click()
    await expect(registrations).toHaveText('1')
  }
  // Stale registrations from the earlier mounts would add their own copy of the message
  await useSchema('Volitelné jméno, alespoň 5 znaků')
  await submit()
  await expect(meta).toHaveText(JSON.stringify({ required: false, errors: 1 }))
  await expect(name.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(1)
  await expect(name.locator('span.align-middle')).toBeVisible()
  await expect(name.locator('span.align-middle')).not.toHaveText(/\||^$/)
  await expect(form.getByTestId('submissions')).toHaveText('0')
})
