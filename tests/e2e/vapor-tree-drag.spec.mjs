import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('Tree reports external movement, return, drop and cancellation without moving its nodes', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-tree-drag?external=true')
  await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
  const events = async () => JSON.parse(await page.getByTestId('tree-outside-events').textContent())
  const endPhases = async () => (await events()).filter(event => ['drop', 'cancel'].includes(event.phase)).map(event => event.phase)
  let outside
  async function dragOutside() {
    const node = page.locator('.tree-node[data-id="node-1"]')
    // Outside dragging can recycle the source row. Restore the viewport before
    // locating it; scrolling an absent virtual row cannot bring it back.
    await expect(page.locator('.ghost')).toHaveCount(0)
    await page.locator('.tree [data-slot="virtual-scroller"][data-virtual]').evaluate(el => {
      el.scrollTop = 0
    })
    await expect(node).toBeVisible()
    await node.scrollIntoViewIfNeeded()
    const source = await node.boundingBox()
    const target = await page.getByTestId('external-tree-target').boundingBox()
    outside = { x: target.x + 180, y: target.y + 50 }
    await page.mouse.move(source.x + 70, source.y + source.height / 2)
    await page.mouse.down()
    await page.mouse.move(outside.x, outside.y, { steps: 12 })
    await expect(page.locator('.ghost')).toHaveCount(1)
    await expect.poll(async () => (await events()).at(-1)?.phase).toBe('move')
  }
  await dragOutside()
  const row = await page.locator('.tree-node[data-id="node-3"]').boundingBox()
  await page.mouse.move(row.x + 70, row.y + row.height / 2, { steps: 8 })
  await expect.poll(async () => (await events()).some(event => event.phase === 'return')).toBe(true)
  await page.mouse.move(outside.x, outside.y, { steps: 8 })
  await page.mouse.up()
  await expect.poll(endPhases).toEqual(['drop'])
  const dropped = (await events()).find(event => event.phase === 'drop')
  expect(dropped.id).toBe('node-1')
  expect(dropped.x).toBeCloseTo(outside.x, 0)
  expect(dropped.y).toBeCloseTo(outside.y, 0)
  await dragOutside()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect.poll(endPhases).toEqual(['drop', 'cancel'])
  await dragOutside()
  await page.getByRole('button', { name: 'Toggle tree', exact: true }).evaluate(el => el.click())
  await page.mouse.up()
  await expect.poll(endPhases).toEqual(['drop', 'cancel', 'cancel'])
  await expect(page.getByTestId('tree-order')).toHaveText('node-1,node-2,node-3')
  await expect(page.getByTestId('tree-moves')).toHaveText('0')
  await expect(page.locator('.ghost')).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveClass(/select-none/)
  await expect(page.getByRole('link', { name: 'Tree · přetažení mimo strom', exact: true }))
    .toHaveAttribute('href', '/cs-CZ/vapor-tree-drag?external=true')
})

test('Tree can drop a node into a parent whose numeric ID is zero', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-tree-drag?mode=parent&ids=numeric')
  await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
  const from = await page.locator('.tree-node[data-id="1"]').boundingBox()
  const target = await page.locator('.tree-node[data-id="0"]').boundingBox()
  await page.mouse.move(from.x + 70, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(target.x + 100, target.y + target.height - 3, { steps: 12 })
  await expect(page.locator('.ghost')).toHaveCount(1)
  await page.mouse.up()
  await expect(page.getByTestId('tree-moves')).toHaveText('1')
  await expect(page.getByTestId('tree-children')).toHaveText('1')
  await expect(page.getByTestId('tree-order')).toHaveText('0,2,3')
  await expect(page.locator('.ghost')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Tree · rodič s číselným ID nula', exact: true }))
    .toHaveAttribute('href', '/cs-CZ/vapor-tree-drag?mode=parent&ids=numeric')
})

for (const mode of ['place', 'parent']) {
  test(`Tree uses exposed Vapor node roots and cleans up drag sessions (${mode})`, async ({ page }) => {
    await page.goto(`/vapor-tree-drag?mode=${mode}`)
    await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
    const node = id => page.locator(`.tree .tree-node[data-id="${id}"]`)
    await expect(node('node-1').locator('.tree-node__content')).toHaveText('Node 1')
    await page.getByRole('button', { name: 'Tree sibling', exact: true }).click()
    await expect(page.getByTestId('tree-sibling-clicks')).toHaveText('1')
    async function drag(source, target) {
      const from = await node(source).boundingBox()
      const to = await node(target).boundingBox()
      await page.mouse.move(from.x + 70, from.y + from.height / 2)
      await page.mouse.down()
      await page.mouse.move(to.x + 100, to.y + to.height - 3, { steps: 12 })
      await expect(page.locator('.ghost')).toHaveCount(1)
    }
    await drag('node-1', 'node-3')
    await page.mouse.up()
    await expect(page.getByTestId('tree-moves')).toHaveText('1')
    if (mode === 'place') {
      await expect(page.getByTestId('tree-order')).toHaveText('node-2,node-3,node-1')
    } else {
      await expect(page.getByTestId('tree-children')).toHaveText('node-1')
    }
    const order = await page.getByTestId('tree-order').textContent()
    await drag('node-2', 'node-3')
    await page.keyboard.press('Escape')
    await expect(page.locator('.ghost')).toHaveCount(0)
    await page.mouse.up()
    await expect(page.getByTestId('tree-moves')).toHaveText('1')
    await drag('node-2', 'node-3')
    await page.getByRole('button', { name: 'Toggle tree' }).evaluate(el => el.click())
    await expect(page.locator('.ghost')).toHaveCount(0)
    await page.mouse.up()
    await expect(page.locator('html')).not.toHaveClass(/select-none/)
    await expect(page.getByTestId('tree-order')).toHaveText(order)
    await page.getByRole('button', { name: 'Toggle tree' }).click()
    await drag('node-2', 'node-3')
    await page.mouse.up()
    await expect(page.getByTestId('tree-moves')).toHaveText('2')
  })
}

test('Tree renders with SSR and does not create drag effects', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-tree-drag')
    await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'false')
    // Only the rows of the first viewport are rendered, in model order, through the custom node root.
    const rows = page.locator('.tree .tree-node')
    await expect(rows.locator('.tree-node__content').first()).toHaveText('Node 1')
    expect(await rows.evaluateAll(nodes => nodes.slice(0, 3).map(node => node.dataset.id))).toEqual(['node-1', 'node-2', 'node-3'])
    expect(await rows.count()).toBeGreaterThan(3)
    expect(await rows.count()).toBeLessThan(100)
    await expect(page.locator('.tree .tree-node[data-id="node-1000"]')).toHaveCount(0)
    await expect(page.getByTestId('tree-order')).toHaveText('node-1,node-2,node-3')
    await expect(page.locator('.ghost')).toHaveCount(0)
    await expect(page.locator('.tree-drop-indicator')).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('Tree preserves an active drag when virtualization removes its source', async ({ page }) => {
  await page.goto('/vapor-tree-drag')
  await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
  const source = page.locator('.tree .tree-node[data-id="node-1"]')
  const from = await source.boundingBox()
  await page.mouse.move(from.x + 70, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + 100, from.y + 60, { steps: 12 })
  await expect(page.locator('.ghost')).toHaveCount(1)
  const scroller = page.locator('.tree [data-slot="virtual-scroller"][data-virtual]')
  await scroller.evaluate(element => element.scrollTop = 6000)
  await expect(source).toHaveCount(0)
  await expect(page.locator('.ghost')).toHaveCount(1)
  const viewport = await scroller.boundingBox()
  await page.mouse.move(viewport.x + 120, viewport.y + 90, { steps: 12 })
  await expect(page.locator('.tree-drop-indicator')).toBeVisible()
  await page.mouse.up()
  await expect(page.getByTestId('tree-moves')).toHaveText('1')
  await expect(source).toBeVisible()
  await expect.poll(async () => Number(await source.locator('..').getAttribute('data-idx'))).toBeGreaterThan(100)
  await expect(page.getByTestId('tree-order')).toHaveText('node-2,node-3,node-4')
  await expect(page.locator('.ghost')).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveClass(/select-none/)
})

test('Tree stays responsive after dropping a node among 1,000 records', async ({ page }) => {
  // Registered before the app's own listeners, so it runs before the drop handler
  await page.addInitScript(() => {
    window.addEventListener('pointerup', () => window.__pointerUpAt = performance.now(), { capture: true })
  })
  await page.goto('/cs-CZ/vapor-tree-drag')
  await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
  const from = await page.locator('.tree .tree-node[data-id="node-1"]').boundingBox()
  const to = await page.locator('.tree .tree-node[data-id="node-3"]').boundingBox()
  await page.mouse.move(from.x + 70, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + 100, to.y + to.height - 3, { steps: 12 })
  await expect(page.locator('.ghost')).toHaveCount(1)
  // Timed in the page, from the pointer release to the reordered output, so the
  // Playwright round-trips are not part of the measurement
  await page.evaluate(() => {
    const order = document.querySelector('[data-testid="tree-order"]')
    window.__pointerUpAt = undefined
    window.__dropDuration = new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if (window.__pointerUpAt !== undefined) {
          observer.disconnect()
          resolve(performance.now() - window.__pointerUpAt)
        }
      })
      observer.observe(order, { childList: true, characterData: true, subtree: true })
    })
  })
  await page.mouse.up()
  await expect(page.getByTestId('tree-order')).toHaveText('node-2,node-3,node-1')
  expect(await page.evaluate(() => window.__dropDuration)).toBeLessThan(1000)
  await expect(page.getByTestId('tree-moves')).toHaveText('1')

  // Revoking the drag permission keeps the tree usable and stops new drags.
  await page.getByRole('button', { name: 'Toggle drag permission' }).click()
  const source = await page.locator('.tree .tree-node[data-id="node-2"]').boundingBox()
  const target = await page.locator('.tree .tree-node[data-id="node-4"]').boundingBox()
  await page.mouse.move(source.x + 70, source.y + source.height / 2)
  await page.mouse.down()
  await page.mouse.move(target.x + 100, target.y + target.height - 3, { steps: 12 })
  await expect(page.locator('.ghost')).toHaveCount(0)
  await page.mouse.up()
  await expect(page.getByTestId('tree-order')).toHaveText('node-2,node-3,node-1')
  await expect(page.getByTestId('tree-moves')).toHaveText('1')
})

test('Tree expands after receiving its first child by drop', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-tree-drag?mode=parent')
  await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
  const parent = page.locator('.tree .tree-node[data-id="node-1"]')
  const child = page.locator('.tree .tree-node[data-id="node-2"]')
  const from = await child.boundingBox()
  const to = await parent.boundingBox()
  await page.mouse.move(from.x + 70, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + 100, to.y + to.height / 2, { steps: 12 })
  await expect(page.locator('.ghost')).toHaveCount(1)
  await page.mouse.up()
  await expect(page.getByTestId('tree-moves')).toHaveText('1')
  await expect(child).toHaveCount(0)
  await parent.locator('.tree-collapse-btn').click()
  await expect(child).toBeVisible()
  await parent.locator('.tree-collapse-btn').click()
  await expect(child).toHaveCount(0)
})

test('Tree rejects restricted sources and placements, then allows a valid drop', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-tree-drag?mode=restricted')
  await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
  const node = id => page.locator(`.tree .tree-node[data-id="${id}"]`)
  async function move(source, above = false) {
    const from = await node(source).boundingBox()
    const to = await node('node-3').boundingBox()
    await page.mouse.move(from.x + 70, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(to.x + 100, to.y + (above ? 3 : to.height - 3), { steps: 12 })
  }
  await move('node-1')
  await expect(page.locator('.ghost')).toHaveCount(0)
  await page.mouse.up()
  await expect(page.getByTestId('tree-moves')).toHaveText('0')

  await move('node-2')
  await expect(page.locator('.ghost')).toHaveCount(1)
  await expect(page.locator('.tree-drop-indicator')).toHaveCount(0)
  await page.mouse.up()
  await expect(page.getByTestId('tree-moves')).toHaveText('0')
  await expect(page.getByTestId('tree-order')).toHaveText('node-1,node-2,node-3')

  await move('node-4', true)
  await expect(page.locator('.tree-drop-indicator')).toBeVisible()
  await page.mouse.up()
  await expect(page.getByTestId('tree-moves')).toHaveText('1')
  await expect(page.getByTestId('tree-order')).toHaveText('node-1,node-2,node-4')
  await expect(page.getByRole('link', { name: 'Tree · omezení drag a drop', exact: true }))
    .toHaveAttribute('href', '/cs-CZ/vapor-tree-drag?mode=restricted')
})

test('a drag inside a native modal dialog shows its floating copy above the dialog', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-tree-drag?mode=place')
  await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
  // A modal dialog makes everything outside it inert and paints over it; a copy appended to the body
  // would be covered. Move the example into one (the drag bindings stay on its elements).
  await page.getByTestId('tree-drag').evaluate(section => {
    const dialog = document.createElement('dialog')
    dialog.dataset.testid = 'tree-modal'
    dialog.style.width = '640px'
    document.body.append(dialog)
    dialog.append(section)
    dialog.showModal()
  })
  const node = id => page.locator(`[data-testid="tree-modal"] .tree-node[data-id="${id}"]`)
  const from = await node('node-1').boundingBox()
  const to = await node('node-3').boundingBox()
  await page.mouse.move(from.x + 70, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + 100, to.y + to.height - 3, { steps: 12 })
  const copy = page.locator('[data-drag-preview]')
  await expect(copy).toBeVisible()
  // In the top layer, opened after the dialog, so it paints above it
  expect(await copy.evaluate(el => el.matches(':popover-open'))).toBe(true)
  await page.mouse.up()
  await expect(copy).toHaveCount(0)
  await expect(page.getByTestId('tree-order')).toHaveText('node-2,node-3,node-1')
})

test('a long press on a draggable node opens its context menu and does not drag', async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'Native touch holds use Chromium CDP')
  const context = await createObservedContext(browser, { baseURL, viewport: { width: 1280, height: 900 }, hasTouch: true })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-tree-drag')
    await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
    await page.evaluate(() => {
      window.__treeContextMenus = []
      document.addEventListener('contextmenu', event => {
        window.__treeContextMenus.push(event.target.closest('.tree-node')?.getAttribute('data-id'))
      })
    })
    const box = await page.locator('.tree-node[data-id="node-1"]').boundingBox()
    const point = { x: box.x + 70, y: box.y + box.height / 2 }
    const session = await context.newCDPSession(page)
    const wait = ms => page.evaluate(delay => new Promise(resolve => setTimeout(resolve, delay)), ms)

    // Held past the context menu's 500 ms, then the finger moves: the node does not drag (a touch pans the tree)
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await wait(800)
    for (let step = 1; step <= 6; step++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x, y: point.y + step * 20 }] })
    }
    await expect(page.locator('.ghost')).toHaveCount(0)
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await wait(300)

    expect(await page.evaluate(() => window.__treeContextMenus)).toEqual(['node-1'])
    await expect(page.locator('.ghost')).toHaveCount(0)
  } finally {
    await context.close()
  }
})
