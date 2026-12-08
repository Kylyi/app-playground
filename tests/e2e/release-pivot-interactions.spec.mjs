import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-pivot-interactions'
const GROUP_HEADERS = [
  'Group 0',
  'Group 1',
  'Group 2',
  'Group 3',
  'Group 4',
  'Group 5',
  'Group 6',
  'Group 7',
  'Celkový součet',
]

async function openPage(page, query = '') {
  await page.goto(`${PAGE}${query}`)
  // The dev-only Nuxt error toast (bottom right) stays up after any compile error
  // in the shared checkout and covers the configuration's Apply button. Hiding it
  // changes no assertion: the renderer diagnostics still fail on such errors.
  await page.addStyleTag({ content: 'nuxt-error-overlay { display: none !important; }' })
  await expect(page.getByTestId('release-pivot-interactions')).toHaveAttribute('data-ready', 'true')
  // A pending confirmation keeps the initial overlay until it is answered
  if (!query.includes('warning')) {
    await expect(page.locator('.pivot-loading')).toHaveCount(0)
  }
}

function configurationMenu(page) {
  return page.locator('.menu').filter({ has: page.locator('.pivot-configuration__item') })
}

async function openConfiguration(page) {
  await page.locator('.pivot-top').getByRole('button', { name: 'Konfigurace', exact: true }).click()
  const menu = configurationMenu(page)
  await expect(menu).toBeVisible()

  return menu
}

function roleFields(menu, role) {
  return menu.locator(`.section-content[data-role="${role}"] > .pivot-configuration__item`)
}

function fieldCheckbox(menu, field) {
  return menu.locator(`.section-content[data-role="all"] [data-field="${field}"] [role="checkbox"]`)
}

test('Pivot renders rows, value cells and headers without JavaScript and keeps them after hydration', async ({ page, browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const server = await context.newPage()
    await server.goto(PAGE)
    await expect(server.locator('.pivot-row-header-cell')).toHaveText(['name'])
    await expect(server.locator('.pivot-value-header-cell')).toHaveText(GROUP_HEADERS)
    await expect(server.locator('.pivot-content__rows .pivot-row-item').first()).toHaveText('Item 0')
    // Item 0 (value 1) is in Group 0 only; value columns are virtualized, so only the leading cells are checked
    const firstCells = server.locator('.pivot-content__values .pivot-value-item').first().locator('.pivot-value-item-cell')
    await expect(firstCells.nth(0)).toHaveText('1')
    await expect(firstCells.nth(1)).toHaveText('')
    await expect(server.locator('.pivot-top').getByRole('button', { name: 'Konfigurace', exact: true })).toBeVisible()
  } finally {
    await context.close()
  }

  await openPage(page)
  await expect(page.locator('.pivot-value-header-cell')).toHaveText(GROUP_HEADERS)
  await expect(page.locator('.pivot-content__rows .pivot-row-item').first()).toHaveText('Item 0')
  const firstCells = page.locator('.pivot-content__values .pivot-value-item').first().locator('.pivot-value-item-cell')
  await expect(firstCells.nth(0)).toHaveText('1')
  await expect(firstCells.nth(1)).toHaveText('')
  // The hydrated grand total sums value = id + 1 over 100 rows
  const values = page.locator('.pivot-content__values')
  await values.evaluate(element => {
    element.scrollTop = element.scrollHeight
    element.scrollLeft = element.scrollWidth
  })
  await expect(page.locator('.pivot-content__rows .pivot-row-item').last()).toHaveText('Celkový součet')
  await expect(values.locator('.pivot-value-item').last().locator('.pivot-value-item-cell').last())
    .toHaveText(/^5\s050$/)
})

test.describe('in a browser zone a day ahead of the server', () => {
  // Noon UTC is the next day in Auckland (UTC+13 in January) and the same day in the server's zone
  test.use({ timezoneId: 'Pacific/Auckland' })

  test('Pivot hydrates the server date groups and regroups them in the browser zone after mount', async ({ page, browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const server = await context.newPage()
      await server.goto(`${PAGE}?dates=true`)
      await expect(server.locator('.pivot-value-header-cell')).toHaveText(['01.01.2026', '02.01.2026', 'Celkový součet'])
    } finally {
      await context.close()
    }

    // Hydration in the browser zone would change the headers; the renderer diagnostics fail on that mismatch
    await openPage(page, '?dates=true')
    await expect(page.locator('.pivot-value-header-cell')).toHaveText(['02.01.2026', '03.01.2026', 'Celkový součet'])
    // Item 0 (value 1) falls on the first day, Item 1 (value 2) on the second
    const firstCells = page.locator('.pivot-content__values .pivot-value-item').first().locator('.pivot-value-item-cell')
    await expect(firstCells.nth(0)).toHaveText('1')
    await expect(firstCells.nth(1)).toHaveText('')
    await expect(firstCells.nth(2)).toHaveText('1')
  })
})

test('Pivot configuration reflects the current fields and marks the used ones', async ({ page }) => {
  await openPage(page)
  const links = [
    ['Table a Pivot · DOM', '/cs-CZ/vapor-table-pivot-dom'],
    ['Pivot · inicializační loading', '/cs-CZ/vapor-table-pivot-dom?loading=true'],
    ['Pivot · potvrzení velkého výpočtu', '/cs-CZ/vapor-table-pivot-dom?warning=true'],
    ['Pivot · konfigurace a interakce', PAGE],
    ['Pivot · sbalování skupin', `${PAGE}?grouped=true`],
    ['Pivot · úzký panel řádků', `${PAGE}?narrow=true`],
    ['Pivot · potvrzení z konfigurace', `${PAGE}?warning=true`],
  ]
  for (const [name, href] of links) {
    await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('href', href)
  }

  const menu = await openConfiguration(page)

  await expect(menu.locator('.section-header')).toHaveText([
    'Všechna pole',
    'Filtry',
    'Rozvržení',
    'Řádky',
    'Sloupce',
    'Hodnoty',
  ])
  await expect(roleFields(menu, 'all')).toHaveText(['id', 'name', 'group', 'value'])
  await expect(roleFields(menu, 'filter')).toHaveCount(0)
  await expect(roleFields(menu, 'row')).toHaveText(['name'])
  await expect(roleFields(menu, 'column')).toHaveText(['group'])
  await expect(roleFields(menu, 'value')).toHaveText(['valueSoučet'])
  await expect(roleFields(menu, 'value').getByRole('button', { name: 'Součet', exact: true })).toBeVisible()
  await expect(fieldCheckbox(menu, 'id')).toHaveAttribute('aria-checked', 'false')
  for (const field of ['name', 'group', 'value']) {
    await expect(fieldCheckbox(menu, field)).toHaveAttribute('aria-checked', 'true')
  }
})

test('Pivot configuration discards a closed draft and commits an applied one', async ({ page }) => {
  await openPage(page)
  const headers = page.locator('.pivot-value-header-cell')
  const items = page.getByTestId('pivot-items')
  const updates = page.getByTestId('pivot-item-updates')
  await expect(items).toHaveText('row:name column:group value:value')

  let menu = await openConfiguration(page)
  await fieldCheckbox(menu, 'group').click()
  // The draft changes before anything is committed
  await expect(fieldCheckbox(menu, 'group')).toHaveAttribute('aria-checked', 'false')
  await expect(roleFields(menu, 'column')).toHaveCount(0)
  await expect(headers).toHaveText(GROUP_HEADERS)
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(headers).toHaveText(GROUP_HEADERS)
  await expect(updates).toHaveText('0')

  menu = await openConfiguration(page)
  await expect(roleFields(menu, 'column')).toHaveText(['group'])
  await expect(fieldCheckbox(menu, 'group')).toHaveAttribute('aria-checked', 'true')
  await fieldCheckbox(menu, 'group').click()
  await menu.getByRole('button', { name: 'Aplikovat', exact: true }).click()
  await expect(menu).toHaveCount(0)
  // Without a column field the only value column is the measure itself
  await expect(headers).toHaveText(['value'])
  await expect(page.locator('.pivot-content__values .pivot-value-item').first().locator('.pivot-value-item-cell'))
    .toHaveText(['1'])
  await expect(items).toHaveText('row:name column: value:value')
  await expect(updates).toHaveText('1')

  // Reopening starts from the committed layout
  menu = await openConfiguration(page)
  await expect(roleFields(menu, 'column')).toHaveCount(0)
  await expect(roleFields(menu, 'row')).toHaveText(['name'])
  await expect(fieldCheckbox(menu, 'group')).toHaveAttribute('aria-checked', 'false')
})

// The menu animates in: the entry takes the pointer only once it settled under it
async function waitHittable(entry) {
  await expect.poll(() => entry.evaluate(el => {
    const box = el.getBoundingClientRect()

    return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
  })).toBe(true)
}

async function dragEntry(page, entry, target, { y = 'middle' } = {}) {
  await waitHittable(entry)
  const from = await entry.boundingBox()
  const to = await target.boundingBox()
  const toY = y === 'top' ? to.y + 4 : y === 'bottom' ? to.y + to.height - 2 : to.y + to.height / 2
  // On the label: a press on the checkbox or a button keeps its own meaning
  const fromX = from.x + from.width / 2
  await page.mouse.move(fromX, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(fromX + 8, from.y + from.height / 2, { steps: 3 })
  await page.mouse.move(to.x + 20, toY, { steps: 8 })
  await expect(page.locator('[data-drag-preview]')).toBeVisible()
  await page.mouse.up()
  await expect(page.locator('[data-drag-preview]')).toHaveCount(0)
}

test('Pivot configuration drags fields between lists and reorders them', async ({ page }) => {
  await openPage(page)
  const menu = await openConfiguration(page)

  // A field from the field list is added where it lands and stays in the field list
  await dragEntry(page, menu.locator('.section-content[data-role="all"] [data-field="group"]'), roleFields(menu, 'row').first(), { y: 'bottom' })
  await expect(roleFields(menu, 'row')).toHaveText(['name', 'group'])
  await expect(roleFields(menu, 'all')).toHaveText(['id', 'name', 'group', 'value'])

  // Reorder within a list
  await dragEntry(page, roleFields(menu, 'row').nth(1), roleFields(menu, 'row').first(), { y: 'top' })
  await expect(roleFields(menu, 'row')).toHaveText(['group', 'name'])

  // Move to another list (an empty one takes drops too)
  // (its top: the menu scrolls the rest of the list out of view)
  await dragEntry(page, roleFields(menu, 'row').first(), menu.locator('.section-content[data-role="filter"]'), { y: 'top' })
  await expect(roleFields(menu, 'row')).toHaveText(['name'])
  await expect(roleFields(menu, 'filter')).toHaveText(['group'])

  // Escape cancels a drag and leaves the menu open
  const entry = roleFields(menu, 'filter').first()
  await waitHittable(entry)
  const box = await entry.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + 80, { steps: 5 })
  await expect(page.locator('[data-drag-preview]')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(menu).toBeVisible()
  await expect(roleFields(menu, 'filter')).toHaveText(['group'])
})

test('Pivot collapse buttons toggle child rows on both sides without clicking the row', async ({ page }) => {
  await openPage(page, '?grouped=true')
  const rows = page.locator('.pivot-content__rows')
  const values = page.locator('.pivot-content__values')
  const rowLabels = rows.locator('.content-row')
  const valueRows = values.locator('.content-row')
  const button = rowLabels.first().locator('.pivot-collapse-btn')
  const clicks = page.getByTestId('pivot-clicks')
  const scrollHeights = async () => [
    await rows.evaluate(element => element.scrollHeight),
    await values.evaluate(element => element.scrollHeight),
  ]
  const collapsedLabels = [...GROUP_HEADERS.slice(0, 8), 'Celkový součet']

  async function expectCollapsed() {
    await expect(rowLabels).toHaveText(collapsedLabels)
    await expect(valueRows).toHaveCount(collapsedLabels.length)
    await expect(button).not.toHaveClass(/rotate-90/)
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(button).toHaveAccessibleName('Rozbalit skupinu')
    expect(await scrollHeights()).toEqual([collapsedLabels.length * 36, collapsedLabels.length * 36])
  }

  async function expectExpanded() {
    // Group 0 holds the 13 items whose id is a multiple of 8, sorted as text;
    // the first child shares the group's row, and a subtotal closes the group
    const children = Array.from({ length: 13 }, (_, index) => `Item ${index * 8}`).sort()
    await expect(rowLabels).toHaveText([
      `Group 0${children[0]}`,
      ...children.slice(1),
      'Group 0 celkem',
      ...collapsedLabels.slice(1),
    ])
    await expect(valueRows).toHaveCount(collapsedLabels.length + 13)
    // Group 0 subtotal: ids 0, 8, …, 96 hold values 1, 9, …, 97
    await expect(valueRows.nth(13).locator('.pivot-value-item-cell')).toHaveText(['637'])
    await expect(button).toHaveClass(/rotate-90/)
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(button).toHaveAccessibleName('Sbalit skupinu')
    const height = (collapsedLabels.length + 13) * 36
    expect(await scrollHeights()).toEqual([height, height])
    // The child rows carry their own values: Item 16 (value 17) follows Item 0
    await expect(valueRows.nth(0).locator('.pivot-value-item-cell')).toHaveText(['1'])
    await expect(valueRows.nth(1).locator('.pivot-value-item-cell')).toHaveText(['17'])
  }

  await expectCollapsed()
  await button.click()
  await expectExpanded()
  await button.click()
  await expectCollapsed()
  await expect(clicks).toHaveText('0:0')

  // Enter and Space on the focused button keep their native click, and the
  // button keeps the focus after the rows under it are rebuilt
  await button.focus()
  await page.keyboard.press('Enter')
  await expectExpanded()
  await expect(button).toBeFocused()
  await page.keyboard.press('Space')
  await expectCollapsed()
  await expect(button).toBeFocused()
  await expect(clicks).toHaveText('0:0')
})

test('Pivot rows report mouse, Enter and Space activation with the row payload', async ({ page }) => {
  await openPage(page)
  // Labels sort as text: Item 0, Item 1, Item 10, …
  const row = page.locator('.pivot-content__rows .pivot-row-item').filter({ hasText: /^Item 10$/ })
  const clicks = page.getByTestId('pivot-clicks')
  const lastRow = page.getByTestId('pivot-last-row')

  // Records whether the row consumed its activation keys; a window listener runs after the row's own one
  await page.evaluate(() => {
    window.__rowKeys = []
    window.addEventListener('keydown', event => {
      if (event.target instanceof Element && event.target.matches('.pivot-row-item')) {
        window.__rowKeys.push(`${event.key}:${event.defaultPrevented}`)
      }
    })
  })

  await row.click()
  await expect(clicks).toHaveText('1:0')
  await expect(lastRow).toHaveText('Item 10')
  await row.press('Enter')
  await expect(clicks).toHaveText('2:0')
  await row.press('Space')
  await expect(clicks).toHaveText('3:0')
  // Enter and Space on the row are consumed, so Space does not scroll the rows or the page
  expect(await page.evaluate(() => window.__rowKeys)).toEqual(['Enter:true', ' :true'])
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(lastRow).toHaveText('Item 10')
})

test('Pivot keeps rows, values and headers scrolled together in both directions', async ({ page }) => {
  await openPage(page)
  const rows = page.locator('.pivot-content__rows')
  const values = page.locator('.pivot-content__values')
  const valueHeader = page.locator('.pivot-value-header')
  const scrollTop = locator => locator.evaluate(element => element.scrollTop)

  // A wheel over the label side scrolls the values with it
  await rows.hover()
  await page.mouse.wheel(0, 300)
  await expect.poll(() => scrollTop(rows)).toBeGreaterThan(0)
  await expect.poll(async () => await scrollTop(values) === await scrollTop(rows)).toBe(true)

  await values.evaluate(element => element.scrollTop = 120)
  await expect.poll(() => scrollTop(rows)).toBe(120)

  await values.evaluate(element => element.scrollLeft = 150)
  await expect.poll(() => valueHeader.evaluate(element => element.scrollLeft)).toBe(150)
  await valueHeader.evaluate(element => element.scrollLeft = 60)
  await expect.poll(() => values.evaluate(element => element.scrollLeft)).toBe(60)
})

test('Pivot scrolls a narrow row panel and its header together', async ({ page }) => {
  await openPage(page, '?narrow=true')
  const wrapper = page.locator('.pivot-content__rows').locator('..')
  const rowHeader = page.locator('.pivot-row-header')
  const scrollLeft = locator => locator.evaluate(element => element.scrollLeft)

  // The 200px row field does not fit the 120px panel
  expect(await wrapper.evaluate(element => element.scrollWidth - element.clientWidth)).toBeGreaterThan(60)
  await wrapper.evaluate(element => element.scrollLeft = 50)
  await expect.poll(() => scrollLeft(rowHeader)).toBe(50)
  await rowHeader.evaluate(element => element.scrollLeft = 20)
  await expect.poll(() => scrollLeft(wrapper)).toBe(20)
  await expect(page.locator('.pivot-content__rows .pivot-row-item').first()).toHaveText('Item 0')
})

async function applyWithoutGroupColumn(page) {
  const warning = page.locator('.pivot-performance-warning')
  await expect(warning).toContainText('Tato kontingenční tabulka může být pomalá')
  await expect(warning).toContainText(
    '100 zdrojových řádků vytvoří 101 řádků kontingenční tabulky, 9 hodnotových sloupců a 909 logických hodnotových buněk.',
  )
  await warning.getByRole('button', { name: 'Přesto spustit', exact: true }).click()
  await expect(warning).toHaveCount(0)
  await expect(page.locator('.pivot-content')).toHaveCount(1)
  await expect(page.locator('.pivot-value-header-cell')).toHaveText(GROUP_HEADERS)

  const menu = await openConfiguration(page)
  await fieldCheckbox(menu, 'group').click()
  await menu.getByRole('button', { name: 'Aplikovat', exact: true }).click()
  await expect(warning).toContainText(
    '100 zdrojových řádků vytvoří 101 řádků kontingenční tabulky, 1 hodnotových sloupců a 101 logických hodnotových buněk.',
  )

  return { warning, menu }
}

test('Pivot confirmation of a configuration change runs the new layout on demand', async ({ page }) => {
  await openPage(page, '?warning=true')
  const { warning, menu } = await applyWithoutGroupColumn(page)
  // Nothing is committed while the confirmation is pending
  await expect(page.locator('.pivot-value-header-cell')).toHaveText(GROUP_HEADERS)
  await expect(page.getByTestId('pivot-item-updates')).toHaveText('0')
  // A pointer click: the confirmation must not sit under the configuration Menu
  await warning.getByRole('button', { name: 'Přesto spustit', exact: true }).click({ timeout: 3000 })
  await expect(warning).toHaveCount(0)
  await expect(menu).toHaveCount(0)
  await expect(page.locator('.pivot-content')).toHaveCount(1)
  await expect(page.locator('.pivot-value-header-cell')).toHaveText(['value'])
  await expect(page.getByTestId('pivot-items')).toHaveText('row:name column: value:value')
  await expect(page.getByTestId('pivot-item-updates')).toHaveText('1')
})

test('Pivot confirmation of a configuration change can be declined', async ({ page }) => {
  await openPage(page, '?warning=true')
  const { warning } = await applyWithoutGroupColumn(page)
  await warning.getByRole('button', { name: 'Zpět do konfigurace', exact: true }).dispatchEvent('click')
  await expect(warning).toHaveCount(0)
  await expect(page.locator('.pivot-value-header-cell')).toHaveText(GROUP_HEADERS)
  await expect(page.getByTestId('pivot-items')).toHaveText('row:name column:group value:value')
  await expect(page.getByTestId('pivot-item-updates')).toHaveText('0')
})

// The confirmation lies outside the configuration Menu, so answering it used to count as an outside click
// that closed the Menu (and with it the draft) in most runs
test('Pivot "return to configuration" keeps the configuration and its draft open', async ({ page }) => {
  await openPage(page, '?warning=true')
  const { warning, menu } = await applyWithoutGroupColumn(page)
  await warning.getByRole('button', { name: 'Zpět do konfigurace', exact: true }).dispatchEvent('click')
  await expect(warning).toHaveCount(0)
  // A close starts with the click and ends after the Menu's leave transition, so
  // only a window longer than that shows that none started (no event marks its absence)
  for (let check = 0; check < 5; check++) {
    await expect(menu).toBeVisible()
    await expect(roleFields(menu, 'column')).toHaveCount(0)
    await expect(fieldCheckbox(menu, 'group')).toHaveAttribute('aria-checked', 'false')
    await page.waitForTimeout(250)
  }
  // The kept draft can still be applied
  await menu.getByRole('button', { name: 'Aplikovat', exact: true }).click()
  await expect(warning).toContainText('1 hodnotových sloupců')
})

test('Pivot "return to configuration" on the first load opens the configuration', async ({ page }) => {
  await openPage(page, '?warning=true')
  const warning = page.locator('.pivot-performance-warning')
  await warning.getByRole('button', { name: 'Zpět do konfigurace', exact: true }).click()
  await expect(warning).toHaveCount(0)
  await expect(configurationMenu(page)).toBeVisible()
  await expect(page.locator('.pivot-empty')).toHaveCount(0)
})
