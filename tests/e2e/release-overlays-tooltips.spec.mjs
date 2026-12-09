import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { isMacWebKit, tabKey } from './keyboard.mjs'

assertRendererDiagnostics(test)

async function openPage(page) {
  await page.goto('/cs-CZ/release-overlays-tooltips')
  await expect(page.getByTestId('release-overlays-tooltips')).toHaveAttribute('data-ready', 'true')
}

async function center(locator) {
  const box = await locator.boundingBox()

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('a hover Tooltip opens after its delay, closes on a press until the pointer leaves, and reopens on the next hover', async ({ page }) => {
  await page.clock.install()
  await openPage(page)
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  const trigger = page.getByTestId('release-tooltips-hover-trigger')
  const bubble = page.getByTestId('release-tooltips-hover-bubble')
  const { x, y } = await center(trigger)

  await page.mouse.move(x, y)
  // Default open delay is 300 ms
  await page.clock.runFor(299)
  await expect(bubble).toHaveCount(0)
  await page.clock.runFor(1)
  await expect(bubble).toBeVisible()
  await expect(bubble).toContainText('Hover help text')

  // A press closes it, so it never covers what the press opened, and it stays closed while the pointer rests
  await page.mouse.down()
  await page.mouse.up()
  await page.clock.runFor(1000)
  await expect(bubble).toHaveCount(0)
  await expect(page.getByTestId('release-tooltips-models')).toHaveText('false/false')

  // Leaving ends the press: the next hover opens it again after the delay
  await page.mouse.move(0, 0)
  await page.clock.runFor(1000)
  await page.mouse.move(x, y)
  await page.clock.runFor(299)
  await expect(bubble).toHaveCount(0)
  await page.clock.runFor(1)
  await expect(bubble).toBeVisible()
  await expect(page.getByTestId('release-tooltips-models')).toHaveText('true/false')
})

test('a hover Tooltip opened by keyboard focus stays open when the pointer leaves', async ({ page, browserName }) => {
  await page.clock.install()
  await openPage(page)
  const trigger = page.getByTestId('release-tooltips-hover-trigger')
  const bubble = page.getByTestId('release-tooltips-hover-bubble')
  const models = page.getByTestId('release-tooltips-models')

  await page.getByTestId('release-tooltips-start').click()
  await page.keyboard.press(tabKey(browserName))
  await expect(trigger).toBeFocused()
  await expect(bubble).toBeVisible()
  await expect(models).toHaveText('true/false')

  // The leave timer would fire within this clock time if leaving ignored :focus-visible
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  await trigger.hover()
  await page.mouse.move(0, 0)
  await page.clock.runFor(1000)
  await expect(models).toHaveText('true/false')
  await expect(bubble).toBeVisible()
  await page.clock.resume()

  // Moving focus away releases it
  await page.keyboard.press(tabKey(browserName))
  await expect(bubble).toHaveCount(0)
})

test('a click Tooltip toggles on pointer clicks', async ({ page }) => {
  await page.clock.install()
  await openPage(page)
  const trigger = page.getByTestId('release-tooltips-click-trigger')
  const bubble = page.getByTestId('release-tooltips-click-bubble')
  const models = page.getByTestId('release-tooltips-models')

  // Hovering a click tooltip does not open it, even after the hover delay (300 ms)
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  await trigger.hover()
  await page.clock.runFor(1000)
  await expect(bubble).toHaveCount(0)
  await expect(models).toHaveText('false/false')
  await page.clock.resume()

  await trigger.click()
  await expect(bubble).toBeVisible()
  await expect(bubble).toContainText('Click help text')
  await expect(models).toHaveText('false/true')

  await trigger.click()
  await expect(bubble).toHaveCount(0)
  await expect(models).toHaveText('false/false')

  await trigger.click()
  await expect(bubble).toBeVisible()

  // A pointer press outside releases it
  await page.getByTestId('release-tooltips-start').click()
  await expect(bubble).toHaveCount(0)
})

test('keyboard activation does not toggle a click Tooltip and Escape closes it', async ({ page, browserName }) => {
  await openPage(page)
  const trigger = page.getByTestId('release-tooltips-click-trigger')
  const bubble = page.getByTestId('release-tooltips-click-bubble')

  // Open and close with the pointer: the last press saw the bubble open
  await trigger.click()
  await expect(bubble).toBeVisible()
  await trigger.click()
  await expect(bubble).toHaveCount(0)
  if (isMacWebKit(browserName)) {
    // (a click leaves the button unfocused there: focusing it opens the bubble, as Tab would)
    await trigger.focus()
  }
  await expect(trigger).toBeFocused()

  // Enter and Space dispatch a click with detail 0; it must not use the stale pointer state.
  // Each key is checked on its own, so a close followed by a reopen cannot pass
  const models = page.getByTestId('release-tooltips-models')
  for (const key of ['Enter', 'Enter', ' ']) {
    await page.keyboard.press(key)
    await expect(models).toHaveText('false/true')
    await expect(bubble).toBeVisible()
  }

  await page.keyboard.press('Escape')
  await expect(bubble).toHaveCount(0)
  await expect(page.getByTestId('release-tooltips-models')).toHaveText('false/false')
})

test('Escape closes a click Tooltip without closing the Dialog around it', async ({ page }) => {
  await openPage(page)
  const dialog = page.getByTestId('release-tooltips-dialog')
  const bubble = page.getByTestId('release-tooltips-dialog-bubble')
  const models = page.getByTestId('release-tooltips-dialog-models')

  await page.getByRole('button', { name: 'Open tooltip dialog', exact: true }).click()
  await expect(dialog).toBeVisible()
  await page.getByTestId('release-tooltips-dialog-trigger').click()
  await expect(bubble).toBeVisible()
  await expect(models).toHaveText('true/true')

  await page.keyboard.press('Escape')
  await expect(bubble).toHaveCount(0)
  await expect(models).toHaveText('true/false')
  await expect(dialog).toBeVisible()

  // With the tooltip closed, the next Escape reaches the dialog
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(models).toHaveText('false/false')
})

test('tooltip release page renders closed with SSR', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    const response = await page.goto('/cs-CZ/release-overlays-tooltips')
    await expect(page.getByTestId('release-tooltips-hover-trigger')).toBeVisible()
    const html = await response.text()
    for (const content of ['Hover help text', 'Click help text', 'Dialog help text']) {
      expect(html).not.toContain(content)
    }
    await expect(page.getByTestId('release-tooltips-models')).toHaveText('false/false')
    await expect(page.locator('[role="tooltip"]')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Tooltip · hover, click a klávesnice', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/release-overlays-tooltips')
  } finally {
    await context.close()
  }
})
