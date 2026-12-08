import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-choice-collapse'

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('choice-collapse')).toHaveAttribute('data-ready', 'true')
}

function parts(page, testId) {
  const root = page.getByTestId(testId)
  const content = root.locator('.collapse__content')

  return {
    root,
    content,
    header: root.locator('.collapse__header'),
    height: () => content.evaluate(el => Math.round(el.getBoundingClientRect().height * 10) / 10),
    border: () => content.evaluate(el => {
      const style = getComputedStyle(el)

      return Number.parseFloat(style.borderTopWidth) + Number.parseFloat(style.borderBottomWidth)
    }),
  }
}

/** Samples the panel height every frame for 600 ms from the next header click */
async function sampleOpening({ header, content }) {
  await header.evaluate((headerEl, el) => {
    const samples = []
    window.__collapseSamples = samples
    headerEl.addEventListener('click', () => {
      const start = performance.now()
      const tick = () => {
        samples.push(el.getBoundingClientRect().height)
        if (performance.now() - start < 600) {
          requestAnimationFrame(tick)
        } else {
          window.__collapseSamplesDone = true
        }
      }
      requestAnimationFrame(tick)
    }, { capture: true, once: true })
  }, await content.elementHandle())
  await header.click()
  await header.page().waitForFunction(() => window.__collapseSamplesDone === true)

  return header.page().evaluate(() => {
    window.__collapseSamplesDone = false

    return window.__collapseSamples
  })
}

test('a default Collapse animates its height open instead of jumping after the fade', async ({ page }) => {
  await open(page)
  const collapse = parts(page, 'choice-collapse-default')
  const { root, content, height, border } = collapse

  const samples = await sampleOpening(collapse)
  await expect(root).toHaveAttribute('data-state', 'open')
  // (a closed panel is `hidden="until-found"` and drops its border)
  const full = 80 + await border()

  // The height rises through intermediate values, not 0 -> full in one step
  const intermediate = samples.filter(value => value > 2 && value < full - 2)
  expect(intermediate.length, `samples: ${samples.join(', ')}`).toBeGreaterThan(2)
  await expect.poll(height).toBe(full)
  await expect(content).not.toHaveAttribute('data-transitioning')
  expect(await content.evaluate(el => el.style.height)).toBe('')
})

test('a noTransition Collapse opens at its content height and follows later growth', async ({ page }) => {
  await open(page)
  const { root, content, header, height, border } = parts(page, 'choice-collapse-instant')

  await header.click()
  await expect(root).toHaveAttribute('data-state', 'open')
  const frame = await border()
  await expect(page.getByTestId('choice-collapse-instant-content')).toBeVisible()
  await expect.poll(height).toBe(60 + frame)
  await expect(content).not.toHaveAttribute('data-transitioning')

  await page.getByRole('button', { name: 'Grow instant collapse content', exact: true }).click()
  await expect.poll(height).toBe(150 + frame)

  await header.click()
  await expect(content).not.toBeVisible()
  await header.click()
  await expect.poll(height).toBe(150 + frame)
})

test('contentHeight holds after the open transition and when the Collapse starts open', async ({ page }) => {
  await open(page)
  // contentHeight sizes the content box; the panel adds its own border
  const fixedOpen = parts(page, 'choice-collapse-fixed-open')
  const full = 120 + await fixedOpen.border()
  await expect.poll(fixedOpen.height).toBe(full)

  const fixed = parts(page, 'choice-collapse-fixed')
  await fixed.header.click()
  await expect(fixed.root).toHaveAttribute('data-state', 'open')
  await expect(fixed.content).not.toHaveAttribute('data-transitioning')
  await expect.poll(fixed.height).toBe(full)
  // Still pinned once every transition has ended and its callbacks have run
  await expect.poll(() => fixed.content.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0)
  expect(await fixed.content.evaluate(el => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(Math.round(el.getBoundingClientRect().height * 10) / 10)))
  }))).toBe(full)

  await fixed.header.click()
  await expect(fixed.content).not.toBeVisible()
  await fixed.header.click()
  await expect(fixed.content).not.toHaveAttribute('data-transitioning')
  await expect.poll(fixed.height).toBe(full)
})

for (const testId of ['choice-collapse-overflow', 'choice-collapse-overflow-auto']) {
  test(`contentHeight caps the panel when the content is taller (${testId})`, async ({ page }) => {
    await open(page)
    const collapse = parts(page, testId)

    const samples = await sampleOpening(collapse)
    const full = 40 + await collapse.border()
    expect(Math.max(...samples), `samples: ${samples.join(', ')}`).toBeLessThanOrEqual(full + 0.5)
    await expect.poll(collapse.height).toBe(full)
    await expect(collapse.content.locator('.collapse__content-inner')).toHaveCSS('height', '40px')
    // The overflowing content scrolls inside the panel
    expect(await collapse.content.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
  })
}

test('the built-in Collapse header is a keyboard button that owns aria-expanded', async ({ page }) => {
  await open(page)
  const { root, content, header } = parts(page, 'choice-collapse-default')
  const output = page.getByTestId('choice-collapse-default-open')

  await expect(header).toHaveAttribute('role', 'button')
  await expect(header).toHaveAttribute('tabindex', '0')
  await expect(header).toHaveAttribute('aria-expanded', 'false')
  await expect(root).not.toHaveAttribute('aria-expanded', /.*/)
  const contentId = await content.getAttribute('id')
  expect(contentId).toBeTruthy()
  await expect(header).toHaveAttribute('aria-controls', contentId)

  // Reachable with Tab from the previous control
  await page.getByRole('button', { name: 'Grow instant collapse content', exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(header).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(output).toHaveText('true')
  await expect(header).toHaveAttribute('aria-expanded', 'true')
  await expect(content).toBeVisible()

  const scroll = await page.evaluate(() => window.scrollY)
  await page.keyboard.press('Space')
  await expect(output).toHaveText('false')
  await expect(header).toHaveAttribute('aria-expanded', 'false')
  await expect(content).not.toBeVisible()
  // Chromium animates keyboard scrolling, so read scrollY only after it would have moved
  expect(await page.evaluate(() => new Promise(resolve => {
    let frames = 30
    const tick = () => --frames > 0 ? requestAnimationFrame(tick) : resolve(window.scrollY)
    requestAnimationFrame(tick)
  }))).toBe(scroll)
})

test('a CollapseHeader in the header slot toggles by keyboard but leaves keys of its own controls alone', async ({ page }) => {
  await open(page)
  const { content, header } = parts(page, 'choice-collapse-slotted')
  const state = page.getByTestId('choice-collapse-slotted-state')

  await expect(header).toHaveAttribute('role', 'button')
  await expect(header).toHaveAttribute('aria-expanded', 'false')
  await header.focus()
  await page.keyboard.press('Enter')
  await expect(state).toHaveText('true:0')
  await expect(header).toHaveAttribute('aria-expanded', 'true')
  await expect(content).toBeVisible()

  const action = page.getByRole('button', { name: 'Header action', exact: true })
  await action.focus()
  await page.keyboard.press('Space')
  await expect(state).toHaveText('true:1')
  await page.keyboard.press('Enter')
  await expect(state).toHaveText('true:2')
  await expect(header).toHaveAttribute('aria-expanded', 'true')

  await header.focus()
  await page.keyboard.press('Space')
  await expect(state).toHaveText('false:2')
})

test('Collapse server HTML applies contentHeight and header button semantics', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(PAGE)
    const fixedOpen = page.getByTestId('choice-collapse-fixed-open')
    await expect(fixedOpen.locator('.collapse__content')).toBeVisible()
    await expect(fixedOpen.locator('.collapse__content-inner')).toHaveCSS('height', '120px')
    await expect(fixedOpen.locator('.collapse__header')).toHaveAttribute('aria-expanded', 'true')
    await expect(fixedOpen.locator('.collapse__header'))
      .toHaveAttribute('aria-controls', await fixedOpen.locator('.collapse__content').getAttribute('id'))
    await expect(page.getByTestId('choice-collapse-default').locator('.collapse__header'))
      .toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('link', { name: 'Collapse · výška a klávesnice', exact: true }))
      .toHaveAttribute('href', PAGE)
  } finally {
    await context.close()
  }
})

test('an async beforeShowFnc opens the Collapse when it resolves and keeps it closed when it returns false', async ({ page }) => {
  await open(page)
  const root = page.getByTestId('choice-collapse-guarded')
  const header = root.locator('.collapse__header')
  const content = page.getByTestId('choice-collapse-guarded-content')
  const state = page.getByTestId('choice-collapse-guarded-state')

  // Pending: nothing opens until the guard settles
  await header.click()
  await expect(state).toHaveText('false:0:true')
  await expect(root).toHaveAttribute('data-state', 'closed')
  await expect(content).not.toBeVisible()

  await page.getByRole('button', { name: 'Allow guarded opening', exact: true }).click()
  await expect(state).toHaveText('true:1:false')
  await expect(root).toHaveAttribute('data-state', 'open')
  await expect(header).toHaveAttribute('aria-expanded', 'true')
  await expect(content).toBeVisible()

  // Closing does not ask the guard
  await header.click()
  await expect(state).toHaveText('false:2:false')
  await expect(content).not.toBeVisible()

  await header.click()
  await expect(state).toHaveText('false:2:true')
  await page.getByRole('button', { name: 'Refuse guarded opening', exact: true }).click()
  await expect(state).toHaveText('false:2:false')
  await expect(root).toHaveAttribute('data-state', 'closed')
  await expect(header).toHaveAttribute('aria-expanded', 'false')
  await expect(content).not.toBeVisible()

  // A refused opening does not block the next one
  await header.click()
  await page.getByRole('button', { name: 'Allow guarded opening', exact: true }).click()
  await expect(state).toHaveText('true:3:false')
  await expect(content).toBeVisible()
})
