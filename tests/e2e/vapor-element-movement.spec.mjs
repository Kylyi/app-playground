import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'
import { expectSelectionCleared, expectSelectionDisabled } from './gesture-selection.mjs'

assertRendererDiagnostics(test)

test('native Vapor movement and resize release gestures on owner removal', async ({ page }) => {
  await page.goto('/vapor-element-movement')
  await expect(page.getByTestId('element-movement')).toHaveAttribute('data-ready', 'true')
  const dimensions = () => page.getByTestId('dimensions').evaluate(el => JSON.parse(el.textContent))

  for (const selector of ['[data-testid="move-handle"]', '.resize-handles__bottom-right']) {
    const handle = page.locator(selector)
    const box = await handle.boundingBox()
    const before = await dimensions()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 40, { steps: 5 })
    await page.mouse.up()
    // Both axes move by the exact delta; moving keeps the size, resizing keeps the origin.
    await expect.poll(dimensions).toEqual(selector.includes('move-handle')
      ? { ...before, x: before.x + 60, y: before.y + 40 }
      : { ...before, w: before.w + 60, h: before.h + 40 })
    await expectSelectionCleared(page)

    const nextBox = await handle.boundingBox()
    await page.mouse.move(nextBox.x + nextBox.width / 2, nextBox.y + nextBox.height / 2)
    await page.mouse.down()
    await expectSelectionDisabled(page)
    await page.getByRole('button', { name: 'Toggle movement' }).evaluate(el => el.click())
    await expect(page.getByTestId('moving-box')).toHaveCount(0)
    const removed = await dimensions()
    await expectSelectionCleared(page)
    await page.mouse.move(100, 100)
    await page.mouse.up()
    expect(await dimensions()).toEqual(removed)
    await page.getByRole('button', { name: 'Toggle movement' }).click()
  }
})

test('release before RAF applies the latest move and resize coordinates', async ({ page }) => {
  await page.goto('/vapor-element-movement')
  await expect(page.getByTestId('element-movement')).toHaveAttribute('data-ready', 'true')
  for (const selector of ['[data-testid="move-handle"]', '.resize-handles__bottom-right']) {
    const before = JSON.parse(await page.getByTestId('dimensions').textContent())
    await page.locator(selector).evaluate(el => {
      const rect = el.getBoundingClientRect()
      const point = { clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2 }
      el.dispatchEvent(new PointerEvent('pointerdown', { ...point, bubbles: true, button: 0, pointerId: 1 }))
      // All events happen in one task, before the browser can run a frame (the drag listens on the document).
      document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: point.clientX + 20, clientY: point.clientY + 10 }))
      document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: point.clientX + 60, clientY: point.clientY + 40 }))
      document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: point.clientX + 60, clientY: point.clientY + 40 }))
    })
    await expect.poll(async () => JSON.parse(await page.getByTestId('dimensions').textContent()))
      .toEqual(selector.includes('move-handle')
        ? { ...before, x: before.x + 60, y: before.y + 40 }
        : { ...before, w: before.w + 60, h: before.h + 40 })
  }
})

test('movement restores an existing selection rule after release and owner removal', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-element-movement')
  await expect(page.getByTestId('element-movement')).toHaveAttribute('data-ready', 'true')
  await page.locator('body').evaluate(el => {
    const property = CSS.supports('user-select', 'none') ? 'user-select' : '-webkit-user-select'
    el.style.setProperty(property, 'text', 'important')
  })
  for (const removeOwner of [false, true]) {
    const box = await page.getByTestId('move-handle').boundingBox()
    await page.mouse.move(box.x + 20, box.y + 20)
    await page.mouse.down()
    await expectSelectionDisabled(page)
    if (removeOwner) {
      await page.getByRole('button', { name: 'Toggle movement', exact: true }).evaluate(el => el.click())
    }
    await page.mouse.up()
    expect(await page.locator('body').evaluate(el => {
      const property = CSS.supports('user-select', 'none') ? 'user-select' : '-webkit-user-select'

      return [el.style.getPropertyValue(property), el.style.getPropertyPriority(property)]
    })).toEqual(['text', 'important'])
  }
})

test('movable Menu registers its header after opening and cancels on Escape', async ({ page }) => {
  await page.goto('/vapor-element-movement')
  await expect(page.getByTestId('element-movement')).toHaveAttribute('data-ready', 'true')
  await page.getByRole('button', { name: 'Toggle movable menu' }).click()
  const header = page.locator('[data-slot="header"]').filter({ hasText: 'Movable menu' })
  const box = await header.boundingBox()
  const before = JSON.parse(await page.getByTestId('menu-dimensions').textContent())
  await page.mouse.move(box.x + 40, box.y + 15)
  await page.mouse.down()
  await page.mouse.move(box.x + 100, box.y + 55, { steps: 5 })
  await expect.poll(async () => JSON.parse(await page.getByTestId('menu-dimensions').textContent()).x)
    .toBeGreaterThan(before.x + 40)
  await page.keyboard.press('Escape')
  const cancelled = await page.getByTestId('menu-dimensions').textContent()
  await page.mouse.move(100, 100)
  await page.mouse.up()
  expect(await page.getByTestId('menu-dimensions').textContent()).toBe(cancelled)
  await expectSelectionCleared(page)
})

for (const header of ['mouse', 'pointer']) {
  test(`custom Menu header supports ${header} dragging, cancellation and reopening`, async ({ page }) => {
    await page.goto(`/cs-CZ/vapor-element-movement?header=${header}`)
    await expect(page.getByTestId('element-movement')).toHaveAttribute('data-ready', 'true')
    const dimensions = () => page.getByTestId('menu-dimensions').evaluate(el => JSON.parse(el.textContent))
    for (const close of ['escape', 'hide']) {
      await page.getByRole('button', { name: 'Toggle movable menu', exact: true }).click()
      const handle = page.getByTestId('custom-menu-header')
      await expect(handle).toBeVisible()
      const box = await handle.boundingBox()
      const before = await dimensions()
      await page.mouse.move(box.x + 20, box.y + 15)
      await page.mouse.down()
      await page.mouse.move(box.x + 80, box.y + 45, { steps: 5 })
      await expect.poll(async () => (await dimensions()).x).toBeGreaterThan(before.x + 40)
      if (close === 'escape') {
        await page.keyboard.press('Escape')
      } else {
        await page.getByRole('button', { name: 'Toggle movable menu', exact: true }).evaluate(el => el.click())
      }
      await expect(handle).toHaveCount(0)
      const cancelled = await dimensions()
      await page.mouse.move(100, 100)
      await page.mouse.up()
      expect(await dimensions()).toEqual(cancelled)
      await expectSelectionCleared(page)
    }
    await page.getByRole('button', { name: 'Toggle movable', exact: true }).click()
    await page.getByRole('button', { name: 'Toggle movable menu', exact: true }).click()
    const before = await dimensions()
    const box = await page.getByTestId('custom-menu-header').boundingBox()
    await page.mouse.move(box.x + 20, box.y + 15)
    await page.mouse.down()
    await page.mouse.move(box.x + 80, box.y + 45, { steps: 5 })
    await page.mouse.up()
    expect(await dimensions()).toEqual(before)
    await expect(page.getByRole('link', {
      name: header === 'mouse' ? 'Menu · vlastní drag header' : 'Menu · pointer header',
      exact: true,
    })).toHaveAttribute('href', `/cs-CZ/vapor-element-movement?header=${header}`)
  })
}
