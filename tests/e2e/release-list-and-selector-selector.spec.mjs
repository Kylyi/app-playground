import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-list-and-selector-selector'

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('release-selector')).toHaveAttribute('data-ready', 'true')
}

function menu(page) {
  return page.locator('.selector-menu:visible')
}

function option(page, label) {
  return menu(page).locator('.list-row-item').filter({ hasText: label })
}

function focusedOption(page) {
  return menu(page).locator('.list-row-item[data-highlighted]')
}

test('the clear button resets a clearable Selector to its emptyValue and emits clear without opening the menu', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('clearable-selector')
  const clearButton = field.locator('.selector-append .btn')
  await expect(clearButton).toHaveCount(0)

  await field.locator('[data-slot="control"]').click()
  await option(page, 'Alpha').click()
  await expect(page.getByTestId('clearable-value')).toHaveText('1')
  await expect(menu(page)).toHaveCount(0)
  await expect(field.locator('[data-slot="control"]')).toContainText('Alpha')
  await expect(clearButton).toHaveCount(1)
  await expect(clearButton).toBeVisible()
  await expect(clearButton).toHaveAccessibleName('Vymazat')

  await clearButton.click()
  // The clear button writes the configured emptyValue, not undefined
  await expect(page.getByTestId('clearable-value')).toHaveText('null')
  await expect(page.getByTestId('clearable-clears')).toHaveText('1')
  await expect(field.locator('[data-slot="control"]')).not.toContainText('Alpha')
  await expect(clearButton).toHaveCount(0)
  // The clear click must not reach the field and open the menu
  await expect(menu(page)).toHaveCount(0)

  // The editable twin of the locked Selectors has the button, they do not
  await expect(page.getByTestId('editable-selector').locator('.selector-append .btn')).toHaveCount(1)
  await expect(page.getByTestId('disabled-selector').locator('.selector-append .btn')).toHaveCount(0)
  await expect(page.getByTestId('readonly-selector').locator('.selector-append .btn')).toHaveCount(0)
})

test('a single Selector without clearable keeps its value when the selected option is picked again', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('pinned-selector')
  await field.locator('[data-slot="control"]').click()
  await option(page, 'Beta').click()
  await expect(page.getByTestId('pinned-value')).toHaveText('2')
  await expect(menu(page)).toHaveCount(0)

  await field.locator('[data-slot="control"]').click()
  await expect(option(page, 'Beta')).toHaveAttribute('data-selected', 'true')
  await option(page, 'Beta').click()
  await expect(menu(page)).toHaveCount(0)
  await expect(page.getByTestId('pinned-value')).toHaveText('2')
  await expect(field.locator('[data-slot="control"]')).toContainText('Beta')
})

test('a multi Selector stays open while picking, renders a chip per value and unselects on a second pick', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('multi-selector')
  const chips = field.locator('[data-slot="chip"]')
  await field.locator('[data-slot="control"]').click()
  await expect(menu(page)).toHaveCount(1)

  await option(page, 'Alpha').click()
  await expect(page.getByTestId('multi-value')).toHaveText('[1]')
  await expect(menu(page)).toHaveCount(1)
  await option(page, 'Beta').click()
  await expect(page.getByTestId('multi-value')).toHaveText('[1,2]')
  await expect(menu(page)).toHaveCount(1)
  await expect(chips).toHaveText([/Alpha/, /Beta/])
  await expect(option(page, 'Alpha')).toHaveAttribute('data-selected', 'true')
  await expect(option(page, 'Beta')).toHaveAttribute('data-selected', 'true')

  await option(page, 'Alpha').click()
  await expect(page.getByTestId('multi-value')).toHaveText('[2]')
  await expect(menu(page)).toHaveCount(1)
  await expect(chips).toHaveText([/Beta/])
  await expect(option(page, 'Alpha')).toHaveAttribute('data-selected', 'false')

  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(chips).toHaveText([/Beta/])
  await expect(page.getByTestId('multi-value')).toHaveText('[2]')
})

test('typing filters the options, updates the search model and the search clears after the menu hides', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('search-selector')
  await field.locator('[data-slot="control"]').click()
  const input = menu(page).getByRole('combobox')
  await expect(input).toBeFocused()
  await expect(menu(page).locator('.list-row-item')).toHaveCount(3)

  await input.pressSequentially('ga')
  await expect(page.getByTestId('search-term')).toHaveText('ga')
  await expect(menu(page).locator('.list-row-item')).toHaveText([/Gamma/])
  // focusFirstOnSearch focuses the only remaining row
  await expect(focusedOption(page)).toHaveText(/Gamma/)

  await input.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(page.getByTestId('search-term')).toHaveText('')
  await expect(page.getByTestId('search-value')).toHaveText('undefined')

  await field.locator('[data-slot="control"]').click()
  await expect(menu(page).getByRole('combobox')).toHaveValue('')
  await expect(menu(page).locator('.list-row-item')).toHaveText([/Alpha/, /Beta/, /Gamma/])
})

test('arrow keys move the focused option with wrap-around and Enter selects it', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('search-selector')
  const control = field.locator('[data-slot="control"]')
  // Keep the pointer away from the rows: hovering a row moves the List focus
  await page.mouse.move(0, 0)
  await control.focus()
  await expect(menu(page).getByRole('combobox')).toBeFocused()
  await expect(menu(page).locator('.list-row-item')).toHaveCount(3)
  await expect(focusedOption(page)).toHaveCount(0)

  const steps = [
    ['ArrowDown', 'Alpha'],
    ['ArrowDown', 'Beta'],
    ['ArrowDown', 'Gamma'],
    ['ArrowDown', 'Alpha'],
    ['ArrowUp', 'Gamma'],
    ['ArrowUp', 'Beta'],
  ]
  for (const [key, label] of steps) {
    await page.keyboard.press(key)
    await expect(focusedOption(page)).toHaveText(new RegExp(label))
  }

  await page.keyboard.press('Enter')
  await expect(page.getByTestId('search-value')).toHaveText(JSON.stringify({ id: 2, label: 'Beta' }))
  await expect(menu(page)).toHaveCount(0)
  await expect(control).toBeFocused()
  await expect(control).toContainText('Beta')
})

test('Tab into the control, Space and clicks open the menu with the search focused', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('search-selector')
  const control = field.locator('[data-slot="control"]')
  await page.getByTestId('before-search').focus()

  await page.keyboard.press('Tab')
  await expect(menu(page)).toHaveCount(1)
  await expect(menu(page).getByRole('combobox')).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(control).toBeFocused()

  await page.keyboard.press('Space')
  await expect(menu(page)).toHaveCount(1)
  await expect(menu(page).getByRole('combobox')).toBeFocused()
  // Space opens the menu; it is not typed into the search
  await expect(page.getByTestId('search-term')).toHaveText('')
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)

  await field.locator('.dropdown-icon').click()
  await expect(menu(page)).toHaveCount(1)
  await expect(menu(page).getByRole('combobox')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)

  // A slow click must not hand the focus back to the control on mouseup
  await control.click({ delay: 150 })
  await expect(menu(page)).toHaveCount(1)
  await expect(menu(page).getByRole('combobox')).toBeFocused()
  await expect(page.getByTestId('search-value')).toHaveText('undefined')
})

test('a click outside and Tab out of the search close the menu without changing the value', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('search-selector')
  const control = field.locator('[data-slot="control"]')
  const value = page.getByTestId('search-value')

  await control.click()
  await option(page, 'Gamma').click()
  await expect(value).toHaveText(JSON.stringify({ id: 3, label: 'Gamma' }))

  await control.click()
  await expect(menu(page)).toHaveCount(1)
  await page.getByTestId('selector-heading').click()
  await expect(menu(page)).toHaveCount(0)
  await expect(value).toHaveText(JSON.stringify({ id: 3, label: 'Gamma' }))

  await control.click()
  const input = menu(page).getByRole('combobox')
  await expect(input).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(menu(page)).toHaveCount(0)
  // Focus moves on past the Selector, as from any other field
  await expect(page.getByTestId('after-search')).toBeFocused()
  await expect(value).toHaveText(JSON.stringify({ id: 3, label: 'Gamma' }))
  await expect(control).toContainText('Gamma')
})

test('a click on the control of an open menu closes it without changing the value', async ({ page }) => {
  await open(page)
  const control = page.getByTestId('search-selector').locator('[data-slot="control"]')
  await control.click()
  await expect(menu(page).getByRole('combobox')).toBeFocused()

  await control.click()
  await expect(menu(page)).toHaveCount(0)
  await expect(page.getByTestId('search-value')).toHaveText('undefined')
  await expect(control).toBeFocused()
})

test('disabled and readonly Selectors never open and show their value without controls', async ({ page }) => {
  await open(page)
  // The same gestures open the editable twin, so the locked ones staying closed is meaningful
  const twin = page.getByTestId('editable-selector')
  await expect(twin.locator('.dropdown-icon')).toHaveCount(1)
  await twin.locator('[data-slot="control"]').click()
  await expect(menu(page)).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)

  for (const testId of ['disabled-selector', 'readonly-selector']) {
    const field = page.getByTestId(testId)
    const control = field.locator('[data-slot="control"]')
    await expect(control).toContainText('Beta')
    await expect(field.locator('.dropdown-icon')).toHaveCount(0)
    await expect(field.locator('.selector-append .btn')).toHaveCount(0)

    await control.click({ force: true })
    await control.focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('Enter')
    // Opening is synchronous for the twin; give the locked field the same frames before the negative check
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await expect(menu(page)).toHaveCount(0)
    await expect(control).toContainText('Beta')
  }
})

test('locked Selectors render their value without controls on the server', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { javaScriptEnabled: false, baseURL })
  try {
    const page = await context.newPage()
    await page.goto(PAGE)
    await expect(page.getByTestId('release-selector')).toHaveAttribute('data-ready', 'false')
    for (const testId of ['disabled-selector', 'readonly-selector']) {
      const field = page.getByTestId(testId)
      await expect(field.locator('[data-slot="control"]')).toContainText('Beta')
      await expect(field.locator('.dropdown-icon')).toHaveCount(0)
      await expect(field.locator('.selector-append .btn')).toHaveCount(0)
    }
    const twin = page.getByTestId('editable-selector')
    await expect(twin.locator('[data-slot="control"]')).toContainText('Beta')
    await expect(twin.locator('.dropdown-icon')).toHaveCount(1)
    await expect(twin.locator('.selector-append .btn')).toHaveCount(1)
    await expect(page.locator('.selector-menu')).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('async options load when the menu opens, refetch once per debounced search and ignore stale responses', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('async-selector')
  const requests = async () => JSON.parse(await page.getByTestId('async-requests').textContent())
  const rows = menu(page).locator('.list-row-item')
  await expect(page.getByTestId('async-requests')).toHaveText('[]')

  await field.locator('[data-slot="control"]').click()
  await expect(menu(page).locator('.list-loading')).toBeVisible()
  await expect.poll(requests).toEqual([{ id: 1, search: '' }])
  await menu(page).getByTestId('resolve-newest').click()
  await expect(rows).toHaveText([/row 1 of request 1/, /row 2 of request 1/, /row 3 of request 1/])
  await expect(menu(page).locator('.list-loading')).toHaveCount(0)

  // Two keystrokes inside the debounce make a single request with the whole term
  const input = menu(page).getByRole('combobox')
  await input.pressSequentially('al')
  await expect.poll(requests).toEqual([{ id: 1, search: '' }, { id: 2, search: 'al' }])

  // A newer search supersedes the pending one: resolve the newer first, then the stale one
  await input.press('d')
  await expect.poll(requests).toEqual([{ id: 1, search: '' }, { id: 2, search: 'al' }, { id: 3, search: 'ald' }])
  await menu(page).getByTestId('resolve-newest').click()
  await expect(rows).toHaveText([/ald row 1 of request 3/, /ald row 2 of request 3/, /ald row 3 of request 3/])
  await menu(page).getByTestId('resolve-oldest').click()
  await expect(page.getByTestId('async-pending')).toHaveText('0')
  // Let the stale resolution run through the List before the check
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await expect(rows).toHaveText([/ald row 1 of request 3/, /ald row 2 of request 3/, /ald row 3 of request 3/])
  await expect(menu(page)).not.toContainText('of request 2')

  await option(page, 'ald row 2 of request 3').click()
  await expect(page.getByTestId('async-value')).toHaveText('3-2')
  await expect(menu(page)).toHaveCount(0)
  await expect(field.locator('[data-slot="control"]')).toContainText('ald row 2 of request 3')
})
