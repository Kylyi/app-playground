import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

async function openPage(page, query = '') {
  await page.goto(`/cs-CZ/release-overlays-layers${query}`)
  await expect(page.getByTestId('release-overlays-layers')).toHaveAttribute('data-ready', 'true')
}

const json = async locator => JSON.parse(await locator.textContent())

// Menu and Dialog close through VueUse's onClickOutside, which drops a click that arrives before the timer it set
// on the previous click has run (measured: the next press came 1.3 ms after a click, the timer 12-14 ms later).
// Playwright clicks that fast; whether a person can on a busy main thread is unverified. Let that timer run
// first, so no click is dropped and no "stays open" check passes vacuously
const afterPreviousClick = page => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 0)))

test('a Menu with the default transition emits hide once per close, after its content left', async ({ page }) => {
  await openPage(page)
  const trigger = page.getByTestId('release-layers-transition-trigger')
  const menu = page.getByTestId('release-layers-transition-menu')
  const log = page.getByTestId('release-layers-transition-log')
  const close = page.getByRole('button', { name: 'Close transition menu', exact: true })

  for (let cycle = 1; cycle <= 3; cycle++) {
    await trigger.click()
    await expect(menu).toHaveAttribute('data-state', 'open')
    await expect(page.locator('.floating-overlay[data-state="open"]')).toHaveCount(1)
    await close.click()
    await expect(menu).toHaveCount(0)
    await expect(page.locator('.release-transition-menu, .floating-overlay')).toHaveCount(0)
    // Exactly one hide per close, not a late second one from the previous cycle
    await expect.poll(async () => (await json(log)).hide).toBe(cycle)
  }

  // `beforeHide` saw the menu still rendered, a frame later it was running its leave transition
  // and already reported data-state="closed", and `hide` ran once per close, after it was removed
  await expect.poll(() => json(log)).toEqual({
    beforeHide: 3,
    hide: 3,
    menusAtBeforeHide: [1, 1, 1],
    leavingAtNextFrame: ['leaving', 'leaving', 'leaving'],
    stateAtNextFrame: ['closed', 'closed', 'closed'],
    menusAtHide: [0, 0, 0],
  })
})

test('reopening a Menu during its leave transition keeps one menu and no stray hide', async ({ page }) => {
  await openPage(page)
  const trigger = page.getByTestId('release-layers-transition-trigger')
  const menu = page.getByTestId('release-layers-transition-menu')
  const log = page.getByTestId('release-layers-transition-log')

  await trigger.click()
  await expect(menu).toHaveAttribute('data-state', 'open')

  // Close and reopen at once, without waiting for the leave transition (300 ms)
  await page.getByRole('button', { name: 'Close transition menu', exact: true }).click()
  await trigger.click()
  // The reopen landed inside the leave: the first close started, but never finished
  await expect.poll(async () => {
    const { beforeHide, hide } = await json(log)

    return { beforeHide, hide }
  }).toEqual({ beforeHide: 1, hide: 0 })
  await expect(page.locator('.release-transition-menu')).toHaveCount(1)
  await expect(menu).toBeVisible()
  await expect(menu).toHaveAttribute('data-state', 'open')
  await expect(page.locator('.floating-overlay')).toHaveCount(1)

  await page.getByRole('button', { name: 'Close transition menu', exact: true }).click()
  await expect(page.locator('.release-transition-menu, .floating-overlay')).toHaveCount(0)
  await expect.poll(async () => (await json(log)).menusAtHide.at(-1)).toBe(0)
  // Two closes started; the interrupted one never finished hiding, so only the completed one is reported.
  // This is the intended contract: `hide` means the menu really closed, `beforeHide` that a close started
  const { beforeHide, hide } = await json(log)
  expect({ beforeHide, hide }).toEqual({ beforeHide: 2, hide: 1 })
})

test('Escape closes only the topmost layer of a dialog > menu > menu stack', async ({ page }) => {
  await openPage(page)
  const models = page.getByTestId('release-layers-stack-models')
  const outer = page.getByTestId('release-layers-outer-menu')
  const inner = page.getByTestId('release-layers-inner-menu')
  const dialog = page.getByTestId('release-layers-stack-dialog')

  await page.getByRole('button', { name: 'Open stack dialog', exact: true }).click()
  await page.getByTestId('release-layers-outer-trigger').click()
  await expect(outer).toBeVisible()
  await page.getByTestId('release-layers-inner-trigger').click()
  await expect(inner).toBeVisible()
  await expect(models).toHaveText('true/true/true')

  await page.keyboard.press('Escape')
  await expect(models).toHaveText('true/true/false')
  await expect(inner).toHaveCount(0)
  await expect(outer).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(models).toHaveText('true/false/false')
  await expect(outer).toHaveCount(0)
  await expect(dialog).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(models).toHaveText('false/false/false')
  await expect(page.locator('.dialog__wrapper, .floating-overlay')).toHaveCount(0)
})

test('a real click closes only the topmost layer and never the layer it lands in', async ({ page }) => {
  await openPage(page)
  const models = page.getByTestId('release-layers-stack-models')
  const outer = page.getByTestId('release-layers-outer-menu')
  const inner = page.getByTestId('release-layers-inner-menu')

  await page.getByRole('button', { name: 'Open stack dialog', exact: true }).click()
  await page.getByTestId('release-layers-outer-trigger').click()
  await page.getByTestId('release-layers-inner-trigger').click()
  await expect(inner).toBeVisible()
  await expect(models).toHaveText('true/true/true')

  // Inside the topmost menu: nothing closes
  await afterPreviousClick(page)
  await inner.getByText('Inner menu content', { exact: true }).click()
  await expect(models).toHaveText('true/true/true')

  // Inside the outer menu: only the inner (topmost) menu closes
  await afterPreviousClick(page)
  await outer.getByText('Outer menu content', { exact: true }).click()
  await expect(models).toHaveText('true/true/false')
  await expect(inner).toHaveCount(0)
  await expect(outer).toBeVisible()

  // Inside the dialog: only the outer menu closes
  await afterPreviousClick(page)
  await page.getByText('Stack dialog content', { exact: true }).click()
  await expect(models).toHaveText('true/false/false')
  await expect(outer).toHaveCount(0)

  // Inside the dialog again: the dialog stays
  await afterPreviousClick(page)
  await page.getByText('Stack dialog content', { exact: true }).click()
  await expect(models).toHaveText('true/false/false')
  await expect(page.getByTestId('release-layers-stack-dialog')).toBeVisible()

  // On the backdrop: the dialog closes
  await afterPreviousClick(page)
  await page.mouse.click(5, 5)
  await expect(models).toHaveText('false/false/false')
  await expect(page.locator('.dialog__wrapper, .floating-overlay')).toHaveCount(0)
})

test('a click on a manual Menu reference or inside it keeps it open; a click outside closes it', async ({ page }) => {
  await openPage(page)
  const model = page.getByTestId('release-layers-manual-model')
  const menu = page.getByTestId('release-layers-manual-menu')

  // A manual menu has no trigger: its reference does not open it
  await page.getByTestId('release-layers-manual-reference').click()
  await expect(model).toHaveText('false')

  await page.getByRole('button', { name: 'Open manual menu', exact: true }).click()
  await expect(menu).toBeVisible()

  await afterPreviousClick(page)
  await page.getByTestId('release-layers-manual-reference').click()
  await expect(model).toHaveText('true')
  await expect(menu).toBeVisible()
  await afterPreviousClick(page)
  await menu.getByText('Manual menu content', { exact: true }).click()
  await expect(model).toHaveText('true')
  await expect(menu).toBeVisible()

  await afterPreviousClick(page)
  await page.getByTestId('release-layers-outside').click()
  await expect(model).toHaveText('false')
  await expect(menu).toHaveCount(0)
})

test('a backdrop click closes a Dialog once; a click inside does not', async ({ page }) => {
  await openPage(page)
  const dialog = page.getByTestId('release-layers-backdrop-dialog')
  const hides = page.getByTestId('release-layers-backdrop-hides')
  const open = page.getByRole('button', { name: 'Open backdrop dialog', exact: true })

  await open.click()
  await expect(dialog).toBeVisible()
  await expect(page.locator('.floating-overlay[data-state="open"]')).toHaveCount(1)

  await afterPreviousClick(page)
  await dialog.getByText('Backdrop dialog content', { exact: true }).click()
  await afterPreviousClick(page)
  await dialog.locator('[data-slot="title"]').click()
  await expect(dialog).toBeVisible()
  await expect(hides).toHaveText('0')

  await afterPreviousClick(page)
  await page.mouse.click(5, 5)
  await expect(page.locator('.dialog__wrapper, .floating-overlay')).toHaveCount(0)
  await expect(hides).toHaveText('1')

  // It opens again and the next close is reported once more
  await open.click()
  await expect(dialog).toBeVisible()
  await afterPreviousClick(page)
  await page.mouse.click(5, 5)
  await expect(page.locator('.dialog__wrapper, .floating-overlay')).toHaveCount(0)
  await expect(hides).toHaveText('2')
})

test('a Dialog runs beforeHideFnc for its close button, Escape and backdrop', async ({ page }) => {
  await openPage(page)
  const dialog = page.getByTestId('release-layers-guarded-dialog')
  const state = page.getByTestId('release-layers-guarded-state')

  await page.getByRole('button', { name: 'Open guarded dialog', exact: true }).click()
  await expect(dialog).toBeVisible()
  const closeButton = dialog.locator('[data-slot="header"] button')

  await closeButton.click()
  await expect.poll(() => json(state)).toEqual({ open: true, calls: 1 })
  await page.keyboard.press('Escape')
  await expect.poll(() => json(state)).toEqual({ open: true, calls: 2 })
  await afterPreviousClick(page)
  await page.mouse.click(5, 5)
  await expect.poll(() => json(state)).toEqual({ open: true, calls: 3 })
  await expect(dialog).toBeVisible()

  await dialog.getByLabel('Allow dialog close').check()
  await afterPreviousClick(page)
  await closeButton.click()
  await expect.poll(() => json(state)).toEqual({ open: false, calls: 4 })
  await expect(dialog).toHaveCount(0)
})

test('a programmatic Dialog, which mounts open, locks the background scroll', async ({ page }) => {
  await openPage(page)
  const html = page.locator('html')
  const programmatic = page.getByTestId('release-layers-programmatic-dialog')

  await page.getByRole('button', { name: 'Open programmatic dialog', exact: true }).click()
  await expect(programmatic).toBeVisible()
  await expect(html).toHaveClass(/\bis-dialog-open\b/)

  await page.getByRole('button', { name: 'Close programmatic dialog', exact: true }).click()
  await expect(page.getByTestId('release-layers-programmatic-count')).toHaveText('0')
  await expect(html).not.toHaveClass(/\bis-dialog-open\b/)
})

test('closing a stacked Dialog keeps the scroll lock of the dialog below', async ({ page }) => {
  await openPage(page)
  const html = page.locator('html')
  const lockDialog = page.getByTestId('release-layers-lock-dialog')
  const programmatic = page.getByTestId('release-layers-programmatic-dialog')

  await expect(html).not.toHaveClass(/\bis-dialog-open\b/)
  await page.getByRole('button', { name: 'Open lock dialog', exact: true }).click()
  await expect(lockDialog).toBeVisible()
  // A single open dialog locks the scroll already
  await expect(html).toHaveClass(/\bis-dialog-open\b/)
  await page.getByRole('button', { name: 'Open programmatic from dialog', exact: true }).click()
  await expect(programmatic).toBeVisible()
  await expect(html).toHaveClass(/\bis-dialog-open\b/)

  await page.getByRole('button', { name: 'Close programmatic dialog', exact: true }).click()
  await expect(programmatic).toHaveCount(0)
  await expect(lockDialog).toBeVisible()
  await expect(html).toHaveClass(/\bis-dialog-open\b/)

  await page.getByRole('button', { name: 'Close lock dialog', exact: true }).click()
  await expect(lockDialog).toHaveCount(0)
  await expect(html).not.toHaveClass(/\bis-dialog-open\b/)
})

test('overlays open at the first render are in the server HTML', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    const response = await page.goto('/cs-CZ/release-overlays-layers?open=all')
    await expect(page.getByTestId('release-layers-initial-models')).toHaveText('true/true')
    // Vue renders the content of an `appear` transition inside <template> on the server, so the
    // appear transition runs on hydration: it is in the HTML, but not shown without JavaScript
    const html = await response.text()
    expect(html).toContain('Initial dialog content')
    expect(html).toContain('Initial menu content')
  } finally {
    await context.close()
  }
})

test('a Dialog open at the first render hydrates, locks the scroll and closes', async ({ page }) => {
  // Hydration mismatches fail the test through the renderer diagnostics
  await openPage(page, '?open=true')
  const dialog = page.getByTestId('release-layers-initial-dialog')
  await expect(dialog).toHaveCount(1)
  await expect(dialog).toBeVisible()
  await expect(page.locator('html')).toHaveClass(/\bis-dialog-open\b/)

  await page.getByRole('button', { name: 'Close initial dialog', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveClass(/\bis-dialog-open\b/)
  await expect(page.getByTestId('release-layers-initial-models')).toHaveText('false/false')
})

test('a Dialog and a Menu open at the first render hydrate with the server z-index', async ({ page }) => {
  await openPage(page, '?open=all')
  const dialog = page.getByTestId('release-layers-initial-dialog')
  const menu = page.getByTestId('release-layers-initial-menu')
  await expect(dialog).toBeVisible()
  await expect(menu).toHaveCount(1)
  await expect(menu).toBeVisible()

  // The dialog came later in the server HTML, so it is the topmost layer: the backdrop click closes only it
  await page.mouse.click(5, 5)
  await expect(dialog).toHaveCount(0)
  await expect(page.getByTestId('release-layers-initial-models')).toHaveText('false/true')
  await afterPreviousClick(page)
  await page.getByTestId('release-layers-outside').click()
  await expect(menu).toHaveCount(0)
  await expect(page.getByTestId('release-layers-initial-models')).toHaveText('false/false')
})

test('overlay layers page renders closed with SSR', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    const response = await page.goto('/cs-CZ/release-overlays-layers')
    await expect(page.getByRole('button', { name: 'Open stack dialog', exact: true })).toBeVisible()
    // Locators do not see <template> content (where `appear` transitions render): check the raw HTML too
    const html = await response.text()
    for (const content of ['Stack dialog content', 'Initial dialog content', 'Initial menu content', 'Manual menu content']) {
      expect(html).not.toContain(content)
    }
    await expect(page.locator('.floating-element, .floating-overlay')).toHaveCount(0)
    await expect(page.getByTestId('release-layers-stack-models')).toHaveText('false/false/false')
    await expect(page.getByRole('link', { name: 'Overlaye · vrstvy, backdrop a zámek scrollu', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/release-overlays-layers')
    await expect(page.getByRole('link', { name: 'Dialog · otevřený při prvním renderu', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/release-overlays-layers?open=true')
  } finally {
    await context.close()
  }
})
