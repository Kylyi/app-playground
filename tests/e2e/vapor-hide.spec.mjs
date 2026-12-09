import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('hide selects explicit DOM owners and preserves filtering, boundaries and persistence', async ({ page }) => {
  await page.goto('/vapor-hide')
  await expect(page.getByTestId('hide-fixture')).toHaveAttribute('data-ready', 'true')
  const models = page.getByTestId('hide-models')
  // Exercise the command handler even when a teleported overlay covers the controls.
  const action = name => page.getByRole('button', { name, exact: true }).dispatchEvent('click')
  const open = async () => {
    await action('Force all')
    await expect(page.locator('.floating-element')).toHaveCount(0)
    await action('Open overlays')
    await expect(page.locator('.floating-element')).toHaveCount(3)
    await expect(models).toHaveText('true/true/true')
  }

  await open()
  await action('Hide missing target')
  await expect(models).toHaveText('true/true/true')
  await action('Ignore latest')
  await expect(models).toHaveText('true/true/true')
  await action('Hide latest')
  await expect(models).toHaveText('true/true/false')
  await open()
  await action('Hide outer target')
  await expect(models).toHaveText('true/false/true')
  await open()
  await action('Hide inner target')
  await expect(models).toHaveText('true/true/false')
  await open()
  await action('Hide dialog target')
  await expect(models).toHaveText('false/true/true')
  await open()
  await action('Hide after outer')
  await expect(models).toHaveText('true/true/false')
  await open()
  await action('Keep outer')
  await expect(models).toHaveText('false/true/false')
  await open()
  await action('Hide menus')
  await expect(models).toHaveText('true/false/false')
  await action('Hide latest dialog')
  await expect(models).toHaveText('false/false/false')
  await open()
  await action('Toggle persistent')
  await action('Hide all')
  await expect(models).toHaveText('true/true/true')
  await action('Hide dialog target')
  await expect(models).toHaveText('true/true/true')
  await action('Force all')
  await expect(models).toHaveText('false/false/false')
})

test('hide closes the overlay of a legacy VDOM fragment owner and lets an explicit target win', async ({ page }) => {
  await page.goto('/vapor-hide?owner=vdom')
  await expect(page.getByTestId('hide-fixture')).toHaveAttribute('data-ready', 'true')
  const models = page.getByTestId('hide-models')
  const action = name => page.getByRole('button', { name, exact: true }).dispatchEvent('click')
  const open = async () => {
    await action('Force all')
    await expect(page.locator('.floating-element')).toHaveCount(0)
    await action('Open overlays')
    await expect(models).toHaveText('true/true/true')
    // The owner sits in the outer menu, so closing the latest overlay would close the inner one
    await expect(page.getByTestId('hide-vdom-owner')).toBeVisible()
  }

  await open()
  await action('Hide missing VDOM owner')
  await action('Hide missing target over VDOM owner')
  await expect(models).toHaveText('true/true/true')
  // A stray close of either no-op above would change this result too
  await action('Hide dialog target')
  await expect(models).toHaveText('false/true/true')
  await open()
  await action('Hide VDOM owner')
  await expect(models).toHaveText('true/false/true')
  await open()
  await action('Hide inner over VDOM owner')
  await expect(models).toHaveText('true/true/false')
  await open()
  await action('Toggle persistent')
  await action('Hide VDOM owner')
  await expect(models).toHaveText('true/true/true')
  await action('Force VDOM owner')
  await expect(models).toHaveText('true/false/true')
})

test('hide during a leave transition does not close the overlay under the leaving one', async ({ page }) => {
  await page.goto('/vapor-hide?transition=on')
  await expect(page.getByTestId('hide-fixture')).toHaveAttribute('data-ready', 'true')
  const models = page.getByTestId('hide-models')
  await page.getByRole('button', { name: 'Open overlays', exact: true }).dispatchEvent('click')
  await expect(models).toHaveText('true/true/true')
  await expect(page.locator('.floating-element')).toHaveCount(3)

  // The second click comes a frame later, while the inner menu still leaves
  const overlaysAtSecondClick = await page.evaluate(() => new Promise(resolve => {
    const button = [...document.querySelectorAll('button')].find(el => el.textContent.trim() === 'Hide latest')
    button.click()
    requestAnimationFrame(() => {
      const count = document.querySelectorAll('.floating-element').length
      button.click()
      resolve(count)
    })
  }))

  expect(overlaysAtSecondClick).toBe(3)
  await expect(page.locator('.floating-element')).toHaveCount(2)
  await expect(models).toHaveText('true/true/false')
})

test('hide is safe during server rendering', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { javaScriptEnabled: false, baseURL })
  try {
    const page = await context.newPage()
    await page.goto('/vapor-hide')
    await expect(page.getByTestId('hide-models')).toHaveText('false/false/false')
    await expect(page.getByTestId('hide-fixture')).toHaveAttribute('data-ready', 'false')
  } finally {
    await context.close()
  }
})
