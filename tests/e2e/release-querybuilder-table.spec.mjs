import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-querybuilder-table'
const ACTIVE = /(?:^|\s)is-active(?:\s|$)/
const GROUP_4 = ['Item 4', 'Item 12', 'Item 20', 'Item 28']

async function open(page, query) {
  await page.goto(`${PAGE}?${query}`)
  const fixture = page.getByTestId('release-querybuilder-table')
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expect(fixture.getByTestId('names')).toHaveText('["Item 4"]')

  return fixture
}

async function lastRequest(fixture) {
  return JSON.parse(await fixture.getByTestId('last-request').textContent())
}

async function requestedQueries(fixture) {
  return JSON.parse(await fixture.getByTestId('requested-queries').textContent())
}

async function expectNames(fixture, names) {
  await expect(fixture.getByTestId('names')).toHaveText(JSON.stringify(names))
}

// ---------------------------------------------------------------------------
// Dialog (TableQueryBuilderBtn + QueryBuilder)
// ---------------------------------------------------------------------------

async function openDialog(page) {
  await page.locator('.qb-dialog-btn').click()
  const dialog = page.locator('.dialog:visible').filter({ has: page.locator('.query-builder') })
  await expect(dialog).toHaveCount(1)

  return dialog
}

// Escape closes a nested selector menu before the dialog
async function closeAll(page) {
  await expect(async () => {
    await page.keyboard.press('Escape')
    await expect(page.locator('.dialog:visible, .menu:visible')).toHaveCount(0, { timeout: 500 })
  }).toPass()
}

/** The user's root group in the dialog (the column filters render first, in their own group) */
function userRoot(dialog) {
  return dialog.locator('.qb-group[data-path="0"]')
}

async function addCondition(page, dialog) {
  await userRoot(dialog).locator('> .qb-group-row').getByRole('button', { name: 'Přidat podmínku', exact: true }).click()
  const row = userRoot(dialog).locator('li.qb-item[data-path="0.children.0"]')
  await expect(row).toHaveCount(1)
  // The new row focuses its field, which opens the option menu
  await expect(page.locator('.selector-menu:visible')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.locator('.selector-menu:visible')).toHaveCount(0)
  await expect(dialog).toHaveCount(1)

  return row
}

// The required check rejects only `undefined`/`null`; a cleared input must not leave ''
test('Table query builder dialog blocks Apply on a cleared value', async ({ page }) => {
  const fixture = await open(page, 'feature=queryBuilderDialog')
  await expect(page.locator('.qb-dialog-btn')).toHaveAccessibleName('Pokročilé filtrování')
  const dialog = await openDialog(page)
  const row = await addCondition(page, dialog)
  const value = row.locator('.qb-item__content-value input')
  const apply = dialog.getByRole('button', { name: 'Aplikovat', exact: true })
  await apply.click()
  await expect(row).toContainText('Povinné')
  // The message goes once the model holds the typed value
  await value.fill('Item 5')
  await expect(row).not.toContainText('Povinné')

  await value.fill('')
  await expect(row).toContainText('Povinné')
  await apply.click()
  await expect(dialog).toHaveCount(1)
  await expect(row).toContainText('Povinné')
  expect(await lastRequest(fixture)).toMatchObject({ qb: null })

  // The dialog stayed open after the blocked Apply, and only the valid value is ever requested
  await value.fill('Item 7')
  await apply.click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(async () => (await lastRequest(fixture)).qb).toBe('and([name].[stw].[Item 7])')
  expect(await requestedQueries(fixture)).toEqual(['and([name].[stw].[Item 7])'])
  // The column filters are unchanged
  expect((await lastRequest(fixture)).filters).toBe('[name].[eq].[Item 4],[group].[eq].[Group 4]')
  await expectNames(fixture, ['Item 4'])
})

test('Table query builder dialog discards edits closed without Apply', async ({ page }) => {
  const fixture = await open(page, 'feature=queryBuilderDialog')
  const button = page.locator('.qb-dialog-btn')
  let dialog = await openDialog(page)
  const row = await addCondition(page, dialog)
  await row.locator('.qb-item__content-value input').fill('Item 5')
  await closeAll(page)

  await expect(button).not.toHaveClass(ACTIVE)
  dialog = await openDialog(page)
  await expect(userRoot(dialog).locator('li.qb-item')).toHaveCount(0)
  await expect(userRoot(dialog)).toContainText('Zatím žádné podmínky')
  expect(await lastRequest(fixture)).toMatchObject({ qb: null })

  // Applying afterwards commits only what the dialog then holds
  const second = await addCondition(page, dialog)
  await second.locator('.qb-item__content-value input').fill('Item 6')
  await dialog.getByRole('button', { name: 'Aplikovat', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(button).toHaveClass(ACTIVE)
  await expect.poll(async () => (await lastRequest(fixture)).qb).toBe('and([name].[stw].[Item 6])')
  // The discarded Item 5 was never requested
  expect(await requestedQueries(fixture)).toEqual(['and([name].[stw].[Item 6])'])
})

test('Table query builder dialog edits and removes column filters', async ({ page }) => {
  const fixture = await open(page, 'feature=queryBuilderDialog')
  let dialog = await openDialog(page)
  await expect(dialog).toContainText('Filtry sloupců')
  const filters = dialog.locator('.qb-group[data-path="column_filters"]')
  const nameFilter = filters.locator('li.qb-item').filter({ has: page.getByRole('button', { name: 'Odebrat podmínku Name', exact: true }) })
  const groupFilter = filters.locator('li.qb-item').filter({ has: page.getByRole('button', { name: 'Odebrat podmínku Group', exact: true }) })
  await expect(nameFilter.locator('.qb-item__content-value input')).toHaveValue('Item 4')
  await expect(groupFilter.locator('.qb-item__content-value input')).toHaveValue('Group 4')
  // Column filters are not draggable and keep their AND: no move handle, no OR, no add buttons
  await expect(filters.locator('.query-builder-move-handler')).toHaveCount(0)
  await expect(filters.locator('.qb-group-condition__option')).toHaveText(['A'])
  await expect(filters.getByRole('button', { name: /^Přidat/ })).toHaveCount(0)

  await nameFilter.locator('.qb-item__content-value input').fill('Item 12')
  await dialog.getByRole('button', { name: 'Aplikovat', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expectNames(fixture, ['Item 12'])
  expect((await lastRequest(fixture)).filters).toBe('[name].[eq].[Item 12],[group].[eq].[Group 4]')

  dialog = await openDialog(page)
  await expect(nameFilter.locator('.qb-item__content-value input')).toHaveValue('Item 12')
  await nameFilter.getByRole('button', { name: 'Odebrat podmínku Name', exact: true }).click()
  await expect(filters.locator('li.qb-item')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Aplikovat', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expectNames(fixture, GROUP_4)
  expect(await lastRequest(fixture)).toEqual({ qb: null, filters: '[group].[eq].[Group 4]' })
  await expect(page.locator('.qb-dialog-btn')).not.toHaveClass(ACTIVE)
})

test('Table query builder dialog removes one of two column filters created without ids', async ({ page }) => {
  const fixture = await open(page, 'feature=queryBuilderDialog&autoIds=true')
  const dialog = await openDialog(page)
  const filters = dialog.locator('.qb-group[data-path="column_filters"]')
  await expect(filters.locator('li.qb-item')).toHaveCount(2)
  await filters.getByRole('button', { name: 'Odebrat podmínku Name', exact: true }).click()
  await expect(filters.locator('li.qb-item')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Aplikovat', exact: true }).click()
  await expectNames(fixture, GROUP_4)
})

// ---------------------------------------------------------------------------
// Inline (TableQueryBuilder + QueryBuilderInline)
// ---------------------------------------------------------------------------

test('Table inline query builder edits and removes column filter chips', async ({ page }) => {
  const fixture = await open(page, 'feature=queryBuilder')
  const inline = fixture.locator('.query-builder-inline')
  const chips = inline.locator('li.qb-item')
  await expect(chips).toHaveText([/Name\s*rovná se\s*Item 4/, /Group\s*rovná se\s*Group 4/])
  // Column filters always join with AND: their condition is disabled and explains why
  const condition = inline.locator('.condition-btn[data-root]')
  await expect(condition).toHaveCount(1)
  await expect(condition).toBeDisabled()
  await condition.hover({ force: true })
  await expect(page.locator('.tooltip:visible, [role="tooltip"]:visible').filter({ hasText: 'Filtry vytvořené pomocí filtrování sloupců' })).toHaveCount(1)
  await expect(inline.getByRole('button', { name: 'Přidat první podmínku', exact: true })).toBeVisible()

  await chips.first().click()
  const editor = page.locator('.menu:visible').filter({ has: page.locator('.qb-item-editor') })
  await expect(editor).toHaveCount(1)
  const value = editor.locator('.qb-item__content-value input')
  await expect(value).toHaveValue('Item 4')
  await value.fill('Item 12')
  await value.press('Enter')
  await expect(editor).toHaveCount(0)
  await expectNames(fixture, ['Item 12'])
  await expect(chips.first()).toContainText('Item 12')
  expect(await lastRequest(fixture)).toEqual({ qb: null, filters: '[name].[eq].[Item 12],[group].[eq].[Group 4]' })

  await chips.first().getByRole('button', { name: 'Odebrat podmínku Name', exact: true }).click()
  await expect(page.locator('.menu:visible')).toHaveCount(0)
  await expectNames(fixture, GROUP_4)
  await expect(chips).toHaveText([/Group\s*rovná se\s*Group 4/])
  expect(await lastRequest(fixture)).toEqual({ qb: null, filters: '[group].[eq].[Group 4]' })
})
