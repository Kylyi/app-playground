import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

// #220: without a `size` prop CircleProgress falls back to the configured 48 px
// ring and the configured stroke colour instead of rendering an unsized SVG.
async function expectCircle(circle, { size, color }) {
  const svg = circle.locator('svg')
  await expect(svg).toHaveAttribute('width', String(size))
  await expect(svg).toHaveAttribute('height', String(size))
  await expect(circle.locator('.circle-progress__circle')).toHaveClass(new RegExp(`(^|\\s)${color}(\\s|$)`))
  const box = await circle.boundingBox()
  expect(box.width).toBeCloseTo(size, 0)
  expect(box.height).toBeCloseTo(size, 0)
  const svgBox = await svg.boundingBox()
  expect(svgBox.width).toBeCloseTo(size, 0)
  expect(svgBox.height).toBeCloseTo(size, 0)
}

test('CircleProgress uses the configured size and colour in SSR without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-display')
    await expectCircle(page.getByTestId('release-display-circle-default'), { size: 48, color: 'stroke-primary' })
    await expectCircle(page.getByTestId('release-display-circle-sized'), { size: 64, color: 'stroke-red-400' })
  } finally {
    await context.close()
  }
})

test('CircleProgress keeps the configured size and colour after hydration', async ({ page }) => {
  await page.goto('/cs-CZ/release-display')
  await expect(page.getByTestId('release-display-circle-progress')).toHaveAttribute('data-ready', 'true')
  const circle = page.getByTestId('release-display-circle-default')
  await expectCircle(circle, { size: 48, color: 'stroke-primary' })
  await expectCircle(page.getByTestId('release-display-circle-sized'), { size: 64, color: 'stroke-red-400' })

  await page.getByRole('button', { name: 'Progress 75' }).click()
  await expect(circle).toContainText('75')
  await expect(circle.locator('.circle-progress__circle')).toHaveAttribute('stroke-dasharray', '75, 100')
  await expectCircle(circle, { size: 48, color: 'stroke-primary' })
})
