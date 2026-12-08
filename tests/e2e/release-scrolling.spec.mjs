import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-scrolling'

async function openFixture(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('release-scrolling-arrows')).toHaveAttribute('data-ready', 'true')
}

// The owner is either the scroller itself or a field that contains one
function scrollContent(owner) {
  return owner.locator(':scope > .content, .scroller-horizontal > .content').first()
}

async function scrollOffset(locator, axis = 'x') {
  return scrollContent(locator).evaluate((el, prop) => el[prop], axis === 'x' ? 'scrollLeft' : 'scrollTop')
}

async function moveToCenter(page, locator) {
  const box = await locator.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
}

// Holds the arrow with a real mouse until it has scrolled, then releases
async function pressArrow(page, owner, name, axis = 'x') {
  await moveToCenter(page, owner.locator(`button[name=${name}]`))
  await page.mouse.down()
  // Poll every frame: the hold accelerates and would otherwise reach the edge
  await scrollContent(owner).evaluate((el, prop) => new Promise(resolve => {
    const check = () => el[prop] > 0 ? resolve() : requestAnimationFrame(check)
    check()
  }), axis === 'x' ? 'scrollLeft' : 'scrollTop')
  await page.mouse.up()
}

// Holds the arrow until the inside arrow unmounts at the end edge, then releases
// over the spot it left, where the click lands on a common ancestor
async function holdArrowToEdge(page, owner, name) {
  await moveToCenter(page, owner.locator(`button[name=${name}]`))
  await page.mouse.down()
  await expect(owner.locator(`button[name=${name}]`)).toHaveCount(0)
  await page.mouse.up()
}

async function nextFrames(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}

test('a FileInputSimple chip-row arrow scrolls without opening the file chooser', async ({ page }) => {
  const choosers = []
  page.on('filechooser', chooser => choosers.push(chooser))
  await openFixture(page)
  const field = page.getByTestId('release-scrolling-file')

  await pressArrow(page, field, 'scroll-right')
  await nextFrames(page)
  expect(choosers).toHaveLength(0)

  await holdArrowToEdge(page, field, 'scroll-right')
  await nextFrames(page)
  expect(choosers).toHaveLength(0)

  // The swallow is one-shot: the next plain click still opens the chooser
  const chooser = page.waitForEvent('filechooser')
  await field.locator('[data-slot="append"]').getByRole('button').click()
  await chooser
  expect(choosers).toHaveLength(1)
})

test('a Selector chip-row arrow scrolls without opening the menu', async ({ page }) => {
  await openFixture(page)
  const selector = page.getByTestId('release-scrolling-selector')

  await pressArrow(page, selector, 'scroll-right')
  await nextFrames(page)
  await expect(selector).not.toHaveAttribute('data-state', 'open')

  await holdArrowToEdge(page, selector, 'scroll-right')
  await nextFrames(page)
  await expect(selector).not.toHaveAttribute('data-state', 'open')

  await selector.locator('span[data-slot="control"]').click({ position: { x: 4, y: 4 } })
  await expect(selector).toHaveAttribute('data-state', 'open')
})

test('scroller arrow presses never reach an ancestor click listener', async ({ page }) => {
  await openFixture(page)
  const clicks = page.getByTestId('release-scrolling-ancestor-clicks')
  const horizontal = page.getByTestId('release-scrolling-horizontal')
  const vertical = page.getByTestId('release-scrolling-vertical')

  await pressArrow(page, horizontal, 'scroll-right')
  await pressArrow(page, vertical, 'scroll-bottom', 'y')
  await nextFrames(page)
  await expect(clicks).toHaveText('0')

  await holdArrowToEdge(page, horizontal, 'scroll-right')
  await holdArrowToEdge(page, vertical, 'scroll-bottom')
  await nextFrames(page)
  await expect(clicks).toHaveText('0')

  // Keyboard activation (click detail 0) is not swallowed and still advances
  const before = await scrollOffset(horizontal)
  await horizontal.locator('button[name=scroll-left]').focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => scrollOffset(horizontal)).toBeLessThan(before)
  await expect(clicks).toHaveText('1')

  // Away from both scrollers, whose arrows sit at the ancestor's left edge
  await page.getByTestId('release-scrolling-ancestor').click({ position: { x: 400, y: 2 } })
  await expect(clicks).toHaveText('2')
})

test('a right or middle press on a scroller arrow does not start a hold', async ({ page }) => {
  await openFixture(page)
  for (const [testId, name, axis] of [
    ['release-scrolling-horizontal', 'scroll-right', 'x'],
    ['release-scrolling-vertical', 'scroll-bottom', 'y'],
    ['release-scrolling-file', 'scroll-right', 'x'],
  ]) {
    const owner = page.getByTestId(testId)
    for (const button of ['right', 'middle']) {
      await moveToCenter(page, owner.locator(`button[name=${name}]`))
      await page.mouse.down({ button })
      for (let frame = 0; frame < 5; frame++) {
        await nextFrames(page)
      }
      await page.mouse.up({ button })
      expect(await scrollOffset(owner, axis), `${testId} ${button}`).toBe(0)
    }
  }
})

test('Selector and FileInputSimple chip-row arrows are not extra tab stops', async ({ page }) => {
  await openFixture(page)
  for (const testId of ['release-scrolling-file', 'release-scrolling-selector']) {
    const owner = page.getByTestId(testId)
    await expect(owner.locator('button[name=scroll-right]')).toHaveAttribute('tabindex', '-1')
    await pressArrow(page, owner, 'scroll-right')
    await expect(owner.locator('button[name^=scroll-]')).toHaveCount(2)
    await owner.locator('span[data-slot="control"]').focus()
    for (let step = 0; step < 4; step++) {
      await page.keyboard.press('Tab')
      await expect(owner.locator('button[name^=scroll-]:focus'), `${testId} tab ${step}`).toHaveCount(0)
    }
  }
})
