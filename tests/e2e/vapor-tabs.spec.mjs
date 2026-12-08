import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

for (const [mode, label] of [
  ['individual', 'Tabs · cache jednotlivého panelu'],
  ['opt-out', 'Tabs · vypnutí cache panelu'],
]) {
  test(`Tab declarations honor ${mode} caching independently of the global default`, async ({ page }) => {
    await page.goto(`/cs-CZ/vapor-tabs?mode=${mode}`)
    await expect(page.getByTestId('tabs-example')).toHaveAttribute('data-ready', 'true')
    const nav = page.locator('[data-slot="navigation"]')
    await page.getByRole('button', { name: 'Count alpha: 0', exact: true }).click()
    await nav.getByRole('tab', { name: 'Beta', exact: true }).click()
    await page.getByRole('button', { name: 'Count beta: 0', exact: true }).click()
    await nav.getByRole('tab', { name: 'Alpha', exact: true }).click()
    await expect(page.getByTestId('panel-alpha')).toContainText('Count alpha: 1')
    await nav.getByRole('tab', { name: 'Beta', exact: true }).click()
    await expect(page.getByTestId('panel-beta')).toContainText('Count beta: 0')
    await expect(page.getByRole('link', { name: label, exact: true }))
      .toHaveAttribute('href', `/cs-CZ/vapor-tabs?mode=${mode}`)
  })
}

test('individual cache variants preserve SSR content and localized navigation', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    for (const [mode, label] of [
      ['individual', 'Tabs · cache jednotlivého panelu'],
      ['opt-out', 'Tabs · vypnutí cache panelu'],
    ]) {
      const path = `/cs-CZ/vapor-tabs?mode=${mode}`
      await page.goto(path)
      await expect(page.getByTestId('panel-alpha')).toContainText('Count alpha: 0')
      await expect(page.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', path)
    }
  } finally {
    await context.close()
  }
})

for (const mode of ['cached', 'plain', 'filtered']) {
  test(`tabs render Vapor content with ${mode} lifecycle`, async ({ page }) => {
    await page.goto(`/cs-CZ/vapor-tabs?mode=${mode}`)
    await expect(page.getByTestId('tabs-example')).toHaveAttribute('data-ready', 'true')
    const nav = page.locator('[data-slot="navigation"]')
    await expect(nav.getByRole('tab', { name: /Alpha|Beta|Gamma/ })).toHaveText(['Alpha', 'Beta', 'Gamma'])
    await expect(page.getByTestId('panel-alpha')).toContainText('Owner context')
    await page.getByRole('button', { name: 'Count alpha: 0', exact: true }).click()
    await nav.getByRole('tab', { name: 'Beta', exact: true }).click()
    await expect(page.getByTestId('panel-alpha')).toHaveCount(0)
    await page.getByRole('button', { name: 'Count beta: 0', exact: true }).click()
    await page.getByRole('button', { name: 'Update context', exact: true }).click()
    await nav.getByRole('tab', { name: 'Alpha', exact: true }).click()
    await expect(page.getByTestId('panel-alpha')).toContainText('Updated owner context')
    await expect(page.getByTestId('panel-alpha')).toContainText(`Count alpha: ${mode === 'plain' ? 0 : 1}`)
    await page.getByRole('button', { name: 'Rename Alpha', exact: true }).click()
    await page.getByRole('button', { name: 'Reverse tabs', exact: true }).click()
    await expect(nav.getByRole('tab', { name: /Alpha|Beta|Gamma/ })).toHaveText(['Gamma', 'Beta', 'Renamed Alpha'])
    await expect(page.getByTestId('panel-alpha')).toContainText(`Count alpha: ${mode === 'plain' ? 0 : 1}`)
    await expect(page.locator('[data-slot="panel"]')).toHaveCSS('padding', '13px')
    await nav.getByRole('tab', { name: 'Beta', exact: true }).click()
    await expect(page.getByTestId('panel-beta')).toContainText(`Count beta: ${mode === 'cached' ? 1 : 0}`)
    await page.getByRole('button', { name: 'Toggle custom navigation', exact: true }).click()
    await expect(page.getByTestId('custom-tabs')).toBeVisible()
    await page.getByRole('tab', { name: 'Custom gamma', exact: true }).click()
    await page.getByRole('button', { name: 'Count gamma: 0', exact: true }).click()
    await page.getByRole('button', { name: 'Toggle Gamma', exact: true }).click()
    await expect(page.getByTestId('panel-beta')).toBeVisible()
    await expect(page.getByTestId('active-tab')).toHaveText('beta')
    await page.getByRole('button', { name: 'Toggle Gamma', exact: true }).click()
    await page.getByRole('tab', { name: 'Custom gamma', exact: true }).click()
    await expect(page.getByTestId('panel-gamma')).toContainText('Count gamma: 0')
    await page.getByRole('button', { name: 'Toggle custom navigation', exact: true }).click()
    await expect(nav.getByRole('tab', { name: /Alpha|Beta|Gamma/ })).toHaveText(['Gamma', 'Beta', 'Renamed Alpha'])
    await page.getByRole('button', { name: 'Toggle tabs owner', exact: true }).click()
    await expect(page.locator('[data-slot="panel"]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Toggle tabs owner', exact: true }).click()
    await expect(page.getByTestId('panel-gamma')).toContainText('Count gamma: 0')
  })
}

test('KeepAlive max evicts the least recently used panel; the default tabs pass keyboard and axe checks', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-tabs')
  await expect(page.getByTestId('tabs-example')).toHaveAttribute('data-ready', 'true')
  const nav = page.locator('[data-slot="navigation"]')
  const visit = name => nav.getByRole('tab', { name, exact: true }).click()

  // max: 2 keeps both panels: their counts survive a revisit
  await page.getByRole('button', { name: 'Count alpha: 0', exact: true }).click()
  await visit('Beta')
  await page.getByRole('button', { name: 'Count beta: 0', exact: true }).click()
  await visit('Alpha')
  await expect(page.getByTestId('panel-alpha')).toContainText('Count alpha: 1')

  // A third panel evicts the least recently used one (Beta), not the recent Alpha
  await visit('Gamma')
  await visit('Alpha')
  await expect(page.getByTestId('panel-alpha')).toContainText('Count alpha: 1')
  await visit('Beta')
  await expect(page.getByTestId('panel-beta')).toContainText('Count beta: 0')

  // Now Gamma and Beta were used after Alpha, so Alpha goes
  await visit('Gamma')
  await visit('Alpha')
  await expect(page.getByTestId('panel-alpha')).toContainText('Count alpha: 0')

  // Enter activates a focused tab and keeps the focus on it
  const beta = nav.getByRole('tab', { name: 'Beta', exact: true })
  await beta.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('panel-beta')).toBeVisible()
  await expect(beta).toBeFocused()
  const results = await new AxeBuilder({ page }).include('[data-testid="tabs-example"]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(results.violations).toEqual([])
})

test('tabs navigation and selected panel render during SSR with localized variants', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-tabs')
    await expect(page.locator('[data-slot="navigation"]').getByRole('tab', { name: /Alpha|Beta|Gamma/ })).toHaveText(['Alpha', 'Beta', 'Gamma'])
    await expect(page.getByTestId('panel-alpha')).toContainText('Owner context')
    await expect(page.getByTestId('panel-beta')).toHaveCount(0)
    for (const [name, suffix] of [['Tabs · cache panelů', ''], ['Tabs · bez cache', '?mode=plain'], ['Tabs · filtry cache', '?mode=filtered']]) {
      await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('href', `/cs-CZ/vapor-tabs${suffix}`)
    }
  } finally {
    await context.close()
  }
})

test('nested Tab declarations work without items or v-model and isolate nested Tabs', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-tabs?mode=basic')
  const outer = page.getByTestId('basic-tabs')
  await expect(outer).toHaveAttribute('data-ready', 'true')
  await expect(outer.locator('[data-slot="panel"]')).toHaveText('Content')
  await expect(outer.getByRole('tab', { name: /^tab[12]$/ })).toHaveText(['tab1', 'tab2'])
  await expect(page.getByTestId('inner-tabs')).toHaveCount(0)
  await outer.getByRole('tab', { name: 'tab2', exact: true }).click()
  await expect(page.getByTestId('inner-tabs').locator('[data-slot="panel"]')).toHaveText('Nested content')
  await expect(page.getByTestId('inner-tabs').getByRole('tab', { name: 'inner', exact: true })).toBeVisible()
  await outer.getByRole('tab', { name: 'tab1', exact: true }).click()
  await expect(outer.locator('[data-slot="panel"]')).toHaveText('Content')
  await expect(page.getByTestId('inner-tabs')).toHaveCount(0)
})

test('literal nested Tab syntax renders the first panel and navigation in SSR', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-tabs?mode=basic')
    const outer = page.getByTestId('basic-tabs')
    await expect(outer.locator('[data-slot="panel"]')).toHaveText('Content')
    await expect(outer.getByRole('tab', { name: /^tab[12]$/ })).toHaveText(['tab1', 'tab2'])
    await expect(page.getByTestId('inner-tabs')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Tabs · vnořené Tab', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-tabs?mode=basic')
  } finally {
    await context.close()
  }
})

test('native panel cache activates, deactivates and disposes content', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-tabs')
  await expect(page.getByTestId('tabs-example')).toHaveAttribute('data-ready', 'true')
  const events = page.getByTestId('tab-lifecycle')
  const nav = page.locator('[data-slot="navigation"]')
  await expect(events).toContainText('alpha:activated')
  await expect(events).not.toContainText('beta:mounted')
  await nav.getByRole('tab', { name: 'Beta', exact: true }).click()
  await expect(events).toContainText('alpha:deactivated')
  await nav.getByRole('tab', { name: 'Alpha', exact: true }).click()
  await expect.poll(async () => JSON.parse(await events.textContent()).filter(event => event === 'alpha:activated').length).toBe(2)
  expect(JSON.parse(await events.textContent()).filter(event => event === 'alpha:mounted')).toHaveLength(1)
  await nav.getByRole('tab', { name: 'Gamma', exact: true }).click()
  await expect(events).toContainText('beta:unmounted')
  await page.getByRole('button', { name: 'Toggle tabs owner', exact: true }).click()
  await expect(events).toContainText('alpha:unmounted')
  await expect(events).toContainText('gamma:unmounted')
})
