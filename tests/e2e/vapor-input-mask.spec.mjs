import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('native Vapor mask edits, reformats and releases replaced inputs and owners', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-input-mask')
  const input = page.getByRole('textbox', { name: 'Masked number' })
  const model = page.getByTestId('mask-model')
  await expect(page.getByTestId('mask-owner')).toHaveAttribute('data-live', 'true')
  await expect(input).toHaveValue('12,50')
  await input.focus()
  await input.evaluate(el => el.setSelectionRange(1, 1))
  await page.keyboard.type('9')
  await expect(input).toHaveValue('192,50')
  await expect.poll(() => input.evaluate(el => el.selectionStart)).toBe(2)
  await expect(model).toHaveText('192.5')
  await page.getByRole('button', { name: 'Change radix' }).click()
  await expect(input).toHaveValue('192.50')
  await expect(model).toHaveText('192.5')
  await page.getByRole('button', { name: 'Clear model' }).click()
  await expect(input).toHaveValue('')
  await page.getByRole('button', { name: 'Set zero' }).click()
  await expect(input).toHaveValue('0.00')
  await input.fill('23.75')
  await expect(model).toHaveText('23.75')

  for (const name of ['Toggle input', 'Toggle owner']) {
    const accepted = await page.getByTestId('mask-accepted').textContent()
    const detached = await input.elementHandle()
    await page.getByRole('button', { name, exact: true }).click()
    await expect(input).toHaveCount(0)
    if (name === 'Toggle input') {
      await expect(page.getByTestId('mask-owner')).toHaveAttribute('data-live', 'false')
    }
    await detached.evaluate(el => {
      el.value = '99.99'
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await expect(model).toHaveText('23.75')
    await expect(page.getByTestId('mask-accepted')).toHaveText(accepted)
    await page.getByRole('button', { name, exact: true }).click()
    await expect(input).toHaveValue('23.75')
    await input.fill('24.25')
    await expect(model).toHaveText('24.25')
    await input.fill('23.75')
    await expect(model).toHaveText('23.75')
    await detached.dispose()
  }
})

test('Vapor mask formats the SSR value without a live DOM mask', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-input-mask')
    await expect(page.getByRole('textbox', { name: 'Masked number' })).toHaveValue('12,50')
    await expect(page.getByTestId('mask-owner')).toHaveAttribute('data-live', 'false')
    // Zero, null and an empty pattern are formatted on the server too
    await expect(page.getByTestId('mask-currency').locator('input')).toHaveValue('0,00')
    await expect(page.getByTestId('mask-number-empty').locator('input')).toHaveValue('')
    await expect(page.getByTestId('mask-pattern-empty').locator('input')).toHaveValue('__:__')
    await expect(page.getByRole('link', { name: 'Input · maska a lifecycle', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-input-mask')
  } finally {
    await context.close()
  }
})

test('Vapor zero, null and empty pattern values hydrate unchanged and emit nothing', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-input-mask')
  await expect(page.getByTestId('mask-owner')).toHaveAttribute('data-live', 'true')
  await expect(page.getByTestId('mask-currency').locator('input')).toHaveValue('0,00')
  await expect(page.getByTestId('mask-number-empty').locator('input')).toHaveValue('')
  await expect(page.getByTestId('mask-pattern-empty').locator('input')).toHaveValue('__:__')
  await expect(page.getByTestId('mask-number-empty').locator('output')).toHaveText('empty')
  await expect(page.getByTestId('mask-pattern-empty').locator('output')).toHaveText('empty')
  await expect(page.getByTestId('mask-currency-updates')).toHaveText('0')
})

test('CurrencyInput formats an external zero and a typed zero, and clears to its default empty value', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-input-mask')
  await expect(page.getByTestId('mask-owner')).toHaveAttribute('data-live', 'true')
  const field = page.getByTestId('mask-currency')
  const input = field.locator('input')
  const model = field.locator('output')
  const updates = page.getByTestId('mask-currency-updates')

  await page.getByRole('button', { name: 'Currency empty', exact: true }).click()
  await expect(input).toHaveValue('')
  await page.getByRole('button', { name: 'Currency zero', exact: true }).click()
  await expect(input).toHaveValue('0,00')
  // The owner's null is no change, although the default empty value is undefined
  await page.getByRole('button', { name: 'Currency empty', exact: true }).click()
  await expect(input).toHaveValue('')
  await expect(updates).toHaveText('0')

  // Typing a zero into the empty field emits it once, formatted
  await input.focus()
  await page.keyboard.type('0')
  await expect(input).toHaveValue('0,00')
  await expect(model).toHaveText('0')
  await expect(updates).toHaveText('1')

  // Deleting the selected zero clears the model
  await page.getByRole('button', { name: 'Currency zero', exact: true }).click()
  await input.press('ControlOrMeta+a')
  await input.press('Backspace')
  await expect(input).toHaveValue('')
  await expect(model).toHaveText('empty')
  await expect(updates).toHaveText('2')
})

test('Vapor number, currency and date inputs keep typed model semantics through the shared adapter', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-input-mask')
  await expect(page.getByTestId('mask-owner')).toHaveAttribute('data-live', 'true')
  for (const [name, value, model] of [['number', '23,75', '23.75'], ['currency', '99,50', '99.5'], ['date', '21.06.2026', '2026-06-21']]) {
    const section = page.getByTestId(`mask-${name}`)
    const input = section.locator('input')
    await input.fill(value)
    await input.blur()
    await expect(section.locator('output')).toHaveText(model)
  }
})

test('CurrencyInput keeps negative signs for whole amounts and fractions when replacing a selection', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-input-mask')
  await expect(page.getByTestId('mask-owner')).toHaveAttribute('data-live', 'true')
  const field = page.getByTestId('mask-currency')
  const input = field.locator('input')
  const model = field.locator('output')

  // Each keystroke fills the amount from the minor units, Backspace shifts it back
  await input.press('ControlOrMeta+a')
  await input.press('Backspace')
  await expect(input).toHaveValue('')
  await input.pressSequentially('1')
  await expect(input).toHaveValue('0,01')
  await input.pressSequentially('23')
  await expect(input).toHaveValue('1,23')
  await expect(model).toHaveText('1.23')
  await input.press('Backspace')
  await expect(input).toHaveValue('0,12')
  await expect(model).toHaveText('0.12')
  // A trailing minus negates the amount
  await input.pressSequentially('-')
  await expect(input).toHaveValue('-0,12')
  await expect(model).toHaveText('-0.12')
  // Select-all + Backspace clears the model
  await input.press('ControlOrMeta+a')
  await input.press('Backspace')
  await expect(input).toHaveValue('')
  await expect(model).toHaveText('empty')

  await input.press('ControlOrMeta+a')
  await input.pressSequentially('-30')
  await expect(field.locator('output')).toHaveText('-0.3')
  await input.press('Backspace')
  await expect(field.locator('output')).toHaveText('-0.03')
  await input.press('Backspace')
  await expect(input).toHaveValue('')
  await input.pressSequentially('30')
  await expect(field.locator('output')).toHaveText('0.3')
  for (const [text, expected] of [['-37,50', '-37.5'], ['-0,25', '-0.25']]) {
    await input.fill('88')
    await input.press('ControlOrMeta+a')
    await input.pressSequentially(text)
    await input.blur()
    await expect(field.locator('output')).toHaveText(expected)
    await input.fill('88')
    await input.fill(text)
    await input.blur()
    await expect(field.locator('output')).toHaveText(expected)
  }
})
