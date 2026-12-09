import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'
import { isMacWebKit } from './keyboard.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-table-row-detail'

async function open(page, query = '') {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`${PAGE}${query}`)
  const fixture = page.getByTestId('release-table-row-detail')
  await expect(fixture).toHaveAttribute('data-ready', 'true')

  return { fixture, table: fixture.locator('[data-slot="table"]').first() }
}

function toggle(table, name, open = false) {
  return table.getByRole('button', {
    name: `${open ? 'Skrýt' : 'Zobrazit'} podrobnosti: ${name}`,
    exact: true,
  })
}
const region = (table, name) => table.getByRole('region', { name: `Podrobnosti: ${name}`, exact: true })
function rowOf(table, name, view = 'row') {
  return table.locator(`.tr[data-view="${view}"]`)
    .filter({ has: table.page().getByText(name, { exact: true }) })
}
const readJson = async (page, id) => JSON.parse(await page.getByTestId(id).textContent())

test('a row opens its detail under it, as a row of the grid, and follows v-model', async ({ page, browserName }) => {
  const { table } = await open(page)
  const grid = table.locator('[data-slot="grid"]')

  await toggle(table, 'Person 1').click()
  await expect(region(table, 'Person 1')).toContainText('Detail of Person 1')
  expect(await readJson(page, 'expanded-keys')).toEqual([1])

  // The toggle names its panel; the detail row follows its row and spans every column
  const opened = toggle(table, 'Person 1', true)
  await expect(opened).toHaveAttribute('aria-expanded', 'true')
  const panelId = await opened.getAttribute('aria-controls')
  await expect(region(table, 'Person 1')).toHaveAttribute('id', panelId)

  const detailRow = table.locator('[data-slot="detail-row"][data-detail-key="1"]')
  await expect(detailRow).toHaveAttribute('role', 'row')
  await expect(detailRow.locator('[data-slot="detail-cell"]')).toHaveAttribute('aria-colspan', '4')
  await expect(table.locator('.tr[data-expanded]')).toHaveCount(1)

  // Rows count the open detail rows before them; the total is unknown while one is open
  const rowIndex = name => rowOf(table, name).getAttribute('aria-rowindex')
  expect(await rowIndex('Person 1')).toBe('2')
  expect(await detailRow.getAttribute('aria-rowindex')).toBe('3')
  expect(await rowIndex('Person 2')).toBe('4')
  await expect(grid).toHaveAttribute('aria-rowcount', '-1')

  // The panel sits under its row, not beside it
  const rowBox = await rowOf(table, 'Person 1').boundingBox()
  const panelBox = await region(table, 'Person 1').boundingBox()
  expect(panelBox.y).toBeGreaterThanOrEqual(rowBox.y + rowBox.height - 1)

  await opened.click()
  await expect(region(table, 'Person 1')).toHaveCount(0)
  expect(await readJson(page, 'expanded-keys')).toEqual([])
  expect(await rowIndex('Person 2')).toBe('3')
  await expect(grid).not.toHaveAttribute('aria-rowcount', '-1')

  // Opened through the exposed method, and closed from inside its panel: the focus goes back to its toggle
  await page.getByRole('button', { name: 'Open row 5' }).click()
  const close = region(table, 'Person 5').getByRole('button', { name: 'Close' })
  // (a click does not focus a button in WebKit on macOS, so there the panel is closed from the keyboard)
  if (isMacWebKit(browserName)) {
    await close.focus()
    await close.press('Enter')
  } else {
    await close.click()
  }
  await expect(region(table, 'Person 5')).toHaveCount(0)
  await expect(toggle(table, 'Person 5')).toBeFocused()
})

test('the detail loads once per row, shows its loading and error states, and loads again on demand', async ({ page }) => {
  const { table } = await open(page, '?load&fail')
  const announcer = page.locator('[data-ui-sdk-announcer=""]')

  await toggle(table, 'Person 1').click()
  await expect(region(table, 'Person 1')).toHaveAttribute('aria-busy', 'true')
  await expect(region(table, 'Person 1').getByRole('status')).toHaveText('Načítání podrobností…')

  // The first load fails: the message and Retry
  await page.getByRole('button', { name: 'Release loads' }).click()
  await expect(region(table, 'Person 1')).toContainText('Podrobnosti se nepodařilo načíst')
  await expect(announcer).toHaveText('Podrobnosti se nepodařilo načíst')
  await region(table, 'Person 1').getByRole('button', { name: 'Zkusit znovu' }).click()
  await page.getByRole('button', { name: 'Release loads' }).click()
  await expect(region(table, 'Person 1')).toContainText('Loaded note for Person 1')
  await expect(region(table, 'Person 1')).not.toHaveAttribute('aria-busy')
  await expect(announcer).toHaveText('Podrobnosti načteny')
  expect(await readJson(page, 'loads')).toEqual([1, 1])

  // Closing and opening again uses the cached result
  await toggle(table, 'Person 1', true).click()
  await toggle(table, 'Person 1').click()
  await expect(region(table, 'Person 1')).toContainText('Loaded note for Person 1')
  expect(await readJson(page, 'loads')).toEqual([1, 1])

  // `reload` from the panel loads again
  await region(table, 'Person 1').getByRole('button', { name: 'Reload' }).click()
  await expect(region(table, 'Person 1')).toHaveAttribute('aria-busy', 'true')
  await page.getByRole('button', { name: 'Release loads' }).click()
  await expect(region(table, 'Person 1')).toContainText('Loaded note for Person 1')
  expect(await readJson(page, 'loads')).toEqual([1, 1, 1])
})

test('a new row object for an open key loads its detail again', async ({ page }) => {
  const { table } = await open(page, '?load&open')

  await page.getByRole('button', { name: 'Release loads' }).click()
  await expect(region(table, 'Person 2')).toContainText('Loaded note for Person 2')
  await page.getByRole('button', { name: 'Replace row 2' }).click()
  await expect(region(table, 'Person 2')).toHaveAttribute('aria-busy', 'true')
  await page.getByRole('button', { name: 'Release loads' }).click()
  await expect(region(table, 'Person 2')).toContainText('Loaded note for Person 2')
  expect(await readJson(page, 'loads')).toEqual([2, 2])
})

test('the header button opens every loaded row and closes them, asking onToggle for each', async ({ page }) => {
  const { table } = await open(page, '?refuse')
  const header = table.getByRole('columnheader', { name: /Podrobnosti/ })

  await header.getByRole('button', { name: 'Zobrazit všechny podrobnosti' }).click()
  // Row 3 refuses to open
  await expect.poll(() => readJson(page, 'expanded-keys')).toHaveLength(29)
  expect(await readJson(page, 'expanded-keys')).not.toContain(3)
  await expect(toggle(table, 'Person 3')).toHaveAttribute('aria-expanded', 'false')

  await header.getByRole('button', { name: 'Skrýt všechny podrobnosti' }).click()
  await expect.poll(() => readJson(page, 'expanded-keys')).toEqual([])
  await expect(table.locator('[data-slot="detail-row"]')).toHaveCount(0)
})

test('one open row at a time without multi, and a row click toggles with trigger row', async ({ page }) => {
  const { table } = await open(page, '?single&row')

  await rowOf(table, 'Person 1').locator('.td[data-field="team"]').click()
  await expect(region(table, 'Person 1')).toBeVisible()
  await rowOf(table, 'Person 2').locator('.td[data-field="team"]').click()
  await expect(region(table, 'Person 2')).toBeVisible()
  await expect(region(table, 'Person 1')).toHaveCount(0)
  expect(await readJson(page, 'expanded-keys')).toEqual([2])

  // A click inside the panel is the panel's
  await region(table, 'Person 2').getByTestId('detail-input').click()
  await expect(region(table, 'Person 2')).toBeVisible()

  // Without multi there is no header button
  await expect(table.getByRole('button', { name: 'Zobrazit všechny podrobnosti' })).toHaveCount(0)
})

test('rows that cannot open show no toggle', async ({ page }) => {
  const { table } = await open(page, '?only-odd')

  await expect(toggle(table, 'Person 1')).toBeVisible()
  await expect(toggle(table, 'Person 2')).toHaveCount(0)
})

test('a closed panel stays mounted with keepMounted', async ({ page }) => {
  const { table } = await open(page, '?keep')

  await toggle(table, 'Person 1').click()
  await region(table, 'Person 1').getByTestId('detail-input').fill('kept text')
  await toggle(table, 'Person 1', true).click()
  await expect(region(table, 'Person 1')).toBeHidden()

  await toggle(table, 'Person 1').click()
  await expect(region(table, 'Person 1').getByTestId('detail-input')).toHaveValue('kept text')
})

test('the keyboard opens and closes a detail: Enter on the toggle, Alt+arrows on a cell', async ({ page }) => {
  const { table } = await open(page, '?editable')

  await toggle(table, 'Person 1').focus()
  await page.keyboard.press('Enter')
  await expect(region(table, 'Person 1')).toBeVisible()
  await page.keyboard.press('Space')
  await expect(region(table, 'Person 1')).toHaveCount(0)

  // (a click on a cell of this table starts editing it: the cell takes the focus as the arrows would leave it)
  const cell = rowOf(table, 'Person 2').locator('.td[data-field="name"]')
  await cell.focus()
  await page.keyboard.press('Alt+ArrowDown')
  await expect(region(table, 'Person 2')).toBeVisible()

  // Keys typed in the panel stay there
  await region(table, 'Person 2').getByTestId('detail-input').fill('typed')
  await expect(region(table, 'Person 2').getByTestId('detail-input')).toHaveValue('typed')
  await expect(table.locator('.active-edit-cell')).toHaveCount(0)

  await cell.focus()
  await page.keyboard.press('Alt+ArrowUp')
  await expect(region(table, 'Person 2')).toHaveCount(0)
})

test('card view: the toggle in the card corner, the panel inside the card', async ({ page }) => {
  const { table } = await open(page, '?cards')

  await toggle(table, 'Person 1').click()
  const card = rowOf(table, 'Person 1', 'card')
  await expect(card).toHaveAttribute('data-expanded')
  await expect(card.getByRole('region', { name: 'Podrobnosti: Person 1' })).toContainText('Detail of Person 1')

  // A click in the panel does not select the card or close the panel
  await card.getByTestId('detail-input').click()
  await expect(card.getByRole('region', { name: 'Podrobnosti: Person 1' })).toBeVisible()

  await toggle(table, 'Person 1', true).click()
  await expect(table.getByRole('region', { name: 'Podrobnosti: Person 1' })).toHaveCount(0)
})
