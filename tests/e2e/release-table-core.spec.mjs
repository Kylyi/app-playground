import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-table-core'
const range = (from, to) => Array.from({ length: to - from }, (_, index) => from + index)

async function open(page, query = '') {
  await page.goto(`${PAGE}${query}`)
  const fixture = page.getByTestId('table-core')
  await expect(fixture).toHaveAttribute('data-ready', 'true')

  return { fixture, table: fixture.getByTestId('table') }
}

function read(page, id) {
  return page.getByTestId(id).evaluate(el => JSON.parse(el.textContent || 'null'))
}

/** Waits until every request has settled, then returns the request log */
async function settledRequests(page) {
  await expect(page.getByTestId('pending')).toHaveText('0')

  return read(page, 'requests')
}

/** Runs the action and returns the one request it started (a duplicate or stale request fails) */
async function onlyRequest(page, action) {
  const before = (await settledRequests(page)).length
  await action()
  await expect.poll(async () => (await read(page, 'requests')).length).toBeGreaterThan(before)
  const added = (await settledRequests(page)).slice(before)
  expect(added).toHaveLength(1)

  return added[0]
}

async function expectIds(page, ids) {
  await expect.poll(() => read(page, 'loaded-ids')).toEqual(ids)
}

/** Labels of the page buttons and the ellipsis, without the icon-only arrows */
function pageLabels(table) {
  return table.locator('.table-pagination > .pagination-el').evaluateAll(elements => {
    return elements.map(el => el.textContent.trim()).filter(Boolean)
  })
}

/** Reads one value from the Nuxt payload of a page, also when JavaScript is disabled */
async function payloadState(page, key) {
  const data = JSON.parse(await page.locator('#__NUXT_DATA__').textContent())
  const state = data.find(entry => entry && typeof entry === 'object' && !Array.isArray(entry) && key in entry)

  return state ? data[state[key]] : undefined
}

// SECTION Initial load

test('Table first load shows skeleton rows aligned with the header, then the rows, never "No data"', async ({ page }) => {
  // Records whether the empty state was ever attached, a transient flash included
  await page.addInitScript(() => {
    window.__emptySeen = false
    new MutationObserver(() => {
      if (document.querySelector('.table-empty')) {
        window.__emptySeen = true
      }
    }).observe(document, { childList: true, subtree: true })
  })
  const { table } = await open(page, '?holdInitial=true')
  await expect(page.getByTestId('pending')).toHaveText('1')

  const skeletonRows = table.locator('[data-cy="table-skeleton"] .tr')
  await expect(skeletonRows).toHaveCount(10)
  const headerCells = table.locator('.table-header .th')
  const columnCount = await headerCells.count()
  expect(columnCount).toBeGreaterThanOrEqual(2)
  const header = await headerCells.evaluateAll(cells => cells.map(cell => {
    const { left, width } = cell.getBoundingClientRect()

    return { left: Math.round(left), width: Math.round(width) }
  }))
  for (const row of await skeletonRows.all()) {
    const cells = await row.locator('.td').evaluateAll(tds => tds.map(cell => {
      const { left, width } = cell.getBoundingClientRect()

      return { left: Math.round(left), width: Math.round(width) }
    }))
    expect(cells).toEqual(header)
  }
  await expect(table.locator('.table-loading')).toHaveCount(0)
  await expect(table.locator('.table-empty')).toHaveCount(0)

  await page.getByRole('button', { name: 'Release pending request', exact: true }).click()
  await expect(table.locator('[data-cy="table-skeleton"]')).toHaveCount(0)
  await expect(table.locator('.virtual-scroll__row[data-key="0"]')).toBeVisible()
  await expectIds(page, range(0, 10))
  await expect(table.locator('.table-empty')).toHaveCount(0)
  expect(await page.evaluate(() => window.__emptySeen)).toBe(false)
})

test('Table without a header falls back to the loading overlay on the first load', async ({ page }) => {
  const { table } = await open(page, '?holdInitial=true&noHeader=true')
  await expect(page.getByTestId('pending')).toHaveText('1')
  await expect(table.locator('.table-loading')).toBeVisible()
  await expect(table.locator('[data-cy="table-skeleton"]')).toHaveCount(0)
  await expect(table.locator('.table-empty')).toHaveCount(0)

  await page.getByRole('button', { name: 'Release pending request', exact: true }).click()
  await expect(table.locator('.table-loading')).toHaveCount(0)
  await expect(table.locator('.virtual-scroll__row[data-key="0"]')).toBeVisible()
})

test('Table shows its #empty slot for an empty loadData result', async ({ page }) => {
  const { table } = await open(page, '?empty=true')
  await expect(table.getByTestId('custom-empty')).toHaveText('Nothing matches')
  await expect(table.locator('.table-empty')).toHaveCount(0)
  await expect(table.locator('[data-cy="table-skeleton"], .table-loading')).toHaveCount(0)
  expect(await settledRequests(page)).toHaveLength(1)
})

// !SECTION

// SECTION SSR and hydration

test('Static-rows Table is usable from the server HTML and hydrates without an overlay', async ({ page, browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const server = await context.newPage()
    await server.goto(`${PAGE}?static=true`)
    const table = server.getByTestId('table')
    await expect(table.locator('.td[data-key="19"][data-field="name"]')).toHaveText('Item 19')
    // The blurred overlay covered the rows of every server-rendered Table
    await expect(table.locator('.table-loading')).toHaveCount(0)
    const cell = table.locator('.td[data-key="0"][data-field="name"]')
    await expect(cell).toHaveText('Item 0')
    expect(await cell.evaluate(el => {
      const { left, top, width, height } = el.getBoundingClientRect()

      return el.contains(document.elementFromPoint(left + width / 2, top + height / 2))
    })).toBe(true)

    // The same holds for the migrated static Table of the DOM regression page
    await server.goto('/cs-CZ/vapor-table-pivot-dom')
    await expect(server.getByTestId('table').locator('.td').first()).toBeVisible()
    await expect(server.getByTestId('table').locator('.table-loading')).toHaveCount(0)
  } finally {
    await context.close()
  }

  // Hydration mismatches fail through the renderer diagnostics
  const { table } = await open(page, '?static=true')
  await expect(table.locator('.td[data-key="0"][data-field="name"]')).toHaveText('Item 0')
  await expect(table.locator('.table-loading')).toHaveCount(0)
  await table.locator('.td[data-key="0"][data-field="name"]').click()
})

test('Static-rows Table in another browser time zone hydrates its instant cells without a mismatch', async ({ browser, baseURL }) => {
  // The instant is 23:30 UTC: 13:30 on the 21st in Kiritimati (UTC+14), and earlier in any server zone
  const browserText = '21.11.2026 13:30'
  const context = await createObservedContext(browser, { baseURL, timezoneId: 'Pacific/Kiritimati' })
  try {
    // The server HTML holds the chip and the total in its own zone, so the hydrating client must match it
    const html = await (await context.request.get(`${PAGE}?static=true&zone=true`)).text()
    const serverText = html.match(/table-filter-chip__value[^"]*"[^>]*>([^<]+)</)?.[1]
    expect(serverText).toMatch(/^2[01]\.11\.2026 \d{2}:\d{2}$/)
    test.skip(serverText === browserText, 'the server runs in the browser zone, so there is nothing to reconcile')
    expect(html).toContain(`Latest</span><span class="font-semibold">${serverText}<`)

    const page = await context.newPage()
    // Vapor rewrites a `v-html` total while hydrating instead of reporting a mismatch, so record every
    // text the total takes once the server HTML is parsed: the first one is what the hydrating client rendered
    await page.addInitScript(() => {
      const texts = []
      Object.assign(window, { __totalTexts: texts })
      document.addEventListener('readystatechange', () => {
        if (document.readyState !== 'interactive') {
          return
        }
        new MutationObserver(mutations => {
          for (const { target } of mutations) {
            if (target instanceof Element && target.matches('.table-totals .th__totals-inner')) {
              texts.push(target.textContent)
            }
          }
        }).observe(document.body, { childList: true, subtree: true })
      })
    })
    const { table } = await open(page, '?static=true&zone=true')
    // Once mounted, the cells show the browser's local time, as ValueFormatter does
    await expect(table.locator('.td[data-key="0"][data-field="created"]')).toHaveText(browserText)
    // The filter chip and the total format the same instant in the same zone as the cells
    await expect(table.locator('.table-filter-chip__value')).toHaveText(browserText)
    await expect(table.locator('.table-totals .th__totals-inner').filter({ hasText: 'Latest' }))
      .toHaveText(`Latest${browserText}`)
    const totalTexts = await page.evaluate(() => window.__totalTexts.filter(text => text.includes('Latest')))
    expect(totalTexts[0], 'the hydrating client renders the total as the server did').toBe(`Latest${serverText}`)
  } finally {
    // Closing asserts the diagnostics, including any hydration mismatch
    await context.close()
  }
})

test('loadData Table renders its loading state on the server and fetches once, on the client', async ({ page, browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const server = await context.newPage()
    await server.goto(PAGE)
    const table = server.getByTestId('table')
    await expect(table.locator('.table-loading')).toBeVisible()
    await expect(table.locator('.virtual-scroll__row')).toHaveCount(0)
    await expect(table.locator('.table-empty')).toHaveCount(0)
    // The server must not call the consumer's fetch: its result is discarded and it has no client auth
    expect(await payloadState(server, '$srelease-table-core-server-calls')).toBe(0)
  } finally {
    await context.close()
  }

  const { table } = await open(page)
  await expectIds(page, range(0, 10))
  await expect(page.getByTestId('server-calls')).toHaveText('0')
  await expect(table.locator('.table-loading')).toHaveCount(0)
  // Give a duplicate initial request time to show up
  await page.waitForTimeout(300)
  expect((await settledRequests(page)).map(({ skip, take, search }) => ({ skip, take, search })))
    .toEqual([{ skip: 0, take: 10, search: '' }])
})

test('Table ready during setup restores its saved sort and page after hydration without a fetch', async ({ page }) => {
  const { table } = await open(page, '?saved=true')
  await expect(page.getByTestId('current-page')).toHaveText('1')

  // A sort and then page 3 are saved with the table's state
  const options = page.getByRole('button', { name: 'Možnosti sloupce Name', exact: true })
  await options.click()
  await page.locator('.menu').filter({ has: page.locator('.sorting') }).locator('[data-cy="sort-desc"]').click()
  await page.keyboard.press('Escape')
  await expect(options).toHaveAttribute('aria-expanded', 'false')
  await settledRequests(page)
  await table.locator('.table-pagination').getByRole('button', { name: '3', exact: true }).click()
  await expect(page.getByTestId('current-page')).toHaveText('3')
  expect((await settledRequests(page)).at(-1)).toMatchObject({ skip: 20, take: 10 })
  const savedQuery = () => page.evaluate(() => JSON.parse(localStorage.getItem('ReleaseTableCoreSaved')).queryParams)
  await expect.poll(savedQuery).toContain('skip=20')

  // The server renders the default state, the client restores the saved one once mounted
  await page.reload()
  await expect(page.getByTestId('table-core')).toHaveAttribute('data-ready', 'true')
  await expect(table.locator('.th[data-column="name"] .filter-btn')).toHaveAttribute('data-sorted')
  // Give the restore's watchers and a stray fetch time to run
  await page.waitForTimeout(300)
  await expect(page.getByTestId('current-page')).toHaveText('3')
  expect(await settledRequests(page)).toEqual([])
  expect(await savedQuery()).toContain('skip=20')
  await expect(table.locator('.virtual-scroll__row[data-key="0"]')).toBeVisible()
})

// The page-size watcher read the restored page as one of the default 10-row pages and moved it to page 1
test('Table restores a saved page size other than the default together with its page', async ({ page }) => {
  const { table } = await open(page, '?saved=true')
  await table.locator('.table-bottom__right [data-slot="control"]').click()
  await page.locator('.selector-menu:visible').getByText('25', { exact: true }).click()
  await table.locator('.table-pagination').getByRole('button', { name: '3', exact: true }).click()
  await expect(page.getByTestId('current-page')).toHaveText('3')
  const savedQuery = () => page.evaluate(() => JSON.parse(localStorage.getItem('ReleaseTableCoreSaved')).queryParams)
  await expect.poll(savedQuery).toContain('skip=50')
  expect(await savedQuery()).toContain('take=25')

  await page.reload()
  await expect(page.getByTestId('table-core')).toHaveAttribute('data-ready', 'true')
  // Give the restore's watchers time to run
  await page.waitForTimeout(300)
  await expect(page.getByTestId('current-page')).toHaveText('3')
  await expect(table.locator('.table-pagination [aria-current="page"]')).toHaveText('3')
  expect(await pageLabels(table)).toEqual(['1', '2', '3', '4'])
  expect(await savedQuery()).toContain('skip=50')

  // A page size the user picks afterwards still keeps the first visible row
  await table.locator('.table-bottom__right [data-slot="control"]').click()
  await page.locator('.selector-menu:visible').getByText('10', { exact: true }).click()
  await expect(page.getByTestId('current-page')).toHaveText('6')
  await expect.poll(savedQuery).toContain('take=10&skip=50')
})

// !SECTION

// SECTION Pagination

test('Table server pagination requests and replaces each page and returns the scroller to the top', async ({ page }) => {
  const { table } = await open(page)
  await expectIds(page, range(0, 10))
  const buttons = table.locator('.table-pagination button')
  const [first, previous] = [buttons.nth(0), buttons.nth(1)]
  const [next, last] = [buttons.nth(-2), buttons.nth(-1)]
  // The icon-only arrows are named by their target page
  await expect(first).toHaveAccessibleName('První stránka')
  await expect(previous).toHaveAccessibleName('Předchozí stránka')
  await expect(next).toHaveAccessibleName('Další stránka')
  await expect(last).toHaveAccessibleName('Poslední stránka')
  await expect(first).toBeDisabled()
  await expect(previous).toBeDisabled()
  await expect(next).toBeEnabled()
  expect(await pageLabels(table)).toEqual(['1', '2', '3', '...', '9'])
  await expect(table.locator('.total-rows')).toContainText('1 - 10')
  await expect(table.locator('.total-rows')).toContainText('83')

  // Scroll down first, so returning to the top is observable
  const scroller = table.locator('.table-content.virtual-scroll')
  await scroller.evaluate(el => el.scrollTop = el.scrollHeight)
  await expect.poll(() => scroller.evaluate(el => el.scrollTop)).toBeGreaterThan(0)

  expect(await onlyRequest(page, () => next.click())).toMatchObject({ skip: 10, take: 10, search: '' })
  await expectIds(page, range(10, 20))
  await expect(table.locator('.virtual-scroll__row[data-key="10"]')).toBeVisible()
  await expect(table.locator('.virtual-scroll__row[data-key="0"]')).toHaveCount(0)
  await expect.poll(() => scroller.evaluate(el => el.scrollTop)).toBe(0)
  await expect(first).toBeEnabled()
  await expect(table.locator('.table-pagination [aria-current="page"]')).toHaveText('2')
  await expect(table.locator('.total-rows')).toContainText('11 - 20')

  // The window follows the current page
  for (const label of ['3', '4', '5']) {
    await table.locator('.table-pagination').getByRole('button', { name: label, exact: true }).click()
    await expect(table.locator('.table-pagination [aria-current="page"]')).toHaveText(label)
  }
  expect(await pageLabels(table)).toEqual(['4', '5', '6', '...', '9'])
  await expectIds(page, range(40, 50))
  expect((await settledRequests(page)).at(-1)).toMatchObject({ skip: 40, take: 10 })

  expect(await onlyRequest(page, () => last.click())).toMatchObject({ skip: 80, take: 10 })
  await expectIds(page, [80, 81, 82])
  await expect(next).toBeDisabled()
  await expect(last).toBeDisabled()
  expect(await pageLabels(table)).toEqual(['1', '...', '7', '8', '9'])
  await expect(table.locator('.total-rows')).toContainText('81 - 83')

  expect(await onlyRequest(page, () => first.click())).toMatchObject({ skip: 0, take: 10 })
  await expectIds(page, range(0, 10))
  await expect(first).toBeDisabled()
})

test('Table page size choice reaches the fetch and keeps the first visible row', async ({ page }) => {
  const { table } = await open(page)
  await expectIds(page, range(0, 10))
  const pagination = table.locator('.table-pagination')
  await pagination.locator('button').last().click()
  await expectIds(page, [80, 81, 82])

  const request = await onlyRequest(page, async () => {
    await table.locator('.table-bottom__right [data-slot="control"]').click()
    await page.locator('.selector-menu:visible').getByText('25', { exact: true }).click()
  })
  // Row 80 is on page 4 of the 25-row pages (a reset to page 1 would lose it)
  expect(request).toMatchObject({ skip: 75, take: 25 })
  await expectIds(page, range(75, 83))
  await expect(pagination.locator('[aria-current="page"]')).toHaveText('4')
  expect(await pageLabels(table)).toEqual(['1', '2', '3', '4'])
})

// !SECTION

// SECTION Search

test('Table search is debounced, refetches from page 1, shows its loader and follows v-model', async ({ page }) => {
  const { table } = await open(page)
  await expectIds(page, range(0, 10))
  const pagination = table.locator('.table-pagination')
  await pagination.getByRole('button', { name: '2', exact: true }).click()
  await pagination.getByRole('button', { name: '3', exact: true }).click()
  await expectIds(page, range(20, 30))
  const before = (await settledRequests(page)).length

  const search = table.locator('input[name="_search"]')
  await search.pressSequentially('Item 4', { delay: 60 })
  await expectIds(page, [4, 40, 41, 42, 43, 44, 45, 46, 47, 48])
  const requests = await settledRequests(page)
  // One request for the whole input, from the first page, after the 500 ms debounce
  expect(requests.slice(before)).toHaveLength(1)
  expect(requests.at(-1)).toMatchObject({ skip: 0, take: 10, search: 'Item 4' })
  expect(requests.at(-1).at - Number(await page.getByTestId('last-input-at').textContent())).toBeGreaterThanOrEqual(480)
  await expect(page.getByTestId('search-model')).toHaveText('"Item 4"')
  await expect(pagination.locator('[aria-current="page"]')).toHaveText('1')
  await expect(table.locator('.total-rows')).toContainText('11')
  // Screen readers hear how many rows the search left, once they arrive
  await expect(page.locator('[data-ui-sdk-announcer=""]')).toHaveText('Počet řádků: 11')

  // The input shows a loader while its fetch runs
  await page.getByRole('button', { name: 'Hold next request', exact: true }).click()
  await search.fill('Item 1')
  await expect(page.getByTestId('pending')).toHaveText('1')
  await expect(table.locator('.table-search .loading')).toBeVisible()
  // A newer query supersedes the held request and aborts its signal
  await search.fill('Item 2')
  await expect.poll(async () => (await read(page, 'requests')).at(-1).search).toBe('Item 2')
  await expect(page.getByTestId('aborted')).toHaveText('1')
  await expectIds(page, [2, 20, 21, 22, 23, 24, 25, 26, 27, 28])
  await page.getByRole('button', { name: 'Release pending request', exact: true }).click()
  await expect(page.getByTestId('pending')).toHaveText('0')
  await expect(table.locator('.table-search .loading')).toHaveCount(0)
  expect(await read(page, 'loaded-ids')).toEqual([2, 20, 21, 22, 23, 24, 25, 26, 27, 28])

  // The help lists the searchable columns only
  await expect(table.locator('.table-search__help')).toHaveAccessibleName('Nápověda k vyhledávání')
  await table.locator('.table-search__help').click()
  const help = page.locator('[data-slot="menu"]').filter({ hasText: 'Vyhledávat lze ve sloupcích' })
  await expect(help).toBeVisible()
  await expect(help.locator('.table-search-help__column')).toHaveText(['Name'])
  await page.keyboard.press('Escape')

  // The parent writes v-model:search
  await page.getByRole('button', { name: 'Set search Item 7', exact: true }).click()
  await expect(search).toHaveValue('Item 7')
  await expectIds(page, [7, 70, 71, 72, 73, 74, 75, 76, 77, 78])
  expect((await settledRequests(page)).at(-1)).toMatchObject({ skip: 0, search: 'Item 7' })
  await page.getByRole('button', { name: 'Clear search', exact: true }).click()
  await expect(search).toHaveValue('')
  await expectIds(page, range(0, 10))
  expect((await settledRequests(page)).at(-1)).toMatchObject({ skip: 0, search: '' })
})

test('Table starts with the search its parent passes in v-model', async ({ page }) => {
  const firstPage = [4, 40, 41, 42, 43, 44, 45, 46, 47, 48]
  const cases = [
    { query: '?initialSearch=Item%204', skip: 0, ids: firstPage },
    // A `skip` in the URL is not the table's while it does not use the URL, so it must not reset the search
    { query: '?initialSearch=Item%204&skip=10&take=10', skip: 0, ids: firstPage },
    // A URL without a search restores the page and keeps the parent's search
    { query: '?url=true&initialSearch=Item%204&skip=10&take=10', skip: 10, ids: [49] },
  ]
  for (const { query, skip, ids } of cases) {
    const { table } = await open(page, query)
    await expectIds(page, ids)
    expect((await settledRequests(page)).map(({ skip, search }) => ({ skip, search })), query)
      .toEqual([{ skip, search: 'Item 4' }])
    await expect(table.locator('input[name="_search"]'), query).toHaveValue('Item 4')
    await expect(page.getByTestId('search-model'), query).toHaveText('"Item 4"')
  }
})

// !SECTION

// SECTION URL sync

test('Table restores search and page from the URL on the server and the client', async ({ page, browser, baseURL }) => {
  const query = '?url=true&search=Item%204&skip=10&take=10&keep=1'
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const server = await context.newPage()
    await server.goto(`${PAGE}${query}`)
    await expect(server.locator('[data-testid="table"] input[name="_search"]')).toHaveValue('Item 4')
    await expect(server.getByTestId('search-model-after')).toHaveText('"Item 4"')
  } finally {
    await context.close()
  }

  const { table } = await open(page, `${query}#rows`)
  await expectIds(page, [49])
  const [initial] = await settledRequests(page)
  expect(initial).toMatchObject({ skip: 10, take: 10, search: 'Item 4' })
  await expect(table.locator('input[name="_search"]')).toHaveValue('Item 4')
  // The table pushes the restored search to its v-model
  await expect(page.getByTestId('search-model')).toHaveText('"Item 4"')
  await expect(page.getByTestId('search-model-after')).toHaveText('"Item 4"')
  await expect(table.locator('.table-pagination [aria-current="page"]')).toHaveText('2')
  expect(await read(page, 'requests')).toHaveLength(1)

  // The table writes its query in place, keeping foreign params, the localized path and the hash
  const historyLength = await page.evaluate(() => history.length)
  await table.locator('input[name="_search"]').fill('Item 7')
  await expectIds(page, [7, 70, 71, 72, 73, 74, 75, 76, 77, 78])
  await expect.poll(() => new URL(page.url()).searchParams.get('search')).toBe('Item 7')
  const url = new URL(page.url())
  expect(url.pathname).toBe(PAGE)
  expect(url.hash).toBe('#rows')
  expect(url.searchParams.get('keep')).toBe('1')
  expect(url.searchParams.get('url')).toBe('true')
  expect(url.searchParams.get('skip')).toBe('0')
  expect(url.searchParams.get('take')).toBe('10')
  expect(await page.evaluate(() => history.length)).toBe(historyLength)

  // A reload restores the written state
  await page.reload()
  await expect(page.getByTestId('table-core')).toHaveAttribute('data-ready', 'true')
  await expect(table.locator('input[name="_search"]')).toHaveValue('Item 7')
  await expectIds(page, [7, 70, 71, 72, 73, 74, 75, 76, 77, 78])
})

// A URL page size other than the configured one arrives with its page and reaches the first fetch
test('Table restores a URL page size other than the default together with its page', async ({ page }) => {
  const { table } = await open(page, '?url=true&take=25&skip=50')
  await expectIds(page, range(50, 75))
  expect((await settledRequests(page)).map(({ skip, take }) => ({ skip, take }))).toEqual([{ skip: 50, take: 25 }])
  await expect(page.getByTestId('current-page')).toHaveText('3')
  await expect(table.locator('.table-pagination [aria-current="page"]')).toHaveText('3')
  expect(await pageLabels(table)).toEqual(['1', '2', '3', '4'])
})

test('Table leaves skip and take out of the URL in infinite mode', async ({ page }) => {
  const { table } = await open(page, '?url=true&infinite=true&search=Item%201')
  // The first page of 10, then fetchMore fills the viewport with the 11th match
  await expectIds(page, [1, ...range(10, 20)])
  expect((await settledRequests(page))[0]).toMatchObject({ skip: 0, search: 'Item 1' })
  // The URL already held this search, so a new one proves the table writes its query
  await table.locator('input[name="_search"]').fill('Item 2')
  await expectIds(page, [2, ...range(20, 30)])
  await expect.poll(() => new URL(page.url()).searchParams.get('search')).toBe('Item 2')
  const params = new URL(page.url()).searchParams
  expect(params.get('url')).toBe('true')
  expect(params.has('skip')).toBe(false)
  expect(params.has('take')).toBe(false)
})

test('Table reads its URL through a custom modifiers extractor', async ({ page }) => {
  const { table } = await open(page, '?url=true&customExtract=true&page=3&search=Item')
  await expectIds(page, range(20, 30))
  expect(await settledRequests(page)).toEqual([expect.objectContaining({ skip: 20, take: 10, search: 'Item' })])
  await expect(page.getByTestId('current-page')).toHaveText('3')
  await expect(table.locator('.table-pagination [aria-current="page"]')).toHaveText('3')
  // The other parts still come from the default extractors
  await expect(table.locator('input[name="_search"]')).toHaveValue('Item')
})

const APPLY_QUERY = '?url=true&applyQuery=true&qb=and(%5Bname%5D.%5Bstw%5D.%5BItem%204%5D)&keep=yes'

function headerLabels(table) {
  return table.locator('.table-header .th').evaluateAll(cells => cells.map(cell => cell.textContent.trim()).filter(Boolean))
}

test('Table applyQueryParams replaces the query, shows hidden columns again and clears the query builder', async ({ page }) => {
  const { table } = await open(page, `${APPLY_QUERY}&skip=20`)
  await expectIds(page, range(20, 30))
  await expect(page.getByTestId('current-page')).toHaveText('3')
  expect(new URLSearchParams(await page.getByTestId('last-query-params').textContent()).get('qb')).toBe('and([name].[stw].[Item 4])')
  await expect.poll(() => headerLabels(table)).toEqual(['Name', 'Group'])

  // The replacing query has no skip, so the table returns to the first page
  const request = await onlyRequest(page, () => page.getByRole('button', { name: 'Apply replaced query', exact: true }).click())
  expect(request).toMatchObject({ skip: 0, take: 10, search: 'Item' })
  await expect(page.getByTestId('current-page')).toHaveText('1')
  await expect(table.locator('input[name="_search"]')).toHaveValue('Item')
  // The hidden column is shown again; the non-interactive one stays hidden
  await expect.poll(() => headerLabels(table)).toEqual(['Name', 'Group', 'Id'])
  expect(new URLSearchParams(await page.getByTestId('last-query-params').textContent()).has('qb')).toBe(false)
})

test('Table applyQueryParams extends the URL query, and incoming keys win', async ({ page }) => {
  const { table } = await open(page, `${APPLY_QUERY}&skip=20`)
  await expect(page.getByTestId('current-page')).toHaveText('3')

  const request = await onlyRequest(page, () => page.getByRole('button', { name: 'Apply extended query', exact: true }).click())
  expect(request).toMatchObject({ skip: 0, search: 'Item 2' })
  await expectIds(page, [2, ...range(20, 29)])
  await expect(page.getByTestId('current-page')).toHaveText('1')
  // The query builder from the URL is kept, and the columns stay as they were
  expect(new URLSearchParams(await page.getByTestId('last-query-params').textContent()).get('qb')).toBe('and([name].[stw].[Item 4])')
  await expect.poll(() => headerLabels(table)).toEqual(['Name', 'Group'])
  expect(new URL(page.url()).searchParams.get('keep')).toBe('yes')
})

// FIXME: applyQueryParams sets the page outside the table's query set-up, so
// watchers move it again: the page size watcher recomputes it from the old size
// (take=20&skip=60 requests skip 60, then skip 20), and a cleared query builder
// resets it to page 1.
test('Table applyQueryParams applies a page size and its skip together', async ({ page }) => {
  await open(page, APPLY_QUERY)
  await expectIds(page, range(0, 10))
  const request = await onlyRequest(page, () => page.getByRole('button', { name: 'Apply page query', exact: true }).click())
  expect(request).toMatchObject({ skip: 60, take: 20 })
  await expect(page.getByTestId('current-page')).toHaveText('4')
})

test('Table does not write its URL after the page was left', async ({ page }) => {
  const { table } = await open(page, '?url=true')
  await expectIds(page, range(0, 10))
  await expect.poll(() => new URL(page.url()).searchParams.get('skip')).toBe('0')

  await page.getByRole('button', { name: 'Hold next request', exact: true }).click()
  await table.locator('input[name="_search"]').fill('Item 5')
  await expect(page.getByTestId('pending')).toHaveText('1')
  await page.getByRole('link', { name: 'Leave table page', exact: true }).click()
  await expect(page).toHaveURL(/\/cs-CZ\/vapor-button$/)

  const settled = await page.evaluate(() => window.__tableCoreSettled)
  await page.evaluate(() => window.__releaseTableCoreRequest())
  await page.waitForFunction(count => window.__tableCoreSettled > count, settled)
  // Absence check ~ give the settled request's URL write (which runs after its result) time to happen
  await page.waitForTimeout(300)
  expect(new URL(page.url()).pathname).toBe('/cs-CZ/vapor-button')
  expect(new URL(page.url()).search).toBe('')
})

// !SECTION

// SECTION Top bar

test('Table exports the loaded rows as JSON', async ({ page }) => {
  const { table } = await open(page)
  await expectIds(page, range(0, 10))
  await table.locator('.table-top__export button').first().click()
  const download = page.waitForEvent('download')
  await page.locator('.menu').last().getByRole('button', { name: 'JSON', exact: true }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^data-.*\.json$/)
  const exported = JSON.parse(await readFile(await file.path(), 'utf8'))
  expect(exported).toEqual(range(0, 10).map(id => ({ Name: `Item ${id}`, Group: `Group ${id % 3}` })))
})

test('Table exports the loaded rows as CSV and XLSX', async ({ page }) => {
  const { table } = await open(page)
  await expectIds(page, range(0, 10))

  async function exportAs(label) {
    const option = page.locator('.menu:visible').getByRole('button', { name: label, exact: true })

    // The menu stays open after an export
    if (!(await option.isVisible())) {
      await table.locator('.table-top__export button').first().click()
    }

    const download = page.waitForEvent('download')
    await option.click()

    return download
  }

  const csv = await exportAs('CSV')
  expect(csv.suggestedFilename()).toMatch(/^data-.*\.csv$/)
  const text = await readFile(await csv.path(), 'utf8')
  expect(text).toBe(`\uFEFF${['Name,Group', ...range(0, 10).map(id => `Item ${id},Group ${id % 3}`)].join('\r\n')}`)

  const xlsx = await exportAs('Excel')
  expect(xlsx.suggestedFilename()).toMatch(/^data-.*\.xlsx$/)
  const bytes = await readFile(await xlsx.path())
  // An XLSX file is a ZIP archive
  expect(bytes.subarray(0, 2).toString()).toBe('PK')
  expect(bytes.length).toBeGreaterThan(1000)
})

test('Table with only the export feature renders its top bar and export button', async ({ page }) => {
  const { table } = await open(page, '?exportOnly=true')
  await expectIds(page, range(0, 10))
  await expect(table.locator('.table-top')).toBeVisible()
  await expect(table.locator('.table-top__export button').first()).toBeVisible()
  await expect(table.locator('input[name="_search"]')).toHaveCount(0)
})

// !SECTION
