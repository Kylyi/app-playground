import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

async function open(page, query = '') {
  await page.goto(`/cs-CZ/release-actions${query}`)
  await expect(page.getByTestId('release-actions-buttons')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('release-actions-controls')).toHaveAttribute('data-ready', 'true')
}

function counts(page) {
  return page.getByTestId('release-actions-counts')
}

test('Btn without a type renders type="button" in SSR without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-actions')
    await expect(page.getByTestId('release-actions-plain')).toHaveAttribute('type', 'button')
    await expect(page.getByTestId('release-actions-submit')).toHaveAttribute('type', 'submit')
  } finally {
    await context.close()
  }
})

test('Btn without a type does not submit its form, while the submit Btn does', async ({ page }) => {
  await open(page)
  const plain = page.getByTestId('release-actions-plain')
  await expect(plain).toHaveAttribute('type', 'button')
  await plain.click()
  await expect(counts(page)).toHaveText('clicks:0 submits:0 plain:1 link:0')
  await plain.focus()
  await expect(plain).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await expect(counts(page)).toHaveText('clicks:0 submits:0 plain:3 link:0')

  // The form is live: the submit Btn submits exactly once
  await page.getByTestId('release-actions-submit').click()
  await expect(counts(page)).toHaveText('clicks:1 submits:1 plain:3 link:0')
})

test('loading Btn is busy in SSR and keeps that state after hydration', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const ssr = await context.newPage()
    await ssr.goto('/cs-CZ/release-actions?loading=true')
    await expect(ssr.getByTestId('release-actions-submit')).toHaveAttribute('aria-busy', 'true')
    await expect(ssr.getByTestId('release-actions-submit').locator('.btn-loading')).toBeVisible()
    await expect(ssr.getByTestId('release-actions-link')).toHaveAttribute('aria-busy', 'true')
    await expect(ssr.getByTestId('release-actions-plain')).not.toHaveAttribute('aria-busy')
  } finally {
    await context.close()
  }
  await open(page, '?loading=true')
  await expect(page.getByTestId('release-actions-submit')).toHaveAttribute('aria-busy', 'true')
  await page.getByRole('button', { name: 'Toggle loading', exact: true }).click()
  await expect(page.getByTestId('release-actions-submit')).not.toHaveAttribute('aria-busy')
  await expect(page.getByTestId('release-actions-submit').locator('.btn-loading')).toHaveCount(0)
})

test('loading Btn blocks keyboard activation, implicit submit and link navigation', async ({ page }) => {
  await open(page, '?loading=true')
  const subject = page.getByTestId('release-actions-submit')
  await expect(subject.locator('.btn-loading')).toBeVisible()

  // Keyboard activation of the focused submit button
  await subject.focus()
  await expect(subject).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(subject).toBeFocused()
  await page.keyboard.press('Space')

  // Implicit submission from a text input in the same form
  const input = page.getByTestId('release-actions-input')
  await input.focus()
  await expect(input).toBeFocused()
  await page.keyboard.press('Enter')

  // Keyboard activation of a loading link root
  const link = page.getByTestId('release-actions-link')
  await expect(link).toHaveAttribute('href', '/cs-CZ/release-actions?visited=true')
  await link.focus()
  await expect(link).toBeFocused()
  await page.keyboard.press('Enter')

  // Pointer clicks hit the overlay
  await subject.click()
  await expect(page).toHaveURL(/\/cs-CZ\/release-actions\?loading=true$/)
  await expect(counts(page)).toHaveText('clicks:0 submits:0 plain:0 link:0')

  // Control: once loading ends, one Enter submits exactly once, so no earlier
  // press was queued or leaked.
  await page.getByRole('button', { name: 'Toggle loading', exact: true }).click()
  await expect(subject.locator('.btn-loading')).toHaveCount(0)
  await subject.focus()
  await page.keyboard.press('Enter')
  await expect(counts(page)).toHaveText('clicks:1 submits:1 plain:0 link:0')
  await input.focus()
  await page.keyboard.press('Enter')
  await expect(counts(page)).toHaveText('clicks:2 submits:2 plain:0 link:0')
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/cs-CZ\/release-actions\?visited=true$/)
})

test('CopyBtn writes the exact value to the clipboard and a disabled one copies nothing', async ({ page, baseURL, browserName }) => {
  if (browserName === 'chromium') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL })
  } else {
    // Firefox and WebKit cannot grant reading the clipboard: an in-memory clipboard stands in for the system one, for
    // the Clipboard API and for the `execCommand('copy')` fallback `useClipboard` takes without the write permission
    await page.addInitScript(() => {
      let text = ''
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          readText: async () => text,
          writeText: async value => {
            text = String(value)
          },
        },
      })
      document.execCommand = command => {
        if (command !== 'copy') {
          return false
        }

        const active = document.activeElement
        text = active && 'value' in active ? active.value : String(getSelection())

        return true
      }
    })
  }
  await open(page)
  const readClipboard = () => page.evaluate(() => navigator.clipboard.readText())
  await page.evaluate(() => navigator.clipboard.writeText('sentinel'))

  await page.getByRole('button', { name: 'Copy object', exact: true }).click()
  await expect.poll(readClipboard).toBe('{"id":7,"label":"copy-me"}')
  await expect(page.getByTestId('release-actions-copy-object')).toContainText('Zkopírováno')

  await page.getByRole('button', { name: 'Copy text', exact: true }).click()
  await expect.poll(readClipboard).toBe('Plain text value')

  await page.evaluate(() => navigator.clipboard.writeText('sentinel'))
  const disabled = page.getByTestId('release-actions-copy-disabled')
  await expect(disabled).toBeDisabled()
  await disabled.click({ force: true })
  // A disabled CopyBtn is a native disabled button: it cannot take focus, so
  // the keyboard cannot reach it either
  await disabled.focus()
  await expect(disabled).not.toBeFocused()
  await expect(disabled).not.toContainText('Zkopírováno')
  expect(await readClipboard()).toBe('sentinel')
})

test('BtnConfirmation auto-hides, resets its model and runs the cleanup once', async ({ page }) => {
  await open(page)
  const state = page.getByTestId('release-actions-confirmation-state')
  const label = page.getByText('Saved for a moment', { exact: true })
  const show = page.getByRole('button', { name: 'Show confirmation', exact: true })
  await expect(state).toHaveText('model:false cleanups:0')

  // A paused fake clock pins the timers exactly, so the checks between them
  // do not depend on test-runner latency and nothing waits in real time
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 1000)
  try {
    // The page runs on the fake clock: only runFor() moves its time
    const pageNow = () => page.evaluate(() => Date.now())
    await show.click()
    await expect(label).toBeVisible()
    await expect(state).toHaveText('model:true cleanups:0')
    // 2 s visible, then 250 ms leave before the model resets
    await page.clock.runFor(1990)
    await expect(label).toBeVisible()
    await page.clock.runFor(10)
    await expect(state).toHaveText('model:true cleanups:0')
    await page.clock.runFor(250)
    await expect(state).toHaveText('model:false cleanups:1')
    // The 250 ms leave transition removes the label
    await page.clock.runFor(300)
    await expect(label).toHaveCount(0)

    // Showing again restarts the timers; a repeated call does not run the
    // earlier cleanup
    const pausedAt = await pageNow()
    await show.click()
    await expect(state).toHaveText('model:true cleanups:1')
    await page.clock.runFor(1000)
    expect(await pageNow() - pausedAt).toBe(1000)
    await show.click()
    // 2.5 s after the first call: its timers would have hidden the label and
    // run its cleanup by now
    await page.clock.runFor(1500)
    await expect(label).toBeVisible()
    await expect(state).toHaveText('model:true cleanups:1')
    // Still visible just before the restarted 2 s ends
    await page.clock.runFor(490)
    await expect(label).toBeVisible()
    await expect(state).toHaveText('model:true cleanups:1')
    await page.clock.runFor(1000)
    // Real timers could not get here this fast
    await expect(state).toHaveText('model:false cleanups:2', { timeout: 1000 })
  } finally {
    await page.clock.resume()
  }
  await expect(label).toHaveCount(0)
})

const BURGER_PATH = 'M2,3L5,3L8,3M2,5L8,5M2,7L5,7L8,7'
const X_PATH = 'M3,3L5,5L7,3M5,5L5,5M3,7L5,5L7,7'

// The painted shape, including a frozen SMIL animation: 6 wide for the
// burger, 4 wide for the X.
function paintedWidth(burger) {
  return burger.locator('path').evaluate(path => Math.round(path.getBBox().width))
}

test('Burger renders its open state in SSR and keeps it through hydration', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const ssr = await context.newPage()
    await ssr.goto('/cs-CZ/release-actions?burger=true')
    const burger = ssr.getByTestId('release-actions-burger')
    await expect(burger).toHaveAttribute('type', 'button')
    await expect(burger).toHaveAttribute('aria-expanded', 'true')
    await expect(burger.locator('path')).toHaveAttribute('d', X_PATH)
  } finally {
    await context.close()
  }
  await open(page, '?burger=true')
  const burger = page.getByTestId('release-actions-burger')
  await expect(burger).toHaveAccessibleName('Menu')
  await expect(burger).toHaveAttribute('aria-expanded', 'true')
  await expect(burger.locator('path')).toHaveAttribute('d', X_PATH)
  await expect.poll(() => paintedWidth(burger)).toBe(4)
  await burger.click()
  await expect(burger).toHaveAttribute('aria-expanded', 'false')
  await expect.poll(() => paintedWidth(burger)).toBe(6)
  await burger.click()
  await expect.poll(() => paintedWidth(burger)).toBe(4)
})

test('Burger toggles its expanded state without submitting the enclosing form', async ({ page }) => {
  await open(page)
  const burger = page.getByTestId('release-actions-burger')
  const state = page.getByTestId('release-actions-burger-state')
  await expect(burger).toHaveAttribute('type', 'button')
  await expect(burger).toHaveAttribute('aria-expanded', 'false')
  await expect(burger.locator('path')).toHaveAttribute('d', BURGER_PATH)
  await burger.click()
  await expect(state).toHaveText('open:true submits:0')
  await expect(burger).toHaveAttribute('aria-expanded', 'true')
  await expect(burger.locator('path')).toHaveAttribute('d', X_PATH)
  await expect.poll(() => paintedWidth(burger)).toBe(4)
  await burger.focus()
  await page.keyboard.press('Enter')
  await expect(state).toHaveText('open:false submits:0')
  await expect(burger).toHaveAttribute('aria-expanded', 'false')
  await expect(burger.locator('path')).toHaveAttribute('d', BURGER_PATH)
  await expect.poll(() => paintedWidth(burger)).toBe(6)
})

test('ButtonGroup moves the active marking, renders named slots and honours disabled buttons', async ({ page }) => {
  await open(page)
  const pill = page.getByTestId('release-actions-pill')
  const value = page.getByTestId('release-actions-pill-value')
  const left = pill.getByRole('button', { name: 'Left', exact: true })
  const middle = pill.getByRole('button', { name: 'Middle', exact: true })
  const right = pill.getByRole('button', { name: 'Right', exact: true })
  await expect(pill).toHaveAttribute('role', 'group')
  await expect(left).toHaveAttribute('aria-pressed', 'true')
  await expect(left).toHaveAttribute('data-state', 'on')
  await expect(right).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('release-actions-pill-slot')).toHaveText('slot:right')
  await expect(right.getByTestId('release-actions-pill-slot')).toHaveCount(1)

  await right.click()
  await expect(value).toHaveText('right')
  await expect(right).toHaveAttribute('aria-pressed', 'true')
  await expect(left).toHaveAttribute('aria-pressed', 'false')

  // A per-button `disabled` from `buttons` is kept when the group is enabled
  await expect(middle).toBeDisabled()
  await middle.click({ force: true })
  await expect(value).toHaveText('right')

  // The group's `disabled` disables every button
  await page.getByRole('button', { name: 'Toggle group disabled', exact: true }).click()
  await expect(left).toBeDisabled()
  await left.click({ force: true })
  await expect(value).toHaveText('right')
})

test('uncontrolled segmented ButtonGroup applies the active class, radio state and arrow keys', async ({ page }) => {
  await open(page)
  const group = page.getByTestId('release-actions-segmented')
  await expect(group).toHaveAttribute('role', 'radiogroup')
  const alpha = group.getByRole('radio', { name: 'Alpha', exact: true })
  const beta = group.getByRole('radio', { name: 'Beta', exact: true })
  await expect(alpha).toHaveAttribute('aria-checked', 'false')
  await beta.click()
  await expect(beta).toHaveAttribute('aria-checked', 'true')
  await expect(alpha).toHaveAttribute('aria-checked', 'false')
  await expect(beta).toHaveAttribute('data-state', 'on')
  // `ui.active` reaches the active option only
  await expect(beta).toHaveCSS('outline-style', 'solid')
  await expect(beta).toHaveCSS('outline-width', '2px')
  await expect(alpha).not.toHaveCSS('outline-style', 'solid')

  // One tab stop; the arrow keys move the choice and the focus, wrapping around
  await expect(beta).toHaveAttribute('tabindex', '0')
  await expect(alpha).toHaveAttribute('tabindex', '-1')
  await beta.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(alpha).toHaveAttribute('aria-checked', 'true')
  await expect(alpha).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(alpha).toHaveAttribute('aria-checked', 'false')
})

test('KeyboardShortcut shows modifiers, the plus sign and the key after a mouse pointerdown', async ({ page }) => {
  await open(page)
  const all = page.getByTestId('release-actions-shortcut-all')
  const noPlus = page.getByTestId('release-actions-shortcut-no-plus')
  // Shortcut hints are for mouse users: hidden until the first mouse pointerdown
  await expect(all).toHaveCount(0)
  await expect(noPlus).toHaveCount(0)
  await page.getByTestId('release-actions-pill-value').click()
  await expect(all).toBeVisible()

  const isApple = await page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.userAgent))
  const wrappers = all.locator('[data-slot="key"]')
  await expect(wrappers).toHaveCount(4)
  // The modifier keycaps are <kbd> elements with an icon utility class
  await expect(wrappers.nth(0).locator('[data-slot="icon"]'))
    .toHaveClass(new RegExp(isApple ? 'i-ph:command' : 'i-fluent:control-button-20-regular'))
  await expect(wrappers.nth(1).locator('[data-slot="icon"]')).toHaveClass(new RegExp(isApple ? 'i-ph:option' : 'i-tabler:alt'))
  await expect(wrappers.nth(2).locator('[data-slot="icon"]')).toHaveClass(/i-fluent:keyboard-shift-uppercase-16-filled/)
  for (let index = 0; index < 3; index++) {
    await expect(wrappers.nth(index)).toHaveJSProperty('tagName', 'KBD')
    const box = await wrappers.nth(index).locator('[data-slot="icon"]').boundingBox()
    expect(box.width).toBeGreaterThan(0)
  }
  await expect(wrappers.nth(3)).toHaveText('K')
  await expect(all.getByText('+', { exact: true })).toHaveCount(1)

  await expect(noPlus.locator('[data-slot="key"]')).toHaveCount(2)
  await expect(noPlus.locator('[data-slot="key"]').last()).toHaveText('S')
  await expect(noPlus.getByText('+', { exact: true })).toHaveCount(0)

  // Without forceVisibility the default UI state (shortcuts off) hides it
  await expect(page.getByTestId('release-actions-shortcut-hidden')).toHaveCount(0)
})

// useDevice() reads the user agent on the server and in the browser, so a
// pinned agent covers each branch whatever OS runs the tests
const SHORTCUT_DEVICES = [
  {
    name: 'a non-Apple',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    ctrl: 'i-fluent:control-button-20-regular',
    alt: 'i-tabler:alt',
    other: ['i-ph:command', 'i-ph:option'],
  },
  {
    name: 'an Apple',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    ctrl: 'i-ph:command',
    alt: 'i-ph:option',
    other: ['i-fluent:control-button-20-regular', 'i-tabler:alt'],
  },
]

for (const device of SHORTCUT_DEVICES) {
  test(`KeyboardShortcut shows the Ctrl and Alt icons of ${device.name} device`, async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, userAgent: device.userAgent })
    try {
      const page = await context.newPage()
      await open(page)
      await page.getByTestId('release-actions-pill-value').click()
      const wrappers = page.getByTestId('release-actions-shortcut-all').locator('[data-slot="key"]')
      await expect(wrappers).toHaveCount(4)
      await expect(wrappers.nth(0).locator('[data-slot="icon"]')).toHaveClass(new RegExp(device.ctrl))
      await expect(wrappers.nth(1).locator('[data-slot="icon"]')).toHaveClass(new RegExp(device.alt))
      for (const icon of device.other) {
        await expect(wrappers.locator(`.${icon.replace(':', '\\:')}`)).toHaveCount(0)
      }
    } finally {
      await context.close()
    }
  })
}

test('Form controls show KeyboardShortcut hints only when the UI state enables them', async ({ page, baseURL }) => {
  const form = page.getByTestId('release-actions-shortcut-form')
  await open(page)
  await page.getByTestId('release-actions-pill-value').click()
  await expect(page.getByTestId('release-actions-shortcut-all')).toBeVisible()
  await expect(form.locator('[data-slot="keyboard-shortcut"]')).toHaveCount(0)

  // The `__ui` preference cookie turns the hints on for real consumers
  await page.context().addCookies([{
    name: '__ui',
    value: encodeURIComponent(JSON.stringify({ general: { keyboardShortcuts: true } })),
    url: baseURL,
  }])
  await open(page)
  await expect(form.locator('[data-slot="keyboard-shortcut"]')).toHaveCount(0)
  await page.getByTestId('release-actions-pill-value').click()
  const submit = form.getByRole('button', { name: 'Save shortcut form', exact: true })
  const submitHint = submit.locator('[data-slot="keyboard-shortcut"]')
  await expect(submitHint).toBeVisible()
  await expect(submit).toHaveAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter')
  await expect(submitHint.locator('[data-slot="key"]')).toHaveCount(2)
  await expect(submitHint.locator('[data-slot="key"]').last()).toHaveText('\u23CE')
  await expect(submitHint.getByText('+', { exact: true })).toHaveCount(1)
  // A standalone KeyboardShortcut without forceVisibility follows the same state
  await expect(page.getByTestId('release-actions-shortcut-hidden')).toBeVisible()
})

test('disabled UILink is not focusable, exposes aria-disabled and does not navigate', async ({ page }) => {
  await open(page)
  const link = page.getByTestId('release-actions-disabled-link')
  await expect(link).not.toHaveAttribute('href')
  await expect(link).toHaveAttribute('aria-disabled', 'true')
  await expect(link).toHaveAttribute('tabindex', '-1')
  // Router navigation resolves asynchronously, so a URL check alone could run
  // before a wrong navigation lands. Count the router calls made by the click.
  await page.evaluate(() => {
    const router = document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$router
    window.__routerCalls = 0
    for (const method of ['push', 'replace']) {
      const original = router[method].bind(router)
      router[method] = (...args) => {
        window.__routerCalls++

        return original(...args)
      }
    }
  })
  const routerCalls = () => page.evaluate(() => window.__routerCalls)
  await link.click()
  expect(await routerCalls()).toBe(0)
  await expect(page).toHaveURL(/\/cs-CZ\/release-actions$/)

  // Control: an enabled link to the same target goes through the counted router
  await page.getByTestId('release-actions-link').click()
  await expect(page).toHaveURL(/\/cs-CZ\/release-actions\?visited=true$/)
  expect(await routerCalls()).toBe(1)
})

test('icon-only Btn is not announced by its CSS icon class', async ({ page }) => {
  await open(page)
  const button = page.getByTestId('release-actions-icon-only')
  await expect(button).not.toHaveAccessibleName(/i-material-symbols/)
  // Without a label or tooltip there is no aria-label at all, never "undefined"
  await expect(button).not.toHaveAttribute('aria-label')
  await expect(button).not.toHaveAttribute('name')
  // An empty label falls back to the tooltip
  await expect(page.getByTestId('release-actions-icon-tooltip')).toHaveAccessibleName('Tooltip name')
  // A consumer aria-label wins over the label
  await expect(page.getByTestId('release-actions-consumer-name')).toHaveAccessibleName('Consumer name')
})

test('Btn never uses its form field name as its accessible name', async ({ page }) => {
  await open(page)
  // `name` stays a native form field name and does not become an aria-label
  const nameOnly = page.getByTestId('release-actions-name-only')
  await expect(nameOnly).toHaveAttribute('name', 'submit')
  await expect(nameOnly).not.toHaveAttribute('aria-label')
  await expect(nameOnly).not.toHaveAccessibleName('submit')
  // A tooltip or a label still names a button that also has a `name`
  const nameTooltip = page.getByTestId('release-actions-name-tooltip')
  await expect(nameTooltip).toHaveAttribute('name', 'submit')
  await expect(nameTooltip).toHaveAccessibleName('Send tooltip')
  const nameLabel = page.getByTestId('release-actions-name-label')
  await expect(nameLabel).toHaveAttribute('name', 'submit')
  await expect(nameLabel).toHaveAccessibleName('Send label')
})

test('a tooltip does not replace the text of a Btn #label slot as its name', async ({ page }) => {
  await open(page)
  const slotLabel = page.getByTestId('release-actions-slot-label-tooltip')
  await expect(slotLabel).not.toHaveAttribute('aria-label')
  await expect(slotLabel).toHaveAccessibleName('Slot label')
})

test('library buttons that only had a `name` carry an explicit localized name', async ({ page }) => {
  await open(page)
  await expect(page.locator('#lang-dropdown')).toHaveAccessibleName('Jazyk')
  // The icon-only locale buttons in its menu are named by their language
  await page.locator('#lang-dropdown').click()
  await expect(page.getByRole('button', { name: 'English', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  // NumberInput's step buttons: release-text-like-number "step buttons stop at min and max"

  // The cell edit button names its column, which `title` alone would not. It
  // is hidden until the cell is hovered, so read the attribute directly.
  await page.goto('/cs-CZ/vapor-table-edit')
  const table = page.getByTestId('table-edit')
  await expect(table).toHaveAttribute('data-ready', 'true')
  await expect(table.locator('.cell-edit-btn').first()).toHaveAttribute('aria-label', 'Upravit Název')
})

test('library icon-only buttons carry a localized name', async ({ page }) => {
  await open(page)
  // CopyBtn without a label is named by its action and forwards the native name
  const copy = page.getByTestId('release-actions-copy-unlabelled')
  await expect(copy).toHaveAccessibleName('Kopírovat')
  await expect(copy).toHaveAttribute('name', 'copy-field')
  // A labelled CopyBtn keeps its own label
  await expect(page.getByTestId('release-actions-copy-disabled')).toHaveAccessibleName('Copy disabled')
  await expect(page.getByTestId('release-actions-chip-removable').getByRole('button'))
    .toHaveAccessibleName('Odebrat')
  // A tooltip-only CopyBtn or Chip remove button is named by its tooltip, not left nameless
  await expect(page.getByTestId('release-actions-copy-tooltip')).toHaveAccessibleName('Copy tooltip name')
  await expect(page.getByTestId('release-actions-chip-remove-tooltip').getByRole('button'))
    .toHaveAccessibleName('Remove tooltip name')
})

test('Chip renders consumer #tooltip slot content', async ({ page }) => {
  await open(page)
  await page.getByTestId('release-actions-chip').hover()
  await expect(page.getByTestId('release-actions-chip-tooltip')).toHaveText('Chip tooltip body')
  await page.mouse.move(0, 0)
  await expect(page.getByTestId('release-actions-chip-tooltip')).toBeHidden()
  // The label-only tooltip keeps its bubble
  await page.getByTestId('release-actions-chip-label').hover()
  await expect(page.locator('[role="tooltip"] [data-slot="title"]').filter({ hasText: 'Label tooltip text' })).toBeVisible()
})
