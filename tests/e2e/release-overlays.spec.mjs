import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const state = async page => JSON.parse(await page.getByTestId('release-guarded-state').textContent())

async function openPage(page) {
  await page.goto('/cs-CZ/release-overlays')
  await expect(page.getByTestId('release-overlays-menus')).toHaveAttribute('data-ready', 'true')
}

async function center(locator) {
  const box = await locator.boundingBox()

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('a guarded Menu runs beforeHideFnc for its trigger and for Escape', async ({ page }) => {
  await openPage(page)
  const trigger = page.getByTestId('release-guarded-trigger')
  const menu = page.getByTestId('release-guarded-menu')

  await trigger.click()
  await expect(menu).toBeVisible()

  // A trigger click while open is a close: the veto keeps it open
  await trigger.click()
  await expect.poll(() => state(page)).toEqual({ open: true, calls: 1 })
  await expect(menu).toBeVisible()

  // Escape with focus on a button inside the menu is not a forced close either
  await page.getByTestId('release-guarded-inside').focus()
  await page.keyboard.press('Escape')
  await expect.poll(() => state(page)).toEqual({ open: true, calls: 2 })
  await expect(menu).toBeVisible()

  // Clicking the checkbox is an outside click: the guard (still refusing) is asked once more.
  // VueUse's onClickOutside drops a click that comes before the timer it set on the previous click
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 0)))
  await page.getByLabel('Allow close').check()
  await expect.poll(() => state(page)).toEqual({ open: true, calls: 3 })

  // Once the guard agrees, the trigger closes the menu
  await trigger.click()
  await expect.poll(() => state(page)).toEqual({ open: false, calls: 4 })
  await expect(menu).toHaveCount(0)

  // ... and so does Escape
  await trigger.click()
  await expect(menu).toBeVisible()
  await page.getByTestId('release-guarded-inside').focus()
  await page.keyboard.press('Escape')
  await expect.poll(() => state(page)).toEqual({ open: false, calls: 5 })
  await expect(menu).toHaveCount(0)
})

test('a persistent Menu ignores its trigger and closes on Escape', async ({ page }) => {
  await openPage(page)
  const trigger = page.getByTestId('release-persistent-trigger')
  const menu = page.getByTestId('release-persistent-menu')
  const persistentState = page.getByTestId('release-persistent-state')

  await trigger.click()
  await expect(menu).toBeVisible()
  await trigger.click()
  await expect(menu).toBeVisible()
  await expect(persistentState).toHaveText('true')

  await page.getByTestId('release-persistent-inside').focus()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(persistentState).toHaveText('false')
})

test('a cover Menu placed on top is centred on its reference', async ({ page }) => {
  await openPage(page)
  const trigger = page.getByTestId('release-cover-trigger')
  const menu = page.getByTestId('release-cover-menu')

  await trigger.click()
  await expect(menu).toBeVisible()
  await expect(menu).toHaveAttribute('data-placement', 'top')
  await expect.poll(async () => {
    const [menuCenter, triggerCenter] = await Promise.all([center(menu), center(trigger)])

    return Math.abs(menuCenter.y - triggerCenter.y)
  }).toBeLessThanOrEqual(1)
})

test('a vh maxHeight caps the Menu', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openPage(page)
  const menu = page.getByTestId('release-vh-menu')

  await page.getByTestId('release-vh-trigger').click()
  await expect(menu).toBeVisible()
  await expect.poll(async () => (await menu.boundingBox()).height).toBeLessThanOrEqual(450 + 1)
})

test('Menu no-close hides the header close button', async ({ page }) => {
  await openPage(page)
  const menu = page.getByTestId('release-no-close-menu')

  await page.getByTestId('release-no-close-trigger').click()
  await expect(menu.locator('[data-slot="header"]')).toContainText('No-close menu')
  await expect(menu.locator('[data-slot="header"] button')).toHaveCount(0)

  // Without no-close the header close button is named and closes the menu
  const closable = page.getByTestId('release-closable-menu')
  await page.getByTestId('release-closable-trigger').click()
  const close = closable.locator('[data-slot="header"]').getByRole('button')
  await expect(close).toHaveAccessibleName('Zavřít')
  await close.click()
  await expect(closable).toHaveCount(0)
})

test('MenuConfirmation forwards trigger and noClose to its menu', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openPage(page)
  const trigger = page.getByTestId('release-confirmation-trigger')
  const menu = page.getByTestId('release-confirmation-menu')

  // trigger="contextmenu": a left click does not open it, a right click does
  await trigger.click()
  await expect(menu).toHaveCount(0)
  await trigger.click({ button: 'right' })
  await expect(menu).toBeVisible()
  await expect(menu).toContainText('Confirm from context menu')
  await expect(menu.locator('[data-slot="header"] button')).toHaveCount(0)

  await menu.locator('[data-cy="confirm-delete"]').click()
  await expect(page.getByTestId('release-confirmation-count')).toHaveText('1')
  await expect(menu).toHaveCount(0)
})

test('a long press opens a contextmenu menu on touch, once', async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'Native touch holds use Chromium CDP')
  // iOS fires no `contextmenu`: the menu's trigger gets one from the held press
  const context = await createObservedContext(browser, { baseURL, viewport: { width: 1280, height: 900 }, hasTouch: true })
  try {
    const page = await context.newPage()
    await openPage(page)
    const trigger = page.getByTestId('release-confirmation-trigger')
    const menu = page.getByTestId('release-confirmation-menu')
    const box = await trigger.boundingBox()
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    const session = await context.newCDPSession(page)

    // A short tap is a click: it does not open it
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 700)))
    await expect(menu).toHaveCount(0)

    // A held press opens it, and the browser's own `contextmenu` (where it fires one) does not toggle it shut
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 900)))
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(menu).toBeVisible()
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 300)))
    await expect(menu).toBeVisible()
    await expect(menu).toContainText('Confirm from context menu')
  } finally {
    await context.close()
  }
})

test('a held touch pointer opens a contextmenu menu without the browser firing one', async ({ page }) => {
  // The iOS path: WebKit fires no `contextmenu` for a long press, the held press dispatches it
  await page.setViewportSize({ width: 1280, height: 900 })
  await openPage(page)
  const trigger = page.getByTestId('release-confirmation-trigger')
  const menu = page.getByTestId('release-confirmation-menu')
  const press = type => trigger.evaluate((element, type) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    element.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 7,
      pointerType: 'touch',
      isPrimary: true,
      button: type === 'pointerdown' ? 0 : -1,
      clientX: left + width / 2,
      clientY: top + height / 2,
    }))
  }, type)

  await press('pointerdown')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 800)))
  await press('pointerup')
  await expect(menu).toBeVisible()
  await expect(menu).toContainText('Confirm from context menu')
})

test('a persistent Dialog bounces without stacking animationend listeners', async ({ page }) => {
  await page.addInitScript(() => {
    const addEventListener = EventTarget.prototype.addEventListener
    window.__releaseDialogAnimationListeners = 0
    // Finished bounce animations: proves that every backdrop click below really bounced the dialog
    window.__releaseDialogBounces = 0
    addEventListener.call(document, 'animationend', event => {
      if (event.target instanceof Element && event.target.classList.contains('dialog')) {
        window.__releaseDialogBounces++
      }
    }, true)
    EventTarget.prototype.addEventListener = function (type, ...rest) {
      if (type === 'animationend' && this instanceof Element && this.classList.contains('dialog')) {
        window.__releaseDialogAnimationListeners++
      }

      return addEventListener.call(this, type, ...rest)
    }
  })
  await openPage(page)
  const dialog = page.getByTestId('release-persistent-dialog')

  await page.getByRole('button', { name: 'Open persistent dialog', exact: true }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('[data-slot="header"]').getByRole('button', { name: 'Zavřít', exact: true })).toBeVisible()

  for (let bounce = 0; bounce < 3; bounce++) {
    // VueUse's onClickOutside drops a click that comes before the timer it set on the previous click
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 0)))
    await page.mouse.click(5, 5)
    await expect.poll(() => page.evaluate(() => window.__releaseDialogBounces)).toBe(bounce + 1)
    await expect(dialog).toBeVisible()
    // The single listener still removes the class after each bounce
    await expect(dialog).not.toHaveClass(/\bbounce\b/)
  }

  expect(await page.evaluate(() => window.__releaseDialogAnimationListeners)).toBeLessThanOrEqual(1)
  await page.getByRole('button', { name: 'Close persistent dialog', exact: true }).click()
  await expect(dialog).toHaveCount(0)
})

test('overlay release page renders closed menus with SSR and localized navigation', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-overlays')
    await expect(page.getByTestId('release-guarded-trigger')).toBeVisible()
    await expect(page.locator('.floating-element')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Overlaye · strážci a přeposílané props', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/release-overlays')
  } finally {
    await context.close()
  }
})
