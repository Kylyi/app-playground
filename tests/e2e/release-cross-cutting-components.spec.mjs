import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PATH = '/cs-CZ/release-cross-cutting-components'

async function openPage(page, query = '') {
  await page.goto(`${PATH}${query}`)
  await expect(page.getByTestId('release-cross-cutting-components')).toHaveAttribute('data-ready', 'true')
}

async function stateOf(page, testId) {
  return JSON.parse(await page.getByTestId(testId).textContent())
}

test.describe('RangeInput', () => {
  test('keys and drags emit numbers inside min, max and step', async ({ page }) => {
    await openPage(page)
    const range = page.getByTestId('release-range')
    await expect(range).toHaveValue('40')

    await range.focus()
    await range.press('ArrowRight')
    await expect(page.getByTestId('release-range-state')).toHaveText(JSON.stringify({ range: 50, emits: ['number'] }))
    // Already at max
    await range.press('ArrowRight')
    await expect(range).toHaveValue('50')
    await range.press('Home')
    await expect.poll(async () => (await stateOf(page, 'release-range-state')).range).toBe(0)

    // A pointer drag snaps to the step
    const box = await range.boundingBox()
    await page.mouse.click(box.x + box.width * 0.58, box.y + box.height / 2)
    await expect.poll(async () => (await stateOf(page, 'release-range-state')).range).toBe(30)
    expect((await stateOf(page, 'release-range-state')).emits.every(type => type === 'number')).toBe(true)
  })

  test('a disabled range ignores keyboard and pointer', async ({ page }) => {
    await openPage(page)
    await page.getByLabel('Disable range').check()
    const range = page.getByTestId('release-range')
    await expect(range).toBeDisabled()

    // A disabled control cannot take the focus, so the key reaches nothing
    await range.evaluate(element => element.focus())
    await expect(range).not.toBeFocused()
    await page.keyboard.press('ArrowLeft')
    const box = await range.boundingBox()
    await page.mouse.click(box.x + 2, box.y + box.height / 2)
    expect(await stateOf(page, 'release-range-state')).toEqual({ range: 40, emits: [] })
  })

  test('the server renders the thumb at the model value', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(PATH)
      const range = page.getByTestId('release-range')
      await expect(range).toHaveValue('40')
      expect(await range.evaluate(element => [element.min, element.max, element.step])).toEqual(['0', '50', '10'])
    } finally {
      await context.close()
    }
  })
})

test.describe('DynamicInput', () => {
  const field = page => page.getByTestId('release-dynamic')

  test('switching the data type at runtime swaps the editor without stale listeners', async ({ page }) => {
    await openPage(page)
    const textInput = field(page).locator('input[data-slot="control"]')
    await expect(textInput).toHaveValue('Seven')
    const oldInput = await textInput.elementHandle()

    await page.getByRole('button', { name: 'Use number editor', exact: true }).click()
    const numberInput = field(page).locator('input[data-slot="control"]')
    await expect(numberInput).toHaveAttribute('inputmode', 'numeric')
    await expect(numberInput).toHaveValue('7')
    expect(await oldInput.evaluate(element => element.isConnected)).toBe(false)
    expect(await stateOf(page, 'release-dynamic-state')).toEqual({ type: 'number', value: 7, emits: 0 })

    // The number editor owns the model now: one value, a number
    await numberInput.click()
    await numberInput.press('ControlOrMeta+a')
    await numberInput.pressSequentially('12')
    await expect.poll(async () => (await stateOf(page, 'release-dynamic-state')).value).toBe(12)

    await page.getByRole('button', { name: 'Use boolean editor', exact: true }).click()
    const checkbox = field(page).locator('[data-slot="checkbox"]')
    await expect(checkbox).toHaveAttribute('data-state', 'checked')
    await expect(field(page).locator('input[data-slot="control"]')).toHaveCount(0)
    const before = (await stateOf(page, 'release-dynamic-state')).emits
    await checkbox.click()
    await expect(checkbox).not.toHaveAttribute('data-state', 'checked')
    expect(await stateOf(page, 'release-dynamic-state')).toEqual({ type: 'boolean', value: false, emits: before + 1 })

    // Back to text: the editor and its focus API work again
    await page.getByRole('button', { name: 'Use text editor', exact: true }).click()
    await expect(field(page).locator('input[data-slot="control"]')).toHaveValue('Seven')
    await field(page).locator('input[data-slot="control"]').fill('Eight')
    await expect.poll(async () => (await stateOf(page, 'release-dynamic-state')).value).toBe('Eight')
  })

  for (const [type, check] of [
    ['string', async page => expect(field(page).locator('input[data-slot="control"]')).toHaveValue('Seven')],
    ['number', async page => expect(field(page).locator('input[data-slot="control"][inputmode="numeric"]')).toHaveValue('7')],
    ['boolean', async page => expect(field(page).locator('[data-slot="checkbox"]')).toHaveAttribute('data-state', 'checked')],
  ]) {
    test(`the server renders the ${type} editor and hydrates it`, async ({ browser, baseURL, page }) => {
      const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
      try {
        const ssr = await context.newPage()
        await ssr.goto(`${PATH}?type=${type}`)
        await check(ssr)
      } finally {
        await context.close()
      }

      await openPage(page, `?type=${type}`)
      await check(page)
    })
  }
})

test.describe('MiniCard', () => {
  test('renders its formatted value and shows the original value on demand', async ({ page }) => {
    await openPage(page)
    const card = page.getByTestId('release-mini-card')
    await expect(card).toContainText('Release card')
    await expect(card.locator('[data-slot="value"]')).toContainText(/1\s234,5/)
    await expect(card.locator('[data-slot="value"]')).toHaveAttribute('data-modified', 'true')

    await card.getByRole('button').click()
    const menu = page.locator('.menu', { hasText: /1\s000/ })
    await expect(menu).toBeVisible()
  })

  test('hydrates in the dark theme without a mismatch', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, colorScheme: 'dark' })
    try {
      await context.addCookies([{ name: 'theme', value: 'dark', url: baseURL }])
      const page = await context.newPage()
      await openPage(page)
      await expect(page.locator('html')).toHaveClass(/(?:^|\s)dark(?:\s|$)/)
      await expect(page.getByTestId('release-mini-card')).toContainText(/1\s234,5/)
    } finally {
      await context.close()
    }
  })
})
