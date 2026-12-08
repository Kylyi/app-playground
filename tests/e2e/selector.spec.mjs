import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('SSR includes the initial selection without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(new URL('/selector-vapor', baseURL).href)
    await expect(page.getByTestId('selector-fixture')).toHaveAttribute('data-ready', 'false')
    // The options win over the initialMap entry ("Initial Beta") for the same key
    await expect(page.getByTestId('nested-selector').locator('[data-slot="control"]')).toContainText('Beta')
    await expect(page.getByTestId('nested-selector').locator('[data-slot="control"]')).not.toContainText('Initial Beta')
    await expect(page.getByTestId('vapor-value')).toHaveText('2')
  } finally {
    await context.close()
  }
})

test.describe('hydrated page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/selector-vapor')
    await expect(page.getByTestId('selector-fixture')).toHaveAttribute('data-ready', 'true')
  })

  test('parent updates and exposed clear preserve the controlled model', async ({ page }) => {
    await expect(page.getByTestId('value')).toHaveText('undefined')
    await page.getByTestId('set-parent').click()
    await expect(page.getByTestId('selector')).toContainText('Beta')
    await expect(page.getByTestId('changes')).toHaveText('0')
    await page.getByTestId('set-null').click()
    await expect(page.getByTestId('value')).toHaveText('null')
    await expect(page.getByTestId('selector')).not.toContainText('Beta')
    await page.getByTestId('set-parent').click()
    await page.getByTestId('clear-exposed').click()
    await expect(page.getByTestId('changes')).toHaveText('1')
    await expect(page.getByTestId('selector')).not.toContainText('Beta')
    await page.getByTestId('set-undefined').click()
    await expect(page.getByTestId('value')).toHaveText('undefined')
  })

  test('selects an option and keeps omitted models local', async ({ page }) => {
    await page.getByTestId('selector').locator('[data-slot="control"]').click()
    await page.locator('.selector-menu:visible').getByText('Alpha', { exact: true }).click()
    await expect(page.getByTestId('value')).toHaveText(JSON.stringify({ id: 1, label: 'Alpha' }))
    await expect(page.getByTestId('selector')).toContainText('Alpha')
    await expect(page.locator('.selector-menu:visible')).toHaveCount(0)
    await page.getByTestId('local-selector').locator('[data-slot="control"]').click()
    await page.locator('.selector-menu:visible').getByText('Beta', { exact: true }).click()
    await expect(page.getByTestId('local-selector')).toContainText('Beta')
    await expect(page.getByTestId('value')).toHaveText(JSON.stringify({ id: 1, label: 'Alpha' }))
  })

  test('Vapor parent forwards custom options and preserves its model across remount', async ({ page }) => {
    const selector = page.getByTestId('nested-selector')
    await expect(selector.locator('[data-slot="control"]')).toContainText('Beta')
    await expect(selector.locator('[data-slot="control"]')).not.toContainText('Initial Beta')
    await selector.locator('[data-slot="control"]').click()
    await page.locator('.selector-menu:visible').getByText('Choice Alpha', { exact: true }).click()
    await expect(page.getByTestId('vapor-value')).toHaveText(/"code": 1/)
    await expect(selector).toContainText('Alpha')
    await expect(page.locator('.selector-menu:visible')).toHaveCount(0)
    await page.getByTestId('toggle-selector').click()
    await expect(selector).toHaveCount(0)
    await page.getByTestId('toggle-selector').click()
    await expect(selector).toContainText('Alpha')
  })

  test('short option menus show every row without clipping', async ({ page }) => {
    await page.getByTestId('nested-selector').locator('[data-slot="control"]').click()
    const menu = page.locator('.selector-menu:visible')
    await expect(menu.getByText('Choice Beta', { exact: true })).toBeVisible()
    await expect.poll(async () => {
      const menuBox = await menu.boundingBox()
      const rowBox = await menu.getByText('Choice Beta', { exact: true }).boundingBox()

      return menuBox && rowBox ? menuBox.y + menuBox.height - (rowBox.y + rowBox.height) : -1
    }).toBeGreaterThanOrEqual(0)
  })
})
