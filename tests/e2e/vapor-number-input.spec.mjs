import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

function pasteText(input, text) {
  return input.evaluate((element, text) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    // Firefox creates an empty clipboard for a synthetic ClipboardEvent even
    // when its constructor receives data. Supply the OS clipboard boundary.
    Object.defineProperty(event, 'clipboardData', { value: clipboardData })
    element.dispatchEvent(event)
  }, text)
}

test('XS cells defer edits, discard drafts and commit once on Enter then blur', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-number-input?mode=cell')
  await expect(page.getByTestId('number-input-example')).toHaveAttribute('data-ready', 'true')
  const field = page.getByTestId('number-input-field')
  const input = field.locator('input')
  const value = page.getByTestId('number-input-value')
  await expect(field).toHaveAttribute('data-variant', 'cell')
  await expect(field.locator('.number-input__step')).toHaveCount(0)
  await input.fill('25,75')
  await expect(value).toHaveText('12.5')
  await input.press('Escape')
  await expect(input).toHaveValue('12,5')
  await input.fill('25,75')
  await input.press('Enter')
  await expect(value).toHaveText('25.75')
  await page.getByRole('button', { name: 'Blur input', exact: true }).click()
  await expect(page.getByTestId('number-input-updates')).toHaveText('1')
  await expect(page.getByRole('link', { name: 'NumberInput · buňka XS', exact: true }))
    .toHaveAttribute('href', '/cs-CZ/vapor-number-input?mode=cell')
})

test('NumberInput without an update listener keeps edits local until the parent sets a value', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-number-input?mode=local')
  await expect(page.getByTestId('number-input-example')).toHaveAttribute('data-ready', 'true')
  const models = page.getByTestId('number-input-local-models')

  for (const testId of ['number-input-local-empty', 'number-input-local-initial']) {
    const input = page.getByTestId(testId).locator('input')
    await input.fill('34')
    await expect(input).toHaveValue('34')
  }
  // Neither edit reached the parent, which still holds no value and 12
  await expect(models).toHaveText('{"initial":12}')

  // A parent value replaces the local edit, and a later edit stays local again
  await page.getByRole('button', { name: 'Set local 56', exact: true }).click()
  for (const testId of ['number-input-local-empty', 'number-input-local-initial']) {
    const input = page.getByTestId(testId).locator('input')
    await expect(input).toHaveValue('56')
    await input.fill('78')
    await expect(input).toHaveValue('78')
  }
  await expect(models).toHaveText('{"empty":56,"initial":56}')

  // Unsetting the parent value clears both fields
  await page.getByRole('button', { name: 'Unset local', exact: true }).click()
  await expect(page.getByTestId('number-input-local-empty').locator('input')).toHaveValue('')
  await expect(page.getByTestId('number-input-local-initial').locator('input')).toHaveValue('')
})

test('NumberInput emits an edit once and keeps it shown while the parent rejects it', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-number-input?mode=rejecting')
  await expect(page.getByTestId('number-input-example')).toHaveAttribute('data-ready', 'true')
  const input = page.getByTestId('number-input-field').locator('input')
  const value = page.getByTestId('number-input-value')
  const updates = page.getByTestId('number-input-updates')
  await expect(input).toHaveValue('12')

  await input.fill('34')
  await expect(updates).toHaveText('1')
  await expect(input).toHaveValue('34')
  await expect(value).toHaveText('12')

  // The parent echoing the shown value does not emit it again
  await page.getByRole('button', { name: 'Set 34', exact: true }).click()
  await expect(value).toHaveText('34')
  await expect(input).toHaveValue('34')
  await page.getByRole('button', { name: 'Set 56', exact: true }).click()
  await expect(input).toHaveValue('56')
  await expect(updates).toHaveText('1')
})

test('NumberInput shows an external zero, clears on an external null and emits a pasted zero once', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-number-input')
  await expect(page.getByTestId('number-input-example')).toHaveAttribute('data-ready', 'true')
  const input = page.getByTestId('number-input-field').locator('input')
  const value = page.getByTestId('number-input-value')
  const updates = page.getByTestId('number-input-updates')

  await page.getByRole('button', { name: 'Set empty', exact: true }).click()
  await expect(input).toHaveValue('')
  await page.getByRole('button', { name: 'Set zero', exact: true }).click()
  await expect(input).toHaveValue('0')
  await page.getByRole('button', { name: 'Set empty', exact: true }).click()
  await expect(input).toHaveValue('')
  await expect(value).toHaveText('empty')

  await pasteText(input, '0')
  await expect(input).toHaveValue('0')
  await expect(value).toHaveText('0')
  await expect(updates).toHaveText('1')
})

test('exact numbers preserve tiny and large values across typing, paste and remount', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-number-input?mode=exact')
  await expect(page.getByTestId('number-input-example')).toHaveAttribute('data-ready', 'true')
  const input = page.getByTestId('number-input-field').locator('input')
  await expect(input).toHaveValue('1e-21')
  await input.fill('1e+21')
  await expect(page.getByTestId('number-input-value')).toHaveText('1e+21')
  await pasteText(input, '0,0000000000000000000025')
  await expect(page.getByTestId('number-input-value')).toHaveText('2.5e-21')
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
  await expect(input).toHaveValue('2.5e-21')
  await expect(page.getByRole('link', { name: 'NumberInput · přesná čísla', exact: true }))
    .toHaveAttribute('href', '/cs-CZ/vapor-number-input?mode=exact')
})

test('exact numbers and the cell variant render during SSR', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-number-input?mode=exact')
    await expect(page.getByTestId('number-input-field').locator('input')).toHaveValue('1e-21')
    await page.goto('/cs-CZ/vapor-number-input?mode=cell')
    await expect(page.getByTestId('number-input-field')).toHaveAttribute('data-variant', 'cell')
    await expect(page.getByTestId('number-input-field').locator('.number-input__step')).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('NumberInput preserves masking, step controls, scoped slots and public methods', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-number-input')
  await expect(page.getByTestId('number-input-example')).toHaveAttribute('data-ready', 'true')
  const field = page.getByTestId('number-input-field')
  const input = field.locator('input')
  await expect(input).toHaveValue('12,5')
  await field.locator('.number-input__step button').first().click()
  await expect(page.getByTestId('number-input-value')).toHaveText('13')
  await field.locator('.number-input__step button').last().click()
  await expect(page.getByTestId('number-input-value')).toHaveText('12.5')
  await input.fill('25,75')
  await expect(page.getByTestId('number-input-value')).toHaveText('25.75')
  await pasteText(input, '42,25')
  await expect(input).toHaveValue('42,25')
  await expect(page.getByTestId('number-input-value')).toHaveText('42.25')
  await page.getByRole('button', { name: 'Select input', exact: true }).click()
  expect(await input.evaluate(el => [el.selectionStart, el.selectionEnd])).toEqual([0, 5])
  await page.getByRole('button', { name: 'Blur input', exact: true }).click()
  await expect(input).not.toBeFocused()
  await page.getByRole('button', { name: 'Toggle slots', exact: true }).click()
  await expect(field).toContainText('Custom Number')
  await expect(field).toContainText('Custom number hint')
  await field.getByRole('button', { name: 'Slot focus', exact: true }).click()
  await expect(input).toBeFocused()
  await field.getByRole('button', { name: 'Slot clear', exact: true }).click()
  await expect(input).toHaveValue('')
  await expect(page.getByTestId('number-input-value')).toHaveText('empty')
  await page.getByRole('button', { name: 'Toggle slots', exact: true }).click()
  await expect(field).not.toContainText('Custom')
  await expect(field).toContainText('Number')
  await page.getByRole('button', { name: 'Replace model', exact: true }).click()
  await expect(input).toHaveValue('7,5')
  await page.getByRole('button', { name: 'Toggle readonly', exact: true }).click()
  await expect(input).toHaveAttribute('readonly', '')
  await expect(field.getByRole('button')).toHaveCount(0)
  await page.getByRole('button', { name: 'Toggle readonly', exact: true }).click()
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
  await expect(input).toHaveCount(0)
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
  await page.getByRole('button', { name: 'Focus input', exact: true }).click()
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('7,5')
})

test('NumberInput renders localized numeric value and navigation during SSR', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-number-input')
    const field = page.getByTestId('number-input-field')
    await expect(field.locator('input')).toHaveValue('12,5')
    await expect(field.locator('input')).toHaveAttribute('placeholder', 'Number value')
    await expect(field).toContainText('Number')
    await expect(page.getByRole('link', { name: 'NumberInput · maska a krokování', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-number-input')
  } finally {
    await context.close()
  }
})

test('NumberInputStep repeats while held and releases listeners when cancelled or unmounted', async ({ page }) => {
  const startedAt = new Date()
  await page.clock.install({ time: startedAt })
  await page.goto('/cs-CZ/vapor-number-input')
  await expect(page.getByTestId('number-input-example')).toHaveAttribute('data-ready', 'true')
  // Stop wall-clock ticks between assertions; only runFor advances the hold.
  await page.clock.pauseAt(new Date(startedAt.getTime() + 60 * 60 * 1000))
  // Track actual global subscriptions so a stopped timer cannot hide leaked listeners.
  await page.evaluate(() => {
    const add = window.addEventListener.bind(window)
    const remove = window.removeEventListener.bind(window)
    const subscriptions = new Map()
    const cancellationListeners = new Set()
    const releaseEvents = new Set(['pointerup', 'pointercancel', 'mouseup', 'touchend', 'touchmove', 'touchcancel'])
    window.addEventListener = (type, listener, options) => {
      if (type === 'pointercancel') {
        cancellationListeners.add(listener)
      }
      if (releaseEvents.has(type)) {
        const listeners = subscriptions.get(type) ?? new Set()
        listeners.add(listener)
        subscriptions.set(type, listeners)
      }
      add(type, listener, options)
    }
    window.removeEventListener = (type, listener, options) => {
      subscriptions.get(type)?.delete(listener)
      remove(type, listener, options)
    }
    window.stepSubscriptionCount = () => [...subscriptions.values()]
      .reduce((total, listeners) => total + [...listeners]
        .filter(listener => cancellationListeners.has(listener))
        .length, 0)
  })
  const value = page.getByTestId('number-input-value')
  const buttons = page.getByTestId('number-input-field').locator('.number-input__step button')
  await buttons.first().dispatchEvent('pointerdown', { button: 0 })
  await expect(value).toHaveText('13')
  // A press steps once; past the 400 ms hold delay it repeats every 120 ms (400, 520, 640)
  await page.clock.runFor(700)
  await expect(value).toHaveText('14.5')
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel')))
  await page.clock.runFor(600)
  await expect(value).toHaveText('14.5')
  expect(await page.evaluate(() => window.stepSubscriptionCount())).toBe(0)

  await buttons.last().dispatchEvent('pointerdown', { button: 0, pointerType: 'touch' })
  await expect(value).toHaveText('14')
  // (repeats at 400 and 520 ms)
  await page.clock.runFor(580)
  await expect(value).toHaveText('13')
  await page.evaluate(() => window.dispatchEvent(new Event('touchcancel')))
  await page.clock.runFor(600)
  await expect(value).toHaveText('13')
  expect(await page.evaluate(() => window.stepSubscriptionCount())).toBe(0)

  await buttons.first().dispatchEvent('pointerdown', { button: 0 })
  await expect(value).toHaveText('13.5')
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).dispatchEvent('click')
  await expect(buttons).toHaveCount(0)
  await page.clock.runFor(600)
  await expect(value).toHaveText('13.5')
  expect(await page.evaluate(() => window.stepSubscriptionCount())).toBe(0)
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
  await buttons.last().dispatchEvent('pointerdown', { button: 0 })
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup')))
  await page.clock.runFor(600)
  await expect(value).toHaveText('13')
  expect(await page.evaluate(() => window.stepSubscriptionCount())).toBe(0)
  await page.clock.resume()
})
