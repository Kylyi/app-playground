import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const values = page => page.getByTestId('release-corner-values').evaluate(el => JSON.parse(el.textContent))

async function dragBy(page, handle, dx) {
  const box = await handle.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y, { steps: 4 })
  await page.mouse.up()
}

test('CornerResize applies step, limits and inverted changed after mount', async ({ page }) => {
  await page.goto('/cs-CZ/release-movement-corners')
  await expect(page.getByTestId('release-movement-corners')).toHaveAttribute('data-ready', 'true')
  const east = page.locator('[data-adjust-corner="e"]')

  // 20 + 13 = 33 snaps to 30 with step 10 (35 with the mounted step 5).
  await page.getByRole('button', { name: 'Step 10' }).click()
  await dragBy(page, east, 13)
  await expect.poll(async () => (await values(page)).e).toBe(30)

  // 30 + 50 = 80 is clamped to the new max 40 (60 with the mounted limit).
  await page.getByRole('button', { name: 'Limit e to 40' }).click()
  await dragBy(page, east, 50)
  await expect.poll(async () => (await values(page)).e).toBe(40)

  // Inverted: dragging right by 10 lowers the value to 30 (50 without inversion).
  await page.getByRole('button', { name: 'Invert e' }).click()
  await dragBy(page, east, 10)
  await expect.poll(async () => (await values(page)).e).toBe(30)
  await expect(page.getByTestId('release-corner-options'))
    .toHaveText(JSON.stringify({ step: 10, eMax: 40, invertedE: true }))
})

async function expectRightAligned(page) {
  const layer = await page.getByTestId('release-corner-preview').locator('.resize-handles').boundingBox()
  for (const corner of ['ne', 'e', 'se']) {
    const handle = await page.locator(`[data-adjust-corner="${corner}"]`).boundingBox()
    expect(Math.abs(handle.x + handle.width - (layer.x + layer.width)), corner).toBeLessThan(1)
    expect(handle.x - layer.x, corner).toBeGreaterThan(layer.width / 2)
  }
}

test('lone right-hand CornerResize handles sit on the right edge', async ({ page }) => {
  await page.goto('/cs-CZ/release-movement-corners?variant=lone-right')
  await expect(page.getByTestId('release-movement-corners')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('[data-adjust-corner]')).toHaveCount(3)
  await expectRightAligned(page)

  await dragBy(page, page.locator('[data-adjust-corner="e"]'), 12)
  await expect.poll(async () => (await values(page)).e).toBe(20)
})

test('lone right-hand variant follows client-side query navigation', async ({ page }) => {
  await page.goto('/cs-CZ/release-movement-corners')
  await expect(page.getByTestId('release-movement-corners')).toHaveAttribute('data-ready', 'true')
  const corners = () => page.locator('[data-adjust-corner]')
    .evaluateAll(elements => elements.map(el => el.dataset.adjustCorner))
  const push = query => page.evaluate(next => {
    const router = document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$router

    return router.push({ query: next })
  }, query)

  await expect.poll(corners).toEqual(['n', 'w', 'e'])
  await push({ variant: 'lone-right' })
  await expect.poll(corners).toEqual(['ne', 'e', 'se'])
  await expectRightAligned(page)
  await push({})
  await expect.poll(corners).toEqual(['n', 'w', 'e'])
})

test('lone right-hand CornerResize handles are right-aligned in server HTML', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-movement-corners?variant=lone-right')
    await expect(page.locator('[data-adjust-corner]')).toHaveCount(3)
    await expectRightAligned(page)
  } finally {
    await context.close()
  }
})
