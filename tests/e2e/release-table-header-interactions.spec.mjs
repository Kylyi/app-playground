import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-table-header-interactions'
const ROWS = [
  { id: 1, name: 'Alpha', city: 'Praha', qty: 4 },
  { id: 2, name: 'Bravo', city: 'Brno', qty: 9 },
  { id: 3, name: 'Charlie', city: 'Plzeň', qty: 2 },
  { id: 4, name: 'Delta', city: 'Praha', qty: 7 },
  { id: 5, name: 'Echo', city: 'Ostrava', qty: 5 },
  { id: 6, name: 'Foxtrot', city: 'Brno', qty: 1 },
]

/** Matches a whole class name: utility classes such as `[&.is-selected]:…` contain the same words. */
function cls(name) {
  return new RegExp(`(?:^|\\s)${name}(?:\\s|$)`)
}

async function open(page, query = '') {
  await page.goto(`${PAGE}${query}`)
  const fixture = page.getByTestId('release-table-interactions')
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expect(fixture.getByTestId('fetch-count')).not.toHaveText('0')
  await expect(page.locator('.table-loading')).toHaveCount(0)

  return fixture
}

function lastPayload(fixture) {
  return fixture.getByTestId('last-payload').evaluate(el => JSON.parse(el.textContent))
}

function selection(fixture) {
  return fixture.getByTestId('selection').evaluate(el => JSON.parse(el.textContent))
}

function optionsBtn(fixture, label) {
  return fixture.getByRole('button', { name: `Možnosti sloupce ${label}`, exact: true })
}

function filterBtn(fixture, field) {
  return fixture.locator(`.th[data-column="${field}"] .filter-btn`)
}

function columnMenu(page) {
  return page.locator('.menu').filter({ has: page.locator('.sorting') })
}

function renderedNames(fixture) {
  return fixture.locator('.tr[data-view="row"] .td[data-field="name"]').allTextContents()
}

async function closeMenu(page, button) {
  await page.keyboard.press('Escape')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
}

// SECTION Sorting

test('column menu sorting replaces the sort, reaches loadData and marks the header', async ({ page }) => {
  const fixture = await open(page)
  const name = optionsBtn(fixture, 'Name')
  const qty = optionsBtn(fixture, 'Qty')

  await name.click()
  await columnMenu(page).locator('[data-cy="sort-asc"]').click()
  await expect.poll(async () => (await lastPayload(fixture)).orderBy)
    .toEqual([{ field: 'name', direction: 'asc', sortOrder: 1 }])
  await expect(name).toHaveAttribute('data-sorted')
  await expect(name.locator('[data-cy="sort-outline"] .icon')).toHaveClass(cls('i-lucide:arrow-up'))
  await expect(columnMenu(page).locator('[data-cy="sort-asc"]')).toHaveAttribute('aria-pressed', 'true')
  await closeMenu(page, name)

  // A plain click on another column replaces the sort instead of joining it
  await qty.click()
  await columnMenu(page).locator('[data-cy="sort-desc"]').click()
  await expect.poll(async () => (await lastPayload(fixture)).orderBy)
    .toEqual([{ field: 'qty', direction: 'desc', sortOrder: 1 }])
  await expect(qty).toHaveAttribute('data-sorted')
  await expect(qty.locator('[data-cy="sort-outline"] .icon')).toHaveClass(cls('i-lucide:arrow-down'))
  await expect(name).not.toHaveAttribute('data-sorted')
  await expect(name.locator('[data-cy="sort-outline"]')).toHaveCount(0)
  // The single sort shows no order number
  await expect(qty.locator('.filter-btn__sort-order')).toHaveCount(0)
  await expect.poll(() => renderedNames(fixture)).toEqual(['Bravo', 'Delta', 'Echo', 'Alpha', 'Charlie', 'Foxtrot'])

  await columnMenu(page).getByRole('button', { name: 'Zrušit řazení' }).click()
  await expect.poll(async () => (await lastPayload(fixture)).orderBy).toEqual([])
  await expect(qty).not.toHaveAttribute('data-sorted')
  await expect(qty.locator('[data-cy="sort-outline"]')).toHaveCount(0)
  await expect.poll(() => renderedNames(fixture)).toEqual(ROWS.map(row => row.name))
})

test('shift-click joins the multi-sort and numbers the sorted columns', async ({ page }) => {
  const fixture = await open(page)
  const name = optionsBtn(fixture, 'Name')
  const qty = optionsBtn(fixture, 'Qty')

  await name.click({ modifiers: ['Shift'] })
  await qty.click({ modifiers: ['Shift'] })
  await qty.click({ modifiers: ['Shift'] })
  await expect.poll(async () => (await lastPayload(fixture)).orderBy).toEqual([
    { field: 'name', direction: 'asc', sortOrder: 1 },
    { field: 'qty', direction: 'desc', sortOrder: 2 },
  ])
  await expect(name.locator('.filter-btn__sort-order')).toHaveText('1')
  await expect(qty.locator('.filter-btn__sort-order')).toHaveText('2')
  // Shift-click never opens the menu
  await expect(name).toHaveAttribute('aria-expanded', 'false')

  // The third shift-click clears the column and closes the order gap
  await name.click({ modifiers: ['Shift'] })
  await name.click({ modifiers: ['Shift'] })
  await expect.poll(async () => (await lastPayload(fixture)).orderBy)
    .toEqual([{ field: 'qty', direction: 'desc', sortOrder: 1 }])
  await expect(name).not.toHaveAttribute('data-sorted')
})

// !SECTION

// SECTION Filtering

test('column menu filter applies after typing, survives reopening and prunes empty filters', async ({ page }) => {
  const fixture = await open(page)
  const name = optionsBtn(fixture, 'Name')
  const menu = page.locator('.filtering')
  const values = menu.locator('.qb-item__content-value input')

  await name.click()
  // Opening the menu adds one filter with its value focused
  await expect(values).toHaveCount(1)
  await expect(values.first()).toBeFocused()
  await page.keyboard.type('Ch')
  await expect.poll(async () => (await lastPayload(fixture)).columnFilters)
    .toEqual([{ field: 'name', comparator: 'stw', value: 'Ch' }])
  await expect(name).toHaveAttribute('data-filtered')
  await expect.poll(() => renderedNames(fixture)).toEqual(['Charlie'])

  await closeMenu(page, name)
  await name.click()
  await expect(values).toHaveCount(1)
  await expect(values.first()).toHaveValue('Ch')
  await expect(values.first()).toBeFocused()

  // A second filter left empty is removed when the menu closes, also when its value was typed and
  // cleared just before (the cleared value reaches the filter after the menu closed)
  await menu.getByRole('button', { name: /Přidat/i }).click()
  await expect(values).toHaveCount(2)
  await expect(values.last()).toBeFocused()
  await page.keyboard.type('xy')
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Backspace')
  await expect(values.last()).toHaveValue('')
  await closeMenu(page, name)
  await name.click()
  await expect(values).toHaveCount(1)
  await expect(values.first()).toHaveValue('Ch')
  await expect.poll(async () => (await lastPayload(fixture)).columnFilters)
    .toEqual([{ field: 'name', comparator: 'stw', value: 'Ch' }])

  // Clearing the filter removes it from the payload and the header
  await menu.getByRole('button', { name: 'Zrušit filtr' }).click()
  await expect.poll(async () => (await lastPayload(fixture)).columnFilters).toEqual([])
  await closeMenu(page, name)
  await expect(name).not.toHaveAttribute('data-filtered')
  await expect.poll(() => renderedNames(fixture)).toEqual(ROWS.map(row => row.name))

  // An added filter takes the focus and keeps it while its value is typed
  await name.click()
  await expect(values).toHaveCount(1)
  await menu.getByRole('button', { name: /Přidat/i }).click()
  await expect(values).toHaveCount(2)
  await expect(values.last()).toBeFocused()
  await page.keyboard.type('Br')
  await expect(values.last()).toHaveValue('Br')
  await expect(values.last()).toBeFocused()
})

// !SECTION

test('top search, filter chips and remove-filters change what loadData receives', async ({ page }) => {
  const fixture = await open(page, '?controls=true')
  const name = optionsBtn(fixture, 'Name')

  const search = fixture.locator('input[name="_search"]')
  await search.fill('Ech')
  await expect.poll(async () => (await lastPayload(fixture)).search).toBe('Ech')
  await search.fill('')
  await expect.poll(async () => (await lastPayload(fixture)).search).toBe('')

  // A column filter shows as a chip with the column, comparator and value
  await name.click()
  await page.locator('.filtering .qb-item__content-value input').fill('Ch')
  await closeMenu(page, name)
  const chip = fixture.locator('.table-filter-chip')
  await expect(chip).toHaveCount(1)
  await expect(chip.locator('.table-filter-chip__label')).toHaveText('Name')
  await expect(chip.locator('.table-filter-chip__value')).toHaveText('Ch')
  await expect(chip.locator('.table-filter-chip__comparator')).not.toBeEmpty()
  await expect.poll(() => renderedNames(fixture)).toEqual(['Charlie'])

  // Removing the chip removes the filter
  await expect(chip.locator('.table-filter-chip__remove')).toHaveAccessibleName('Odebrat')
  await chip.locator('.table-filter-chip__remove').click()
  await expect.poll(async () => (await lastPayload(fixture)).columnFilters).toEqual([])
  await expect(chip).toHaveCount(0)
  await expect(name).not.toHaveAttribute('data-filtered')
  await expect.poll(() => renderedNames(fixture)).toEqual(ROWS.map(row => row.name))

  // A filter without matches shows the custom empty slot; remove-all brings the rows back
  const remove = fixture.locator('[data-cy="remove-filters"]')
  await expect(remove).toHaveCount(0)
  await name.click()
  await page.locator('.filtering .qb-item__content-value input').fill('Zulu')
  await closeMenu(page, name)
  await expect(fixture.getByTestId('custom-empty')).toHaveText('No rows match the filters')
  await expect(fixture.locator('.table-empty')).toHaveCount(0)
  await remove.click()
  await page.locator('[data-cy="remove-all-filters"]').click()
  await expect.poll(async () => (await lastPayload(fixture)).columnFilters).toEqual([])
  await expect(fixture.getByTestId('custom-empty')).toHaveCount(0)
  await expect.poll(() => renderedNames(fixture)).toEqual(ROWS.map(row => row.name))
  await expect(remove).toHaveCount(0)
  await expect(chip).toHaveCount(0)
})

// SECTION Selection

function rowCheckbox(fixture, id) {
  return fixture.locator(`.td[data-key="${id}"][data-field="_selectable"] [role="checkbox"]`)
}

function rowEl(fixture, id) {
  return fixture.locator(`.tr[data-view="row"]:has(> .td[data-key="${id}"])`)
}

test('multi selection adds and removes rows in v-model:selection and marks them', async ({ page }) => {
  const fixture = await open(page, '?selection=multi')
  await rowCheckbox(fixture, 1).click()
  await rowCheckbox(fixture, 3).click()
  await expect.poll(() => selection(fixture)).toEqual([ROWS[0], ROWS[2]])
  await expect(rowEl(fixture, 1)).toHaveAttribute('data-selected')
  await expect(rowEl(fixture, 3)).toHaveAttribute('data-selected')
  await expect(rowEl(fixture, 2)).not.toHaveAttribute('data-selected')

  await rowCheckbox(fixture, 1).click()
  await expect.poll(() => selection(fixture)).toEqual([ROWS[2]])
  await expect(rowEl(fixture, 1)).not.toHaveAttribute('data-selected')
  await expect(rowEl(fixture, 3)).toHaveAttribute('data-selected')
})

test('single selection replaces the selected row with an object', async ({ page }) => {
  const fixture = await open(page, '?selection=single')
  await rowCheckbox(fixture, 1).click()
  await expect.poll(() => selection(fixture)).toEqual(ROWS[0])
  await rowCheckbox(fixture, 2).click()
  await expect.poll(() => selection(fixture)).toEqual(ROWS[1])
  await expect(rowEl(fixture, 2)).toHaveAttribute('data-selected')
  await expect(rowEl(fixture, 1)).not.toHaveAttribute('data-selected')
  await rowCheckbox(fixture, 2).click()
  await expect.poll(() => selection(fixture)).toBeNull()
  await expect(fixture.locator('.tr[data-selected]')).toHaveCount(0)
})

test('emitKey selection holds keys and the header checkbox follows the model', async ({ page }) => {
  const fixture = await open(page, '?selection=multi&emitKey=true')
  const header = fixture.locator('.th[data-column="_selectable"] [role="checkbox"]')
  await rowCheckbox(fixture, 1).click()
  await rowCheckbox(fixture, 3).click()
  await expect.poll(() => selection(fixture)).toEqual([1, 3])
  await expect(rowCheckbox(fixture, 1)).toHaveAttribute('aria-checked', 'true')
  await expect(rowCheckbox(fixture, 2)).toHaveAttribute('aria-checked', 'false')
  await expect(header).toHaveAttribute('aria-checked', 'mixed')

  await header.click()
  await expect.poll(() => selection(fixture)).toEqual(ROWS.map(row => row.id))
  await expect(fixture.locator('.tr[data-selected]')).toHaveCount(ROWS.length)
  await expect(header).toHaveAttribute('aria-checked', 'true')

  await header.click()
  await expect.poll(() => selection(fixture)).toEqual([])
  await expect(fixture.locator('.tr[data-selected]')).toHaveCount(0)
  await expect(header).toHaveAttribute('aria-checked', 'false')
})

test('server HTML renders the selection column before hydration', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(`${PAGE}?selection=multi`)
    await expect(page.locator('.th[data-column="_selectable"] [role="checkbox"]')).toHaveCount(1)
    await expect(page.locator('.th[data-column="name"]')).toHaveCount(1)
  } finally {
    await context.close()
  }
})

// !SECTION

// SECTION URL and saved state

function headerFields(fixture) {
  return fixture.locator('.th[data-column]').evaluateAll(els => els.map(el => el.dataset.column))
}

// City starts with "Pra" (the default comparator) and qty greater than 5 (a changed comparator)
const FILTERS_PARAM = '[city].[stw].[Pra],[qty].[gt].[5]'
const RESTORED_FILTERS = [
  { field: 'city', comparator: 'stw', value: 'Pra' },
  { field: 'qty', comparator: 'gt', value: 5 },
]

function tableQuery(page) {
  const params = new URL(page.url()).searchParams

  return { order: params.get('order'), filters: params.get('filters'), select: params.get('select'), url: params.get('url') }
}

async function expectRestoredSortAndFilter(fixture) {
  await expect(filterBtn(fixture, 'name')).toHaveAttribute('data-sorted')
  await expect(filterBtn(fixture, 'name').locator('[data-cy="sort-outline"] .icon')).toHaveClass(cls('i-lucide:arrow-down'))
  await expect(filterBtn(fixture, 'city')).toHaveAttribute('data-filtered')
  await expect(filterBtn(fixture, 'qty')).toHaveAttribute('data-filtered')
  await expect.poll(() => lastPayload(fixture)).toEqual({
    search: '',
    orderBy: [{ field: 'name', direction: 'desc', sortOrder: 1 }],
    columnFilters: RESTORED_FILTERS,
  })
  await expect.poll(() => renderedNames(fixture)).toEqual(['Delta'])
}

async function sortAndFilterThroughMenus(page, fixture) {
  const name = optionsBtn(fixture, 'Name')
  const city = optionsBtn(fixture, 'City')

  await name.click()
  await columnMenu(page).locator('[data-cy="sort-desc"]').click()
  await closeMenu(page, name)
  await city.click()
  await page.locator('.filtering .qb-item__content-value input').fill('Pra')
  await expect(city).toHaveAttribute('data-filtered')
  await closeMenu(page, city)

  // A comparator changed after the value must apply on its own, not only in the selector
  // (the filter item listens to an undeclared `update:model-value` that falls through)
  const qty = optionsBtn(fixture, 'Qty')
  await qty.click()
  await page.locator('.filtering .qb-item__content-value input').fill('5')
  await expect.poll(async () => (await lastPayload(fixture)).columnFilters)
    .toEqual([RESTORED_FILTERS[0], { field: 'qty', comparator: 'eq', value: 5 }])
  await page.locator('.filtering [data-cy="comparator"] [data-slot="control"]').click()
  await page.locator('.selector-menu:visible').getByText('Větší než', { exact: true }).click()
  await expect(qty).toHaveAttribute('data-filtered')
  await expect.poll(async () => (await lastPayload(fixture)).columnFilters).toEqual(RESTORED_FILTERS)
  await closeMenu(page, qty)
  await expect.poll(() => tableQuery(page)).toMatchObject({
    order: '(name.desc)',
    filters: FILTERS_PARAM,
    // The page's own params stay in the URL
    url: 'true',
  })
}

async function hideCityAndMoveQtyFirst(page, fixture) {
  await fixture.locator('[data-cy="columns-button"]').click()
  const dialog = page.locator('.dialog').filter({ hasText: 'Upravit sloupce' })
  const right = dialog.locator('.columns__right')
  await right.locator('.list-item, [data-id]').filter({ hasText: 'City' }).locator('[data-cy="trash-icon"]').click()
  await right.locator('.list-item, [data-id]').filter({ hasText: 'Qty' }).locator('[data-cy="arrow-pin-to-top"]').click()
  await dialog.getByRole('button', { name: 'Použít', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => headerFields(fixture)).toEqual(['qty', 'id', 'name'])
}

test('the default URL config round-trips sort and filters and the server renders them', async ({ page, browser, baseURL }) => {
  const fixture = await open(page, '?url=true')
  await sortAndFilterThroughMenus(page, fixture)
  const sharedUrl = page.url()

  await page.reload()
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expectRestoredSortAndFilter(fixture)

  // A shared link restores them in a fresh browser, before any JavaScript runs
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const server = await context.newPage()
    await server.goto(sharedUrl)
    await expect(server.locator('.th[data-column="name"] [data-cy="sort-outline"] .icon')).toHaveClass(cls('i-lucide:arrow-down'))
    await expect(server.locator('.th[data-column="name"] .filter-btn')).toHaveAttribute('data-sorted')
    await expect(server.locator('.th[data-column="city"] .filter-btn')).toHaveAttribute('data-filtered')
    await expect(server.locator('.th[data-column="qty"] .filter-btn')).toHaveAttribute('data-filtered')
    await expect(server.locator('.th[data-column="qty"] .filter-btn')).not.toHaveAttribute('data-sorted')
  } finally {
    await context.close()
  }

  const fresh = await createObservedContext(browser, { baseURL })
  try {
    const other = await fresh.newPage()
    await other.goto(sharedUrl)
    const otherFixture = other.getByTestId('release-table-interactions')
    await expect(otherFixture).toHaveAttribute('data-ready', 'true')
    await expectRestoredSortAndFilter(otherFixture)
  } finally {
    await fresh.close()
  }
})

test('the default URL config round-trips hidden and reordered columns', async ({ page, browser, baseURL }) => {
  const fixture = await open(page, '?url=true')
  await hideCityAndMoveQtyFirst(page, fixture)
  await expect.poll(() => tableQuery(page).select).toBe('qty,id,name')
  const sharedUrl = page.url()

  await page.reload()
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expect(fixture.getByTestId('fetch-count')).not.toHaveText('0')
  await expect.poll(() => headerFields(fixture)).toEqual(['qty', 'id', 'name'])
  await expect(fixture.locator('.td[data-field="city"]')).toHaveCount(0)

  // The URL alone carries the columns: a fresh browser has no saved state
  for (const javaScriptEnabled of [false, true]) {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled })
    try {
      const other = await context.newPage()
      await other.goto(sharedUrl)
      const otherFixture = other.getByTestId('release-table-interactions')
      if (javaScriptEnabled) {
        await expect(otherFixture).toHaveAttribute('data-ready', 'true')
        await expect(otherFixture.getByTestId('fetch-count')).not.toHaveText('0')
        await expect(otherFixture.locator('.td[data-field="qty"]')).not.toHaveCount(0)
      }
      await expect.poll(() => headerFields(otherFixture), { message: `JavaScript ${javaScriptEnabled}` })
        .toEqual(['qty', 'id', 'name'])
      await expect(otherFixture.locator('.td[data-field="city"]')).toHaveCount(0)
    } finally {
      await context.close()
    }
  }
})

// The menus that build this state are covered by the round-trip test above
async function openSortedAndFiltered(page) {
  const query = new URLSearchParams({ url: 'true', order: '(name.desc)', filters: FILTERS_PARAM })
  const fixture = await open(page, `?${query}`)
  await expectRestoredSortAndFilter(fixture)

  return fixture
}

// Hidden City has no position, so it sorts after the visible columns: its filter comes after qty's
const HIDDEN_CITY_FILTERS = [RESTORED_FILTERS[1], RESTORED_FILTERS[0]]
const HIDDEN_CITY_FILTERS_PARAM = '[qty].[gt].[5],[city].[stw].[Pra]'

test('saved state alone restores sort, filters and columns when the URL has no table params', async ({ page }) => {
  const fixture = await openSortedAndFiltered(page)
  await hideCityAndMoveQtyFirst(page, fixture)
  await expect.poll(() => lastPayload(fixture)).toMatchObject({ columnFilters: HIDDEN_CITY_FILTERS })

  // The URL restore keeps the hidden column last, in the same order as the session
  await page.reload()
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expect.poll(() => lastPayload(fixture)).toMatchObject({ columnFilters: HIDDEN_CITY_FILTERS })
  await expect.poll(() => tableQuery(page)).toMatchObject({ filters: HIDDEN_CITY_FILTERS_PARAM })

  // So does the saved state alone
  await page.goto(`${PAGE}?url=true`)
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expect(filterBtn(fixture, 'name')).toHaveAttribute('data-sorted')
  await expect.poll(() => lastPayload(fixture)).toEqual({
    search: '',
    orderBy: [{ field: 'name', direction: 'desc', sortOrder: 1 }],
    columnFilters: HIDDEN_CITY_FILTERS,
  })
  await expect.poll(() => headerFields(fixture)).toEqual(['qty', 'id', 'name'])
  await expect.poll(() => tableQuery(page)).toMatchObject({ order: '(name.desc)', filters: HIDDEN_CITY_FILTERS_PARAM })
})

test('a column hidden after it had a position is saved without one and restored last', async ({ page }) => {
  const fixture = await openSortedAndFiltered(page)
  const dialog = page.locator('.dialog').filter({ hasText: 'Upravit sloupce' })
  const cityRow = () => dialog.locator('.columns__right .list-item, .columns__right [data-id]').filter({ hasText: 'City' })
  const apply = async () => {
    await dialog.getByRole('button', { name: 'Použít', exact: true }).click()
    await expect(dialog).toHaveCount(0)
  }
  const storedCity = () => page.evaluate(() => {
    const columns = JSON.parse(localStorage.getItem('ReleaseTableHeaderInteractions')).columns
    const { field, hidden, _internalSort } = columns.find(col => col.field === 'city')

    return { field, hidden, _internalSort }
  })

  // Moving City first gives it the first position
  await fixture.locator('[data-cy="columns-button"]').click()
  await cityRow().locator('[data-cy="arrow-pin-to-top"]').click()
  await apply()
  await expect.poll(() => headerFields(fixture)).toEqual(['city', 'id', 'name', 'qty'])
  await expect.poll(storedCity).toEqual({ field: 'city', hidden: false, _internalSort: 0 })

  // Hidden, it has none, so its filter follows qty's
  await fixture.locator('[data-cy="columns-button"]').click()
  await cityRow().locator('[data-cy="trash-icon"]').click()
  await apply()
  await expect.poll(() => headerFields(fixture)).toEqual(['id', 'name', 'qty'])
  await expect.poll(storedCity).toEqual({ field: 'city', hidden: true })
  await expect.poll(() => lastPayload(fixture)).toMatchObject({ columnFilters: HIDDEN_CITY_FILTERS })

  // Restored from the saved state alone, the hidden column stays last
  await page.goto(`${PAGE}?url=true`)
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expect.poll(() => headerFields(fixture)).toEqual(['id', 'name', 'qty'])
  await expect.poll(() => lastPayload(fixture)).toMatchObject({ columnFilters: HIDDEN_CITY_FILTERS })
})

// !SECTION

test('the icon-only column freeze toggle is named and reports its pressed state', async ({ page }) => {
  const fixture = await open(page, '?freeze=true')
  const header = fixture.locator('.th[data-column="name"]')
  const freeze = header.locator('.column-lock')

  await expect(freeze).toHaveAttribute('aria-label', 'Ukotvit sloupec Name')
  await expect(freeze).toHaveAttribute('aria-pressed', 'false')
  await header.hover()
  await expect(freeze).toHaveAccessibleName('Ukotvit sloupec Name')
  await freeze.click()
  await expect(freeze).toHaveAttribute('aria-pressed', 'true')
  await expect(freeze).toHaveAccessibleName('Ukotvit sloupec Name')
})
