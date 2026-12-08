import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('VDOM parents can update inline config in all seven client-mounted Vapor consumers', async ({ page }) => {
  await page.goto('/cs-CZ/vdom-prop-sync')
  await expect(page.getByTestId('prop-sync')).toHaveAttribute('data-ready', 'true')
  await page.getByRole('button', { name: 'Toggle components', exact: true }).click()
  await expect(page.getByTestId('sync-children')).toBeVisible()
  for (let revision = 1; revision <= 3; revision++) {
    await page.getByRole('button', { name: 'Update parent', exact: true }).click()
    await expect(page.getByTestId('revision')).toHaveText(String(revision))
    await expect(page.getByTestId('sync-children')).toHaveAttribute('data-revision', String(revision))
    // The Tree follows the inline search config of each parent render and keeps its model.
    await expect(page.getByTestId('sync-tree').locator('[data-tree-search]')).toHaveCount(revision % 2)
    await expect(page.getByTestId('sync-tree').locator('.tree-node__content-label')).toHaveText('Synced node')
    await page.getByRole('button', { name: 'Toggle components', exact: true }).click()
    await expect(page.getByTestId('sync-children')).toHaveCount(0)
    await page.getByRole('button', { name: 'Toggle components', exact: true }).click()
    await expect(page.getByTestId('sync-children')).toBeVisible()
  }
  await expect(page.getByRole('link', { name: 'VDOM → Vapor · aktualizace props', exact: true }))
    .toHaveAttribute('href', '/cs-CZ/vdom-prop-sync')
})
