import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-list-and-selector-list'

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('release-list')).toHaveAttribute('data-ready', 'true')
}

function row(scope, label) {
  return scope.locator('.list-row-item').filter({ has: scope.page().getByText(label, { exact: true }) })
}

function background(locator) {
  return locator.evaluate(element => getComputedStyle(element).backgroundColor)
}

// The keyboard moves only while focus is inside the List, so it starts from the search input
async function focusSearch(scope) {
  await scope.locator('input').first().focus()
}

test('a click selects a single List row with its emits, and a second click unselects it', async ({ page }) => {
  await open(page)
  const list = page.getByTestId('list-single')
  const one = row(list, 'One item')
  await expect(one).toHaveAttribute('data-selected', 'false')

  await one.click()
  await expect(page.getByTestId('single-value')).toHaveText('1')
  await expect(one).toHaveAttribute('data-selected', 'true')
  await expect(one).toHaveAttribute('aria-selected', 'true')
  await expect(row(list, 'Two item')).toHaveAttribute('data-selected', 'false')
  await expect(page.getByTestId('single-counts'))
    .toHaveText(JSON.stringify({ select: 1, unselect: 0, click: 1, update: 1 }))

  await row(list, 'Three item').click()
  await expect(page.getByTestId('single-value')).toHaveText('3')
  await expect(one).toHaveAttribute('data-selected', 'false')

  await row(list, 'Three item').click()
  await expect(page.getByTestId('single-value')).toHaveText('undefined')
  await expect(row(list, 'Three item')).toHaveAttribute('data-selected', 'false')
  await expect(page.getByTestId('single-counts'))
    .toHaveText(JSON.stringify({ select: 2, unselect: 1, click: 3, update: 3 }))
})

test('a preselected List row renders as selected on the server and after hydration', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { javaScriptEnabled: false, baseURL })
  try {
    const ssrPage = await context.newPage()
    await ssrPage.goto(PAGE)
    await expect(ssrPage.getByTestId('release-list')).toHaveAttribute('data-ready', 'false')
    const list = ssrPage.getByTestId('list-preset')
    await expect(list.locator('.list-row-item')).toHaveText([/One item/, /Two item/, /Three item/])
    await expect(row(list, 'Two item')).toHaveAttribute('data-selected', 'true')
    await expect(row(list, 'One item')).toHaveAttribute('data-selected', 'false')
  } finally {
    await context.close()
  }

  await open(page)
  const list = page.getByTestId('list-preset')
  await expect(row(list, 'Two item')).toHaveAttribute('data-selected', 'true')
  await row(list, 'One item').click()
  await expect(page.getByTestId('preset-value')).toHaveText('1')
  await expect(row(list, 'Two item')).toHaveAttribute('data-selected', 'false')
})

test('checkbox multi selection toggles keys, mirrors them in the checkboxes and drops the row highlight', async ({ page }) => {
  await open(page)
  const list = page.getByTestId('list-checkbox')
  // The row is the option (aria-selected); its Checkbox only shows the state, hidden from assistive technology
  const checked = list.locator('[data-slot="checkbox"][data-state="checked"]')
  await expect(list.locator('[data-slot="checkbox"]')).toHaveCount(3)
  await expect(checked).toHaveCount(0)

  await row(list, 'One item').click()
  await row(list, 'Three item').click()
  await expect(page.getByTestId('checkbox-value')).toHaveText('[1,3]')
  await expect(checked).toHaveCount(2)
  await expect(row(list, 'One item')).toHaveAttribute('aria-selected', 'true')
  await expect(row(list, 'Two item')).toHaveAttribute('aria-selected', 'false')
  await expect(row(list, 'Three item')).toHaveAttribute('aria-selected', 'true')

  await row(list, 'One item').click()
  await expect(page.getByTestId('checkbox-value')).toHaveText('[3]')
  await expect(checked).toHaveCount(1)
  await expect(row(list, 'One item')).toHaveAttribute('aria-selected', 'false')

  // A selected checkbox row keeps the plain background; a selected row without checkboxes is highlighted
  // The preset List focuses its selected row on mount; passing the pointer over it clears that focus
  const highlightedRow = row(page.getByTestId('list-preset'), 'Two item')
  await highlightedRow.hover()
  await page.mouse.move(0, 0)
  await expect(highlightedRow).not.toHaveAttribute('data-highlighted')
  const selectedCheckboxRow = row(list, 'Three item')
  const unselectedCheckboxRow = row(list, 'Two item')
  await expect(selectedCheckboxRow).toHaveAttribute('data-checkbox')
  await expect(highlightedRow).toHaveAttribute('data-selected', 'true')
  expect(await background(selectedCheckboxRow)).toBe(await background(unselectedCheckboxRow))
  expect(await background(highlightedRow)).not.toBe(await background(selectedCheckboxRow))
})

test('arrow and page keys wrap around a long List, scroll the focused row into view and follow the pointer', async ({ page }) => {
  await open(page)
  const list = page.getByTestId('list-keyboard')
  const focused = list.locator('.list-row-item[data-highlighted]')
  const isInView = () => focused.evaluate(element => {
    const box = element.getBoundingClientRect()
    const viewport = element.closest('.list-content').getBoundingClientRect()

    return box.top >= viewport.top - 1 && box.bottom <= viewport.bottom + 1
  })
  await page.mouse.move(0, 0)
  await focusSearch(list)
  await expect(focused).toHaveCount(0)

  // Up from the top wraps to the last row
  await page.keyboard.press('ArrowUp')
  await expect(focused).toHaveText(/^\s*Item 40(?!\d)/)
  await expect.poll(isInView).toBe(true)
  await page.keyboard.press('PageUp')
  await expect(focused).toHaveText(/^\s*Item 35(?!\d)/)
  await expect.poll(isInView).toBe(true)
  await page.keyboard.press('PageDown')
  await expect(focused).toHaveText(/^\s*Item 40(?!\d)/)

  // Down from the last row wraps to the first one
  await page.keyboard.press('ArrowDown')
  await expect(focused).toHaveText(/^\s*Item 1(?!\d)/)
  await expect.poll(isInView).toBe(true)
  await page.keyboard.press('ArrowDown')
  await expect(focused).toHaveText(/^\s*Item 2(?!\d)/)

  // A plain move below the fold scrolls the List down to the focused row (the wraps above scroll to an end)
  await page.keyboard.press('PageDown')
  await expect(focused).toHaveText(/^\s*Item 7(?!\d)/)
  await expect.poll(isInView).toBe(true)
  expect(await list.locator('.list-content').evaluate(element => element.scrollTop)).toBeGreaterThan(0)

  // The pointer takes over the focus, and leaving the List clears it
  // Hover ignores the 50 ms after a key press, so a first hover may be dropped; the second one lands
  // Both rows are next to the focused one, so hovering them does not scroll the List under the pointer
  await row(list, 'Item 5').hover()
  await row(list, 'Item 6').hover()
  await expect(focused).toHaveText(/^\s*Item 6(?!\d)/)
  await page.mouse.move(0, 0)
  await expect(focused).toHaveCount(0)
})

test('the keyboard passes over group headers in both directions', async ({ page }) => {
  await open(page)
  const list = page.getByTestId('list-groups')
  const focused = list.locator('.list-row-item[data-highlighted]')
  await expect(list.locator('.list-row-group')).toHaveText([/Team A/, /Team B/])
  await page.mouse.move(0, 0)
  await focusSearch(list)

  const steps = [
    ['ArrowDown', 'Anna'],
    ['ArrowDown', 'Adam'],
    // From the last row of Team A over the Team B header to its first row
    ['ArrowDown', 'Bara'],
    ['ArrowDown', 'Boris'],
    ['ArrowDown', 'Anna'],
    // Up from the first row passes over the Team A header and wraps to the end
    ['ArrowUp', 'Boris'],
    ['ArrowUp', 'Bara'],
    ['ArrowUp', 'Adam'],
  ]
  for (const [key, label] of steps) {
    await page.keyboard.press(key)
    await expect(focused).toHaveCount(1)
    await expect(focused).toHaveText(new RegExp(label))
  }
})

test('loadData shows the loader, fetches pages on scroll until exhausted and refetches on search', async ({ page }) => {
  await open(page)
  const list = page.getByTestId('list-load')
  const calls = async () => JSON.parse(await page.getByTestId('load-calls').textContent())
  const count = page.getByTestId('load-count')
  const fetches = page.getByTestId('load-fetches')
  const content = list.locator('.list-content')
  const scrollToEnd = () => content.evaluate(element => element.scrollTo({ top: element.scrollHeight }))
  // The List checks the visible end in a frame after each scroll; resolve two frames after the scroll event
  const scrollAndSettle = fromEnd => content.evaluate((element, offset) => new Promise(resolve => {
    element.addEventListener('scroll', () => requestAnimationFrame(() => requestAnimationFrame(resolve)), { once: true })
    element.scrollTo({ top: element.scrollHeight - element.clientHeight - offset })
  }), fromEnd)

  await expect(list.locator('.list-loading')).toBeVisible()
  await expect.poll(calls).toEqual([{ search: '', offset: 0 }])
  await expect(fetches).toHaveText('0')
  await page.getByTestId('release-first-page').click()
  await expect(count).toHaveText('50')
  await expect(fetches).toHaveText('1')
  await expect(list.locator('.list-loading')).toHaveCount(0)
  await expect(row(list, 'Row 1')).toBeVisible()

  await scrollToEnd()
  await expect(count).toHaveText('100')
  await expect(fetches).toHaveText('2')
  // The next page renders after the count updates; scrolling before it grows the content would not move
  await expect.poll(() => content.evaluate(element => element.scrollHeight - element.scrollTop - element.clientHeight)).toBeGreaterThan(1)
  await scrollToEnd()
  await expect(count).toHaveText('120')
  await expect(fetches).toHaveText('3')
  await expect.poll(calls).toEqual([
    { search: '', offset: 0 },
    { search: '', offset: 50 },
    { search: '', offset: 100 },
  ])

  // Exhausted: scrolling away from the very end and back asks for nothing more
  await scrollToEnd()
  await expect(row(list, 'Row 120')).toBeVisible()
  await scrollAndSettle(100)
  await scrollAndSettle(0)
  expect((await calls()).length).toBe(3)
  await expect(fetches).toHaveText('3')
  await expect(count).toHaveText('120')

  // Searching starts over from the first page of the matching rows
  await list.locator('input').first().fill('Row 11')
  await expect(count).toHaveText('11')
  await expect(fetches).toHaveText('4')
  // The whole call log: a late fetch past the end, or a search page fetched from an offset, shows up here
  expect(await calls()).toEqual([
    { search: '', offset: 0 },
    { search: '', offset: 50 },
    { search: '', offset: 100 },
    { search: 'Row 11', offset: 0 },
  ])
  await expect(row(list, 'Row 11')).toBeVisible()
  await expect(row(list, 'Row 119')).toBeVisible()
  await expect(row(list, 'Row 12')).toHaveCount(0)
  const ids = await list.locator('.list-row-item').evaluateAll(rows => rows.map(element => element.dataset.id))
  expect(new Set(ids).size).toBe(ids.length)
})

test('swapping itemKey and itemLabel re-keys, re-sorts and re-searches the rows without touching the parent config', async ({ page }) => {
  await page.goto(`${PAGE}?keys=swap`)
  await expect(page.getByTestId('release-list-keys')).toHaveAttribute('data-ready', 'true')
  const list = page.getByTestId('list-keys')
  const rows = list.locator('.list-row-item')
  const search = list.locator('input').first()
  await expect(rows).toHaveText([/Old/, /Zzz/])
  await row(list, 'Old').click()
  await expect(page.getByTestId('keys-selection')).toHaveText('1')

  await page.getByTestId('swap-keys').click()
  await expect(rows).toHaveText([/Alpha/, /Zulu/])
  // With emitKey the selection now carries the code, not the id
  await row(list, 'Zulu').click()
  await expect(page.getByTestId('keys-selection')).toHaveText('2')
  await expect(row(list, 'Zulu')).toHaveAttribute('data-selected', 'true')
  await expect(row(list, 'Alpha')).toHaveAttribute('data-selected', 'false')

  await search.fill('Zul')
  await expect(rows).toHaveText([/Zulu/])
  await search.fill('Old')
  await expect(rows).toHaveCount(0)
})
