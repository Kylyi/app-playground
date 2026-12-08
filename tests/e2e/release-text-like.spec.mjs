import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const clearButton = (page, field) => field.locator('button').filter({ has: page.locator('.i-eva\\:close-fill') })

test('DateInput and DateTimeFullInput clear only after confirmation and emit clear once', async ({ page }) => {
  await page.goto('/cs-CZ/release-text-like')
  await expect(page.getByTestId('text-like-example')).toHaveAttribute('data-ready', 'true')
  const counts = { dateConfirm: 0, date: 0, datetimeConfirm: 0, datetime: 0 }
  const confirm = page.locator('[data-cy="confirm-delete"]')

  const values = page.getByTestId('clear-values')
  const models = JSON.parse(await values.textContent())

  for (const [index, name] of [[0, 'date-confirm'], [2, 'datetime-confirm']]) {
    const field = page.getByTestId(`clear-${name}`)
    const input = field.locator('input')
    const original = await input.inputValue()
    expect(original).not.toBe('')
    await clearButton(page, field).click()
    await expect(confirm).toBeVisible()
    await expect(input).toHaveValue(original)
    await page.keyboard.press('Escape')
    await expect(confirm).toHaveCount(0)
    await expect(input).toHaveValue(original)
    await clearButton(page, field).click()
    await expect(confirm).toBeVisible()
    await confirm.click()
    await expect(confirm).toHaveCount(0)
    // A focused, emptied date mask shows its placeholder pattern, so the model is checked
    models[index] = null
    await expect(values).toHaveText(JSON.stringify(models))
    await expect(clearButton(page, field)).toHaveCount(0)
    counts[name === 'date-confirm' ? 'dateConfirm' : 'datetimeConfirm']++
    await expect(page.getByTestId('clear-counts')).toHaveText(JSON.stringify(counts))
  }

  for (const [index, name] of [[1, 'date'], [3, 'datetime']]) {
    const field = page.getByTestId(`clear-${name}`)
    await clearButton(page, field).click()
    await expect(confirm).toHaveCount(0)
    models[index] = null
    await expect(values).toHaveText(JSON.stringify(models))
    counts[name]++
    await expect(page.getByTestId('clear-counts')).toHaveText(JSON.stringify(counts))
  }

  // Every model is cleared, and nothing emitted clear twice after the deferred emit
  await expect(values).toHaveText('[null,null,null,null]')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  await expect(page.getByTestId('clear-counts')).toHaveText(JSON.stringify(counts))
})

test('DurationInput unit switches keep the exact milliseconds and emit nothing', async ({ page }) => {
  await page.goto('/cs-CZ/release-text-like')
  await expect(page.getByTestId('text-like-example')).toHaveAttribute('data-ready', 'true')
  const field = page.getByTestId('duration-field')
  const input = field.locator('input')
  const value = page.getByTestId('duration-value')
  const updates = page.getByTestId('duration-updates')
  await expect(input).toHaveValue('31')

  await field.getByRole('button', { name: /minut/ }).click()
  await page.getByRole('button', { name: 'Hodin', exact: true }).click()
  await expect(field.getByRole('button', { name: /hodin/ })).toBeVisible()
  // 31 min is 0.5166… h: the mask must not write its truncated 0.51 h back
  await expect(input).toHaveValue('0,52')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  await expect(value).toHaveText('1860000')
  await expect(updates).toHaveText('[]')
  await field.getByRole('button', { name: /hodin/ }).click()
  await page.getByRole('button', { name: 'Minut', exact: true }).click()
  await expect(field.getByRole('button', { name: /minut/ })).toBeVisible()
  await expect(input).toHaveValue('31')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  await expect(value).toHaveText('1860000')
  await expect(updates).toHaveText('[]')

  // An empty model stays empty across unit switches
  await field.getByRole('button', { name: 'Slot clear', exact: true }).click()
  await expect(value).toHaveText('empty')
  await expect(updates).toHaveText('[null]')
  await field.getByRole('button', { name: /minut/ }).click()
  await page.getByRole('button', { name: 'Hodin', exact: true }).click()
  await expect(field.getByRole('button', { name: /hodin/ })).toBeVisible()
  await expect(input).toHaveValue('')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  await expect(value).toHaveText('empty')
  await expect(updates).toHaveText('[null]')

  // Typing in the new unit still writes milliseconds
  await input.fill('2')
  await expect(value).toHaveText('7200000')
})

test('useNumber resolves separators for locales that do not group 4-digit numbers', async ({ page }) => {
  await page.goto('/cs-CZ/release-text-like-separators')
  await expect(page.getByTestId('separators-example')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('separators-pl')).toHaveText(JSON.stringify([',', ' ', 12345.6]))
  await expect(page.getByTestId('separators-es')).toHaveText(JSON.stringify([',', '.', 12345.6]))
  await expect(page.getByTestId('separators-pt-PT')).toHaveText(JSON.stringify([',', ' ', 12345.6]))
  await expect(page.getByTestId('separators-cs-CZ')).toHaveText(JSON.stringify([',', ' ', 12345.6]))
  await expect(page.getByTestId('separators-en-US')).toHaveText(JSON.stringify(['.', ',', 12345.6]))
})

test('release text-like pages render in SSR without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-text-like')
    await expect(page.getByTestId('clear-date-confirm').locator('input')).toHaveValue('15.06.2026')
    await expect(page.getByTestId('duration-field').locator('input')).toHaveValue('31')
    await page.goto('/cs-CZ/release-text-like-separators')
    await expect(page.getByTestId('separators-pl')).toHaveText(JSON.stringify([',', ' ', 12345.6]))
  } finally {
    await context.close()
  }
})
