import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { expectSelectionCleared } from './gesture-selection.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-movement-handles'
const INITIAL = { x: 400, y: 240, w: 240, h: 160 }

function dims(page, name = 'dims') {
  return page.getByTestId(`release-handles-${name}`).evaluate(el => JSON.parse(el.textContent))
}

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('release-movement-handles')).toHaveAttribute('data-ready', 'true')
}

async function reset(page) {
  await page.getByRole('button', { name: 'Reset dimensions' }).click()
  await expect.poll(() => dims(page)).toEqual(INITIAL)
}

// Real mouse input from the rounded centre of the (4px) handle.
async function dragBy(page, handle, { dx, dy }) {
  const box = await handle.boundingBox()
  const x = Math.round(box.x + box.width / 2)
  const y = Math.round(box.y + box.height / 2)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 6 })
  await page.mouse.up()
}

test('ElementMove moves the element by the exact pointer delta on both axes', async ({ page }) => {
  await open(page)
  await dragBy(page, page.getByTestId('release-handles-move'), { dx: 60, dy: 40 })
  await expect.poll(() => dims(page)).toEqual({ x: 460, y: 280, w: 240, h: 160 })
  await expectSelectionCleared(page)

  await dragBy(page, page.getByTestId('release-handles-move'), { dx: -100, dy: -70 })
  await expect.poll(() => dims(page)).toEqual({ x: 360, y: 210, w: 240, h: 160 })
  const rect = await page.getByTestId('release-handles-box').boundingBox()
  expect(rect).toEqual({ x: 360, y: 210, width: 240, height: 160 })
})

// East/south handles drag by (+30, +20), west/north handles by (-30, -20);
// north-east and south-west combine both. Handles ignore the axis they do not own.
const HANDLES = [
  { corner: 'nw', delta: { dx: -30, dy: -20 }, expected: { x: 370, y: 220, w: 270, h: 180 } },
  { corner: 'n', delta: { dx: -30, dy: -20 }, expected: { x: 400, y: 220, w: 240, h: 180 } },
  { corner: 'ne', delta: { dx: 30, dy: -20 }, expected: { x: 400, y: 220, w: 270, h: 180 } },
  { corner: 'w', delta: { dx: -30, dy: -20 }, expected: { x: 370, y: 240, w: 270, h: 160 } },
  { corner: 'e', delta: { dx: 30, dy: 20 }, expected: { x: 400, y: 240, w: 270, h: 160 } },
  { corner: 'sw', delta: { dx: -30, dy: 20 }, expected: { x: 370, y: 240, w: 270, h: 180 } },
  { corner: 's', delta: { dx: 30, dy: 20 }, expected: { x: 400, y: 240, w: 240, h: 180 } },
  { corner: 'se', delta: { dx: 30, dy: 20 }, expected: { x: 400, y: 240, w: 270, h: 180 } },
]

test('each ElementResize handle resizes its own edges and anchors the opposite ones', async ({ page }) => {
  await open(page)
  const box = page.getByTestId('release-handles-box')
  await expect(box.locator('[data-resize-corner]')).toHaveCount(8)

  for (const { corner, delta, expected } of HANDLES) {
    await reset(page)
    await dragBy(page, box.locator(`[data-resize-corner="${corner}"]`), delta)
    await expect.poll(() => dims(page), corner).toEqual(expected)

    const result = await dims(page)
    if (corner.includes('w')) {
      expect(result.x + result.w, `${corner} keeps the right edge`).toBe(INITIAL.x + INITIAL.w)
    }
    if (corner.includes('n')) {
      expect(result.y + result.h, `${corner} keeps the bottom edge`).toBe(INITIAL.y + INITIAL.h)
    }
    // The rendered box follows the model, so the next gesture starts from it.
    expect(await box.boundingBox(), corner)
      .toEqual({ x: expected.x, y: expected.y, width: expected.w, height: expected.h })
    await expectSelectionCleared(page)
  }
})

test('ElementResize clamps to min and max limits with the opposite edge anchored', async ({ page }) => {
  await open(page)
  const box = page.getByTestId('release-handles-box')
  const handle = corner => box.locator(`[data-resize-corner="${corner}"]`)

  // Inward past minW 160 / minH 100 from the west and north edges.
  await dragBy(page, handle('w'), { dx: 200, dy: 0 })
  await expect.poll(() => dims(page)).toEqual({ x: 480, y: 240, w: 160, h: 160 })
  await reset(page)
  await dragBy(page, handle('n'), { dx: 0, dy: 200 })
  await expect.poll(() => dims(page)).toEqual({ x: 400, y: 300, w: 240, h: 100 })

  // Inward past the minimum from the south-east corner keeps x and y.
  await reset(page)
  await dragBy(page, handle('se'), { dx: -200, dy: -200 })
  await expect.poll(() => dims(page)).toEqual({ x: 400, y: 240, w: 160, h: 100 })

  // Outward past maxW 320 / maxH 220.
  await reset(page)
  await dragBy(page, handle('nw'), { dx: -200, dy: -200 })
  await expect.poll(() => dims(page)).toEqual({ x: 320, y: 180, w: 320, h: 220 })
  await reset(page)
  await dragBy(page, handle('se'), { dx: 200, dy: 200 })
  await expect.poll(() => dims(page)).toEqual({ x: 400, y: 240, w: 320, h: 220 })
})

test('ElementResize on a bordered box resizes by the pointer delta', async ({ page }) => {
  await open(page)
  const box = page.getByTestId('release-handles-bordered')
  await dragBy(page, box.locator('[data-resize-corner="e"]'), { dx: 30, dy: 0 })
  await expect.poll(() => dims(page, 'bordered-dims')).toEqual({ x: 760, y: 240, w: 230, h: 120 })
  await dragBy(page, box.locator('[data-resize-corner="nw"]'), { dx: -20, dy: -10 })
  await expect.poll(() => dims(page, 'bordered-dims')).toEqual({ x: 740, y: 230, w: 250, h: 130 })
})

test('handle surface renders on the server without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(PAGE)
    const box = page.getByTestId('release-handles-box')
    expect(await box.boundingBox()).toEqual({ x: 400, y: 240, width: 240, height: 160 })
    await expect(box.locator('[data-resize-corner]')).toHaveCount(8)
    await expect(page.getByTestId('release-handles-dims')).toHaveText(JSON.stringify(INITIAL))
  } finally {
    await context.close()
  }
})
