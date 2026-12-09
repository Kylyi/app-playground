import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { tabKey } from './keyboard.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-choice-controls'

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('choice-controls')).toHaveAttribute('data-ready', 'true')
}

/** Scrolls to the top and confirms the page can scroll, so an unchanged scrollY means something */
async function scrollTop(page) {
  const { scrollable } = await page.evaluate(() => {
    window.scrollTo(0, 0)
    const el = document.scrollingElement

    return { scrollable: el.scrollHeight > el.clientHeight }
  })
  expect(scrollable).toBe(true)
}

/** Chromium animates keyboard scrolling, so read scrollY only after it would have moved */
function scrollY(page) {
  return page.evaluate(() => new Promise(resolve => {
    let frames = 30
    const tick = () => --frames > 0 ? requestAnimationFrame(tick) : resolve(window.scrollY)
    requestAnimationFrame(tick)
  }))
}

function button(page, name) {
  return page.getByRole('button', { name, exact: true })
}

// ---------------------------------------------------------------------------
// Toggle
// ---------------------------------------------------------------------------

test('a binary Toggle flips unchecked -> checked -> unchecked by click and moves its bullet', async ({ page }) => {
  await open(page)
  const toggle = page.getByTestId('choice-toggle-binary')
  const state = page.getByTestId('choice-toggle-state')
  const track = toggle.locator('[data-slot="track"]')
  const bullet = toggle.locator('[data-slot="bullet"]')

  await expect(toggle).toHaveAttribute('role', 'switch')
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expect(toggle).toHaveAttribute('data-state', 'unchecked')
  const uncheckedX = (await bullet.boundingBox()).x

  await toggle.click()
  await expect(state).toHaveText('true:1')
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect(toggle).toHaveAttribute('data-state', 'checked')
  await expect(toggle).toHaveAttribute('role', 'switch')

  // The bullet slides to the other end and stays inside the track
  await expect.poll(async () => (await bullet.boundingBox()).x).toBeGreaterThan(uncheckedX + 4)
  await expect.poll(async () => {
    const [b, t] = await Promise.all([bullet.boundingBox(), track.boundingBox()])

    return b.x >= t.x - 0.5 && b.x + b.width <= t.x + t.width + 0.5
  }).toBe(true)

  await toggle.click()
  await expect(state).toHaveText('false:2')
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expect(toggle).toHaveAttribute('data-state', 'unchecked')
  await expect.poll(async () => (await bullet.boundingBox()).x).toBe(uncheckedX)
})

test('a Toggle is reached by Tab, toggles once per Space or Enter and does not scroll the page', async ({ page, browserName }) => {
  await open(page)
  const toggle = page.getByTestId('choice-toggle-binary')
  const state = page.getByTestId('choice-toggle-state')

  await scrollTop(page)
  await button(page, 'Before toggles').focus()
  await page.keyboard.press(tabKey(browserName))
  await expect(toggle).toBeFocused()

  await page.keyboard.press('Space')
  await expect(state).toHaveText('true:1')
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  expect(await scrollY(page)).toBe(0)

  await page.keyboard.press('Enter')
  await expect(state).toHaveText('false:2')
  await expect(toggle).toHaveAttribute('aria-checked', 'false')

  // The disabled Toggle that follows is skipped
  await page.keyboard.press(tabKey(browserName))
  await expect(button(page, 'After toggles')).toBeFocused()
})

test('a readonly Toggle ignores click and keys; a disabled one is not focusable or operable', async ({ page }) => {
  await open(page)
  const locked = page.getByTestId('choice-toggle-locked-state')

  const readonly = page.getByTestId('choice-toggle-readonly')
  await expect(readonly).toHaveAttribute('aria-readonly', 'true')
  await expect(readonly).toHaveAttribute('tabindex', '0')
  // The change counter catches an update that a later action would flip back
  await readonly.click()
  await readonly.focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('Enter')
  await expect(locked).toHaveText('false:false:0')
  await expect(readonly).toHaveAttribute('aria-checked', 'false')
  await expect(readonly).toHaveAttribute('data-state', 'unchecked')

  const disabled = page.getByTestId('choice-toggle-disabled')
  await expect(disabled).toHaveAttribute('aria-disabled', 'true')
  await expect(disabled).toHaveAttribute('tabindex', '-1')
  await expect(disabled.locator('[data-slot="hover"]')).toHaveCount(0)
  // aria-disabled fails Playwright's actionability check, so force the real pointer click
  await disabled.click({ force: true })
  await disabled.evaluate(el => el.click())
  // Programmatic focus still works on tabindex=-1; the key handler must refuse
  await disabled.focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('Enter')
  await expect(locked).toHaveText('false:false:0')
  await expect(disabled).toHaveAttribute('aria-checked', 'false')
})

// ---------------------------------------------------------------------------
// Checkbox
// ---------------------------------------------------------------------------

test('a plain Checkbox flips by click and Space, ignores Enter, and Tab skips a disabled one', async ({ page, browserName }) => {
  await open(page)
  const checkbox = page.getByTestId('choice-checkbox-plain')
  const input = checkbox.locator('input')
  const state = page.getByTestId('choice-checkbox-state')

  await expect(checkbox).toHaveAttribute('role', 'checkbox')
  await expect(checkbox).toHaveAttribute('aria-checked', 'false')
  await expect(input).not.toBeChecked()

  await checkbox.click()
  await expect(state).toHaveText('true:1')
  await expect(checkbox).toHaveAttribute('aria-checked', 'true')
  await expect(checkbox).toHaveAttribute('data-state', 'checked')
  await expect(input).toBeChecked()

  await scrollTop(page)
  await button(page, 'Before checkboxes').focus()
  await page.keyboard.press(tabKey(browserName))
  await expect(checkbox).toBeFocused()
  await page.keyboard.press('Space')
  await expect(state).toHaveText('false:2')
  await expect(checkbox).toHaveAttribute('aria-checked', 'false')
  await expect(checkbox).toHaveAttribute('data-state', 'unchecked')
  await expect(input).not.toBeChecked()
  expect(await scrollY(page)).toBe(0)

  // Enter is not a checkbox key
  await page.keyboard.press('Enter')
  await expect(state).toHaveText('false:2')

  await page.keyboard.press(tabKey(browserName))
  await expect(button(page, 'After checkboxes')).toBeFocused()
})

test('a readonly Checkbox ignores click and Space; a disabled one is inert and disables its input', async ({ page }) => {
  await open(page)
  const locked = page.getByTestId('choice-checkbox-locked-state')

  const readonly = page.getByTestId('choice-checkbox-readonly')
  await expect(readonly).toHaveAttribute('aria-readonly', 'true')
  // The change counter catches an update that a later action would flip back
  await readonly.click()
  await readonly.focus()
  await page.keyboard.press('Space')
  await expect(locked).toHaveText('false:true:0')
  await expect(readonly).toHaveAttribute('aria-checked', 'false')
  await expect(readonly.locator('input')).not.toBeChecked()

  const disabled = page.getByTestId('choice-checkbox-disabled')
  const input = disabled.locator('input')
  await expect(disabled).toHaveAttribute('aria-disabled', 'true')
  await expect(disabled).toHaveAttribute('tabindex', '-1')
  await expect(input).toBeDisabled()
  await expect(disabled).toHaveAttribute('data-disabled', 'true')
  await expect(disabled).not.toHaveClass(/hover:/)
  // aria-disabled fails Playwright's actionability check, so force the real pointer click
  await disabled.click({ force: true })
  await disabled.evaluate(el => el.click())
  await disabled.focus()
  await page.keyboard.press('Space')
  await expect(locked).toHaveText('false:true:0')
  await expect(disabled).toHaveAttribute('aria-checked', 'true')
  await expect(input).toBeChecked()
})

// ---------------------------------------------------------------------------
// Radio
// ---------------------------------------------------------------------------

test('clicking a Radio moves the checked state and hidden input from the previous one', async ({ page }) => {
  await open(page)
  const first = page.getByTestId('choice-radio-first')
  const second = page.getByTestId('choice-radio-second')

  await expect(first).toHaveAttribute('data-state', 'checked')
  await expect(first.locator('input')).toBeChecked()
  await expect(second).not.toHaveAttribute('data-state', 'checked')

  await second.click()
  await expect(page.getByTestId('choice-radio-state')).toHaveText('second:1')
  await expect(second).toHaveAttribute('data-state', 'checked')
  await expect(second.locator('input')).toBeChecked()
  await expect(first).not.toHaveAttribute('data-state', 'checked')
  await expect(first.locator('input')).not.toBeChecked()
})

test('Space and Enter select a focused Radio with exactly one update', async ({ page, browserName }) => {
  await open(page)
  const first = page.getByTestId('choice-radio-first')
  const second = page.getByTestId('choice-radio-second')
  const state = page.getByTestId('choice-radio-state')

  await scrollTop(page)
  await button(page, 'Before radios').focus()
  await page.keyboard.press(tabKey(browserName))
  await expect(first).toBeFocused()
  await page.keyboard.press(tabKey(browserName))
  await expect(second).toBeFocused()

  await page.keyboard.press('Space')
  await expect(state).toHaveText('second:1')
  await expect(second).toHaveAttribute('data-state', 'checked')
  await expect(first).not.toHaveAttribute('data-state', 'checked')
  expect(await scrollY(page)).toBe(0)

  await page.keyboard.press(tabKey(browserName, true))
  await expect(first).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(state).toHaveText('first:2')
  await expect(first).toHaveAttribute('data-state', 'checked')
  await expect(first.locator('input')).toBeChecked()
})

test('a RadioGroup is one Tab stop; arrow keys move and select, skipping disabled radios and wrapping', async ({ page, browserName }) => {
  await open(page)
  const group = page.getByRole('radiogroup', { name: 'Plan', exact: true })
  const radio = name => group.getByRole('radio', { name, exact: true })
  const state = page.getByTestId('choice-radio-group-state')

  await expect(group).toHaveAttribute('aria-orientation', 'horizontal')
  await expect(group.getByRole('radio')).toHaveCount(4)
  // Nothing selected: the first enabled radio is the Tab stop, the rest are out of the Tab order
  await expect(radio('Basic')).toHaveAttribute('tabindex', '0')
  await expect(radio('Pro')).toHaveAttribute('tabindex', '-1')
  await expect(radio('Skipped')).toHaveAttribute('tabindex', '-1')

  await button(page, 'Before group').focus()
  await page.keyboard.press(tabKey(browserName))
  await expect(radio('Basic')).toBeFocused()
  await expect(state).toHaveText('none:0')

  // An arrow selects the next enabled radio: the disabled one is skipped, and the page doesn't scroll
  const scrolled = await scrollY(page)
  await page.keyboard.press('ArrowRight')
  await expect(radio('Pro')).toBeFocused()
  await expect(state).toHaveText('pro:1')
  await expect(radio('Pro')).toHaveAttribute('aria-checked', 'true')
  await expect(radio('Pro')).toHaveAttribute('tabindex', '0')
  await expect(radio('Basic')).toHaveAttribute('tabindex', '-1')
  expect(await scrollY(page)).toBe(scrolled)

  await page.keyboard.press('ArrowDown')
  await expect(radio('Team')).toBeFocused()
  await expect(state).toHaveText('team:2')
  // Past the last one it wraps to the first
  await page.keyboard.press('ArrowRight')
  await expect(radio('Basic')).toBeFocused()
  await expect(state).toHaveText('basic:3')
  await page.keyboard.press('ArrowLeft')
  await expect(radio('Team')).toBeFocused()
  await page.keyboard.press('Home')
  await expect(radio('Basic')).toBeFocused()
  await expect(state).toHaveText('basic:5')

  // The selected radio is the only Tab stop: Tab leaves the group, Shift+Tab comes back to it
  await page.keyboard.press(tabKey(browserName))
  await expect(button(page, 'After group')).toBeFocused()
  await page.keyboard.press(tabKey(browserName, true))
  await expect(radio('Basic')).toBeFocused()

  // The hidden inputs share the group's generated name, so a native form submits one value
  const names = await group.locator('input[type="radio"]').evaluateAll(inputs => [...new Set(inputs.map(input => input.name))])
  expect(names).toHaveLength(1)
  expect(names[0]).not.toBe('')
  await expect(radio('Basic').locator('input')).toBeChecked()
})

test('arrow keys move between standalone Radios of the same name and select them', async ({ page }) => {
  await open(page)
  const first = page.getByTestId('choice-radio-first')
  const second = page.getByTestId('choice-radio-second')
  const state = page.getByTestId('choice-radio-state')

  await expect(first).toHaveAttribute('role', 'radio')
  await expect(first).toHaveAttribute('aria-checked', 'true')
  await first.focus()
  await page.keyboard.press('ArrowDown')
  await expect(second).toBeFocused()
  await expect(state).toHaveText('second:1')
  await expect(second).toHaveAttribute('aria-checked', 'true')
  // The disabled radio of the same name is skipped
  await page.keyboard.press('ArrowDown')
  await expect(first).toBeFocused()
  await expect(state).toHaveText('first:2')
})

test('a disabled Radio cannot be selected, does not check its input and is skipped by Tab', async ({ page, browserName }) => {
  await open(page)
  const first = page.getByTestId('choice-radio-first')
  const disabled = page.getByTestId('choice-radio-disabled')
  const state = page.getByTestId('choice-radio-state')

  await expect(disabled).toHaveAttribute('aria-disabled', 'true')
  await expect(disabled.locator('input')).toBeDisabled()

  // The label's default action would check the hidden input natively
  await disabled.click({ force: true })
  await disabled.locator('[data-slot="label"]').click({ force: true })
  await expect(state).toHaveText('first:0')
  await expect(disabled).not.toHaveAttribute('data-state', 'checked')
  await expect(disabled.locator('input')).not.toBeChecked()
  await expect(first.locator('input')).toBeChecked()

  await disabled.focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('Enter')
  await expect(state).toHaveText('first:0')

  await page.getByTestId('choice-radio-second').focus()
  await page.keyboard.press(tabKey(browserName))
  await expect(button(page, 'After radios')).toBeFocused()
})

// ---------------------------------------------------------------------------
// SSR and hydration
// ---------------------------------------------------------------------------

async function expectInitialState(page) {
  const binary = page.getByTestId('choice-toggle-binary')
  await expect(binary).toHaveAttribute('role', 'switch')
  await expect(binary).toHaveAttribute('aria-checked', 'false')
  await expect(binary).toHaveAttribute('data-state', 'unchecked')
  const string = page.getByTestId('choice-toggle-string')
  await expect(string).toHaveAttribute('role', 'switch')
  await expect(string).toHaveAttribute('aria-checked', 'true')
  await expect(string).toHaveAttribute('data-state', 'checked')
  await expect(page.getByTestId('choice-toggle-readonly')).toHaveAttribute('aria-readonly', 'true')
  await expect(page.getByTestId('choice-toggle-disabled')).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByTestId('choice-toggle-disabled')).toHaveAttribute('tabindex', '-1')

  const alpha = page.getByTestId('choice-checkbox-alpha')
  await expect(alpha).toHaveAttribute('aria-checked', 'true')
  await expect(alpha).toHaveAttribute('data-state', 'checked')
  await expect(alpha.locator('input')).toBeChecked()
  const beta = page.getByTestId('choice-checkbox-beta')
  await expect(beta).toHaveAttribute('aria-checked', 'false')
  await expect(beta.locator('input')).not.toBeChecked()
  await expect(page.getByTestId('choice-checkbox-plain')).toHaveAttribute('aria-checked', 'false')
  const disabledCheckbox = page.getByTestId('choice-checkbox-disabled')
  await expect(disabledCheckbox).toHaveAttribute('aria-checked', 'true')
  await expect(disabledCheckbox.locator('input')).toBeChecked()
  await expect(disabledCheckbox.locator('input')).toBeDisabled()

  const first = page.getByTestId('choice-radio-first')
  await expect(first).toHaveAttribute('data-state', 'checked')
  await expect(first.locator('input')).toBeChecked()
  await expect(page.getByTestId('choice-radio-second')).not.toHaveAttribute('data-state', 'checked')
  await expect(page.getByTestId('choice-radio-second').locator('input')).not.toBeChecked()
  const disabledRadio = page.getByTestId('choice-radio-disabled')
  await expect(disabledRadio).toHaveAttribute('data-disabled')
  await expect(disabledRadio).toHaveAttribute('aria-disabled', 'true')
  await expect(disabledRadio.locator('input')).toBeDisabled()
}

test('choice controls render their state in server HTML and stay live after hydration', async ({ page, browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const ssr = await context.newPage()
    await ssr.goto(PAGE)
    await expectInitialState(ssr)
    await expect(ssr.getByRole('link', { name: 'Volby · Toggle, Checkbox, Radio', exact: true }))
      .toHaveAttribute('href', PAGE)
  } finally {
    await context.close()
  }

  await open(page)
  await expectInitialState(page)

  await page.getByTestId('choice-toggle-string').click()
  await expect(page.getByTestId('choice-toggle-string')).toHaveAttribute('aria-checked', 'false')
  await page.getByTestId('choice-checkbox-beta').click()
  await expect(page.getByTestId('choice-checkbox-items')).toHaveText('alpha,beta')
  await expect(page.getByTestId('choice-checkbox-beta').locator('input')).toBeChecked()
  await page.getByTestId('choice-radio-second').click()
  await expect(page.getByTestId('choice-radio-state')).toHaveText('second:1')
})
