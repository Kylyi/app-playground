import { devices, expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)
// WebKit on macOS cannot emulate the iPhone profile's touch (`tap()` closes the page, `new Touch()` throws)
test.skip(({ browserName }) => browserName === 'webkit', 'the iPhone profile and synthetic touches need Chromium or Firefox')

// Chromium with an iPhone profile: the user agent turns on the iOS-only paths
// (keyboard focus holder, dialog touch lock) and `useDevice().isMobile`
const { defaultBrowserType: _browserType, ...IPHONE } = devices['iPhone 13']
const PATH = '/cs-CZ/release-cross-cutting-mobile'

async function openMobilePage(browser, baseURL) {
  const context = await createObservedContext(browser, { baseURL, ...IPHONE })
  const page = await context.newPage()
  await page.goto(PATH)
  await expect(page.getByTestId('release-cross-cutting-mobile')).toHaveAttribute('data-ready', 'true')

  return { context, page }
}

async function openDialog(page) {
  await page.getByRole('button', { name: 'Open mobile dialog', exact: true }).tap()
  await expect(page.getByRole('button', { name: 'Close mobile dialog', exact: true })).toBeVisible()
}

/** Swipes on an element with synthetic touches and returns whether the move was cancelled */
function swipe(locator, deltaY) {
  return locator.evaluate((target, delta) => {
    const touch = y => new Touch({ identifier: 1, target, clientX: 100, clientY: y })
    target.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [touch(300)] }))
    const move = new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [touch(300 + delta)] })
    target.dispatchEvent(move)
    target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true }))

    return move.defaultPrevented
  }, deltaY)
}

function isDialogOpenClass(page) {
  return page.evaluate(() => document.documentElement.classList.contains('is-dialog-open'))
}

test('a tap on a Selector in a dialog hands the iOS keyboard focus to the real input', async ({ browser, baseURL }) => {
  const { context, page } = await openMobilePage(browser, baseURL)
  try {
    await openDialog(page)
    await page.evaluate(() => {
      window.__releaseFocusLog = []
      document.addEventListener('focusin', event => window.__releaseFocusLog.push(event.target.id || event.target.tagName), true)
    })

    await page.getByTestId('release-mobile-selector').locator('[data-slot="control"]').tap()

    const search = page.locator('input[data-cy="list-search"]')
    await expect(search).toBeFocused()
    // The holder took the focus inside the tap, then gave it to the search input and left the DOM
    await expect(page.locator('#ios-keyboard-focus-holder')).toHaveCount(0)
    expect(await page.evaluate(() => window.__releaseFocusLog[0])).toBe('ios-keyboard-focus-holder')

    const bravo = page.getByRole('option', { name: 'Bravo' }).or(page.getByText('Bravo', { exact: true })).first()
    // (the sheet slides in from below: a tap while it moves makes Playwright scroll the page and miss, so wait until it
    // has stopped)
    await expect.poll(async () => {
      const before = (await bravo.boundingBox())?.y
      await page.waitForTimeout(100)

      return before !== undefined && before === (await bravo.boundingBox())?.y
    }).toBe(true)
    await bravo.tap()
    await expect.poll(async () => JSON.parse(await page.getByTestId('release-mobile-state').textContent()).choice)
      .toBe(2)
    await expect(page.locator('#ios-keyboard-focus-holder')).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('an open dialog blocks background touch scrolling and keeps its own scroller', async ({ browser, baseURL }) => {
  const { context, page } = await openMobilePage(browser, baseURL)
  try {
    const background = page.getByTestId('release-mobile-background')
    expect(await swipe(background, -100)).toBe(false)

    await openDialog(page)
    await page.evaluate(() => document.activeElement?.blur())
    await expect.poll(() => isDialogOpenClass(page)).toBe(true)
    expect(await swipe(background, -100)).toBe(true)

    // Inside the dialog, a scroller away from its edges scrolls natively
    const scroller = page.getByTestId('release-mobile-dialog-scroller')
    await scroller.evaluate(element => element.scrollTop = 100)
    expect(await swipe(scroller.locator('p').nth(5), -50)).toBe(false)
    // At its top edge, pulling down would chain to the page: cancelled
    await scroller.evaluate(element => element.scrollTop = 0)
    expect(await swipe(scroller.locator('p').first(), 50)).toBe(true)

    await page.getByRole('button', { name: 'Close mobile dialog', exact: true }).tap()
    await expect(page.getByRole('button', { name: 'Close mobile dialog', exact: true })).toHaveCount(0)
    await expect.poll(() => isDialogOpenClass(page)).toBe(false)
    expect(await swipe(background, -100)).toBe(false)
  } finally {
    await context.close()
  }
})

test('with a field focused, a swipe in the dialog scroller scrolls the list itself', async ({ browser, baseURL }) => {
  const { context, page } = await openMobilePage(browser, baseURL)
  try {
    await openDialog(page)
    const field = page.locator('[data-testid="release-mobile-dialog-text"] input')
    await field.tap()
    await expect(field).toBeFocused()

    // iOS would pan the visual viewport: the lock cancels the move and scrolls by the finger's travel
    const scroller = page.getByTestId('release-mobile-dialog-scroller')
    await scroller.evaluate(element => element.scrollTop = 100)
    expect(await swipe(scroller.locator('p').nth(5), -50)).toBe(true)
    expect(await scroller.evaluate(element => element.scrollTop)).toBe(150)
    await expect(field).toBeFocused()

    // The background stays locked too
    expect(await swipe(page.getByTestId('release-mobile-background'), -100)).toBe(true)
  } finally {
    await context.close()
  }
})

test('nested dialogs keep the background locked until the last one closes', async ({ browser, baseURL }) => {
  const { context, page } = await openMobilePage(browser, baseURL)
  try {
    const background = page.getByTestId('release-mobile-background')
    await openDialog(page)
    await page.getByRole('button', { name: 'Open nested dialog', exact: true }).tap()
    await expect(page.getByRole('button', { name: 'Close nested dialog', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Close nested dialog', exact: true }).tap()
    await expect(page.getByRole('button', { name: 'Close nested dialog', exact: true })).toHaveCount(0)
    expect(await isDialogOpenClass(page)).toBe(true)
    await page.evaluate(() => document.activeElement?.blur())
    expect(await swipe(background, -100)).toBe(true)

    await page.getByRole('button', { name: 'Close mobile dialog', exact: true }).tap()
    await expect(page.getByRole('button', { name: 'Close mobile dialog', exact: true })).toHaveCount(0)
    await expect.poll(() => isDialogOpenClass(page)).toBe(false)
    expect(await swipe(background, -100)).toBe(false)

    // A second round starts from a balanced count
    await openDialog(page)
    await expect.poll(() => isDialogOpenClass(page)).toBe(true)
    expect(await swipe(background, -100)).toBe(true)
    await page.getByRole('button', { name: 'Close mobile dialog', exact: true }).tap()
    await expect.poll(() => isDialogOpenClass(page)).toBe(false)
  } finally {
    await context.close()
  }
})

test('the visual viewport variables follow the keyboard while the page size stays', async ({ browser, baseURL }) => {
  const { context, page } = await openMobilePage(browser, baseURL)
  try {
    const rootVariable = name => page.evaluate(variable => {
      return document.documentElement.style.getPropertyValue(variable)
    }, name)
    const { width, height } = IPHONE.viewport
    // Resolves once the window resize has passed the page-size plugin, whose listener was added first: a
    // `--page-height` read after it is not racing the handler
    const resizeWindow = async nextHeight => {
      await page.evaluate(() => {
        window.__releaseResized = new Promise(resolve => window.addEventListener('resize', resolve, { once: true }))
      })
      await page.setViewportSize({ width, height: nextHeight })
      await page.evaluate(() => window.__releaseResized)
    }
    await expect.poll(() => rootVariable('--page-height')).toBe(`${height}px`)
    await expect.poll(() => rootVariable('--visual-viewport-height')).toBe(`${height}px`)

    // A focused field on a phone: the shrinking viewport is the keyboard, not a new page size
    await page.locator('[data-testid="release-mobile-text"] input').tap()
    await expect(page.locator('[data-testid="release-mobile-text"] input')).toBeFocused()
    await resizeWindow(500)
    await expect.poll(() => rootVariable('--visual-viewport-height')).toBe('500px')
    expect(await rootVariable('--page-height')).toBe(`${height}px`)

    // Without a focused field, a resize is a new page size
    await page.evaluate(() => document.activeElement?.blur())
    await resizeWindow(600)
    await expect.poll(() => rootVariable('--page-height')).toBe('600px')
    await expect.poll(() => rootVariable('--visual-viewport-height')).toBe('600px')
  } finally {
    await context.close()
  }
})

test('the mobile page renders closed dialogs without a lock and its localized link on the server', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, ...IPHONE, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(PATH)
    await expect(page.getByRole('button', { name: 'Open mobile dialog', exact: true })).toBeVisible()
    await expect(page.locator('.dialog__wrapper')).toHaveCount(0)
    await expect(page.locator('#ios-keyboard-focus-holder')).toHaveCount(0)
    expect(await isDialogOpenClass(page)).toBe(false)
    // The phone layout keeps the navigation in its closed drawer, out of the
    // accessibility tree, so match the anchor itself
    await expect(page.locator(`a[href="${PATH}"]`).filter({ hasText: /^\s*Mobil · iOS focus a zámek scrollu\s*$/ }))
      .toHaveCount(1)
  } finally {
    await context.close()
  }
})
