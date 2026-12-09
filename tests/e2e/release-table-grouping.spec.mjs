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

test('arrow keys move through the rows in the order shown, past group rows and collapsed groups', async ({ page }) => {
  const { table } = await open(page, '?group=(department.asc)&editable')
  const cell = name => dataRow(table, name).locator('.td[data-field="name"]')

  // Person 22 is IT's last row; Sales starts with Person 1
  await cell('Person 22').focus()
  await page.keyboard.press('ArrowDown')
  await expect(cell('Person 1')).toBeFocused()

  await groupRow(table, 'Sales').getByRole('button', { name: 'Sbalit Sales' }).click()
  await cell('Person 22').focus()
  await page.keyboard.press('ArrowDown')
  await expect(cell('Person 3')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(cell('Person 22')).toBeFocused()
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
