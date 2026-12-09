import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('filled label stays aligned throughout hydration and prepend resizing', async ({ page }) => {
  await page.addInitScript(() => {
    window.prependOffsets = []
    const sample = () => {
      const wrapper = document.querySelectorAll('[data-testid="prepend-preview"] .wrapper')[1]
      const label = wrapper?.querySelector('label')
      const body = wrapper?.querySelector('.input-wrapper__body')
      if (label && body && getComputedStyle(label).position === 'absolute') {
        window.prependOffsets.push(label.getBoundingClientRect().left - body.getBoundingClientRect().left)
      }
      // Read after rendering: ResizeObserver compensates layout changes after
      // rAF callbacks but before paint. Reading inside rAF sees that interim state.
      requestAnimationFrame(() => setTimeout(sample, 0))
    }
    requestAnimationFrame(() => setTimeout(sample, 0))
  })
  await page.goto('/cs-CZ')
  const preview = page.getByTestId('prepend-preview')
  await expect(preview).toHaveAttribute('data-ready', 'true')
  // Include every frame of the old 150ms transition, not just its final position.
  await page.waitForTimeout(350)
  async function expectStable() {
    const offsets = await page.evaluate(() => window.prependOffsets.splice(0))
    expect(offsets.length).toBeGreaterThan(3)
    expect(Math.max(...offsets.map(Math.abs))).toBeLessThan(2)
  }
  await expectStable()
  for (const name of [/široký prepend/i, /úzký prepend/i, /skrýt prepend/i, /zobrazit prepend/i]) {
    await preview.getByRole('button', { name }).click()
    await page.waitForTimeout(350)
    await expectStable()
  }
})

test('empty label moves up and sideways together on focus and blur', async ({ page }) => {
  await page.goto('/cs-CZ')
  const preview = page.getByTestId('prepend-preview')
  await expect(preview).toHaveAttribute('data-ready', 'true')
  const wrapper = preview.locator('.wrapper').first()
  const label = wrapper.locator('label')
  await expect.poll(() => label.evaluate(element => getComputedStyle(element).transitionDuration))
    .toBe('0.15s, 0.15s, 0.15s, 0.15s, 0.15s, 0.15s')

  for (const focus of [true, false]) {
    const positions = await wrapper.evaluate(async (element, shouldFocus) => {
      const input = element.querySelector('input')
      const label = element.querySelector('label')
      const body = element.querySelector('.input-wrapper__body')
      const offset = () => {
        const labelRect = label.getBoundingClientRect()
        const bodyRect = body.getBoundingClientRect()

        return { x: labelRect.left - bodyRect.left, y: labelRect.top - bodyRect.top }
      }
      const positions = [offset()]
      if (shouldFocus) {
        input.focus()
      } else {
        input.blur()
      }
      const start = performance.now()
      while (performance.now() - start < 300) {
        await new Promise(resolve => requestAnimationFrame(resolve))
        positions.push(offset())
      }

      return positions
    }, focus)
    expect(positions[0].x).toBeCloseTo(focus ? 64 : 0, 0)
    expect(positions.at(-1).x).toBeCloseTo(focus ? 0 : 64, 0)
    // Both axes are mid-way in the same frame: it doesn't jump up (or down), then slide
    const [top, bottom] = [Math.min(positions[0].y, positions.at(-1).y), Math.max(positions[0].y, positions.at(-1).y)]
    expect(positions.some(({ x, y }) => x > 8 && x < 56 && y > top + 4 && y < bottom - 4)).toBe(true)
  }
})

test('non-stacked labels stay beside prepend until focused or filled', async ({ page }) => {
  await page.goto('/cs-CZ')
  const preview = page.getByTestId('prepend-preview')
  await expect(preview).toHaveAttribute('data-ready', 'true')
  const wrapper = preview.locator('.wrapper').first()
  const input = wrapper.locator('input')
  const label = wrapper.locator('label')
  const resize = preview.getByRole('button', { name: /prepend/i }).first()
  async function aligned(floating) {
    await expect.poll(async () => wrapper.evaluate((element, floated) => {
      const labelRect = element.querySelector('label').getBoundingClientRect()
      const target = element.querySelector(floated ? '.input-wrapper__body' : '.input-wrapper__input')

      return Math.abs(labelRect.left - target.getBoundingClientRect().left)
    }, floating)).toBeLessThan(2)
  }
  await aligned(false)
  const restingTop = (await label.boundingBox()).y
  await input.click()
  await expect(input).toBeFocused()
  await aligned(true)
  await expect.poll(async () => (await label.boundingBox()).y).toBeLessThan(restingTop - 8)
  await input.fill('123')
  await resize.click()
  await aligned(true)
  await input.fill('')
  await resize.click()
  await aligned(false)
  await resize.click()
  await aligned(false)
  await input.click()
  await aligned(true)
  await preview.getByRole('button', { name: /skrýt prepend/i }).click()
  await aligned(false)
  await preview.getByRole('button', { name: /zobrazit prepend/i }).click()
  await aligned(false)
  await page.reload()
  await expect(preview).toHaveAttribute('data-ready', 'true')
  await aligned(false)
})

test('the server render places a resting label after the prepend and a floating one at the field edge', async ({ browser, baseURL }) => {
  // What shows before hydration: the label must not wait for JavaScript to clear the prepend
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ')
    const wrappers = page.getByTestId('prepend-preview').locator('.wrapper')
    const offsets = async wrapper => wrapper.evaluate(element => {
      const left = selector => element.querySelector(selector).getBoundingClientRect().left
      const prepend = element.querySelector('[data-slot="prepend"]').getBoundingClientRect()

      return { label: left('label'), body: left('.input-wrapper__body'), input: left('.input-wrapper__input'), prependRight: prepend.right }
    })
    const empty = await offsets(wrappers.nth(0))
    expect(empty.label).toBeGreaterThanOrEqual(empty.prependRight - 0.5)
    expect(Math.abs(empty.label - empty.input)).toBeLessThan(2)
    const filled = await offsets(wrappers.nth(1))
    expect(Math.abs(filled.label - filled.body)).toBeLessThan(2)

    // Focused before hydration, it floats to the field edge too (not above the input after the prepend)
    await wrappers.nth(0).locator('input').focus()
    await expect.poll(async () => {
      const focused = await offsets(wrappers.nth(0))

      return Math.abs(focused.label - focused.body)
    }).toBeLessThan(2)
  } finally {
    await context.close()
  }
})
