import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('UI hosts render automatically and hydrate without duplication', async ({ page, request }) => {
  const response = await request.get('/shared-tooltip')
  expect(response.ok()).toBe(true)
  expect(await response.text()).toMatch(/data-slot="notifications"/)

  await page.goto('/shared-tooltip')
  await expect(page.getByTestId('shared-tooltip-page')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('[data-slot="notifications"]')).toHaveCount(1)

  await page.getByRole('button', { name: 'Show notification', exact: true }).click()
  await expect(page.locator('[data-slot="notification"]')).toHaveCount(1)
  await expect(page.locator('[data-slot="notification"]')).toContainText('Automatic notification host')
})
