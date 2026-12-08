import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PATH = '/cs-CZ/release-text-like-number'
const clearButton = (page, field) => field.locator('button').filter({ has: page.locator('.i-eva\\:close-fill') })
const settle = page => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 150)))

async function open(page) {
  await page.goto(PATH)
  await expect(page.getByTestId('text-like-number-example')).toHaveAttribute('data-ready', 'true')
}

async function readState(page) {
  return {
    values: JSON.parse(await page.getByTestId('number-bounds-values').textContent()),
    updates: JSON.parse(await page.getByTestId('number-bounds-updates').textContent()),
  }
}

test('NumberInput and CurrencyInput step buttons stop at min and max', async ({ page }) => {
  await open(page)
  const values = page.getByTestId('number-bounds-values')
  const steps = [
    { key: 'numberMin', index: 0, button: 'number-input-decrement', min: 0, max: 10, shown: /^0$/ },
    { key: 'numberMax', index: 1, button: 'number-input-increment', min: 0, max: 10000, shown: /^10\s000$/ },
    { key: 'currencyMin', index: 2, button: 'number-input-decrement', min: 0, max: 100, shown: /^0,00$/ },
    { key: 'currencyMax', index: 3, button: 'number-input-increment', min: 0, max: 100, shown: /^100,00$/ },
  ]
  await expect(values).toHaveText('[0,10000,0,100]')
  // The icon-only step buttons carry a localized name
  await expect(page.getByTestId('number-input-increment').first()).toHaveAccessibleName('Zvýšit')
  await expect(page.getByTestId('number-input-decrement').first()).toHaveAccessibleName('Snížit')

  for (const step of steps) {
    const field = page.getByTestId(`${step.key.replace(/[A-Z]/, c => `-${c.toLowerCase()}`)}-field`)
    const input = field.locator('input')
    await expect(input).toHaveValue(step.shown)
    // Each press past the bound keeps it: no value leaves the range or bounces back in from the other side
    for (let press = 0; press < 2; press++) {
      await field.getByTestId(step.button).click()
      await settle(page)
      await expect(input).toHaveValue(step.shown)
      const { values: models, updates } = await readState(page)
      expect(models[step.index]).toBe(step.index % 2 ? step.max : step.min)
      for (const value of updates[step.key]) {
        expect(value).toBeGreaterThanOrEqual(step.min)
        expect(value).toBeLessThanOrEqual(step.max)
      }
    }
  }

  // Stepping back inside the range still works from the bound
  const numberMin = page.getByTestId('number-min-field')
  await numberMin.getByTestId('number-input-increment').click()
  await expect(numberMin.locator('input')).toHaveValue('0,5')
  const numberMax = page.getByTestId('number-max-field')
  await numberMax.getByTestId('number-input-decrement').click()
  await expect(numberMax.locator('input')).toHaveValue(/^9\s900$/)
  await numberMax.getByTestId('number-input-increment').click()
  await expect(numberMax.locator('input')).toHaveValue(/^10\s000$/)
  const currencyMin = page.getByTestId('currency-min-field')
  await currencyMin.getByTestId('number-input-increment').click()
  await expect(currencyMin.locator('input')).toHaveValue('1,00')
  await expect(values).toHaveText('[0.5,10000,1,100]')
})

test('CurrencyInput clears only after its confirmation and emits clear once', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('currency-confirm-field')
  const input = field.locator('input')
  const value = page.getByTestId('currency-confirm-value')
  const confirm = page.locator('[data-cy="confirm-delete"]')
  await expect(input).toHaveValue('12,50')

  await expect(clearButton(page, field)).toHaveAccessibleName('Vymazat')
  await clearButton(page, field).click()
  await expect(confirm).toBeVisible()
  await expect(value).toHaveText('12.5 / 0')
  await page.keyboard.press('Escape')
  await expect(confirm).toHaveCount(0)
  await expect(input).toHaveValue('12,50')
  await expect(value).toHaveText('12.5 / 0')

  await clearButton(page, field).click()
  await expect(confirm).toBeVisible()
  await confirm.click()
  await expect(confirm).toHaveCount(0)
  await expect(input).toHaveValue('')
  await expect(value).toHaveText('null / 1')
  await expect(clearButton(page, field)).toHaveCount(0)
  await settle(page)
  await expect(value).toHaveText('null / 1')
})

test('NumberInput and CurrencyInput server HTML has the symbol, step and clear buttons', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(PATH)
    const numberMax = page.getByTestId('number-max-field')
    await expect(numberMax.locator('input')).toHaveValue(/^10\s000$/)
    await expect(numberMax.getByTestId('number-input-increment')).toBeVisible()
    await expect(numberMax.getByTestId('number-input-decrement')).toBeVisible()
    await expect(clearButton(page, numberMax)).toBeVisible()
    await expect(clearButton(page, numberMax)).toHaveAccessibleName('Vymazat')

    const currencyMax = page.getByTestId('currency-max-field')
    await expect(currencyMax.locator('input')).toHaveValue('100,00')
    await expect(currencyMax.locator('.currency-input__symbol')).toHaveText('Kč')
    await expect(currencyMax.getByTestId('number-input-increment')).toBeVisible()
    await expect(currencyMax.getByTestId('number-input-decrement')).toBeVisible()
    await expect(clearButton(page, currencyMax)).toBeVisible()
    await expect(clearButton(page, currencyMax)).toHaveAccessibleName('Vymazat')

    // An empty field renders no clear button; `step: null` renders no step buttons
    const currencyTyped = page.getByTestId('currency-typed-field')
    await expect(currencyTyped.locator('input')).toHaveValue('')
    await expect(clearButton(page, currencyTyped)).toHaveCount(0)
    await expect(currencyTyped.locator('.number-input__step')).toHaveCount(0)
    await expect(currencyTyped.locator('.currency-input__symbol')).toHaveText('Kč')
  } finally {
    await context.close()
  }
})
