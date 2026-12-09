import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

// The Table's row view is a `table`, or a `grid` when it is editable or selectable (as gentl-solid);
// the card view has no table roles.

async function openCore(page, query = '', role = 'table') {
  await page.goto(`/cs-CZ/release-table-core${query}`)
  const fixture = page.getByTestId('table-core')
  await expect(fixture).toHaveAttribute('data-ready', 'true')

  return fixture.getByRole(role)
}

async function openInteractions(page, query = '') {
  await page.goto(`/cs-CZ/release-table-header-interactions${query}`)
  const fixture = page.getByTestId('release-table-interactions')
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expect(fixture.getByTestId('fetch-count')).not.toHaveText('0')
  await expect(page.locator('.table-loading')).toHaveCount(0)

  return fixture
}

test('a read-only row view is a table with header, rows, cells and their indexes', async ({ page }) => {
  const grid = await openCore(page, '', 'table')

  // 83 rows and the header row; ten rows on the first page
  await expect(grid).toHaveAttribute('aria-rowcount', '84')
  await expect(grid).toHaveAttribute('aria-colcount', '2')

  const header = grid.getByRole('row').first()
  await expect(header).toHaveAttribute('aria-rowindex', '1')
  await expect(header.getByRole('columnheader')).toHaveCount(2)
  await expect(header.getByRole('columnheader').nth(1)).toHaveAttribute('aria-colindex', '2')

  const firstRow = grid.locator('.table-content [role="row"]').first()
  await expect(firstRow).toHaveAttribute('aria-rowindex', '2')
  await expect(firstRow.getByRole('cell')).toHaveText(['Item 0', 'Group 0'])
  await expect(firstRow.getByRole('cell').nth(1)).toHaveAttribute('aria-colindex', '2')
  await expect(page.getByRole('grid')).toHaveCount(0)

  // The second page continues the row indexes of the first
  await page.locator('.table-pagination').getByRole('button', { name: '2', exact: true }).click()
  await expect(grid.locator('.table-content [role="row"]').first()).toHaveAttribute('aria-rowindex', '12')
})

test('selectable rows make a grid and report their state; the checkboxes are named', async ({ page }) => {
  const fixture = await openInteractions(page, '?selection=multi')
  const grid = fixture.getByRole('grid')

  await expect(grid).toHaveAttribute('aria-multiselectable', 'true')
  await expect(grid.getByRole('columnheader').first().getByRole('checkbox')).toHaveAccessibleName('Vybrat všechny řádky')

  const row = grid.locator('.table-content [role="row"]').first()
  const checkbox = row.getByRole('checkbox', { name: 'Vybrat řádek' })
  await expect(row.getByRole('gridcell').first()).toBeVisible()
  await expect(row).toHaveAttribute('aria-selected', 'false')

  await checkbox.click()
  await expect(row).toHaveAttribute('aria-selected', 'true')
})

test('sorted columns report aria-sort', async ({ page }) => {
  const fixture = await openInteractions(page)
  const name = fixture.getByRole('columnheader', { name: /^Name/ })
  await expect(fixture.getByRole('table')).toHaveCount(1)

  await expect(name).toHaveAttribute('aria-sort', 'none')
  await fixture.locator('.th[data-column="name"] .filter-btn').click()
  await page.locator('[data-cy="sort-asc"]').click()
  await expect(name).toHaveAttribute('aria-sort', 'ascending')
})

test('the card view has no table roles', async ({ page }) => {
  const fixture = await openInteractions(page, '?cards=default')

  await fixture.getByRole('button', { name: 'Width 700', exact: true }).click()
  await expect(fixture.locator('[data-view="card"]').first()).toBeVisible()
  await expect(fixture.getByRole('table')).toHaveCount(0)
  await expect(fixture.getByRole('row')).toHaveCount(0)

  await fixture.getByRole('button', { name: 'Width 1100', exact: true }).click()
  await expect(fixture.getByRole('table')).toHaveCount(1)
})

test('an empty table keeps a row with one spanning cell', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-table-pivot-dom?controls=true&feature=filterChips&empty=true')
  const grid = page.getByTestId('table').getByRole('table')

  await expect(grid.locator('.table-empty')).toContainText('Žádná data')
  // The header, the empty state and the static totals
  await expect(grid.getByRole('row')).toHaveCount(3)
  await expect(grid).toHaveAttribute('aria-rowcount', '2')
  await expect(grid.locator('.table-empty').getByRole('cell')).toHaveAttribute('aria-colspan', '3')
})

test('the totals row is the table\'s last row', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-table-pivot-dom')
  const grid = page.getByTestId('table').getByRole('table')
  const totals = grid.locator('[data-slot="totals-row"]')

  await expect(totals).toHaveAttribute('role', 'row')
  await expect.poll(async () => {
    return [await totals.getAttribute('aria-rowindex'), await grid.getAttribute('aria-rowcount')]
  }).toEqual(['102', '102'])
  await expect(totals.getByRole('cell').first()).toHaveAttribute('aria-colindex', '1')
})

test('an editable table is a grid that keeps its cell navigation', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-table-edit')
  const grid = page.getByRole('grid').first()

  await expect(grid.locator('.table-content [role="row"]').first().getByRole('gridcell').first()).toBeVisible()
  await expect(grid.locator('.table-content [tabindex="0"]')).toHaveCount(1)
  await expect(grid.locator('.table-content [tabindex="0"]')).toHaveAttribute('data-editable')
})
