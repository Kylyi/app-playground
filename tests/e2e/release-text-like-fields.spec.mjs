import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { tabKey } from './keyboard.mjs'

assertRendererDiagnostics(test)

const clearButton = (page, field) => field.locator('button').filter({ has: page.locator('.i-eva\\:close-fill') })
// The clear emit is deferred: wait past it before asserting that it fired only once
const settle = page => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 150)))

test('TextInput clear button empties the model once and keeps a focused input focused', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-text-input')
  await expect(page.getByTestId('text-input-example')).toHaveAttribute('data-ready', 'true')
  const field = page.getByTestId('text-input-field')
  const input = field.locator('input')
  const value = page.getByTestId('text-input-value')
  const events = page.getByTestId('text-input-events')
  await expect(input).toHaveValue('initial')

  await input.click()
  await expect(input).toBeFocused()
  await expect(clearButton(page, field)).toHaveCount(1)
  await expect(clearButton(page, field)).toHaveAccessibleName('Vymazat')
  await clearButton(page, field).click()
  await expect(input).toHaveValue('')
  await expect(value).toHaveText('empty')
  await expect(events).toHaveText('0 / 1')
  await expect(input).toBeFocused()
  // An empty input has nothing to clear
  await expect(clearButton(page, field)).toHaveCount(0)
  await settle(page)
  await expect(events).toHaveText('0 / 1')
  await expect(input).toBeFocused()

  // A value set by the parent brings the button back; readonly hides it
  await page.getByRole('button', { name: 'Replace model', exact: true }).click()
  await expect(input).toHaveValue('replacement')
  await expect(clearButton(page, field)).toBeVisible()
  await page.getByRole('button', { name: 'Toggle readonly', exact: true }).click()
  await expect(input).toHaveAttribute('readonly', '')
  await expect(clearButton(page, field)).toHaveCount(0)
  await page.getByRole('button', { name: 'Toggle readonly', exact: true }).click()
  await expect(clearButton(page, field)).toBeVisible()

  // Clearing a blurred input does not move focus into it
  await expect(input).not.toBeFocused()
  await clearButton(page, field).click()
  await expect(value).toHaveText('empty')
  await expect(events).toHaveText('0 / 2')
  await settle(page)
  await expect(input).not.toBeFocused()
  await expect(events).toHaveText('0 / 2')
})

test('SearchInput clear button empties to an empty string and keeps focus', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-search-input')
  await expect(page.getByTestId('search-input-example')).toHaveAttribute('data-ready', 'true')
  const field = page.getByTestId('search-input-field')
  const input = field.locator('input')
  await expect(input).toHaveValue('Alpha')

  await input.click()
  await expect(input).toBeFocused()
  await clearButton(page, field).click()
  await expect(input).toHaveValue('')
  // `emptyValue` is '', not null: the output shows 'empty' only for null
  await expect(page.getByTestId('search-value')).toHaveText('')
  await expect(page.getByTestId('search-value')).not.toHaveText('empty')
  await expect(page.getByTestId('search-clears')).toHaveText('1')
  await expect(page.getByTestId('search-updates')).toHaveText('1')
  await expect(input).toBeFocused()
  await expect(clearButton(page, field)).toHaveCount(0)
  await settle(page)
  await expect(page.getByTestId('search-clears')).toHaveText('1')
  await expect(input).toBeFocused()

  // Typing again after the clear shows the button again
  await page.keyboard.type('Gamma')
  await expect(page.getByTestId('search-value')).toHaveText('Gamma')
  await expect(clearButton(page, field)).toBeVisible()
})

test('a masked TextInput keeps the caret when the parent echoes the accepted value', async ({ page }) => {
  await page.goto('/cs-CZ/release-text-like-fields')
  await expect(page.getByTestId('text-like-fields-example')).toHaveAttribute('data-ready', 'true')
  const values = page.getByTestId('caret-values')
  const cases = [
    { name: 'sync', index: 1 },
    { name: 'delayed', index: 3 },
  ]

  for (const { name, index } of cases) {
    const input = page.getByTestId(`caret-${name}-field`).locator('input')
    await expect(input).toHaveValue('1234')
    await input.click()
    await expect(input).toBeFocused()
    await input.evaluate(el => el.setSelectionRange(2, 2))

    await page.keyboard.type('5')
    await expect.poll(async () => JSON.parse(await values.textContent())[index]).toBe(1)
    await settle(page)
    await expect(input).toHaveValue('12534')
    expect(await input.evaluate(el => [el.selectionStart, el.selectionEnd])).toEqual([3, 3])

    // The next keystroke lands where the caret stayed
    await page.keyboard.type('6')
    await expect.poll(async () => JSON.parse(await values.textContent())[index]).toBe(2)
    await settle(page)
    await expect(input).toHaveValue('125634')
    expect(await input.evaluate(el => [el.selectionStart, el.selectionEnd])).toEqual([4, 4])

    // A rejected character neither changes the value nor moves the caret
    await page.keyboard.type('x')
    await settle(page)
    await expect(input).toHaveValue('125634')
    expect(await input.evaluate(el => [el.selectionStart, el.selectionEnd])).toEqual([4, 4])
  }
  await expect(values).toHaveText(JSON.stringify(['125634', 2, '125634', 2]))
})

test('TextInput readonly, disabled and password states change its buttons', async ({ page, browserName }) => {
  await page.goto('/cs-CZ/release-text-like-fields')
  await expect(page.getByTestId('text-like-fields-example')).toHaveAttribute('data-ready', 'true')
  const field = page.getByTestId('state-field')
  const input = field.locator('input')
  const copy = field.locator('button').filter({ has: page.locator('.i-bx\\:copy') })
  const eye = field.locator('button').filter({ has: page.locator('.i-eva\\:eye-off-fill, .i-eva\\:eye-fill') })
  await expect(input).toHaveValue('secret')
  await expect(clearButton(page, field)).toBeVisible()
  await expect(copy).toHaveCount(0)
  await expect(eye).toHaveCount(0)

  // Readonly: no clear button, the copy button instead
  await page.getByRole('button', { name: 'Toggle readonly', exact: true }).click()
  await expect(input).toHaveAttribute('readonly', '')
  await expect(clearButton(page, field)).toHaveCount(0)
  await expect(copy).toBeVisible()
  await page.getByRole('button', { name: 'Toggle readonly', exact: true }).click()
  await expect(copy).toHaveCount(0)
  await expect(clearButton(page, field)).toBeVisible()

  // Disabled: no clear or copy button, and the label does not focus the input
  await page.getByRole('button', { name: 'Toggle disabled', exact: true }).click()
  await expect(input).toBeDisabled()
  await expect(clearButton(page, field)).toHaveCount(0)
  await expect(copy).toHaveCount(0)
  await field.locator('label').click({ force: true })
  // (a disabled input can never be focused itself: nothing else in the field takes focus either)
  await expect(input).not.toBeFocused()
  await expect(field.locator(':focus')).toHaveCount(0)
  await page.getByRole('button', { name: 'Toggle disabled', exact: true }).click()
  await expect(input).toBeEnabled()
  await expect(clearButton(page, field)).toBeVisible()
  // The same label click focuses the enabled input, so the disabled check above is not vacuous
  await field.locator('label').click()
  await expect(input).toBeFocused()

  // Password: the eye shows and hides the value and stays out of the Tab order
  await page.getByRole('button', { name: 'Toggle password', exact: true }).click()
  await expect(input).toHaveAttribute('type', 'password')
  await expect(eye).toHaveCount(1)
  await expect(eye.locator('.i-eva\\:eye-off-fill')).toHaveCount(1)
  await expect(eye).toHaveAccessibleName('Zobrazit heslo')
  await eye.click()
  await expect(input).toHaveAttribute('type', 'text')
  await expect(eye.locator('.i-eva\\:eye-fill')).toHaveCount(1)
  await expect(eye).toHaveAccessibleName('Skrýt heslo')
  await expect(input).toHaveValue('secret')
  await eye.click()
  await expect(input).toHaveAttribute('type', 'password')
  await expect(eye.locator('.i-eva\\:eye-off-fill')).toHaveCount(1)
  await expect(input).toHaveValue('secret')
  await expect(page.getByTestId('state-value')).toHaveText('"secret" / 0')
  await input.focus()
  await page.keyboard.press(tabKey(browserName))
  await expect(page.getByTestId('state-next')).toBeFocused()
})

test('TextArea hides its clear button while readonly', async ({ page }) => {
  await page.goto('/cs-CZ/release-text-like-fields')
  await expect(page.getByTestId('text-like-fields-example')).toHaveAttribute('data-ready', 'true')
  const field = page.getByTestId('area-field')
  await expect(field.locator('textarea')).toHaveValue('area')
  await expect(clearButton(page, field)).toBeVisible()
  await page.getByRole('button', { name: 'Toggle readonly', exact: true }).click()
  await expect(field.locator('textarea')).toHaveAttribute('readonly', '')
  await expect(clearButton(page, field)).toHaveCount(0)
  await page.getByRole('button', { name: 'Toggle readonly', exact: true }).click()
  await expect(clearButton(page, field)).toBeVisible()
  await clearButton(page, field).click()
  await expect(field.locator('textarea')).toHaveValue('')
  await expect(clearButton(page, field)).toHaveCount(0)
})

// Btn no longer names an icon-only button by its icon class, so every clear
// button carries its own localized name
for (const [locale, clearName] of [['cs-CZ', 'Vymazat'], ['en-US', 'Clear']]) {
  test(`TextInput, TextArea and ColorInput clear buttons are named ${clearName} (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/release-text-like-fields`)
    await expect(page.getByTestId('text-like-fields-example')).toHaveAttribute('data-ready', 'true')
    for (const testId of ['state-field', 'area-field']) {
      const field = page.getByTestId(testId)
      await expect(clearButton(page, field), testId).toHaveCount(1)
      await expect(clearButton(page, field), testId).toHaveAccessibleName(clearName)
      await expect(field.getByRole('button', { name: clearName, exact: true }), testId).toHaveCount(1)
    }

    await page.goto(`/${locale}/vapor-color-inputs`)
    await expect(page.getByTestId('color-inputs-example')).toHaveAttribute('data-ready', 'true')
    const colorField = page.getByTestId('color-input-field')
    await expect(clearButton(page, colorField)).toHaveCount(1)
    await expect(clearButton(page, colorField)).toHaveAccessibleName(clearName)
    await colorField.getByRole('button', { name: clearName, exact: true }).click()
    await expect(page.getByTestId('color-input-value')).toHaveText('empty')
  })
}

// TextInput and Selector forward no attributes to their clear button, so an app
// names one only by rendering InputClearBtn itself; its aria-label wins over
// the default name in the server HTML and after hydration.
test('InputClearBtn keeps an app-set aria-label as its name', async ({ page, browser, baseURL }) => {
  const path = '/cs-CZ/release-text-like-fields?clear=aria'
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const ssr = await context.newPage()
    await ssr.goto(path)
    const example = ssr.getByTestId('app-clear-example')
    await expect(example.getByTestId('app-clear-btn')).toHaveAccessibleName('Smazat filtr')
    await expect(example.getByRole('button', { name: 'Vymazat', exact: true })).toHaveCount(0)
  } finally {
    await context.close()
  }

  await page.goto(path)
  await expect(page.getByTestId('text-like-fields-example')).toHaveAttribute('data-ready', 'true')
  const example = page.getByTestId('app-clear-example')
  await expect(example.getByTestId('app-clear-btn')).toHaveAccessibleName('Smazat filtr')
  await expect(example.getByRole('button', { name: 'Vymazat', exact: true })).toHaveCount(0)
  await example.getByRole('button', { name: 'Smazat filtr', exact: true }).click()
  await expect(page.getByTestId('app-clears')).toHaveText('1')
  await settle(page)
  await expect(page.getByTestId('app-clears')).toHaveText('1')
})

test('TextArea autogrow follows the prop without a remount', async ({ page }) => {
  await page.goto('/cs-CZ/release-text-like-fields')
  await expect(page.getByTestId('text-like-fields-example')).toHaveAttribute('data-ready', 'true')
  const textarea = page.getByTestId('area-field').locator('textarea')
  const height = async () => (await textarea.boundingBox()).height
  await textarea.evaluate(el => el.dataset.mounted = 'original')
  // Off: the fixed `rows` and the default vertical resize handle
  await expect(textarea).toHaveAttribute('rows', '2')
  await expect(textarea).toHaveCSS('resize', 'vertical')
  const fixedHeight = await height()

  await page.getByRole('button', { name: 'Toggle autogrow', exact: true }).click()
  await expect(textarea).toHaveCSS('resize', 'none')
  await textarea.fill('one\ntwo\nthree\nfour\nfive\nsix')
  await expect.poll(height).toBeGreaterThan(fixedHeight * 2)
  // The same element: the prop change, not a remount, turned autogrow on
  await expect(textarea).toHaveAttribute('data-mounted', 'original')

  // Off again: back to the fixed rows, and typing no longer grows it
  await page.getByRole('button', { name: 'Toggle autogrow', exact: true }).click()
  await expect(textarea).toHaveCSS('resize', 'vertical')
  await expect.poll(height).toBe(fixedHeight)
  await textarea.fill('one\ntwo\nthree\nfour\nfive\nsix\nseven\neight')
  await settle(page)
  await expect.poll(height).toBe(fixedHeight)
})

test('release text-like fields render values and buttons in SSR without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-text-like-fields')
    await expect(page.getByTestId('caret-sync-field').locator('input')).toHaveValue('1234')
    await expect(page.getByTestId('caret-delayed-field').locator('input')).toHaveValue('1234')
    const field = page.getByTestId('state-field')
    await expect(field.locator('input')).toHaveValue('secret')
    await expect(field.locator('input')).toHaveAttribute('type', 'text')
    await expect(clearButton(page, field)).toBeVisible()
    await expect(field.locator('label')).toContainText('State field')
  } finally {
    await context.close()
  }
})
