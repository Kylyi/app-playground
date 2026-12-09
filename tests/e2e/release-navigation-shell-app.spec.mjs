import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { tabKey } from './keyboard.mjs'

assertRendererDiagnostics(test)

const PATH = '/cs-CZ/release-navigation-shell-app'

// The default navigation height in the UI config, used until the header is measured
const DEFAULT_NAVIGATION_HEIGHT = 48

// `md` in the UI breakpoints is 768px: below it a page drawer overlays the page
const OVERLAY_MEDIA = '@media (max-width: 767px)'

async function open(page, query = '') {
  await page.goto(`${PATH}${query}`)
  await expect(page.getByTestId('release-navigation-shell-app')).toHaveAttribute('data-ready', 'true')
  // The header listens to the window scroll once the app has hydrated
  await page.waitForFunction(() => document.querySelector('#__nuxt')?.__vue_app__?.$nuxt?.isHydrating === false)
}

function header(page) {
  return page.getByTestId('release-shell-app-navigation')
}

function leftDrawer(page) {
  return page.getByTestId('release-shell-app-left-drawer')
}

function wrapper(page) {
  return page.getByTestId('release-shell-app-wrapper')
}

// Resolves a frame after the window's scroll event: the header has handled the
// scroll and rendered its classes, so a negative check that follows is not vacuous
async function scrollWindowTo(page, y) {
  await page.evaluate(top => new Promise(resolve => {
    if (Math.round(window.scrollY) === top) {
      resolve()

      return
    }
    window.addEventListener('scroll', () => requestAnimationFrame(() => resolve()), { once: true })
    window.scrollTo({ top, behavior: 'instant' })
  }), y)
  expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(y)
}

// Two frames after a key press: its handlers ran and their updates rendered
function nextFrames(page) {
  return page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}

function headerTop(page) {
  return header(page).evaluate(element => Math.round(element.getBoundingClientRect().top))
}

/**
 * The width a fixed full-width element gets: the root's box, which leaves out the scrollbar gutter the page reserves
 * (`scrollbar-gutter: stable`; 15px with classic scrollbars, 0 with overlay ones). `clientWidth` keeps it in
 */
function layoutWidth(page) {
  return page.evaluate(() => Math.round(document.documentElement.getBoundingClientRect().width))
}

function wrapperBox(page) {
  return wrapper(page).evaluate(element => {
    const { marginLeft, marginRight, marginTop, transform } = getComputedStyle(element)
    const { left, right } = element.getBoundingClientRect()

    return { marginLeft, marginRight, marginTop, transform, left: Math.round(left), right: Math.round(right) }
  })
}

function edges(locator) {
  return locator.evaluate(element => {
    const { left, right, width } = element.getBoundingClientRect()

    return { left: Math.round(left), right: Math.round(right), width: Math.round(width) }
  })
}

async function closeLeftDrawer(page) {
  await page.getByTestId('release-shell-app-menu-toggle').click()
  await expect(leftDrawer(page)).not.toHaveClass(/(?:^|\s)is-open(?:\s|$)/)
  await expect(leftDrawer(page)).toHaveCSS('visibility', 'hidden')
}

// The mini toggle sits in the bottom-left corner, under the dev tools launcher of
// the development server, so it is pressed from the keyboard
async function toggleMini(drawer) {
  const toggle = drawer.locator('.page-drawer-bottom').getByRole('button')
  await toggle.focus()
  await toggle.press('Enter')
}

async function dragResizer(page, deltaX) {
  const resizer = leftDrawer(page).locator('.drawer-resizer')
  const box = await resizer.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + deltaX, y, { steps: 5 })
  await page.mouse.up()
  await expect(leftDrawer(page)).not.toHaveClass(/(?:^|\s)is-resizing(?:\s|$)/)
}

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('the fixed header hides past its height on scroll down and returns after 80px up', async ({ page }) => {
    await open(page)
    // The drawers stay closed, so the check covers the header alone
    await closeLeftDrawer(page)
    const navigation = header(page)
    await expect(navigation).toHaveCSS('position', 'fixed')
    await expect(navigation).not.toHaveClass(/(?:^|\s)is-hidden(?:\s|$)/)
    expect(await headerTop(page)).toBe(0)

    // Scrolling down less than the header height keeps it
    await scrollWindowTo(page, 40)
    await expect(navigation).toHaveClass(/(?:^|\s)has-shadow(?:\s|$)/)
    await expect(navigation).not.toHaveClass(/(?:^|\s)is-hidden(?:\s|$)/)

    await scrollWindowTo(page, 400)
    await expect(navigation).toHaveClass(/(?:^|\s)is-hidden(?:\s|$)/)
    const height = await navigation.evaluate(element => element.offsetHeight)
    await expect.poll(() => headerTop(page)).toBe(-height)

    // 40px up is not enough to reveal it
    await scrollWindowTo(page, 360)
    await expect(navigation).toHaveClass(/(?:^|\s)is-hidden(?:\s|$)/)
    expect(await headerTop(page)).toBe(-height)

    // 100px up in total is
    await scrollWindowTo(page, 300)
    await expect(navigation).not.toHaveClass(/(?:^|\s)is-hidden(?:\s|$)/)
    await expect.poll(() => headerTop(page)).toBe(0)

    // Scrolling down again hides it at once
    await scrollWindowTo(page, 500)
    await expect(navigation).toHaveClass(/(?:^|\s)is-hidden(?:\s|$)/)
  })

  test('a no-hide header stays shown while the page scrolls', async ({ page }) => {
    await open(page, '?mode=opt-out')
    await closeLeftDrawer(page)
    const navigation = header(page)

    await scrollWindowTo(page, 400)
    // The scroll reached the header: it took its shadow
    await expect(navigation).toHaveClass(/(?:^|\s)has-shadow(?:\s|$)/)
    await expect(navigation).not.toHaveClass(/(?:^|\s)is-hidden(?:\s|$)/)
    expect(await headerTop(page)).toBe(0)
  })

  // The page's scrolling decides whether the header hides (route meta `isPageScrollable`, Navigation `noHide`),
  // not an open drawer: Navigation.vue still reads the layout store's `isDrawerOpen`, but the UI never sets it
  test('an open page drawer does not stop the header hiding while the page scrolls', async ({ page }) => {
    await open(page)
    await expect(leftDrawer(page)).toHaveClass(/(?:^|\s)is-open(?:\s|$)/)

    await scrollWindowTo(page, 400)
    await expect(header(page)).toHaveClass(/(?:^|\s)has-shadow(?:\s|$)/)
    await expect(header(page)).toHaveClass(/(?:^|\s)is-hidden(?:\s|$)/)
    await expect(leftDrawer(page)).toHaveClass(/(?:^|\s)is-open(?:\s|$)/)
  })

  test('the measured header height places the page and the drawers below it', async ({ page }) => {
    await open(page)
    const navigation = header(page)
    const navigationHeight = () => navigation.evaluate(element => element.offsetHeight)
    const layout = async () => {
      const box = await wrapperBox(page)
      const drawer = await leftDrawer(page).evaluate(element => ({
        navHeight: element.style.getPropertyValue('--navHeight'),
        filler: Math.round(element.querySelector('.page-drawer-filler').getBoundingClientRect().height),
      }))

      return { marginTop: box.marginTop, ...drawer }
    }

    // Two lines of navigation content are taller than the default
    const twoLines = await navigationHeight()
    expect(twoLines).toBeGreaterThan(DEFAULT_NAVIGATION_HEIGHT)
    await expect.poll(layout).toEqual({
      marginTop: `${twoLines}px`,
      navHeight: `${twoLines}px`,
      filler: Math.min(52, twoLines),
    })
    const pageTop = await wrapper(page).evaluate(element => Math.round(element.getBoundingClientRect().top))
    expect(pageTop).toBe(twoLines)

    await page.getByRole('button', { name: 'Add navigation line', exact: true }).click()
    await expect.poll(navigationHeight).toBeGreaterThan(twoLines)
    const threeLines = await navigationHeight()
    await expect.poll(layout).toEqual({
      marginTop: `${threeLines}px`,
      navHeight: `${threeLines}px`,
      filler: Math.min(52, threeLines),
    })
  })

  test('the page makes room for each open drawer by its margins and follows its width', async ({ page }) => {
    await open(page)
    const state = page.getByTestId('release-shell-app-state')
    const left = leftDrawer(page)
    const right = page.getByTestId('release-shell-app-right-drawer')
    const viewportWidth = await layoutWidth(page)

    // Open at 280px: the page starts where the drawer ends
    await expect.poll(() => wrapperBox(page)).toMatchObject({ marginLeft: '280px', marginRight: '0px', left: 280 })
    await expect.poll(async () => (await edges(left)).right).toBe(280)

    // Mini: the page follows the mini width; the toggle names its next action
    const miniToggle = left.locator('.page-drawer-bottom').getByRole('button')
    await expect(miniToggle).toHaveAccessibleName('Sbalit')
    await expect(miniToggle).toHaveAttribute('aria-expanded', 'true')
    await toggleMini(left)
    await expect(left).toHaveClass(/(?:^|\s)is-mini(?:\s|$)/)
    await expect(miniToggle).toHaveAccessibleName('Rozbalit')
    await expect(miniToggle).toHaveAttribute('aria-expanded', 'false')
    await expect.poll(() => wrapperBox(page)).toMatchObject({ marginLeft: '64px', left: 64 })
    await expect.poll(async () => (await edges(left)).right).toBe(64)
    await toggleMini(left)
    await expect.poll(() => wrapperBox(page)).toMatchObject({ marginLeft: '280px', left: 280 })

    // Dragging the inner edge right grows the drawer, and the page follows it
    await dragResizer(page, 40)
    await expect(state).toContainText('"leftWidth":320')
    await expect.poll(() => wrapperBox(page)).toMatchObject({ marginLeft: '320px', left: 320 })
    await expect.poll(async () => (await edges(left)).right).toBe(320)

    // Dragging it left shrinks the drawer down to its minimum
    await dragResizer(page, -200)
    await expect(state).toContainText('"leftWidth":200')
    await expect.poll(() => wrapperBox(page)).toMatchObject({ marginLeft: '200px', left: 200 })

    // The right drawer makes room on the other side
    await page.getByRole('button', { name: 'Toggle right drawer', exact: true }).click()
    await expect(right).toHaveClass(/(?:^|\s)is-open(?:\s|$)/)
    await expect.poll(() => wrapperBox(page)).toMatchObject({
      marginLeft: '200px',
      marginRight: '240px',
      right: viewportWidth - 240,
    })
    await expect.poll(async () => (await edges(right)).left).toBe(viewportWidth - 240)

    // Closing gives the space back
    await page.getByTestId('release-shell-app-menu-toggle').click()
    await expect.poll(() => wrapperBox(page)).toMatchObject({ marginLeft: '0px', marginRight: '240px', left: 0 })
    await page.getByRole('button', { name: 'Toggle right drawer', exact: true }).click()
    await expect.poll(() => wrapperBox(page)).toMatchObject({
      marginLeft: '0px',
      marginRight: '0px',
      transform: 'none',
      left: 0,
      right: viewportWidth,
    })
  })

  test('a move-content page slides beside the fixed drawers instead of narrowing', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Toggle move content', exact: true }).click()
    await expect(wrapper(page)).toHaveAttribute('data-move-content')

    await expect.poll(() => wrapperBox(page)).toMatchObject({
      marginLeft: '0px',
      transform: 'matrix(1, 0, 0, 1, 280, 0)',
      left: 280,
    })

    await page.getByRole('button', { name: 'Toggle right drawer', exact: true }).click()
    await expect.poll(() => wrapperBox(page)).toMatchObject({
      marginRight: '0px',
      transform: 'matrix(1, 0, 0, 1, 40, 0)',
    })

    await page.getByTestId('release-shell-app-menu-toggle').click()
    await expect.poll(() => wrapperBox(page)).toMatchObject({ transform: 'matrix(1, 0, 0, 1, -240, 0)' })
  })

  test('a closed page drawer leaves the tab order and the accessibility tree', async ({ page, browserName }) => {
    await open(page)
    const left = leftDrawer(page)
    const link = page.getByRole('link', { name: 'Left drawer link', exact: true })
    const addLine = page.getByRole('button', { name: 'Add navigation line', exact: true })
    const activeTestId = () => page.evaluate(() => document.activeElement?.dataset.testid ?? null)

    // Open: the drawer is a landmark, and the next tab stop after the header is in it
    const landmark = page.getByRole('complementary').filter({ hasText: 'Left drawer link' })
    await expect(link).toBeVisible()
    await expect(landmark).toHaveCount(1)
    await addLine.focus()
    await page.keyboard.press(tabKey(browserName))
    expect(await activeTestId()).toBe('release-shell-app-left-link')

    await closeLeftDrawer(page)
    await expect(link).toBeHidden()
    await expect(left.locator('.page-drawer-bottom').getByRole('button')).toBeHidden()
    await expect(landmark).toHaveCount(0)

    // Closed: Tab skips both closed drawers and reaches the page
    await addLine.focus()
    await page.keyboard.press(tabKey(browserName))
    expect(await activeTestId()).toBe('release-shell-app-first-control')

    await page.getByTestId('release-shell-app-menu-toggle').click()
    await expect(left).toHaveCSS('visibility', 'visible')
    await expect(link).toBeVisible()
    await expect(landmark).toHaveCount(1)
    await addLine.focus()
    await page.keyboard.press(tabKey(browserName))
    expect(await activeTestId()).toBe('release-shell-app-left-link')
    const bottomButton = left.locator('.page-drawer-bottom').getByRole('button')
    await bottomButton.focus()
    await expect(bottomButton).toBeFocused()
  })

  test('Escape does not close a drawer that sits beside the page', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Toggle move content', exact: true }).focus()
    await page.keyboard.press('Escape')
    await nextFrames(page)
    await expect(leftDrawer(page)).toHaveClass(/(?:^|\s)is-open(?:\s|$)/)
    await expect(page.getByTestId('release-shell-app-state')).toContainText('"leftOpen":true')
  })
})

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('below md the drawer covers the page, and Escape closes the menu above it first', async ({ page }) => {
    await open(page)
    const left = leftDrawer(page)
    const state = page.getByTestId('release-shell-app-state')
    const viewportWidth = await layoutWidth(page)

    // Full width over the page: the page keeps its place underneath
    await expect.poll(async () => (await edges(left)).width).toBe(viewportWidth)
    await expect.poll(() => wrapperBox(page)).toMatchObject({ marginLeft: '0px', left: 0 })
    await expect(left.locator('.drawer-resizer')).toBeHidden()
    // Measured after hydration (a desktop user agent renders it without the attribute)
    await expect(wrapper(page)).toHaveAttribute('data-mobile')

    await page.keyboard.press('Escape')
    await expect(state).toContainText('"leftOpen":false')
    await expect(left).toHaveCSS('visibility', 'hidden')

    await page.getByTestId('release-shell-app-menu-toggle').click()
    await expect(left).toHaveClass(/(?:^|\s)is-open(?:\s|$)/)
    await page.getByTestId('release-shell-app-drawer-menu-trigger').click()
    const menuContent = page.getByTestId('release-shell-app-drawer-menu-content')
    await expect(menuContent).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(menuContent).toHaveCount(0)
    await nextFrames(page)
    await expect(state).toContainText('"leftOpen":true')
    await expect(left).toHaveClass(/(?:^|\s)is-open(?:\s|$)/)

    await page.keyboard.press('Escape')
    await expect(state).toContainText('"leftOpen":false')
  })
})

test('the server renders the shell with the default header height and the overlay media rules', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, {
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 1280, height: 800 },
  })
  try {
    const page = await context.newPage()
    await page.goto(PATH)
    await expect(page.getByTestId('release-navigation-shell-app')).toHaveAttribute('data-ready', 'false')
    await expect(header(page)).toHaveCSS('position', 'fixed')
    await expect(leftDrawer(page)).toHaveClass(/(?:^|\s)is-open(?:\s|$)/)
    await expect(page.getByTestId('release-shell-app-right-drawer')).toHaveCSS('visibility', 'hidden')

    // Unmeasured, the page starts below the default header height
    const box = await wrapperBox(page)
    expect(box).toMatchObject({ marginTop: `${DEFAULT_NAVIGATION_HEIGHT}px`, marginLeft: '280px', left: 280 })

    // The overlay rules are instance props, so they come with the server head
    const styles = await page.locator('head style').allTextContents()
    const leftRules = styles.find(text => text.includes('.page-drawer--left.is-open'))
    expect(leftRules).toContain(OVERLAY_MEDIA)
    expect(leftRules).toContain('.page-drawer--left:not(.is-mini)')
    expect(styles.find(text => text.includes('.page-drawer--right.is-open'))).toContain(OVERLAY_MEDIA)
  } finally {
    await context.close()
  }

  // Server-rendered below md, the drawer already covers the page without JavaScript
  const mobile = await createObservedContext(browser, {
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  })
  try {
    const page = await mobile.newPage()
    await page.goto(PATH)
    const viewportWidth = await layoutWidth(page)
    expect((await edges(leftDrawer(page))).width).toBe(viewportWidth)
    expect(await wrapperBox(page)).toMatchObject({ marginLeft: '0px', left: 0 })
  } finally {
    await mobile.close()
  }
})
