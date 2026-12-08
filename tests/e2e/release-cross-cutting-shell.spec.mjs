import { expect, test } from '@playwright/test'
import { allowDiagnostic, assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const MISSING = '/cs-CZ/release-cross-cutting-missing-route'

function allowErrorPageDiagnostics() {
  allowDiagnostic(
    /\[unhead\] Page is missing a meta description/,
    'Nuxt\'s error page replaces app.vue, which sets the playground description.',
  )
}

test('a notification and its host survive a client-side error page', async ({ page }) => {
  allowErrorPageDiagnostics()
  await page.goto('/cs-CZ/release-cross-cutting-shell')
  await expect(page.getByTestId('release-cross-cutting-shell')).toHaveAttribute('data-ready', 'true')

  await page.getByRole('button', { name: 'Notify and show error', exact: true }).click()

  await expect(page.getByText('Release shell error').first()).toBeVisible()
  await expect(page.locator('[data-slot="notifications"]')).toHaveCount(1)
  await expect(page.locator('[data-slot="notification"]')).toContainText('Shell notification')
})

test('a server-rendered 404 page keeps the UI hosts after hydration', async ({ page }) => {
  allowErrorPageDiagnostics()
  allowDiagnostic(MISSING, 'The test opens a route that does not exist.')
  allowDiagnostic(/\[VUE_ROUTER_R0004\] No match found/, 'The test opens a route that does not exist.')

  await page.goto(MISSING)
  await expect(page.getByText('404').first()).toBeVisible()
  await expect(page.locator('[data-slot="notifications"]')).toHaveCount(1)
})
