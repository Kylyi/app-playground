import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

async function paste(input, text) {
  await input.evaluate((element, value) => {
    const data = new DataTransfer()
    data.setData('text', value)
    const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
    // Firefox gives a synthetic ClipboardEvent an empty clipboard even when its constructor receives data
    Object.defineProperty(event, 'clipboardData', { value: data })
    element.dispatchEvent(event)
  }, text)
}

test('ChipInput adds typed and pasted values as chips and removes the last one on Backspace', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-chip-input')
  await expect(page.getByTestId('chip-input-page')).toHaveAttribute('data-ready', 'true')
  const field = page.getByTestId('chip-input-texts')
  const input = field.locator('input')
  const model = page.getByTestId('chip-input-texts-model')

  await input.fill('Beta')
  await input.press('Enter')
  await expect(model).toHaveText('["Alpha","Beta"]')
  await expect(input).toHaveValue('')

  // A pasted list splits on new lines, tabs, `;` and (for texts) commas
  await paste(input, 'Gamma, Delta\nEpsilon;Zeta')
  await expect(model).toHaveText('["Alpha","Beta","Gamma","Delta","Epsilon","Zeta"]')

  // Leaving the field adds what was typed
  await input.fill('Eta')
  await input.blur()
  await expect(model).toHaveText('["Alpha","Beta","Gamma","Delta","Epsilon","Zeta","Eta"]')

  await input.focus()
  await input.press('Backspace')
  await expect(model).toHaveText('["Alpha","Beta","Gamma","Delta","Epsilon","Zeta"]')
  await expect(field).toContainText('Zeta')
  await expect(field).not.toContainText('Eta')
})

test('ChipInput parses numbers by the locale and never splits them on a comma', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-chip-input')
  await expect(page.getByTestId('chip-input-page')).toHaveAttribute('data-ready', 'true')
  const field = page.getByTestId('chip-input-numbers')
  const input = field.locator('input')
  const model = page.getByTestId('chip-input-numbers-model')

  // In Czech, the comma is the decimal separator
  await input.fill('1,5')
  await input.press('Enter')
  await expect(model).toHaveText('[1.5]')

  // A value without a digit is dropped
  await paste(input, '2,25\nabc\n3')
  await expect(model).toHaveText('[1.5,2.25,3]')
  await expect(field).toContainText('2,25')
})
