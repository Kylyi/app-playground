import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const HTML_TITLE = '<img src=x onerror="window.__releaseOverlaysXss=1">'

async function openPage(page, query = '') {
  await page.goto(`/cs-CZ/release-overlays-notifications${query}`)
  await expect(page.getByTestId('release-overlays-notifications')).toHaveAttribute('data-ready', 'true')
}

test('a notification title renders as text, not HTML', async ({ page }) => {
  await openPage(page)
  await page.getByRole('button', { name: 'Notify HTML title', exact: true }).click()

  const row = page.locator('[data-slot="notification"]')
  await expect(row).toHaveCount(1)
  await expect(row.locator('[data-slot="title-text"]')).toHaveText(HTML_TITLE)
  await expect(row.locator('img')).toHaveCount(0)
  expect(await page.evaluate(() => window.__releaseOverlaysXss)).toBeUndefined()
})

test('equal notifications with a new subtitle array are merged', async ({ page }) => {
  await openPage(page)
  const button = page.getByRole('button', { name: 'Notify list subtitle', exact: true })
  await button.click()
  await button.click()

  const row = page.locator('[data-slot="notification"]')
  await expect(row).toHaveCount(1)
  await expect(row.locator('[data-slot="counter"]')).toHaveText('2')
  await expect(row.locator('[data-slot="subtitle-item"]')).toHaveText(['First line', 'Second line'])
})

test('a notification without timeout has a valid progress and stays', async ({ page }) => {
  await page.clock.install()
  await openPage(page)
  await page.getByRole('button', { name: 'Notify sticky', exact: true }).click()

  const row = page.locator('[data-slot="notification"]')
  await expect(row).toHaveCount(1)
  await expect(row).toHaveAttribute('style', /--progress:\s*100%/)

  // Hovering and leaving must not start a countdown either
  await row.hover()
  await page.mouse.move(0, 0)
  await page.clock.runFor(5000)

  await expect(row).toHaveCount(1)
  await expect(row).toHaveAttribute('style', /--progress:\s*100%/)
  expect(await row.getAttribute('style')).not.toMatch(/NaN|Infinity/)
})

const LEAVING = /\blist-leave-active\b/

// The page clock keeps running after install(); pause it so the countdown moves only with runFor()
async function pauseClock(page) {
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(now + 1000)
}

const clockNow = page => page.evaluate(() => Date.now())

// The leave transition runs on real CSS time and may finish before a locator sees it, so the page records
// the clock time at which the row started leaving (or was removed)
async function watchRowLeave(page) {
  await page.evaluate(() => {
    window.__releaseRowLeftAt = undefined
    const observer = new MutationObserver(() => {
      const row = document.querySelector('[data-slot="notification"]')
      if (!row || row.classList.contains('list-leave-active')) {
        window.__releaseRowLeftAt = Date.now()
        observer.disconnect()
      }
    })
    observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ['class'] })
  })
}

const rowLeftAt = page => page.evaluate(() => window.__releaseRowLeftAt ?? null)

test('a timed notification closes after its timeout; hovering pauses the countdown', async ({ page }) => {
  await page.clock.install()
  await openPage(page)
  await pauseClock(page)
  const row = page.locator('[data-slot="notification"]')
  const notifyTimed = page.getByRole('button', { name: 'Notify timed', exact: true })

  await notifyTimed.click()
  await expect(row).toHaveCount(1)
  await expect(row).toContainText('Timed notification')
  await watchRowLeave(page)
  const shownAt = await clockNow(page)
  await page.clock.runFor(900)
  await expect(row).toHaveCount(1)
  await expect(row).not.toHaveClass(LEAVING)
  expect(await rowLeftAt(page)).toBeNull()
  // At 1000 ms (its timeout) the row leaves
  await page.clock.runFor(200)
  await expect.poll(() => rowLeftAt(page)).not.toBeNull()
  expect(await rowLeftAt(page) - shownAt).toBe(1000)
  await page.clock.resume()
  await expect(row).toHaveCount(0)

  // 600 ms run, then a hover pauses the countdown
  await pauseClock(page)
  await notifyTimed.click()
  await expect(row).toHaveCount(1)
  await page.clock.runFor(600)
  await row.hover()
  await watchRowLeave(page)
  await page.clock.runFor(2000)
  await expect(row).toHaveCount(1)
  await expect(row).not.toHaveClass(LEAVING)
  expect(await rowLeftAt(page)).toBeNull()

  // Leaving resumes the countdown: the remaining 400 ms, not a new 1000 ms
  await page.mouse.move(0, 0)
  const leftHoverAt = await clockNow(page)
  await page.clock.runFor(1100)
  await expect.poll(() => rowLeftAt(page)).not.toBeNull()
  expect(await rowLeftAt(page) - leftHoverAt).toBe(400)
  await page.clock.resume()
  await expect(row).toHaveCount(0)
})

test('the close button removes one notification and Escape removes them all', async ({ page }) => {
  await openPage(page)
  const rows = page.locator('[data-slot="notification"]')

  await page.getByRole('button', { name: 'Notify sticky', exact: true }).click()
  await page.getByRole('button', { name: 'Notify list subtitle', exact: true }).click()
  await expect(rows).toHaveCount(2)

  const close = rows.filter({ hasText: 'Sticky notification' }).locator('[data-cy="close-notification"]')
  await expect(close).toHaveAccessibleName('Zavřít')
  await close.click()
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Duplicate list')

  await page.getByRole('button', { name: 'Notify sticky', exact: true }).click()
  await expect(rows).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(rows).toHaveCount(0)
})

test('a corner notification host keeps its rows on screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page, '?variant=corner')
  const host = page.getByTestId('release-corner-notifications')
  await page.getByRole('button', { name: 'Notify corner', exact: true }).click()

  const row = host.locator('[data-slot="notification"]')
  await expect(row).toHaveCount(1)
  await expect.poll(async () => {
    const [rowBox, hostBox] = await Promise.all([row.boundingBox(), host.boundingBox()])

    return {
      insideHost: rowBox.x >= hostBox.x - 0.5 && rowBox.x + rowBox.width <= hostBox.x + hostBox.width + 0.5,
      insideViewport: rowBox.x >= 0 && rowBox.x + rowBox.width <= 1280,
    }
  }).toEqual({ insideHost: true, insideViewport: true })
})

test('notification release page renders without rows with SSR', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-overlays-notifications?variant=corner')
    await expect(page.getByRole('button', { name: 'Notify HTML title', exact: true })).toBeVisible()
    await expect(page.getByTestId('release-corner-notifications')).toHaveCount(1)
    await expect(page.locator('[data-slot="notification"]')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Notifikace · text, slučování a šířka', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/release-overlays-notifications')
    await expect(page.getByRole('link', { name: 'Notifikace · pravý dolní roh', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/release-overlays-notifications?variant=corner')
  } finally {
    await context.close()
  }
})
