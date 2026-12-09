import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-table-grouping'

async function open(page, query = '') {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`${PAGE}${query}`)
  const fixture = page.getByTestId('release-table-grouping')
  await expect(fixture).toHaveAttribute('data-ready', 'true')

  return { fixture, table: fixture.locator('[data-slot="table"]').first() }
}

const groupRows = table => table.locator('[data-slot="group-row"]')
function groupRow(table, label) {
  return groupRows(table).filter({
    has: table.page().locator('[data-slot="group-name"]').getByText(label, { exact: true }),
  })
}
function dataRow(table, name) {
  return table.locator('.tr[data-view="row"]')
    .filter({ has: table.page().getByText(name, { exact: true }) })
}
const readJson = async (page, id) => JSON.parse(await page.getByTestId(id).textContent())

test('rows group under group rows, ordered by key with the empty group last, each with its count and sum', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)')

  await expect(groupRows(table).locator('[data-slot="group-name"]')).toHaveText(['IT', 'Sales', 'Support', '(prázdné)'])
  await expect(groupRow(table, 'IT').locator('[data-slot="group-count"]')).toHaveText('Řádků: 6')

  // The sum sits in the salary column, named for screen readers
  const sum = groupRow(table, 'IT').locator('[data-slot="group-cell"][data-field="salary"]')
  await expect(sum).toHaveText(/^Součet: Salary: 72\s000$/)
  await expect(sum.locator('.sr-only')).toHaveText('Součet: Salary:')

  // The row's full name; a read-only table stays a `table` without levels
  const it = groupRow(table, 'IT')
  await expect(it).toHaveAttribute('aria-label', /^IT, Řádků: 6, Součet: Salary 72\s000$/)
  await expect(it.locator('[data-slot="group-label"]')).toHaveAttribute('role', 'rowheader')
  await expect(table.locator('[data-slot="grid"]')).toHaveAttribute('role', 'table')
  await expect(it).not.toHaveAttribute('aria-level')

  // The rows follow their group row: IT's rows are 2, 6, 10 ...
  const lines = table.locator('[data-slot="content"] .tr')
  await expect(lines.nth(0)).toHaveAttribute('data-kind', 'group')
  await expect(lines.nth(1)).toContainText('Person 2')
  await expect(lines.nth(7)).toHaveAttribute('data-kind', 'group')
  await expect(lines.nth(7)).toContainText('Sales')
})

test('a group collapses from its toggle or its label, and v-model:collapsed-groups follows', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)')
  const announcer = page.locator('[data-ui-sdk-announcer=""]')

  await groupRow(table, 'IT').getByRole('button', { name: 'Sbalit IT' }).click()
  await expect(dataRow(table, 'Person 2')).toHaveCount(0)
  expect(await readJson(page, 'collapsed-groups')).toEqual(['department:value=IT'])
  await expect(announcer).toHaveText('IT sbaleno, skrytých řádků: 6')
  await expect(groupRow(table, 'IT').locator('[data-slot="group-toggle"]')).toHaveAttribute('aria-expanded', 'false')

  // Sales follows IT straight away, and its rows count from there
  const lines = table.locator('[data-slot="content"] .tr')
  await expect(lines.nth(1)).toContainText('Sales')
  await expect(lines.nth(1)).toHaveAttribute('aria-rowindex', '3')

  // A click on the label opens it again
  await groupRow(table, 'IT').locator('[data-slot="group-name"]').click()
  await expect(dataRow(table, 'Person 2')).toBeVisible()
  expect(await readJson(page, 'collapsed-groups')).toEqual([])
  await expect(announcer).toHaveText('IT rozbaleno')
})

test('a selectable table becomes a treegrid with levels while grouped', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)&select')

  await expect(table.locator('[data-slot="grid"]')).toHaveAttribute('role', 'treegrid')
  const it = groupRow(table, 'IT')
  await expect(it).toHaveAttribute('aria-level', '1')
  await expect(it).toHaveAttribute('aria-expanded', 'true')
  await expect(it).toHaveAttribute('aria-posinset', '1')
  await expect(it).toHaveAttribute('aria-setsize', '4')
  await expect(dataRow(table, 'Person 2')).toHaveAttribute('aria-level', '2')

  await page.getByRole('button', { name: 'No groups' }).click()
  await expect(table.locator('[data-slot="grid"]')).toHaveAttribute('role', 'grid')
  await expect(groupRows(table)).toHaveCount(0)
  await expect(dataRow(table, 'Person 2')).not.toHaveAttribute('aria-level')
})

test('one field twice: months under their year, labelled without the year', async ({ page }) => {
  const { table } = await open(page, '?group=(started:year.desc,started:month.asc)')

  const names = groupRows(table).locator('[data-slot="group-name"]')
  await expect(names.nth(0)).toHaveText('2024')
  await expect(names.nth(1)).toHaveText('březen')
  await expect(groupRow(table, '2024')).toHaveAttribute('data-level', '1')
  await expect(groupRows(table).nth(1)).toHaveAttribute('data-level', '2')
  await expect(groupRow(table, '2024').locator('[data-slot="group-count"]')).toHaveText('Řádků: 8')
})

test('groups order by their size, and a groupBy change keeps only the collapsed ids that still exist', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)')

  await groupRow(table, 'Sales').getByRole('button', { name: 'Sbalit Sales' }).click()
  await page.getByRole('button', { name: 'By year and month' }).click()
  await expect(groupRow(table, '2024')).toBeVisible()
  expect(await readJson(page, 'collapsed-groups')).toEqual([])

  await page.getByRole('button', { name: 'By department size' }).click()
  // Every department has 6 rows: ties fall back to the key, the empty group last
  await expect(groupRows(table).locator('[data-slot="group-name"]')).toHaveText(['IT', 'Sales', 'Support', '(prázdné)'])
})

test('new groups start collapsed with defaultExpanded false, or below level 1 with defaultExpanded 1', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)&collapsed')

  await expect(groupRows(table)).toHaveCount(4)
  await expect(table.locator('.tr[data-view="row"]')).toHaveCount(0)
  expect(await readJson(page, 'collapsed-groups')).toHaveLength(4)

  await open(page, '?group=(started:year.desc,started:month.asc)&level1')
  await expect(groupRow(table, '2024').locator('[data-slot="group-toggle"]')).toHaveAttribute('aria-expanded', 'true')
  await expect(groupRows(table).nth(1).locator('[data-slot="group-toggle"]')).toHaveAttribute('aria-expanded', 'false')
  await expect(table.locator('.tr[data-view="row"]')).toHaveCount(0)
})

test('a row detail opens inside its group and counts in the row indices', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)&detail')

  await table.getByRole('button', { name: 'Zobrazit podrobnosti: Person 2', exact: true }).click()
  await expect(table.getByTestId('detail-content')).toHaveText('Detail of Person 2')

  // Group row 2, Person 2 is 3, its detail 4, Person 6 is 5
  await expect(dataRow(table, 'Person 2')).toHaveAttribute('aria-rowindex', '3')
  await expect(dataRow(table, 'Person 6')).toHaveAttribute('aria-rowindex', '5')
  await expect(table.locator('[data-slot="grid"]')).toHaveAttribute('aria-rowcount', '-1')
})

test('card view: a heading with its toggle above each group of cards', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)&cards')

  const heading = table.getByRole('heading', { name: /IT/ })
  await expect(heading).toHaveAttribute('aria-level', '3')
  await expect(table.locator('[data-slot="card-group"]').first()).toContainText(/Součet: Salary\s*72\s000/)

  await heading.getByRole('button', { name: 'Sbalit IT' }).click()
  await expect(table.locator('.tr[data-view="card"]').filter({ has: page.getByText('Person 2', { exact: true }) })).toHaveCount(0)
  await expect(table.locator('[data-slot="card-group"]').nth(1)).toContainText('Sales')
})

test('arrow keys stop on group rows: → opens, ← closes or goes to the parent, ↓ goes on into the rows', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)&editable')
  const cell = name => dataRow(table, name).locator('.td[data-field="name"]')
  const label = name => groupRow(table, name).locator('[data-slot="group-label"]')

  // Person 22 is IT's last row: ↓ stops on the Sales group row, then goes on to Person 1
  await cell('Person 22').focus()
  await page.keyboard.press('ArrowDown')
  await expect(label('Sales')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(cell('Person 1')).toBeFocused()

  // ← from a row's first cell goes to its group row; ← there collapses, → opens again
  await page.keyboard.press('ArrowLeft')
  await expect(label('Sales')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(dataRow(table, 'Person 1')).toHaveCount(0)
  await expect(groupRow(table, 'Sales').locator('[data-slot="group-toggle"]')).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('ArrowRight')
  await expect(cell('Person 1')).toBeVisible()

  // A collapsed group is one line: ↑ from the Support group row lands on Sales', then on Person 21 above it
  await label('Sales').focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowDown')
  await expect(label('Support')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(label('Sales')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(cell('Person 22')).toBeFocused()
})

test('Shift+Space on a group row selects its rows, Enter folds it', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)&editable&select')
  const label = groupRow(table, 'IT').locator('[data-slot="group-label"]')

  await label.focus()
  await page.keyboard.press('Shift+Space')
  await expect(table.locator('.tr[data-view="row"][data-selected]')).toHaveCount(6)
  await page.keyboard.press('Enter')
  await expect(dataRow(table, 'Person 2')).toHaveCount(0)
})

test('nested group rows: ← from a collapsed inner group goes to its parent', async ({ page }) => {
  const { table } = await open(page, '?group=(started:year.desc,started:month.asc)&editable&level1')
  const label = groupRows(table).nth(1).locator('[data-slot="group-label"]')

  await label.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(groupRow(table, '2024').locator('[data-slot="group-label"]')).toBeFocused()
})

test("a group row's checkbox selects its rows, and shows when only some are selected", async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)&select')
  const groupBox = groupRow(table, 'IT').getByRole('checkbox', { name: 'Vybrat řádky skupiny IT' })

  await groupBox.click()
  await expect(table.locator('.tr[data-view="row"][data-selected]')).toHaveCount(6)
  await expect(dataRow(table, 'Person 2')).toHaveAttribute('aria-selected', 'true')
  await expect(dataRow(table, 'Person 1')).toHaveAttribute('aria-selected', 'false')
  await expect(groupBox).toBeChecked()

  await dataRow(table, 'Person 2').getByRole('checkbox', { name: 'Vybrat řádek' }).click()
  await expect(groupBox).toHaveAttribute('aria-checked', 'mixed')

  // A partly selected group selects the rest, then a full one clears
  await groupBox.click()
  await expect(table.locator('.tr[data-view="row"][data-selected]')).toHaveCount(6)
  await groupBox.click()
  await expect(table.locator('.tr[data-view="row"][data-selected]')).toHaveCount(0)
})

test('the Table reads group= from the URL and writes the levels back there', async ({ page }) => {
  const { table } = await open(page, '?url&group=(department.asc)')

  await expect(groupRows(table).locator('[data-slot="group-name"]')).toHaveText(['IT', 'Sales', 'Support', '(prázdné)'])
  await expect(page.getByTestId('group-by')).toHaveText('(department.asc)')

  await page.getByRole('button', { name: 'By year and month' }).click()
  await expect(groupRow(table, '2024')).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('group')).toBe('(started:year.desc,started:month.asc)')
  // Params that are not the Table's stay
  expect(new URL(page.url()).searchParams.has('url')).toBe(true)

  await page.getByRole('button', { name: 'No groups' }).click()
  await expect(groupRows(table)).toHaveCount(0)
  await expect.poll(() => new URL(page.url()).searchParams.has('group')).toBe(false)
})

test('the request sorts by the levels that follow their field first, then by the column sort', async ({ page }) => {
  await open(page, '?url&group=(started:year.desc,started:month.asc,department.asc@count)')

  // Months under years: one sort on `started`; a level ordered by its size adds none
  await expect(page.getByTestId('fetch-order')).toHaveText('started.desc')
})

test('a layout with group= groups, and one without it ungroups', async ({ page }) => {
  const { table } = await open(page, '?url')
  const menuButton = page.locator('.table-toolbar-btn').filter({ hasText: 'Použít rozložení' })

  await menuButton.click()
  await page.locator('.menu').getByText('By department', { exact: true }).click()
  await expect(groupRows(table)).toHaveCount(4)
  await expect.poll(() => new URL(page.url()).searchParams.get('group')).toBe('(department.asc)')
  await expect(page.getByTestId('fetch-order')).toHaveText('department.asc')

  await menuButton.click()
  await page.locator('.menu').getByText('Plain', { exact: true }).click()
  await expect(groupRows(table)).toHaveCount(0)
  await expect.poll(() => new URL(page.url()).searchParams.has('group')).toBe(false)
})

test("the levels are saved with the table's state and come back after a reload", async ({ page }) => {
  const { table } = await open(page, '?stored')

  await page.getByRole('button', { name: 'By department', exact: true }).click()
  await expect(groupRows(table)).toHaveCount(4)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('release-table-grouping') ?? '')).toContain('group=(department.asc)')

  await page.reload()
  await expect(page.getByTestId('release-table-grouping')).toHaveAttribute('data-ready', 'true')
  await expect(groupRows(table)).toHaveCount(4)
  await expect(page.getByTestId('group-by')).toHaveText('(department.asc)')
})

test('the chips show the levels; Alt+arrows move a level and a press removes it', async ({ page }) => {
  const { table } = await open(page, '?group=(started:year.desc,department.asc)')
  const grouping = table.getByRole('group', { name: 'Seskupení' })
  const chips = grouping.locator('[data-slot="grouping-chip"]')

  await expect(chips).toHaveText([/Started\s*· rok/, /Department/])
  await expect(chips.nth(0)).toHaveAccessibleName('Odebrat úroveň seskupení 1: Started · rok')

  await chips.nth(0).focus()
  await page.keyboard.press('Alt+ArrowRight')
  await expect(page.getByTestId('group-by')).toHaveText('(department.asc,started:year.desc)')
  await expect(grouping.locator('[data-level="started:year"]')).toBeFocused()
  await expect(groupRows(table).first().locator('[data-slot="group-name"]')).toHaveText('IT')

  // Removing the first level: the focus moves to the chip now in its place
  await chips.nth(0).click()
  await expect(page.getByTestId('group-by')).toHaveText('(started:year.desc)')
  await expect(grouping.locator('[data-level="started:year"]')).toBeFocused()

  await chips.nth(0).click()
  await expect(grouping).toHaveCount(0)
  await expect(groupRows(table)).toHaveCount(0)
})

test('the Group by menu adds a level from a column and its grouping, with the groups each makes', async ({ page }) => {
  const { table } = await open(page)

  await table.locator('[data-slot="group-by-button"]').click()
  // One menu is open: its pages replace each other inside it
  const menu = page.locator('.menu')
  await expect(menu.locator('[data-slot="group-by-search"]')).toBeVisible()

  // Ungrouped, it opens on the columns; a text column offers its value or its first letter
  await menu.locator('[data-slot="group-by-option"]', { hasText: 'Department' }).click()
  await expect(menu.locator('[data-slot="group-by-groupings"] button', { hasText: 'Hodnota' })).toHaveAttribute('aria-pressed', 'true')
  await menu.locator('[data-slot="group-by-confirm"]').click()
  await expect(page.getByTestId('group-by')).toHaveText('(department.asc)')
  await expect(menu.locator('[data-slot="group-by-levels"] li')).toHaveCount(1)

  // A date column opens its groupings, each with its number of groups among the loaded rows
  await menu.locator('[data-slot="group-by-add"]').click()
  await menu.locator('[data-slot="group-by-option"]', { hasText: 'Started' }).click()
  const year = menu.locator('[data-slot="group-by-groupings"] button').filter({ has: page.getByText('Rok', { exact: true }) })
  await expect(year).toContainText('Skupin: 3')
  await year.click()
  await expect(year).toHaveAttribute('aria-pressed', 'true')
  await menu.getByRole('button', { name: 'Sestupně' }).click()
  await menu.locator('[data-slot="group-by-confirm"]').click()

  await expect(page.getByTestId('group-by')).toHaveText('(department.asc,started:year.desc)')
  await expect(groupRows(table).nth(1).locator('[data-slot="group-name"]')).toHaveText('2024')
})

test('a level opens to change its order; Alt+arrows reorder the levels; Clear ungroups', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc,started:year.desc)')

  await table.locator('[data-slot="group-by-button"]').click()
  const menu = page.locator('.menu')
  const levels = menu.locator('[data-slot="group-by-levels"] [data-slot="group-by-option"]')
  await expect(levels).toHaveText([/Department/, /Started · rok/])

  // Order the departments by their size, largest first
  await levels.nth(0).click()
  await menu.getByRole('button', { name: 'Velikost skupiny' }).click()
  await menu.getByRole('button', { name: 'Sestupně' }).click()
  await expect(page.getByTestId('group-by')).toHaveText('(department.desc@count,started:year.desc)')
  await menu.locator('[data-slot="group-by-back"]').click()

  await levels.nth(1).focus()
  await page.keyboard.press('Alt+ArrowUp')
  await expect(page.getByTestId('group-by')).toHaveText('(started:year.desc,department.desc@count)')
  await expect(menu.locator('[data-level="started:year"]')).toBeFocused()

  await menu.locator('[data-slot="group-by-clear"]').click()
  await expect(groupRows(table)).toHaveCount(0)
  await expect(page.getByTestId('group-by')).toHaveText('')
})

test('Collapse all and Expand all in the menu act on the groups', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)')

  await table.locator('[data-slot="group-by-button"]').click()
  await page.locator('[data-slot="group-by-collapse-all"]').click()
  await expect(table.locator('.tr[data-view="row"]')).toHaveCount(0)
  expect(await readJson(page, 'collapsed-groups')).toHaveLength(4)

  await page.locator('[data-slot="group-by-expand-all"]').click()
  await expect(dataRow(table, 'Person 2')).toBeVisible()
  expect(await readJson(page, 'collapsed-groups')).toEqual([])
})

test('the group row of the rows at the top stays pinned while they scroll by', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)')
  const scroller = table.locator('[data-slot="virtual-scroller"]').first()

  // Groups start at lines 0 (IT), 7 (Sales), 14 (Support) and 21 (empty); every line is 36px
  await scroller.evaluate(el => el.scrollTop = 10 * 36)
  const active = table.locator('[data-slot="row"][data-sticky-active]')
  await expect(active.locator('[data-slot="group-name"]')).toHaveText('Sales')

  const box = await active.boundingBox()
  const viewport = await scroller.boundingBox()
  expect(Math.abs(box.y - viewport.y)).toBeLessThan(2)
})

test('↑ scrolls a cell out from under the pinned group row, and a pinned group row keeps its focus', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)&editable')
  const scroller = table.locator('[data-slot="virtual-scroller"]').first()
  const cell = name => dataRow(table, name).locator('.td[data-field="name"]')

  await scroller.evaluate(el => el.scrollTop = 11 * 36)
  await cell('Person 21').focus()
  for (const name of ['Person 17', 'Person 13', 'Person 9']) {
    await page.keyboard.press('ArrowUp')
    await expect(cell(name)).toBeFocused()
    const pinned = await table.locator('[data-slot="row"][data-sticky-active]').boundingBox()
    const box = await cell(name).boundingBox()
    expect(box.y).toBeGreaterThanOrEqual(pinned.y + pinned.height - 1)
  }

  // The Sales group row stays focused when it becomes the pinned one, and ← still folds it
  const sales = groupRow(table, 'Sales').locator('[data-slot="group-label"]')
  await scroller.evaluate(el => el.scrollTop = 0)
  await sales.focus()
  await scroller.evaluate(el => el.scrollTop = 300)
  await expect(table.locator('[data-slot="row"][data-sticky-active] [data-slot="group-name"]')).toHaveText('Sales')
  await expect(sales).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(dataRow(table, 'Person 1')).toHaveCount(0)
})
