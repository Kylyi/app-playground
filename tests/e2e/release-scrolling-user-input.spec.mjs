import { expect, test } from '@playwright/test'
import { allowDiagnostic, assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { tabKey } from './keyboard.mjs'
import { expectContiguousRows } from './virtual-rows.mjs'

assertRendererDiagnostics(test)

const control = (page, name) => page.getByRole('button', { name, exact: true })
const hasClass = name => new RegExp(`(?:^|\\s)${name}(?:\\s|$)`)

async function nextFrames(page, count = 2) {
  await page.evaluate(frames => new Promise(resolve => {
    const step = left => left ? requestAnimationFrame(() => step(left - 1)) : resolve()
    step(frames)
  }), count)
}

// ---------------------------------------------------------------------------
// VirtualScroller: real keyboard and wheel input
// ---------------------------------------------------------------------------

// Resolves once the scroll offset has not changed for several frames.
// Chromium can drop a scroll key that arrives as the previous keyboard
// scroll animation ends.
function settleScroll(scroller) {
  return scroller.evaluate(el => new Promise(resolve => {
    let last = el.scrollTop
    let still = 0
    const check = () => {
      still = el.scrollTop === last ? still + 1 : 0
      last = el.scrollTop

      return still >= 6 ? resolve() : requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  }))
}

test('VirtualScroller renders contiguous rows for real keyboard and wheel scrolling', async ({ page, browserName }) => {
  await page.goto('/cs-CZ/vapor-virtual-scroller')
  await expect(page.getByTestId('virtual-example')).toHaveAttribute('data-ready', 'true')
  const primary = page.getByTestId('primary-scroller')
  const secondary = page.getByTestId('secondary-scroller')
  const row = (scroller, key) => scroller.locator(`.virtual-scroll__row[data-key="${key}"]`)
  const startIndex = async () => Number(await page.getByTestId('start-index').textContent())

  await expect(row(primary, 0)).toBeVisible()
  await expect(row(primary, 99)).toHaveCount(0)
  await expectContiguousRows(primary)

  // The viewport is a tab stop; Shift+Tab from the next scroller reaches it
  await page.getByTestId('secondary-scroller').focus()
  await page.keyboard.press(tabKey(browserName, true))
  await expect(primary).toBeFocused()

  await page.keyboard.press('End')
  await expect(row(primary, 99)).toBeVisible()
  await expect(row(primary, 0)).toHaveCount(0)
  await expect.poll(() => primary.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(1)
  await expect.poll(startIndex).toBeGreaterThan(90)
  await expectContiguousRows(primary)
  expect(await primary.locator('.virtual-scroll__row').count()).toBeLessThan(30)

  await settleScroll(primary)
  await page.keyboard.press('Home')
  await expect(row(primary, 0)).toBeVisible()
  await expect(row(primary, 99)).toHaveCount(0)
  await expect.poll(startIndex).toBe(0)

  await settleScroll(primary)
  await page.keyboard.press('PageDown')
  await expect.poll(startIndex).toBeGreaterThan(3)
  await expectContiguousRows(primary)

  await settleScroll(primary)
  await page.keyboard.press('Home')
  await expect.poll(() => primary.evaluate(el => el.scrollTop)).toBe(0)
  await expect(row(primary, 0)).toBeVisible()
  // The virtual-scroll event reports the settled position
  await expect.poll(startIndex).toBe(0)
  await primary.hover()
  await page.mouse.wheel(0, 1600)
  await expect.poll(startIndex).toBeGreaterThan(45)
  await expect(row(primary, 50)).toBeVisible()
  await expect(row(primary, 0)).toHaveCount(0)
  expect(await primary.locator('.virtual-scroll__row').count()).toBeLessThan(30)
  await expectContiguousRows(primary)

  // Scrolling one scroller leaves the other where it was
  await expect(row(secondary, 0)).toBeVisible()
  expect(await secondary.evaluate(el => el.scrollTop)).toBe(0)
})

test('VirtualScroller keeps the offset and measured rows when fetch-more appends', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-virtual-scroller')
  await expect(page.getByTestId('virtual-example')).toHaveAttribute('data-ready', 'true')
  const primary = page.getByTestId('primary-scroller')
  const row = key => primary.locator(`.virtual-scroll__row[data-key="${key}"]`)
  const snapshot = () => primary.evaluate(el => ({
    scrollTop: el.scrollTop,
    rowTop: el.querySelector('[data-key="60"]')?.getBoundingClientRect().top,
    next: el.querySelector('[data-key="61"]')?.style.getPropertyValue('--translateY'),
  }))

  // Every tenth row grows to 112 px. Scroll down step by step so the grown
  // rows above row 60 are measured, not just estimated at 32 px.
  await control(page, 'Toggle heights').click()
  await expect(row(0)).toHaveCSS('height', '112px')
  await primary.evaluate(async el => {
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    while (!el.querySelector('[data-key="61"]')) {
      el.scrollTop += 120
      await frame()
    }
  })
  await expect(row(60)).toHaveCSS('height', '112px')
  // Rows 0, 10, ... 50 add 6 × 80 px above row 60
  await expect.poll(() => row(60).evaluate(el => el.style.getPropertyValue('--translateY'))).toBe(String(60 * 32 + 6 * 80))
  await expectContiguousRows(primary)
  await nextFrames(page, 3)
  const before = await snapshot()

  await control(page, 'Append rows').click()
  await expect.poll(() => primary.evaluate(el => Number.parseFloat(el.querySelector('.virtual-scroll__content').style.minHeight)))
    .toBeGreaterThan(120 * 32)
  await nextFrames(page, 3)
  const after = await snapshot()
  expect(after).toEqual(before)
  await expect(row(60)).toHaveCSS('height', '112px')
  await expectContiguousRows(primary)
})

// ---------------------------------------------------------------------------
// Scrollers: inside arrows (the library default) and real pointer holds
// ---------------------------------------------------------------------------

const AXES = [
  { axis: 'horizontal', start: 'scroll-left', end: 'scroll-right', offsetProp: 'scrollLeft', size: ['scrollWidth', 'clientWidth'] },
  { axis: 'vertical', start: 'scroll-top', end: 'scroll-bottom', offsetProp: 'scrollTop', size: ['scrollHeight', 'clientHeight'] },
]

function contentOffset(page, { axis, offsetProp }) {
  return page.getByTestId(axis).locator(':scope > .content').evaluate((el, prop) => el[prop], offsetProp)
}

test('inside scroller arrows appear only away from their edge', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-scrollers?mode=inside')
  await expect(page.getByTestId('scrollers-example')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByRole('link', { name: 'Scrollery · fade a vnitřní šipky', exact: true }))
    .toHaveAttribute('href', '/cs-CZ/vapor-scrollers?mode=inside')

  // The model starts at 60, away from both edges
  for (const { axis, start, end } of AXES) {
    const scroller = page.getByTestId(axis)
    await expect(scroller).toHaveClass(hasClass('arrows--inside'))
    await expect(scroller.locator(`button[name=${start}]`)).toBeVisible()
    await expect(scroller.locator(`button[name=${end}]`)).toBeVisible()
  }

  await control(page, 'Scroll to start').click()
  for (const spec of AXES) {
    const scroller = page.getByTestId(spec.axis)
    await expect.poll(() => contentOffset(page, spec)).toBe(0)
    await expect(scroller.locator(`button[name=${spec.start}]`)).toHaveCount(0)
    await expect(scroller.locator(`button[name=${spec.end}]`)).toBeVisible()
    await expect(scroller).not.toHaveClass(hasClass('has-fade-start'))
    await expect(scroller).toHaveClass(hasClass('has-fade-end'))
  }

  await control(page, 'Set positions').click()
  for (const spec of AXES) {
    const scroller = page.getByTestId(spec.axis)
    await expect.poll(() => contentOffset(page, spec)).toBe(140)
    await expect(scroller.locator(`button[name=${spec.start}]`)).toBeVisible()
    await expect(scroller.locator(`button[name=${spec.end}]`)).toBeVisible()
    await expect(scroller).toHaveClass(hasClass('has-fade-start'))
    await expect(scroller).toHaveClass(hasClass('has-fade-end'))
  }

  await control(page, 'Scroll to end').click()
  for (const spec of AXES) {
    const scroller = page.getByTestId(spec.axis)
    const max = await scroller.locator(':scope > .content')
      .evaluate((el, [scroll, client]) => el[scroll] - el[client], spec.size)
    expect(max).toBeGreaterThan(140)
    // The model reports the clamped position, not the requested 10000
    await expect(page.getByTestId(`${spec.axis}-position`)).toHaveText(String(max))
    await expect(scroller.locator(`button[name=${spec.end}]`)).toHaveCount(0)
    await expect(scroller.locator(`button[name=${spec.start}]`)).toBeVisible()
    await expect(scroller).not.toHaveClass(hasClass('has-fade-end'))
    await expect(scroller).toHaveClass(hasClass('has-fade-start'))
  }

  // Pressing the start arrow from the end edge brings the end arrow back
  const horizontal = page.getByTestId('horizontal')
  await horizontal.locator('button[name=scroll-left]').focus()
  await page.keyboard.press('Enter')
  await expect(horizontal.locator('button[name=scroll-right]')).toBeVisible()
})

test('a keyboard-activated inside arrow keeps focus inside the scroller at the edge', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-scrollers?mode=inside')
  await expect(page.getByTestId('scrollers-example')).toHaveAttribute('data-ready', 'true')
  const horizontal = page.getByTestId('horizontal')
  await control(page, 'Set positions').click()
  await expect.poll(() => contentOffset(page, AXES[0])).toBe(140)
  await horizontal.locator('button[name=scroll-right]').focus()
  // 80 px per activation reaches the end edge (820 px) in at most 9 presses
  for (let press = 0; press < 12; press++) {
    if (!await horizontal.locator('button[name=scroll-right]').count()) {
      break
    }
    await page.keyboard.press('Enter')
    await nextFrames(page)
  }
  await expect(horizontal.locator('button[name=scroll-right]')).toHaveCount(0)
  expect(await page.evaluate(() => document.activeElement?.closest('[data-testid=horizontal]') !== null)).toBe(true)
})

test('inside scroller arrows render on the server and hydrate to the model position', async ({ browser, page, baseURL }) => {
  const path = '/cs-CZ/vapor-scrollers?mode=inside'
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const server = await context.newPage()
    await server.goto(path)
    for (const { axis, start, end } of AXES) {
      const scroller = server.getByTestId(axis)
      await expect(scroller).toHaveClass(hasClass('arrows--inside'))
      await expect(scroller).toHaveClass(hasClass('is-overflown'))
      // Server HTML sits at the start edge: only the end arrow and fade
      await expect(scroller.locator(`button[name=${start}]`)).toHaveCount(0)
      await expect(scroller.locator(`button[name=${end}]`)).toHaveCount(1)
      await expect(scroller.locator(`button[name=${end}]`)).toHaveAttribute('aria-label', 'Následující')
      await expect(scroller).not.toHaveClass(hasClass('has-fade-start'))
      await expect(scroller).toHaveClass(hasClass('has-fade-end'))
    }
    await expect(server.getByTestId('horizontal')).toContainText('Item 20')
    await expect(server.getByTestId('vertical')).toContainText('Row 20')
    await expect(server.getByRole('link', { name: 'Scrollery · fade a vnitřní šipky', exact: true }))
      .toHaveAttribute('href', path)
    // The default page uses outside arrows, which both render on the server
    await server.goto('/cs-CZ/vapor-scrollers')
    await expect(server.getByTestId('horizontal')).toContainText('Item 20')
    await expect(server.getByTestId('vertical')).toContainText('Row 20')
    await expect(server.getByRole('link', { name: 'Scrollery · osy a lifecycle', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-scrollers')
    for (const { axis, start, end } of AXES) {
      const scroller = server.getByTestId(axis)
      await expect(scroller).toHaveClass(hasClass('arrows--outside'))
      await expect(scroller.locator(`button[name=${start}]`)).toHaveCount(1)
      await expect(scroller.locator(`button[name=${end}]`)).toHaveCount(1)
      await expect(scroller.locator('.arrow--left, .arrow--top').first()).not.toHaveClass(hasClass('is-active'))
    }
  } finally {
    await context.close()
  }

  // After hydration the scroller applies the model (60) and shows both arrows
  await page.goto(path)
  await expect(page.getByTestId('scrollers-example')).toHaveAttribute('data-ready', 'true')
  for (const spec of AXES) {
    const scroller = page.getByTestId(spec.axis)
    await expect.poll(() => contentOffset(page, spec)).toBe(60)
    await expect(scroller.locator(`button[name=${spec.start}]`)).toBeVisible()
    await expect(scroller).toHaveClass(hasClass('has-fade-start'))
  }
})

// Resolves in the frame the offset passes the threshold, optionally ending
// the hold there with a window blur
function passedOffset(el, { prop, threshold, blur = false }) {
  return new Promise(resolve => {
    const check = () => {
      if (el[prop] <= threshold) {
        return requestAnimationFrame(check)
      }
      if (blur) {
        window.dispatchEvent(new Event('blur'))
      }
      resolve()
    }
    check()
  })
}

test('a real held scroller arrow scrolls until release or window blur', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-scrollers')
  await expect(page.getByTestId('scrollers-example')).toHaveAttribute('data-ready', 'true')
  await control(page, 'Set positions').click()

  for (const spec of AXES) {
    const arrow = page.getByTestId(spec.axis).locator(`button[name=${spec.end}]`)
    const box = await arrow.boundingBox()
    // A hold that ran into the end edge would stand still without being stopped
    const content = page.getByTestId(spec.axis).locator(':scope > .content')
    const max = await content.evaluate((el, [scroll, client]) => el[scroll] - el[client], spec.size)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)

    // Released with the real mouse: the window pointerup listener stops it
    await expect.poll(() => contentOffset(page, spec)).toBe(140)
    await page.mouse.down()
    // Wait in the page, frame by frame: the hold accelerates and a slow
    // round trip would otherwise let it reach the edge before the release
    await content.evaluate(passedOffset, { prop: spec.offsetProp, threshold: 170 })
    await page.mouse.up()
    const released = await contentOffset(page, spec)
    expect(released).toBeLessThan(max - 1)
    await nextFrames(page, 6)
    expect(await contentOffset(page, spec)).toBe(released)
    await expect(page.getByTestId(`${spec.axis}-position`)).toHaveText(String(released))

    // Losing window focus mid-hold stops it as well; restart away from the edge
    await control(page, 'Set positions').click()
    await expect.poll(() => contentOffset(page, spec)).toBe(140)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await content.evaluate(passedOffset, { prop: spec.offsetProp, threshold: 160, blur: true })
    const blurred = await contentOffset(page, spec)
    expect(blurred).toBeLessThan(max - 1)
    await nextFrames(page, 6)
    expect(await contentOffset(page, spec)).toBe(blurred)
    await page.mouse.up()
    await control(page, 'Set positions').click()
  }
})

// ---------------------------------------------------------------------------
// ScrollArea: user scrolling through PerfectScrollbar
// ---------------------------------------------------------------------------

async function openScrollArea(page) {
  await page.goto('/cs-CZ/vapor-scroll-area')
  await expect(page.getByTestId('scroll-area-fixture')).toHaveAttribute('data-ready', 'true')
  const area = page.locator('[data-slot="scroll-area"]')
  // Initialization waits for the ancestor transition (300 ms + 50 ms)
  await expect(area.locator('.ps__rail-y')).toHaveCount(1)
  await control(page, 'Resize content').click()
  await expect(area).toHaveClass(/ps--active-y/)
  // The area itself never scrolls natively (`.ps` is overflow hidden)
  await expect(area).toHaveCSS('overflow-y', 'hidden')

  return area
}

const scrollTop = area => area.evaluate(el => el.scrollTop)

async function resetScroll(area) {
  await area.evaluate(el => el.scrollTop = 0)
  await expect.poll(() => area.locator('.ps__thumb-y').evaluate(el => el.offsetTop)).toBe(0)
}

test('ScrollArea scrolls with the mouse wheel, thumb drag and rail click', async ({ page }) => {
  allowDiagnostic('scroll-linked positioning effect', 'Firefox notes any scroll handler that moves elements, and the ScrollArea moves its thumb from the scroll position by design')
  const area = await openScrollArea(page)
  await expect(page.getByRole('link', { name: 'ScrollArea', exact: true }))
    .toHaveAttribute('href', '/cs-CZ/vapor-scroll-area')

  // Wheel: 100 px at the configured wheelSpeed of 0.75
  await area.hover()
  await page.mouse.wheel(0, 100)
  await expect.poll(() => scrollTop(area)).toBe(75)
  await page.mouse.wheel(0, -100)
  await expect.poll(() => scrollTop(area)).toBe(0)

  // Thumb drag: the pointer travel maps to the content-to-rail ratio
  await resetScroll(area)
  const thumb = area.locator('.ps__thumb-y')
  const box = await thumb.boundingBox()
  expect(box.height).toBeLessThan(60)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 40, { steps: 5 })
  await expect.poll(() => scrollTop(area)).toBeGreaterThan(100)
  await page.mouse.up()
  const dragged = await scrollTop(area)
  // After release, pointer movement no longer drags
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 70, { steps: 3 })
  await nextFrames(page)
  expect(await scrollTop(area)).toBe(dragged)

  // Rail click below the thumb pages down by one viewport (120 px)
  await resetScroll(area)
  const rail = area.locator('.ps__rail-y')
  const railBox = await rail.boundingBox()
  await rail.click({ position: { x: railBox.width / 2, y: railBox.height - 10 } })
  await expect.poll(() => scrollTop(area)).toBe(120)
})

test('ScrollArea scrolls with a touch swipe', async ({ browser, baseURL, browserName }) => {
  test.skip(browserName !== 'chromium', 'Swipes are sent through the Chromium DevTools protocol')
  const context = await createObservedContext(browser, { baseURL, hasTouch: true })
  try {
    const page = await context.newPage()
    const area = await openScrollArea(page)
    const box = await area.boundingBox()
    const x = Math.round(box.x + box.width / 2)
    const fromY = Math.round(box.y + box.height - 20)
    const client = await context.newCDPSession(page)
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: fromY }] })
    for (let step = 1; step <= 8; step++) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: fromY - step * 10 }] })
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    // The finger travelled 80 px upwards; the content follows it
    await expect.poll(() => scrollTop(area)).toBeGreaterThanOrEqual(70)
    await expect(area.locator('.ps__thumb-y')).not.toHaveCSS('top', '0px')
  } finally {
    await context.close()
  }
})
