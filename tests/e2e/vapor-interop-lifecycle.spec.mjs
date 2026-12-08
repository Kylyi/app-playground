import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

for (const mode of ['wrapped', 'direct']) {
  test(`VDOM ${mode} children dispose after hydration and remount`, async ({ page }) => {
    await page.goto(`/cs-CZ/vapor-interop-lifecycle?mode=${mode}`)
    await expect(page.getByTestId('interop-lifecycle')).toHaveAttribute('data-ready', 'true')
    const expected = []
    for (let cycle = 1; cycle <= 2; cycle++) {
      await expect(page.getByText('VDOM child', { exact: true })).toHaveCount(1)
      await page.evaluate(() => window.dispatchEvent(new Event('interop-lifecycle-ping')))
      await page.getByRole('button', { name: 'Hide children', exact: true }).click()
      await expect(page.getByText('VDOM child', { exact: true })).toHaveCount(0)
      await page.evaluate(() => window.dispatchEvent(new Event('interop-lifecycle-ping')))
      expected.push('mounted', 'ping', 'beforeUnmount', 'disposed', 'unmounted')
      await expect(page.getByTestId('interop-events')).toHaveText(JSON.stringify(expected))
      if (cycle === 1) {
        await page.getByRole('button', { name: 'Show children', exact: true }).click()
      }
    }

    // app.vue keys examples by mode, so a client navigation to the other mode starts a fresh log
    const [other, label] = mode === 'wrapped'
      ? ['direct', 'Lifecycle · přímé odebrání VDOM']
      : ['wrapped', 'Lifecycle · VDOM uvnitř Vapor wrapperu']
    await page.getByRole('link', { name: label, exact: true }).click()
    await expect(page.getByTestId('interop-lifecycle')).toHaveAttribute('data-ready', 'true')
    await expect(page.getByTestId('interop-lifecycle').getByRole('heading')).toContainText(other)
    await expect(page.getByText('VDOM child', { exact: true })).toHaveCount(1)
    await expect(page.getByTestId('interop-events')).toHaveText('["mounted"]')
  })
}

test('interop lifecycle example preserves SSR and localized variant links', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-interop-lifecycle')
    for (const [mode, label, path] of [
      ['wrapped', 'Lifecycle · VDOM uvnitř Vapor wrapperu', '/cs-CZ/vapor-interop-lifecycle'],
      ['direct', 'Lifecycle · přímé odebrání VDOM', '/cs-CZ/vapor-interop-lifecycle?mode=direct'],
    ]) {
      const link = page.getByRole('link', { name: label, exact: true })
      await expect(link).toHaveAttribute('href', path)
      await link.click()
      await expect(page.getByTestId('interop-lifecycle').getByRole('heading')).toContainText(mode)
      await expect(page.getByText('VDOM child', { exact: true })).toHaveCount(1)
      await expect(page.getByTestId('interop-events')).toHaveText('[]')
      await expect(page.getByTestId('interop-lifecycle')).toHaveAttribute('data-ready', 'false')
    }
  } finally {
    await context.close()
  }
})
