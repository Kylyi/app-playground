import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { captureState } from '../visual/capture-state.mjs'

assertRendererDiagnostics(test)

test('Pivot applies edited values and comparator changes while its filter menu remains open', async ({ page }, testInfo) => {
  await page.goto('/cs-CZ/vapor-pivot-filters')
  await expect(page.getByTestId('pivot-filters-example')).toHaveAttribute('data-ready', 'true')
  const pivot = page.getByTestId('filters-pivot')
  const rows = pivot.locator('.pivot-content__rows .pivot-row-item:not([data-kind="grandTotal"])')
  await expect(rows).toContainText(['Alpha', 'Beta', 'Gamma'])
  await expect(pivot.locator('[data-pivot-row="team"] .pivot-filter-btn')).toHaveAccessibleName('Filtrovat Team')
  await pivot.locator('[data-pivot-row="team"] .pivot-filter-btn').click()
  const menu = page.locator('.menu').filter({ has: page.locator('.pivot-filter-menu') })
  await expect(menu).toBeVisible()
  // The icon-only trash of a filter row is named by its action
  await expect(menu.getByRole('button', { name: 'Odebrat', exact: true }).first()).toBeVisible()
  await menu.locator('[data-cy="qb-item__content-value"] input').fill('Alpha')
  await expect(rows).toContainText(['Alpha'])
  await expect(rows).toHaveCount(1)
  await captureState({ page, testInfo, target: menu, state: 'pivot-live-filter', families: ['Pivot', 'Inputs', 'Selector', 'Menu'] })
  await menu.locator('[data-cy="comparator"] [data-slot="control"]').click()
  await page.locator('.selector-menu').getByText('Nerovná se', { exact: true }).click()
  await expect(rows).toContainText(['Beta', 'Gamma'])
  await expect(rows).toHaveCount(2)
  await expect(menu).toBeVisible()
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).evaluate(element => element.click())
  await expect(page.locator('.menu')).toHaveCount(0)
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
  await expect(rows).toHaveCount(2)
})

test('Pivot filter menu offers the comparators and distinct values its item passes through', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-pivot-filters?bridge=true')
  await expect(page.getByTestId('pivot-filters-example')).toHaveAttribute('data-ready', 'true')
  const pivot = page.getByTestId('filters-pivot')
  const rows = pivot.locator('.pivot-content__rows .pivot-row-item:not([data-kind="grandTotal"])')
  await expect(rows).toHaveText(['Alpha', 'Beta', 'Gamma'])
  await pivot.locator('[data-pivot-row="team"] .pivot-filter-btn').click()
  const menu = page.locator('.menu').filter({ has: page.locator('.pivot-filter-menu') })
  await expect(menu).toBeVisible()
  const options = page.locator('.selector-menu:visible .list-row-item')

  // `comparator`: the new filter starts on IN instead of the string default
  const comparator = menu.locator('[data-cy="comparator"]')
  await expect(comparator).toContainText('Mezi hodnotami')

  // `getDistinctData`: the value picker (focused and opened with the menu) lists its options,
  // and picking one filters the rows
  await expect(options).toHaveText([/^Team Alpha/, /^Team Beta/, /^Team Gamma/])
  await options.filter({ hasText: 'Team Beta' }).click()
  await expect(rows).toHaveText(['Beta'])

  // `comparators`: only IN and NOT IN are offered (the selector hides the one in use)
  // (from the keyboard: the open value list can cover the comparator, as it does in Firefox)
  await comparator.locator('[data-slot="control"]').focus()
  await page.keyboard.press('Enter')
  await expect(options).toHaveText(['Není mezi hodnotami'])
})

test('Pivot filters render rows and a localized navigation link without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-pivot-filters')
    await expect(page.getByTestId('filters-pivot')).toContainText('Alpha')
    await expect(page.getByRole('link', { name: 'Pivot · živé filtrování', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-pivot-filters')
  } finally {
    await context.close()
  }
})
