import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

function dims(page, name) {
  return page.getByTestId(`release-resize-${name}-dims`)
    .evaluate(el => JSON.parse(el.textContent))
}

function pageBox(page) {
  return page.evaluate(() => ({
    w: document.documentElement.clientWidth,
    h: document.documentElement.clientHeight,
  }))
}

// A held mouse button keeps reporting moves outside the viewport; synthetic
// document events (where the drag listens) reproduce that, which page.mouse cannot.
async function dragHandle(handle, { dx, dy }) {
  await handle.evaluate((el, delta) => {
    const rect = el.getBoundingClientRect()
    const start = { clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2 }
    const end = { clientX: start.clientX + delta.dx, clientY: start.clientY + delta.dy, pointerId: 1 }
    el.dispatchEvent(new PointerEvent('pointerdown', { ...start, bubbles: true, button: 0, pointerId: 1 }))
    document.dispatchEvent(new PointerEvent('pointermove', end))
    document.dispatchEvent(new PointerEvent('pointerup', end))
  }, { dx, dy })
}

async function open(page) {
  await page.goto('/cs-CZ/release-movement-resize')
  await expect(page.getByTestId('release-movement-resize')).toHaveAttribute('data-ready', 'true')
}

test('ElementResize without constrain-to-page keeps the box inside the viewport', async ({ page }) => {
  await open(page)
  const { w, h } = await pageBox(page)
  const box = page.getByTestId('release-resize-default')

  await dragHandle(box.locator('[data-resize-corner="se"]'), { dx: 5000, dy: 5000 })
  await expect.poll(() => dims(page, 'default')).toEqual({ x: 420, y: 160, w: w - 420, h: h - 160 })

  // West/north edges stop at 0 and the bottom-right corner stays anchored.
  await dragHandle(box.locator('[data-resize-corner="nw"]'), { dx: -5000, dy: -5000 })
  await expect.poll(() => dims(page, 'default')).toEqual({ x: 0, y: 0, w, h })
})

test('ElementResize page clamp covers the vertical edges', async ({ page }) => {
  await open(page)
  const { h } = await pageBox(page)
  const box = page.getByTestId('release-resize-explicit')

  await dragHandle(box.locator('[data-resize-corner="s"]'), { dx: 0, dy: 5000 })
  await expect.poll(() => dims(page, 'explicit')).toEqual({ x: 680, y: 160, w: 200, h: h - 160 })

  await dragHandle(box.locator('[data-resize-corner="n"]'), { dx: 0, dy: -5000 })
  await expect.poll(() => dims(page, 'explicit')).toEqual({ x: 680, y: 0, w: 200, h })
})

test('ElementResize with constrain-to-page false may leave the viewport', async ({ page }) => {
  await open(page)
  const { w, h } = await pageBox(page)
  const box = page.getByTestId('release-resize-opt-out')

  await dragHandle(box.locator('[data-resize-corner="se"]'), { dx: 600, dy: 900 })
  await expect.poll(() => dims(page, 'opt-out')).toEqual({ x: 940, y: 160, w: 800, h: 1020 })
  expect(940 + 800).toBeGreaterThan(w)
  expect(160 + 1020).toBeGreaterThan(h)
})

test('resizable virtual Menu cannot be resized past the viewport', async ({ page }) => {
  await open(page)
  const { w, h } = await pageBox(page)
  await page.getByRole('button', { name: 'Toggle resizable menu' }).click()
  const menu = page.getByTestId('release-resize-menu')
  await expect(menu).toBeVisible()

  const expectInside = async () => {
    const rect = await menu.evaluate(el => el.getBoundingClientRect().toJSON())
    expect(rect.left).toBeGreaterThanOrEqual(0)
    expect(rect.top).toBeGreaterThanOrEqual(0)
    expect(Math.round(rect.right)).toBeLessThanOrEqual(w)
    expect(Math.round(rect.bottom)).toBeLessThanOrEqual(h)
  }

  const before = await dims(page, 'menu')
  await dragHandle(menu.locator('[data-resize-corner="se"]'), { dx: 5000, dy: 5000 })
  await expect.poll(async () => (await dims(page, 'menu')).w).toBeGreaterThan(before.w)
  const afterSe = await dims(page, 'menu')
  expect(afterSe.x + afterSe.w).toBeLessThanOrEqual(w)
  expect(afterSe.y + afterSe.h).toBeLessThanOrEqual(h)
  await expectInside()

  await dragHandle(menu.locator('[data-resize-corner="nw"]'), { dx: -5000, dy: -5000 })
  await expect.poll(async () => (await dims(page, 'menu')).x).toBe(0)
  const afterNw = await dims(page, 'menu')
  expect(afterNw.y).toBe(0)
  expect(afterNw.w).toBeLessThanOrEqual(w)
  expect(afterNw.h).toBeLessThanOrEqual(h)
  await expectInside()
})
