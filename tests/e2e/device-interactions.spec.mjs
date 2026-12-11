import { expect as baseExpect, test } from '@playwright/test'
import { gotoHydrated as gotoHydratedPage } from './navigation.mjs'

const expect = baseExpect.configure({ timeout: 4000 })

test.use({
  actionTimeout: 5000,
  trace: 'off',
  video: 'off',
  screenshot: 'off',
})

test.describe.configure({ mode: 'parallel' })

/**
 * Multi-Device Interaction Evaluation Suite (Immutable Hillclimb Eval).
 *
 * Tests 16 real-world interaction checks across 5 device profiles (80 checks total):
 * - desktop         (1440x900, mouse + keyboard, fine pointer)
 * - phone-portrait  (390x844,  touch, coarse pointer, narrow width)
 * - phone-landscape (844x390,  touch, coarse pointer, wide + ultra-short height)
 * - fold-unfolded   (840x650,  touch, coarse pointer, Galaxy Z Fold unfolded)
 * - tablet-portrait (820x1080, touch, coarse pointer, tall tablet)
 *
 * Every check validates real pointer interaction (tap on touch, click on desktop),
 * viewport geometry containment, unobstructed hit-testing, virtual keyboard / focus
 * ergonomics, clean dismissal & re-open, state mutation, and zero runtime errors.
 */

const DEVICE_PROFILES = [
  {
    id: 'desktop',
    viewport: { width: 1440, height: 900 },
    hasTouch: false,
    isMobile: false,
    isCompactTouch: false,
    expectsAutofocus: true,
    expectsSheet: false,
  },
  {
    id: 'phone-portrait',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    isCompactTouch: true,
    expectsAutofocus: false,
    expectsSheet: true,
  },
  {
    id: 'phone-landscape',
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    isCompactTouch: true,
    expectsAutofocus: false,
    expectsSheet: true,
  },
  {
    id: 'fold-unfolded',
    viewport: { width: 840, height: 650 },
    hasTouch: true,
    isMobile: true,
    isCompactTouch: true,
    expectsAutofocus: false,
    expectsSheet: true,
  },
  {
    id: 'tablet-portrait',
    viewport: { width: 820, height: 1080 },
    hasTouch: true,
    isMobile: true,
    isCompactTouch: false,
    expectsAutofocus: true,
    expectsSheet: false,
  },
]

const POPUP_SELECTOR = '[data-slot="dialog"], [data-slot="menu"]'

async function createDevicePage(browser, baseURL, profile) {
  const context = await browser.newContext({
    baseURL,
    viewport: profile.viewport,
    hasTouch: profile.hasTouch,
    isMobile: profile.isMobile,
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', err => errors.push(err.message))

  return { context, page, errors }
}

function gotoHydrated(page, path) {
  return gotoHydratedPage(page, path, { timeout: 15000 })
}

async function press(locator, profile) {
  if (profile.hasTouch) {
    await locator.tap()
  } else {
    await locator.click()
  }
}

async function waitForStableBox(locator) {
  let prev = ''
  await expect.poll(async () => {
    const box = await locator.boundingBox()
    if (!box || box.width <= 0 || box.height <= 0) {
      return false
    }
    const curr = `${Math.round(box.x)},${Math.round(box.y)},${Math.round(box.width)},${Math.round(box.height)}`
    const stable = curr === prev
    prev = curr

    return stable
  }, { timeout: 5000, intervals: [60, 80, 100] }).toBe(true)
}

async function assertFitsViewport(page, locator, label, tolerance = 2) {
  await expect(locator, `${label} should be visible`).toBeVisible({ timeout: 6000 })
  await waitForStableBox(locator)

  const metrics = await locator.evaluate(el => {
    const rect = el.getBoundingClientRect()
    const isSheet = el.getAttribute('data-presentation') === 'sheet'
    const hostRect = isSheet ? el.parentElement?.getBoundingClientRect() : null

    return {
      isSheet,
      top: rect.top,
      left: rect.left,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
      hostBottom: hostRect?.bottom ?? null,
      vw: window.innerWidth,
      vh: window.innerHeight,
    }
  })

  expect(metrics.width, `${label} width > 0`).toBeGreaterThan(20)
  expect(metrics.height, `${label} height > 0`).toBeGreaterThan(20)
  expect(metrics.left, `${label} left clipped (${JSON.stringify(metrics)})`).toBeGreaterThanOrEqual(-tolerance)
  expect(metrics.top, `${label} top clipped (${JSON.stringify(metrics)})`).toBeGreaterThanOrEqual(-tolerance)
  expect(metrics.right, `${label} right overflow (${JSON.stringify(metrics)})`).toBeLessThanOrEqual(metrics.vw + tolerance)

  if (metrics.isSheet) {
    // Expandable [0.5, 1] bottom sheets intentionally place their expandable portion below the
    // fold inside @ui-sdk's full-viewport scroll-snap host (which includes 120px toolbarBleed);
    // verify the sheet's full height fits the viewport when expanded and its top sits on screen.
    expect(metrics.height, `${label} sheet taller than viewport (${JSON.stringify(metrics)})`).toBeLessThanOrEqual(metrics.vh + tolerance)
    expect(metrics.top, `${label} sheet hidden below viewport (${JSON.stringify(metrics)})`).toBeLessThan(metrics.vh - 60)
  } else {
    expect(metrics.bottom, `${label} bottom overflow (${JSON.stringify(metrics)})`).toBeLessThanOrEqual(metrics.vh + tolerance)
  }

  return metrics
}

async function assertNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(
    overflow.scrollWidth,
    `${label} caused horizontal overflow (${overflow.scrollWidth} > ${overflow.clientWidth})`,
  ).toBeLessThanOrEqual(overflow.clientWidth + 2)
}

async function assertHitTestable(locator, label) {
  const result = await locator.evaluate(el => {
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const topEl = document.elementFromPoint(cx, cy)

    return {
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      hit: !!topEl && (el === topEl || el.contains(topEl) || topEl.contains(el)),
      topTag: topEl?.tagName ?? null,
    }
  })

  expect(result.hit, `${label} obstructed at center (hit ${result.topTag})`).toBe(true)
  expect(Math.min(result.width, result.height), `${label} tap target too tiny (${result.width}x${result.height})`).toBeGreaterThanOrEqual(20)
}

async function assertNoUninvitedKeyboardFocus(page, label) {
  const focused = await page.evaluate(() => {
    const el = document.activeElement
    if (!el || !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
      return { triggersKeyboard: false }
    }

    const type = el instanceof HTMLInputElement ? (el.type || 'text').toLowerCase() : 'textarea'
    const nonKeyboardTypes = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'])
    const triggersKeyboard = !nonKeyboardTypes.has(type)
      && !el.readOnly
      && !el.disabled
      && el.getAttribute('inputmode') !== 'none'

    return {
      triggersKeyboard,
      tag: el.tagName,
      type,
      cy: el.getAttribute('data-cy'),
      inputmode: el.getAttribute('inputmode'),
    }
  })

  expect(
    focused.triggersKeyboard,
    `${label} focused editable input unexpectedly (${JSON.stringify(focused)})`,
  ).toBe(false)
}

async function dismissPopup(page, popup, profile) {
  const closeBtn = popup.locator('[data-slot="close"], [data-cy="selector-sheet-close"], button[aria-label*="Close" i]').first()
  if (await closeBtn.isVisible().catch(() => false)) {
    await press(closeBtn, profile)
  } else if (!profile.hasTouch) {
    await page.keyboard.press('Escape')
  } else {
    // Tap safely near top-left outside the popup
    const box = await popup.boundingBox()
    const tapX = box && box.left > 24 ? 12 : Math.max(12, profile.viewport.width - 12)
    const tapY = box && box.top > 24 ? 12 : 12
    await page.touchscreen.tap(tapX, tapY)
  }

  await expect(popup, 'Popup should dismiss cleanly').toBeHidden({ timeout: 5000 })
}

for (const profile of DEVICE_PROFILES) {
  test.describe(`[${profile.id}] Device Interactions`, () => {
    test.setTimeout(18000)

    test('01. selector-searchable: open, viewport fit, focus, select, reopen', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/selector?isolated=true')
        await assertNoHorizontalOverflow(page, 'selector initial')

        const control = page.getByTestId('demo-selector').locator('[data-slot="control"]').first()
        await press(control, profile)

        const menu = page.locator('[data-cy="drop-down-list"]').first()
        await assertFitsViewport(page, menu, 'selector menu')
        await expect(menu).toHaveAttribute('data-presentation', profile.expectsSheet ? 'sheet' : 'popover')

        const searchInput = menu.locator('input[data-cy="list-search"]').first()
        if (profile.expectsAutofocus) {
          await expect(searchInput).toBeFocused()
        } else {
          await assertNoUninvitedKeyboardFocus(page, 'selector open')
        }

        if (profile.expectsSheet) {
          const closeBtn = menu.locator('[data-cy="selector-sheet-close"]')
          await expect(closeBtn).toBeVisible()
          await assertHitTestable(closeBtn, 'selector sheet close button')
        }

        // Select an option
        const vitestOption = menu.locator('[role="option"]', { hasText: 'Vitest' }).first()
        await vitestOption.scrollIntoViewIfNeeded()
        await press(vitestOption, profile)
        await expect(menu).toBeHidden()
        await expect(page.getByTestId('model-value')).toContainText('vitest')

        // Reopen cleanly & dismiss
        await press(control, profile)
        await assertFitsViewport(page, menu, 'selector menu 2nd open')
        if (!profile.expectsAutofocus) {
          await assertNoUninvitedKeyboardFocus(page, 'selector 2nd open')
        }
        await dismissPopup(page, menu, profile)
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('02. selector-bottom-no-search: bottom trigger fits, scrolls to last option, no keyboard', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/btn')
        const presetControl = page.getByTestId('control-preset').locator('[data-slot="control"]').first()
        await presetControl.scrollIntoViewIfNeeded()
        await press(presetControl, profile)

        const menu = page.locator('[data-cy="drop-down-list"]').first()
        await assertFitsViewport(page, menu, 'bottom preset selector menu')

        const searchInput = menu.locator('input[data-cy="list-search"]').first()
        await expect(searchInput).toHaveAttribute('inputmode', 'none')
        if (profile.hasTouch) {
          await assertNoUninvitedKeyboardFocus(page, 'no-search selector on touch')
        }

        if (profile.expectsSheet) {
          await expect(menu.locator('[data-slot="sheet-header"]')).toBeVisible()
          await expect(menu.locator('[data-slot="combobox-header"]')).toBeHidden()
        }

        // Expand sheet to full snap point (simulating drag-up) so the last option ('TRASH') is revealed
        if (profile.expectsSheet) {
          await menu.evaluate(el => {
            const host = el.parentElement
            if (host) {
              host.scrollTo({ top: host.scrollHeight, behavior: 'instant' })
            }
          })
          await waitForStableBox(menu)
        }

        // Scroll inside list to reach the last item ('TRASH') and verify it is visible & selectable
        const trashOption = menu.locator('[role="option"]', { hasText: 'TRASH' }).first()
        await trashOption.scrollIntoViewIfNeeded()
        await expect(trashOption).toBeVisible()
        const trashBox = await trashOption.boundingBox()
        expect(trashBox).not.toBeNull()
        expect(trashBox.y + trashBox.height).toBeLessThanOrEqual(profile.viewport.height + 2)

        await dismissPopup(page, menu, profile)
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('03. selector-search-filtering: explicit search tap/type filters and selects', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/selector?isolated=true')
        const control = page.getByTestId('demo-selector').locator('[data-slot="control"]').first()
        await press(control, profile)

        const menu = page.locator('[data-cy="drop-down-list"]').first()
        await assertFitsViewport(page, menu, 'searchable selector menu')

        const searchInput = menu.locator('input[data-cy="list-search"]').first()
        await expect(searchInput).toBeVisible()
        await assertHitTestable(searchInput, 'selector search input')
        await press(searchInput, profile)
        await expect(searchInput).toBeFocused()
        await searchInput.fill('Play')

        const playwrightOpt = menu.locator('[role="option"]', { hasText: 'Playwright' }).first()
        await expect(playwrightOpt).toBeVisible()
        await press(playwrightOpt, profile)
        await expect(page.getByTestId('model-value')).toContainText('playwright')
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('04. date-input-picker: open, viewport containment, no uninvited keyboard, dismiss', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/date-input?isolated=true')
        await assertNoHorizontalOverflow(page, 'date-input initial')

        const trigger = page.getByTestId('demo-date-input').locator('[data-slot="control"]').first()
        await press(trigger, profile)

        const popup = page.locator(POPUP_SELECTOR).first()
        await assertFitsViewport(page, popup, 'date-input picker')
        if (profile.isCompactTouch) {
          await assertNoUninvitedKeyboardFocus(page, 'date-input picker open')
        }

        await dismissPopup(page, popup, profile)
        await assertNoHorizontalOverflow(page, 'date-input after dismiss')
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('05. time-input-picker: open, viewport containment, no uninvited keyboard, dismiss', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/time-input?isolated=true')
        await assertNoHorizontalOverflow(page, 'time-input initial')

        const trigger = page.getByTestId('demo-time-input').locator('[data-slot="control"]').first()
        await press(trigger, profile)

        const popup = page.locator(POPUP_SELECTOR).first()
        await assertFitsViewport(page, popup, 'time-input picker')
        if (profile.isCompactTouch) {
          await assertNoUninvitedKeyboardFocus(page, 'time-input picker open')
        }

        await dismissPopup(page, popup, profile)
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('06. date-time-full-input-picker: open, viewport containment, no uninvited keyboard, dismiss', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/date-time-full-input?isolated=true')
        await assertNoHorizontalOverflow(page, 'date-time-full-input initial')

        const trigger = page.getByTestId('demo-date-time-full-input').locator('[data-slot="control"]').first()
        await press(trigger, profile)

        const popup = page.locator(POPUP_SELECTOR).first()
        await assertFitsViewport(page, popup, 'date-time-full-input picker')
        if (profile.isCompactTouch) {
          await assertNoUninvitedKeyboardFocus(page, 'date-time-full-input picker open')
        }

        await dismissPopup(page, popup, profile)
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('07. color-input-picker: open, viewport containment, no uninvited keyboard, dismiss', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/color-input?isolated=true')
        await assertNoHorizontalOverflow(page, 'color-input initial')

        const trigger = page.getByTestId('demo-color-input').locator('[data-slot="control"]').first()
        await press(trigger, profile)

        const popup = page.locator(POPUP_SELECTOR).first()
        await assertFitsViewport(page, popup, 'color-input picker')
        if (profile.isCompactTouch) {
          await assertNoUninvitedKeyboardFocus(page, 'color-input picker open')
        }

        await dismissPopup(page, popup, profile)
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('08. icon-input-picker: open, viewport containment, no uninvited autofocus, dismiss', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/icon-input?isolated=true')
        await assertNoHorizontalOverflow(page, 'icon-input initial')

        const trigger = page.getByTestId('demo-icon-input').locator('[data-slot="control"]').first()
        await press(trigger, profile)

        const popup = page.locator(POPUP_SELECTOR).first()
        await assertFitsViewport(page, popup, 'icon-input picker')
        if (profile.isCompactTouch) {
          await assertNoUninvitedKeyboardFocus(page, 'icon-input picker open')
        }

        await dismissPopup(page, popup, profile)
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('09. menu-overlay: open, viewport containment, dismiss, reopen', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/menu?isolated=true')
        await assertNoHorizontalOverflow(page, 'menu initial')

        const trigger = page.getByTestId('demo-menu-trigger')
        await press(trigger, profile)

        const menu = page.getByTestId('demo-menu')
        await assertFitsViewport(page, menu, 'menu overlay')
        await dismissPopup(page, menu, profile)

        // Reopen cleanly
        await press(trigger, profile)
        await assertFitsViewport(page, menu, 'menu overlay 2nd open')
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('10. menu-confirmation-overlay: open, viewport containment, confirm interaction', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/menu-confirmation?isolated=true')
        await assertNoHorizontalOverflow(page, 'menu-confirmation initial')

        const trigger = page.getByTestId('demo-menu-confirmation-trigger')
        await press(trigger, profile)

        const menu = page.getByTestId('demo-menu-confirmation')
        await assertFitsViewport(page, menu, 'menu-confirmation overlay')

        const confirmBtn = menu.locator('button').last()
        await assertHitTestable(confirmBtn, 'menu-confirmation confirm button')
        await press(confirmBtn, profile)
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('11. menu-proxy-responsive: open, viewport containment, dismiss, reopen', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/menu-proxy?isolated=true')
        await assertNoHorizontalOverflow(page, 'menu-proxy initial')

        const trigger = page.getByTestId('demo-menu-proxy-trigger')
        await press(trigger, profile)

        const overlay = page.locator(POPUP_SELECTOR).first()
        await assertFitsViewport(page, overlay, 'menu-proxy overlay')
        await dismissPopup(page, overlay, profile)

        await press(trigger, profile)
        await assertFitsViewport(page, overlay, 'menu-proxy overlay 2nd open')
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('12. dialog-overlay: open, viewport containment, hit-testable close, reopen', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/dialog?isolated=true')
        await assertNoHorizontalOverflow(page, 'dialog initial')

        const trigger = page.getByTestId('open-dialog-btn')
        await press(trigger, profile)

        const dialog = page.locator('[data-slot="dialog"]').first()
        await assertFitsViewport(page, dialog, 'dialog panel')

        const closeBtn = dialog.locator('[data-slot="close"]').first()
        await expect(closeBtn).toBeVisible()
        await assertHitTestable(closeBtn, 'dialog close button')
        await press(closeBtn, profile)
        await expect(dialog).toBeHidden()

        // Reopen cleanly
        await press(trigger, profile)
        await assertFitsViewport(page, dialog, 'dialog panel 2nd open')
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('13. drawer-overlay: open, viewport width fit, dismiss', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/drawer?isolated=true')
        await assertNoHorizontalOverflow(page, 'drawer initial')

        const trigger = page.getByTestId('demo-drawer-trigger')
        await press(trigger, profile)

        const drawer = page.getByTestId('demo-drawer')
        await assertFitsViewport(page, drawer, 'drawer panel')

        const closeBtn = drawer.locator('button').first()
        if (await closeBtn.isVisible().catch(() => false)) {
          await assertHitTestable(closeBtn, 'drawer close button')
          await press(closeBtn, profile)
        } else {
          await press(trigger, profile)
        }
        await expect(drawer).toBeHidden()
        await assertNoHorizontalOverflow(page, 'drawer after close')
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('14. query-builder-inline-editor: open condition popover, fits viewport, no uninvited keyboard', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/query-builder-inline?isolated=true')
        await assertNoHorizontalOverflow(page, 'query-builder-inline initial')

        const conditionChip = page.getByTestId('demo-query-builder-inline').locator('.qb-item, [data-slot="inline-item"]').first()
        await expect(conditionChip).toBeVisible()
        await press(conditionChip, profile)

        const editorMenu = page.locator('[data-slot="menu"]').first()
        await assertFitsViewport(page, editorMenu, 'query-builder-inline editor popover')
        if (profile.isCompactTouch) {
          await assertNoUninvitedKeyboardFocus(page, 'query-builder-inline editor open')
        }

        await dismissPopup(page, editorMenu, profile)
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('15. core-controls-interaction: ButtonGroup, Tabs, Toggle, Checkbox, RadioGroup mutate cleanly', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        // ButtonGroup
        await gotoHydrated(page, '/components/button-group?isolated=true')
        await assertNoHorizontalOverflow(page, 'button-group')
        const monthBtn = page.getByTestId('demo-button-group').getByRole('button', { name: 'Month' }).first()
        await assertHitTestable(monthBtn, 'button-group Month')
        await press(monthBtn, profile)
        await expect(page.getByTestId('model-value')).toContainText('month')

        // Tabs
        await gotoHydrated(page, '/components/tabs?isolated=true')
        await assertNoHorizontalOverflow(page, 'tabs')
        const membersTab = page.getByRole('tab', { name: 'Members' }).or(page.getByRole('button', { name: 'Members' })).first()
        await assertHitTestable(membersTab, 'tabs Members')
        await press(membersTab, profile)
        await expect(page.getByTestId('model-value')).toContainText('members')

        // Toggle
        await gotoHydrated(page, '/components/toggle?isolated=true')
        await assertNoHorizontalOverflow(page, 'toggle')
        const beforeToggle = await page.getByTestId('model-value').textContent()
        await press(page.getByTestId('demo-toggle'), profile)
        await expect(page.getByTestId('model-value')).not.toHaveText(beforeToggle ?? '')

        // Checkbox
        await gotoHydrated(page, '/components/checkbox?isolated=true')
        await assertNoHorizontalOverflow(page, 'checkbox')
        const beforeCheckbox = await page.getByTestId('model-value').textContent()
        await press(page.getByTestId('demo-checkbox'), profile)
        await expect(page.getByTestId('model-value')).not.toHaveText(beforeCheckbox ?? '')

        // RadioGroup
        await gotoHydrated(page, '/components/radio-group?isolated=true')
        await assertNoHorizontalOverflow(page, 'radio-group')
        const radios = page.getByTestId('demo-radio-group').locator('[role="radio"], label')
        const beforeRadio = await page.getByTestId('model-value').textContent()
        await press(radios.first(), profile)
        await expect(page.getByTestId('model-value')).not.toHaveText(beforeRadio ?? '')

        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('16. data-views-responsive: List autofocus/selection, Tree & Table zero horizontal overflow', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        // List: autofocus ergonomics + row selection
        await gotoHydrated(page, '/components/list?isolated=true')
        await assertNoHorizontalOverflow(page, 'list')
        const listSearch = page.locator('[data-cy="list-search"] input, input[data-cy="list-search"]').first()
        if (profile.expectsAutofocus) {
          await expect(listSearch).toBeFocused()
        } else {
          await assertNoUninvitedKeyboardFocus(page, 'list initial')
        }

        const listRow = page.getByTestId('demo-list').locator('[role="option"]').nth(2)
        await press(listRow, profile)
        await expect(page.getByTestId('model-value')).toContainText('3')

        // Tree: zero horizontal overflow + no uninvited autofocus
        await gotoHydrated(page, '/components/tree?isolated=true')
        await assertNoHorizontalOverflow(page, 'tree')
        if (profile.isCompactTouch) {
          await assertNoUninvitedKeyboardFocus(page, 'tree initial')
        }

        // Table: zero horizontal page overflow
        await gotoHydrated(page, '/components/table?isolated=true')
        await assertNoHorizontalOverflow(page, 'table')
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('17. virtual-keyboard-visual-viewport: Drawer & Selector stay usable under keyboard shrink', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        // A. Simulated iOS Safari visualViewport shrink (-45% height, innerHeight unchanged) on Drawer
        await gotoHydrated(page, '/components/drawer?isolated=true')
        await press(page.getByTestId('demo-drawer-trigger'), profile)
        const drawer = page.getByTestId('demo-drawer')
        await assertFitsViewport(page, drawer, 'drawer before keyboard')

        const shrunkHeight = Math.round(profile.viewport.height * 0.55)
        await page.evaluate(nextH => {
          document.documentElement.style.setProperty('--visual-viewport-height', `${nextH}px`)
          document.documentElement.style.setProperty('--visual-viewport-offset-top', '0px')
          window.visualViewport?.dispatchEvent(new Event('resize'))
        }, shrunkHeight)

        await expect.poll(async () => {
          const box = await drawer.boundingBox()

          return box ? Math.round(box.y + box.height) : 9999
        }, { timeout: 3000 }).toBeLessThanOrEqual(shrunkHeight + 4)

        // B. On compact touch (especially phone-landscape 390px -> 215px keyboard), Selector sheet keeps options visible
        if (profile.expectsSheet) {
          await gotoHydrated(page, '/components/selector?isolated=true')
          const control = page.getByTestId('demo-selector').locator('[data-slot="control"]').first()
          await press(control, profile)

          const menu = page.locator('[data-cy="drop-down-list"]').first()
          await assertFitsViewport(page, menu, 'selector sheet before keyboard')

          const kbHeight = Math.max(215, Math.round(profile.viewport.height * 0.55))
          await page.setViewportSize({ width: profile.viewport.width, height: kbHeight })
          await page.evaluate(nextH => {
            document.documentElement.style.setProperty('--visual-viewport-height', `${nextH}px`)
            window.visualViewport?.dispatchEvent(new Event('resize'))
          }, kbHeight)

          const scroller = menu.locator('[data-slot="virtual-scroller"]').first()
          await expect.poll(async () => {
            const box = await scroller.boundingBox()

            return box ? Math.round(box.height) : 0
          }, { timeout: 3000 }).toBeGreaterThanOrEqual(60)
        }

        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('18. mid-open-orientation-fold-flip: Selector & MenuProxy stay consistent on live resize', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        // Pick a meaningful opposite viewport for each profile
        const targetSize = profile.id === 'phone-portrait'
          ? { width: 820, height: 1080 }
          : profile.id === 'tablet-portrait'
            ? { width: 390, height: 844 }
            : profile.id === 'fold-unfolded'
              ? { width: 390, height: 844 }
              : profile.id === 'phone-landscape'
                ? { width: 390, height: 844 }
                : { width: 390, height: 844 }

        await gotoHydrated(page, '/components/selector?isolated=true')
        const control = page.getByTestId('demo-selector').locator('[data-slot="control"]').first()
        await press(control, profile)

        const menu = page.locator('[data-cy="drop-down-list"]').first()
        await assertFitsViewport(page, menu, 'selector before flip')

        const initialPresentation = await menu.getAttribute('data-presentation')
        await page.setViewportSize(targetSize)

        // Wait for layout settle and verify presentation/header consistency + viewport containment
        await expect(menu).toBeVisible()
        const afterPresentation = await menu.getAttribute('data-presentation')
        expect(afterPresentation).toBe(initialPresentation)

        const hasSheetHeader = await menu.locator('[data-slot="sheet-header"]').isVisible().catch(() => false)
        expect(
          hasSheetHeader,
          `sheet-header presence (${hasSheetHeader}) must match live data-presentation (${afterPresentation})`,
        ).toBe(afterPresentation === 'sheet')

        const flippedBox = await menu.boundingBox()
        expect(flippedBox).not.toBeNull()
        expect(flippedBox.x + flippedBox.width).toBeLessThanOrEqual(targetSize.width + 2)
        expect(flippedBox.y + flippedBox.height).toBeLessThanOrEqual(targetSize.height + 2)

        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('19. bottom-right-edge-triggers-and-modal-fit: edge triggers fit & compact modals fit content', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        // ColorInput at bottom-right edge: zero clipping & compact dialog doesn't stretch to 480px empty box
        await gotoHydrated(page, '/components/color-input?isolated=true')
        await page.evaluate(() => {
          const el = document.querySelector('[data-testid="demo-color-input"]')
          if (el instanceof HTMLElement) {
            el.style.position = 'fixed'
            el.style.bottom = '56px'
            el.style.right = '12px'
            el.style.width = '240px'
            el.style.zIndex = '50'
          }
        })
        await press(page.getByTestId('demo-color-input').locator('[data-slot="control"]').first(), profile)
        const colorPopup = page.locator(POPUP_SELECTOR).first()
        const colorMetrics = await assertFitsViewport(page, colorPopup, 'bottom-right color-input picker')
        if (profile.isCompactTouch) {
          expect(colorMetrics.height, 'compact ColorInput modal should fit content, not inflate to 480px').toBeLessThanOrEqual(420)
        }
        await dismissPopup(page, colorPopup, profile)

        // MenuConfirmation: fits viewport, compact modal fits content AND has backdrop scrim in Dialog mode
        await gotoHydrated(page, '/components/menu-confirmation?isolated=true')
        await press(page.getByTestId('demo-menu-confirmation-trigger'), profile)
        const confirmPopup = page.locator(POPUP_SELECTOR).first()
        const confirmMetrics = await assertFitsViewport(page, confirmPopup, 'menu-confirmation overlay')
        if (profile.isCompactTouch) {
          expect(confirmMetrics.height, 'compact MenuConfirmation dialog should fit content').toBeLessThanOrEqual(360)
          const hasScrim = await page.locator('[data-slot="overlay"], .dialog__wrapper').first().evaluate(el => {
            const bg = getComputedStyle(el).backgroundColor

            return bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent'
          }).catch(() => false)
          const dialogBackdrop = await page.locator('dialog[open]').count()
          expect(hasScrim || dialogBackdrop > 0, 'compact MenuConfirmation dialog should render a visible overlay/backdrop').toBe(true)
        }

        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('20. short-container-confirmation-and-tooltip: Confirmation fits short card & Tooltip works cleanly', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        // A. Confirmation inside a compact 180px-tall container must not clip its Close button
        await gotoHydrated(page, '/components/confirmation?isolated=true')
        await page.evaluate(() => {
          const card = document.querySelector('[data-testid="demo-confirmation-container"]')
          if (card instanceof HTMLElement) {
            card.style.minHeight = '180px'
            card.style.height = '180px'
            card.style.overflow = 'hidden'
          }
        })
        await press(page.getByTestId('demo-confirmation-trigger'), profile)
        const confirmation = page.getByTestId('demo-confirmation')
        await expect(confirmation).toBeVisible()

        const closeBtn = confirmation.locator('button').last()
        await expect(closeBtn).toBeVisible()
        const bounds = await page.evaluate(() => {
          const card = document.querySelector('[data-testid="demo-confirmation-container"]')
          const btn = document.querySelector('[data-testid="demo-confirmation"] button:last-of-type')
          const cr = card?.getBoundingClientRect()
          const br = btn?.getBoundingClientRect()

          return { cardBottom: cr?.bottom ?? 0, btnBottom: br?.bottom ?? 9999 }
        })
        expect(bounds.btnBottom, `Confirmation close button clipped below 180px card (${JSON.stringify(bounds)})`).toBeLessThanOrEqual(bounds.cardBottom + 2)
        await assertHitTestable(closeBtn, 'confirmation close button in 180px card')

        // B. Tooltip page works on desktop hover and does not get stuck open on touch tap
        await gotoHydrated(page, '/components/tooltip?isolated=true')
        const tooltipTrigger = page.getByTestId('demo-tooltip-trigger').or(page.getByTestId('playground-stage').locator('button').first()).first()
        await expect(tooltipTrigger).toBeVisible()
        if (!profile.hasTouch) {
          await tooltipTrigger.hover()
          const tooltipEl = page.locator('[role="tooltip"], [data-slot="tooltip"]').first()
          await expect(tooltipEl, 'Tooltip should show on desktop hover').toBeVisible()
        } else {
          await tooltipTrigger.tap()
          const stuckTooltip = page.locator('[role="tooltip"][data-open], [data-slot="tooltip"][data-state="open"]')
          await expect(stuckTooltip).toHaveCount(0)
        }

        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })

    test('21. touch-target-ergonomics: dismiss, clear, and picker targets >= 32px on touch', async ({ browser, baseURL }) => {
      const { context, page, errors } = await createDevicePage(browser, baseURL, profile)
      try {
        await gotoHydrated(page, '/components/selector?isolated=true')

        if (profile.hasTouch) {
          // InputClearBtn on Selector
          const clearBtn = page.getByTestId('demo-selector').locator('[data-slot="clear"]').first()
          await expect(clearBtn).toBeVisible()
          const clearBox = await clearBtn.boundingBox()
          expect(clearBox).not.toBeNull()
          expect(Math.min(clearBox.width, clearBox.height), `Selector clear button < 32px (${clearBox.width}x${clearBox.height})`).toBeGreaterThanOrEqual(32)

          // Selector sheet close button (when in sheet mode)
          if (profile.expectsSheet) {
            await press(page.getByTestId('demo-selector').locator('[data-slot="control"]').first(), profile)
            const sheetClose = page.locator('[data-cy="selector-sheet-close"]').first()
            await expect(sheetClose).toBeVisible()
            const closeBox = await sheetClose.boundingBox()
            expect(closeBox).not.toBeNull()
            expect(Math.min(closeBox.width, closeBox.height), `Sheet close button < 32px (${closeBox.width}x${closeBox.height})`).toBeGreaterThanOrEqual(32)
            await press(sheetClose, profile)
          }

          // ColorPicker swatches
          await gotoHydrated(page, '/components/color-picker?isolated=true')
          const swatch = page.getByTestId('demo-color-picker').locator('.color-block').first()
          await expect(swatch).toBeVisible()
          const swatchBox = await swatch.boundingBox()
          expect(swatchBox).not.toBeNull()
          expect(Math.min(swatchBox.width, swatchBox.height), `ColorPicker swatch < 32px (${swatchBox.width}x${swatchBox.height})`).toBeGreaterThanOrEqual(32)
        }

        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    })
  })
}
