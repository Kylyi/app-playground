import { expect, test } from '@playwright/test'
import { allowDiagnostic, assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-list-and-selector-table'

test('Table column selection keyboard cannot turn off an always-visible column', async ({ page }) => {
  allowDiagnostic(
    /Failed to resolve component: DocumentationBtn/,
    'TableColumnSelectionBtn renders <DocumentationBtn>, which only the product app provides; the UI layer '
    + 'and this playground do not define it. Reported separately; unrelated to the List keyboard.',
  )
  await page.goto(PAGE)
  await expect(page.getByTestId('release-list-and-selector-table')).toHaveAttribute('data-ready', 'true')
  await page.locator('[data-cy="columns-button"]').click()
  const columns = page.locator('.columns__left:visible')
  await expect(columns).toHaveCount(1)
  const code = columns.locator('.list-row-item').filter({ hasText: 'Code' })
  await expect(code).toHaveAttribute('aria-disabled', 'true')

  await columns.locator('input').first().focus()
  await page.keyboard.press('ArrowDown')
  const focused = columns.locator('.list-row-item[data-highlighted]')
  await expect(focused).toHaveCount(1)
  await expect(focused).not.toHaveText(/Code/)
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Použít' }).click()
  await expect(page.getByTestId('table-columns-visible')).toHaveText(/^code,(name|town)$/)
})

test('Table column selection lists an always-visible column without a remove button and keeps it on apply', async ({ page }) => {
  allowDiagnostic(
    /Failed to resolve component: DocumentationBtn/,
    'TableColumnSelectionBtn renders <DocumentationBtn>, which only the product app provides; the UI layer '
    + 'and this playground do not define it. Reported separately; unrelated to the selected-columns list.',
  )
  await page.goto(PAGE)
  await expect(page.getByTestId('release-list-and-selector-table')).toHaveAttribute('data-ready', 'true')
  await page.locator('[data-cy="columns-button"]').click()
  const selected = page.locator('.columns__right:visible')
  await expect(selected).toHaveCount(1)
  const row = label => selected.locator('.list-row-item').filter({ hasText: label })
  await expect(row('Name').locator('[data-cy="trash-icon"]')).toHaveCount(1)
  // Removing it from the list would hide a column that must stay visible
  await expect(row('Code')).toHaveCount(1)
  await expect(row('Code').locator('[data-cy="trash-icon"]')).toHaveCount(0)

  await row('Name').locator('[data-cy="trash-icon"]').click()
  await page.getByRole('button', { name: 'Použít' }).click()
  await expect(page.getByTestId('table-columns-visible')).toHaveText('code,town')
  await expect(page.locator('.th[data-column]')).toHaveCount(2)
  await expect(page.locator('.th[data-column="code"]')).toBeVisible()
})
