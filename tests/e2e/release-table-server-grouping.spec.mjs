import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

// Server grouping (gentl-solid's `table-server-grouping.spec.ts`): level 1 from `loadGroups`, a group's child groups
// the same way, its rows through `loadData` two at a time (`groupPageSize: 2`), with the group's filters among the
// column filters. The fixture lists what the Table asked.

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-table-grouping'

async function open(page, query = '') {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`${PAGE}?server${query}`)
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
const toggle = (table, label) => groupRow(table, label).locator('[data-slot="group-toggle"]')
const dataRows = table => table.locator('.tr[data-view="row"]')
const requests = async page => JSON.parse(await page.getByTestId('requests').textContent())

test('level 1 comes from loadGroups, collapsed, with the server\'s counts and sums', async ({ page }) => {
  const { table } = await open(page, '&group=(department.asc)')

  await expect(groupRows(table).locator('[data-slot="group-name"]')).toHaveText(['IT', 'Sales', 'Support', '(prázdné)'])
  await expect(groupRow(table, 'IT').locator('[data-slot="group-count"]')).toHaveText('Řádků: 6')
  await expect(groupRow(table, 'IT').locator('[data-slot="group-cell"][data-field="salary"]')).toHaveText(/72\s000$/)
  await expect(toggle(table, 'Sales')).toHaveAttribute('aria-expanded', 'false')
  await expect(dataRows(table)).toHaveCount(0)

  // The first call brings the metadata; then level 1, and no group's rows until one opens
  await expect.poll(() => requests(page)).toEqual(['rows', 'groups -'])
  await expect(table.locator('.total-rows')).toContainText('24')
})

test('opening a group loads its rows two at a time; Load more asks for the next two', async ({ page }) => {
  const { table } = await open(page, '&group=(department.asc)')

  await toggle(table, 'Sales').click()
  await expect(dataRows(table).locator('.td[data-field="name"]')).toHaveText(['Person 1', 'Person 5'])
  const more = table.locator('[data-slot="group-load-more"]')
  await expect(more).toHaveText('Načíst další · zbývá 4')
  expect((await requests(page)).at(-1)).toBe('rows Sales 0+2')

  await more.click()
  await expect(dataRows(table).locator('.td[data-field="name"]')).toHaveText(['Person 1', 'Person 5', 'Person 9', 'Person 13'])
  await expect(more).toHaveText('Načíst další · zbývá 2')
  expect((await requests(page)).at(-1)).toBe('rows Sales 2+2')

  // Collapsed and opened again, the group keeps what it loaded
  await toggle(table, 'Sales').click()
  await expect(dataRows(table)).toHaveCount(0)
  await toggle(table, 'Sales').click()
  await expect(dataRows(table)).toHaveCount(4)
  expect((await requests(page)).at(-1)).toBe('rows Sales 2+2')
})

test('a group above the last level loads its child groups, collapsed; the inner group loads its rows', async ({ page }) => {
  const { table } = await open(page, '&group=(department.asc,started:year.desc)')

  await toggle(table, 'Sales').click()
  await expect(groupRows(table).locator('[data-slot="group-name"]')).toHaveText(['IT', 'Sales', '2024', '2023', '2022', 'Support', '(prázdné)'])
  expect((await requests(page)).at(-1)).toBe('groups Sales')
  await expect(groupRows(table).nth(2).locator('[data-slot="group-toggle"]')).toHaveAttribute('aria-expanded', 'false')

  await groupRows(table).nth(2).locator('[data-slot="group-toggle"]').click()
  await expect(dataRows(table).locator('.td[data-field="name"]')).toHaveText(['Person 9', 'Person 21'])
  expect((await requests(page)).at(-1)).toBe('rows Sales/2024 0+2')
  await expect(table.locator('[data-slot="group-load-more"]')).toHaveCount(0)
})

test('a failed load offers Retry, which loads the group', async ({ page }) => {
  const { table } = await open(page, '&fail&group=(department.asc)')

  await toggle(table, 'Sales').click()
  const line = table.locator('[data-slot="group-more"][data-status="error"]')
  await expect(line).toContainText('Sales se nepodařilo načíst')

  await line.locator('[data-slot="group-retry"]').click()
  await expect(dataRows(table).locator('.td[data-field="name"]')).toHaveText(['Person 1', 'Person 5'])
  await expect(line).toHaveCount(0)
})

test('the search asks level 1 again and drops what the groups loaded before', async ({ page }) => {
  const { table } = await open(page, '&group=(department.asc)')

  await toggle(table, 'Sales').click()
  await expect(dataRows(table)).toHaveCount(2)

  await table.locator('input[name="_search"]').fill('Person 1')
  // People 1 and 10–19: Sales has 1, 13 and 17
  await expect(groupRow(table, 'Sales').locator('[data-slot="group-count"]')).toHaveText('Řádků: 3')
  await expect(dataRows(table).locator('.td[data-field="name"]')).toHaveText(['Person 1', 'Person 13'])
  await expect(table.locator('[data-slot="group-load-more"]')).toHaveText('Načíst další · zbývá 1')

  const asked = await requests(page)
  expect(asked.slice(asked.lastIndexOf('groups -'))).toEqual(['groups -', 'rows Sales 0+2'])
})

test('grouping the rows shown ungrouped asks level 1 and opens none of its groups', async ({ page }) => {
  const { fixture, table } = await open(page)

  await expect(dataRows(table).first()).toBeVisible()
  const before = (await requests(page)).length
  await fixture.getByRole('button', { name: 'By department', exact: true }).click()
  await expect(groupRows(table)).toHaveCount(4)
  await expect(dataRows(table)).toHaveCount(0)
  expect((await requests(page)).slice(before)).toEqual(['groups -'])

  // Ungrouped again, the rows load as before (from the first page)
  const grouped = (await requests(page)).length
  await fixture.getByRole('button', { name: 'No groups', exact: true }).click()
  await expect(dataRows(table).first()).toBeVisible()
  expect((await requests(page))[grouped]).toBe('rows')
})

test('pagination steps aside while grouped on the server, and comes back ungrouped', async ({ page }) => {
  const { fixture, table } = await open(page, '&paged&group=(department.asc)')

  await expect(groupRows(table)).toHaveCount(4)
  await expect(table.locator('.table-pagination, [data-slot="pagination"]')).toHaveCount(0)

  await toggle(table, 'Sales').click()
  await expect(dataRows(table)).toHaveCount(2)
  expect((await requests(page)).at(-1)).toBe('rows Sales 0+2')

  await fixture.getByRole('button', { name: 'No groups', exact: true }).click()
  await expect(dataRows(table).first()).toBeVisible()
  await expect(table.locator('.table-pagination, [data-slot="pagination"]').first()).toBeVisible()
})

test('in the card view a group\'s cards load the same way, with Load more under them', async ({ page }) => {
  const { table } = await open(page, '&cards&group=(department.asc)')
  const heading = table.locator('[data-slot="card-group"]').filter({ hasText: 'Sales' })

  await heading.locator('[data-slot="group-toggle"]').click()
  await expect(table.getByText('Person 5', { exact: true })).toBeVisible()
  await expect(table.locator('[data-slot="group-load-more"]')).toHaveText('Načíst další · zbývá 4')
  await table.locator('[data-slot="group-load-more"]').click()
  await expect(table.getByText('Person 13', { exact: true })).toBeVisible()
})

test('open server groups with Load more and a failed group pass axe', async ({ page }) => {
  const { table } = await open(page, '&fail&group=(department.asc)&editable')

  await toggle(table, 'Sales').click()
  await expect(table.locator('[data-slot="group-more"][data-status="error"]')).toBeVisible()
  await toggle(table, 'IT').click()
  await expect(table.locator('[data-slot="group-load-more"]')).toBeVisible()

  const result = await new AxeBuilder({ page })
    .include('[data-testid="release-table-grouping"] [data-slot="table"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(result.violations).toEqual([])
})
