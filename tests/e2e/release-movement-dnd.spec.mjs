import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-movement-dnd'

const container = (page, name) => page.getByTestId(`release-dnd-${name}`)
const card = (page, name, id) => container(page, name).locator(`[data-card-id="${id}"]`)
// The drag preview is a deep copy appended to body (in the top layer), so it repeats every hook of the item.
const clones = page => page.locator('body > [data-draggable-item]')

// Synthetic pointer events, dispatched in one task, so no animation frame runs between them. The drag engine follows
// pointer events; a mouse move needs a pressed button, or it reads as the release.
function dispatchDrag(locator, { from, to, pointerType = 'mouse' }) {
  return locator.evaluate((el, { from, to, pointerType }) => {
    const init = { bubbles: true, cancelable: true, pointerId: 7, isPrimary: true, pointerType }
    el.dispatchEvent(new PointerEvent('pointerdown', { ...init, button: 0, buttons: 1, clientX: from.x, clientY: from.y }))
    document.dispatchEvent(new PointerEvent('pointermove', { ...init, buttons: 1, clientX: to.x, clientY: to.y }))
    document.dispatchEvent(new PointerEvent('pointerup', { ...init, button: 0, buttons: 0, clientX: to.x, clientY: to.y }))
  }, { from, to, pointerType })
}

// One synthetic touch pointer event at `point`
function touch(target, type, point) {
  return target.evaluate((el, { type, point }) => {
    const init = { bubbles: true, cancelable: true, pointerId: 9, isPrimary: true, pointerType: 'touch' }
    const buttons = type === 'pointerup' ? 0 : 1
    const node = type === 'pointerdown' ? el : document
    node.dispatchEvent(new PointerEvent(type, { ...init, button: 0, buttons, clientX: point.x, clientY: point.y }))
  }, { type, point })
}

function model(page, name) {
  return page.getByTestId(`release-dnd-${name}-model`).evaluate(el => JSON.parse(el.textContent))
}

function domOrder(page, name) {
  return container(page, name).evaluate(el => [...el.children]
    .map(child => child.querySelector('[data-card-id]')?.dataset.cardId))
}

function draggedIndex(page, name) {
  return container(page, name).evaluate(el => [...el.children]
    .findIndex(child => child.classList.contains('is-dragged')))
}

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('release-movement-dnd')).toHaveAttribute('data-ready', 'true')
}

async function center(locator) {
  const box = await locator.boundingBox()

  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
}

async function grab(page, source) {
  const start = await center(source)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()

  return start
}

// The DOM placement runs in an animation frame from the last pointer event,
// so the drop waits until the dragged element reached the expected slot.
async function dragTo(page, { to, name, idx }) {
  await page.mouse.move(to.x, to.y, { steps: 10 })
  await expect.poll(() => draggedIndex(page, name)).toBe(idx)
}

async function expectIdle(page) {
  await expect(clones(page)).toHaveCount(0)
  await expect(page.locator('.is-dragged')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.style.overflowX)).toBe('')
}

async function expectDomMatchesModel(page, names) {
  for (const name of names) {
    await expect.poll(() => domOrder(page, name), name).toEqual(await model(page, name))
  }
}

test('mouse drag reorders items inside one vertical container', async ({ page }) => {
  await open(page)
  const source = card(page, 'todo', 'a')
  await grab(page, source)

  // Just inside the top of Delta: Alpha lands between Charlie and Delta.
  const delta = await card(page, 'todo', 'd').boundingBox()
  const to = { x: Math.round(delta.x + delta.width / 2), y: Math.round(delta.y + 5) }
  await dragTo(page, { to, name: 'todo', idx: 2 })

  await expect(container(page, 'todo').locator(':scope > .is-dragged [data-card-id]'))
    .toHaveAttribute('data-card-id', 'a')
  await expect(clones(page)).toHaveCount(1)
  expect(await clones(page).evaluate(el => [el.style.position, el.style.pointerEvents, el.matches(':popover-open')]))
    .toEqual(['fixed', 'none', true])
  await expect(clones(page)).not.toHaveClass(/(?:^|\s)is-dragged(?:\s|$)/)
  expect(await page.evaluate(() => document.documentElement.style.overflowX)).toBe('hidden')

  await page.mouse.up()
  await expect.poll(() => model(page, 'todo')).toEqual(['b', 'c', 'a', 'd'])
  expect(await domOrder(page, 'todo')).toEqual(['b', 'c', 'a', 'd'])
  await expectIdle(page)
  await expect(page.getByTestId('release-dnd-events')).toHaveText('')

  await page.getByRole('button', { name: 'Append to todo' }).click()
  await expect.poll(() => model(page, 'todo')).toEqual(['b', 'c', 'a', 'd', 'n1'])
  await expectDomMatchesModel(page, ['todo'])
})

test('cross-container drop moves the item, emits insert and remove, and keeps DOM order', async ({ page }) => {
  await open(page)
  await grab(page, card(page, 'todo', 'b'))

  // Just inside the top of Foxtrot: Bravo lands between Echo and Foxtrot.
  const foxtrot = await card(page, 'done', 'f').boundingBox()
  await dragTo(page, {
    to: { x: Math.round(foxtrot.x + foxtrot.width / 2), y: Math.round(foxtrot.y + 5) },
    name: 'done',
    idx: 1,
  })
  await page.mouse.up()

  await expect.poll(() => model(page, 'done')).toEqual(['e', 'b', 'f'])
  expect(await model(page, 'todo')).toEqual(['a', 'c', 'd'])
  await expect(page.getByTestId('release-dnd-events')).toHaveText('insert:done:b@1,remove:todo:b')
  await expectDomMatchesModel(page, ['todo', 'done'])
  await expectIdle(page)

  await page.getByRole('button', { name: 'Append to todo' }).click()
  await page.getByRole('button', { name: 'Append to done' }).click()
  await expect.poll(() => model(page, 'done')).toEqual(['e', 'b', 'f', 'n2'])
  expect(await model(page, 'todo')).toEqual(['a', 'c', 'd', 'n1'])
  await expectDomMatchesModel(page, ['todo', 'done'])

  // The last item of the source container takes the append-on-rollback path
  // before the model commit; it lands at the end of the target.
  await grab(page, card(page, 'todo', 'n1'))
  const last = await card(page, 'done', 'n2').boundingBox()
  await dragTo(page, {
    to: { x: Math.round(last.x + last.width / 2), y: Math.round(last.y + last.height - 5) },
    name: 'done',
    idx: 4,
  })
  await page.mouse.up()
  await expect.poll(() => model(page, 'done')).toEqual(['e', 'b', 'f', 'n2', 'n1'])
  expect(await model(page, 'todo')).toEqual(['a', 'c', 'd'])
  await expect(page.getByTestId('release-dnd-events'))
    .toHaveText('insert:done:b@1,remove:todo:b,insert:done:n1@4,remove:todo:n1')
  await expectIdle(page)

  await page.getByRole('button', { name: 'Append to todo' }).click()
  await page.getByRole('button', { name: 'Append to done' }).click()
  await expect.poll(() => model(page, 'done')).toEqual(['e', 'b', 'f', 'n2', 'n1', 'n4'])
  expect(await model(page, 'todo')).toEqual(['a', 'c', 'd', 'n3'])
  await expectDomMatchesModel(page, ['todo', 'done'])
})

test('Escape cancels a cross-container drag of the last item and keeps DOM order', async ({ page }) => {
  await open(page)
  await grab(page, card(page, 'todo', 'd'))
  const echo = await card(page, 'done', 'e').boundingBox()
  await dragTo(page, {
    to: { x: Math.round(echo.x + echo.width / 2), y: Math.round(echo.y + echo.height - 5) },
    name: 'done',
    idx: 1,
  })
  await page.keyboard.press('Escape')
  await page.mouse.up()

  await expectIdle(page)
  expect(await model(page, 'todo')).toEqual(['a', 'b', 'c', 'd'])
  expect(await model(page, 'done')).toEqual(['e', 'f'])
  await expect(page.getByTestId('release-dnd-events')).toHaveText('')
  await expectDomMatchesModel(page, ['todo', 'done'])

  // Later list updates must still render in model order.
  await page.getByRole('button', { name: 'Append to todo' }).click()
  await expect.poll(() => model(page, 'todo')).toEqual(['a', 'b', 'c', 'd', 'n1'])
  await expectDomMatchesModel(page, ['todo', 'done'])
})

for (const cancel of ['release', 'Escape']) {
  test(`a same-position drag of the last item below the list keeps later updates in model order (${cancel})`, async ({ page }) => {
    await open(page)
    const delta = card(page, 'todo', 'd')
    const start = await grab(page, delta)
    // A first move inside Delta makes Todo the target container.
    await page.mouse.move(start.x, start.y + 5, { steps: 2 })
    await expect.poll(() => draggedIndex(page, 'todo')).toBe(3)

    // Below and left of the list, outside every container: Todo stays the
    // target and Delta is appended after the list's trailing render anchor at
    // the same index.
    const list = await container(page, 'todo').boundingBox()
    const below = { x: Math.round(list.x - 20), y: Math.round(list.y + list.height + 10) }
    expect(await page.evaluate(({ x, y }) => {
      return !!document.elementFromPoint(x, y)?.closest('[data-draggable-container]')
    }, below), 'The point must be outside every container.').toBe(false)
    await page.mouse.move(below.x, below.y, { steps: 5 })
    await expect.poll(() => container(page, 'todo').evaluate(el => {
      return el.lastChild?.nodeType === Node.ELEMENT_NODE && el.lastChild.classList.contains('is-dragged')
    })).toBe(true)

    if (cancel === 'Escape') {
      await page.keyboard.press('Escape')
    }
    await page.mouse.up()

    await expectIdle(page)
    expect(await model(page, 'todo')).toEqual(['a', 'b', 'c', 'd'])
    await expect(page.getByTestId('release-dnd-events')).toHaveText('')
    await expectDomMatchesModel(page, ['todo'])

    await page.getByRole('button', { name: 'Append to todo' }).click()
    await expect.poll(() => model(page, 'todo')).toEqual(['a', 'b', 'c', 'd', 'n1'])
    await expectDomMatchesModel(page, ['todo'])
  })
}

test('a release before the first animation frame still drops the item', async ({ page }) => {
  await open(page)
  const from = await center(card(page, 'todo', 'a'))
  const delta = await card(page, 'todo', 'd').boundingBox()
  const to = { x: from.x, y: Math.round(delta.y + 5) }
  // One task: no frame can run between the move and the release.
  await dispatchDrag(card(page, 'todo', 'a'), { from, to })

  await expectIdle(page)
  await expect.poll(() => model(page, 'todo')).toEqual(['b', 'c', 'a', 'd'])
  await expectDomMatchesModel(page, ['todo'])
})

test('a fast release outside every container cancels instead of reusing the previous target', async ({ page }) => {
  await open(page)
  // A finished drop into Done leaves Done as the last target container.
  await grab(page, card(page, 'todo', 'b'))
  const foxtrot = await card(page, 'done', 'f').boundingBox()
  await dragTo(page, {
    to: { x: Math.round(foxtrot.x + foxtrot.width / 2), y: Math.round(foxtrot.y + 5) },
    name: 'done',
    idx: 1,
  })
  await page.mouse.up()
  await expect.poll(() => model(page, 'done')).toEqual(['e', 'b', 'f'])
  await expectIdle(page)

  const from = await center(card(page, 'todo', 'a'))
  const done = await container(page, 'done').boundingBox()
  // Right of Done, level with the lists: no container is under the pointer.
  const to = { x: Math.round(done.x + done.width + 150), y: from.y }
  expect(await page.evaluate(({ x, y }) => {
    return !!document.elementFromPoint(x, y)?.closest('[data-draggable-container]')
  }, to), 'The release point must be outside every container.').toBe(false)
  // The drag must start, or the cancel proves nothing
  await page.evaluate(() => {
    window.__dndPreviews = 0
    new MutationObserver(records => {
      window.__dndPreviews += records.flatMap(r => [...r.addedNodes]).filter(n => n.dataset?.dragPreview !== undefined).length
    }).observe(document.body, { childList: true })
  })
  await dispatchDrag(card(page, 'todo', 'a'), { from, to })
  expect(await page.evaluate(() => window.__dndPreviews)).toBe(1)

  await expectIdle(page)
  expect(await model(page, 'todo')).toEqual(['a', 'c', 'd'])
  expect(await model(page, 'done')).toEqual(['e', 'b', 'f'])
  await expect(page.getByTestId('release-dnd-events')).toHaveText('insert:done:b@1,remove:todo:b')
  await expectDomMatchesModel(page, ['todo', 'done'])
})

test('a touch drags after the finger rests, and a quick swipe scrolls instead', async ({ page }) => {
  await open(page)
  const source = card(page, 'todo', 'a')
  const from = await center(source)
  const delta = await card(page, 'todo', 'd').boundingBox()
  const to = { x: from.x, y: Math.round(delta.y + 5) }

  // A finger that moves away before the hold is a swipe: no drag
  await touch(source, 'pointerdown', from)
  await touch(source, 'pointermove', { x: from.x, y: from.y + 20 })
  await page.waitForTimeout(350)
  await touch(source, 'pointermove', to)
  await touch(source, 'pointerup', to)
  await expect(clones(page)).toHaveCount(0)
  expect(await model(page, 'todo')).toEqual(['a', 'b', 'c', 'd'])

  // A finger that rests for the hold drags
  await touch(source, 'pointerdown', from)
  await page.waitForTimeout(350)
  await touch(source, 'pointermove', { x: from.x, y: from.y + 8 })
  await touch(source, 'pointermove', to)
  await expect.poll(() => draggedIndex(page, 'todo')).toBe(2)
  await expect(clones(page)).toHaveCount(1)
  await touch(source, 'pointerup', to)

  await expect.poll(() => model(page, 'todo')).toEqual(['b', 'c', 'a', 'd'])
  await expectDomMatchesModel(page, ['todo'])
  await expectIdle(page)
})

test('horizontal drag into an empty container inserts the item', async ({ page }) => {
  await open(page)
  await grab(page, card(page, 'row', 'g'))
  await dragTo(page, { to: await center(container(page, 'empty-row')), name: 'empty-row', idx: 0 })
  await page.mouse.up()

  await expect.poll(() => model(page, 'row')).toEqual([['h'], ['g']])
  await expect(page.getByTestId('release-dnd-events')).toHaveText('insert:empty-row:g@0,remove:row:g')
  await expectIdle(page)
  await expect.poll(() => domOrder(page, 'row')).toEqual(['h'])
  expect(await domOrder(page, 'empty-row')).toEqual(['g'])
})

test('DraggableItem renders its tag and keeps get-item after the tag changes', async ({ page }) => {
  await open(page)
  const solo = page.getByTestId('release-dnd-solo')
  expect(await solo.evaluate(el => [el.tagName, el.type, el['get-item']?.().id]))
    .toEqual(['BUTTON', 'button', 'solo'])

  await page.getByRole('button', { name: 'Toggle item tag' }).click()
  await expect.poll(() => solo.evaluate(el => el.tagName)).toBe('DIV')
  expect(await solo.evaluate(el => el['get-item']?.().id)).toBe('solo')
})

test('server HTML renders the lists in model order without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(PAGE)
    await expect(page.getByTestId('release-dnd-todo').locator('[data-draggable-item]')).toHaveCount(4)
    expect(await domOrder(page, 'todo')).toEqual(['a', 'b', 'c', 'd'])
    expect(await domOrder(page, 'done')).toEqual(['e', 'f'])
    await expect(page.getByTestId('release-dnd-todo')).toHaveClass(/(?:^|\s)is-vertical(?:\s|$)/)
    await expect(page.getByTestId('release-dnd-row')).toHaveClass(/(?:^|\s)is-horizontal(?:\s|$)/)
    expect(await page.getByTestId('release-dnd-solo').evaluate(el => el.tagName)).toBe('BUTTON')
    await expect(page.getByTestId('release-dnd-todo-model')).toHaveText('["a","b","c","d"]')
  } finally {
    await context.close()
  }
})
