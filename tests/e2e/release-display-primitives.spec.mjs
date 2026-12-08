import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-display-primitives'

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('release-display-banner')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('release-display-primitives')).toHaveAttribute('data-ready', 'true')
}

async function expectBox(locator, { width, height }) {
  await expect.poll(async () => {
    const box = await locator.boundingBox()

    return box && [Math.round(box.width), Math.round(box.height)]
  }).toEqual([width, height])
}

/** Records the leave classes and transitions a banner goes through until it is detached. */
async function watchLeave(banner) {
  await banner.evaluate(element => {
    const record = { leaveWhileAttached: false, transitions: [] }
    window.__releaseBannerLeave = record
    new MutationObserver(() => {
      if (element.isConnected && element.classList.contains('v-leave-active')) {
        record.leaveWhileAttached = true
      }
    }).observe(element, { attributes: true, attributeFilter: ['class'] })
    element.addEventListener('transitionrun', event => record.transitions.push(event.propertyName))
  })
}

// ---------------------------------------------------------------------------
// Banner
// ---------------------------------------------------------------------------

test.describe('Banner', () => {
  test('default Transition leaves before removal and emits dismiss once on after-leave', async ({ page }) => {
    await open(page)
    const first = page.getByTestId('release-banner-first')
    const second = page.getByTestId('release-banner-second')
    const dismissed = page.getByTestId('release-banner-dismissed')

    // Nothing is dismissed on mount or hydration
    await expect(first).toContainText('Banner first')
    await expect(second).toContainText('Banner second')
    await expect(dismissed).toHaveText('')

    await watchLeave(first)
    await first.click()
    await expect(first).toHaveCount(0)
    await expect(dismissed).toHaveText('first')
    // FormErrors drops the error in the dismiss handler: the leave has finished by then
    await expect(page.getByTestId('release-banner-attached-on-dismiss')).toHaveText('')
    const leave = await page.evaluate(() => window.__releaseBannerLeave)
    expect(leave.leaveWhileAttached).toBe(true)
    expect(leave.transitions).toContain('opacity')

    // The sibling banner is untouched
    await expect(second).toContainText('Banner second')

    // A restored list renders fresh banners without emitting dismiss
    await page.getByRole('button', { name: 'Restore banners', exact: true }).click()
    await expect(first).toContainText('Banner first')
    await expect(dismissed).toHaveText('first')
    await second.click()
    await expect(second).toHaveCount(0)
    await expect(dismissed).toHaveText('first,second')
    await expect(first).toContainText('Banner first')
  })

  test('no-transition banner is removed at once and emits dismiss exactly once per dismissal', async ({ page }) => {
    await open(page)
    const instant = page.getByTestId('release-banner-instant')
    const dismissals = page.getByTestId('release-banner-instant-dismissals')
    await expect(dismissals).toHaveText('0')

    for (const expected of ['1', '2']) {
      await expect(instant).toContainText('Instant banner')
      await expect(instant).not.toHaveClass(/(?:^|\s)v-enter/)
      await watchLeave(instant)
      await instant.click()
      await expect(instant).toHaveCount(0)
      await expect(dismissals).toHaveText(expected)
      // `no-transition` skips the leave classes and the opacity/transform leave transition
      // (hover colour transitions may still start before the click removes the banner)
      const leave = await page.evaluate(() => window.__releaseBannerLeave)
      expect(leave.leaveWhileAttached).toBe(false)
      expect(leave.transitions.filter(property => ['opacity', 'transform'].includes(property))).toEqual([])
      await page.getByRole('button', { name: 'Show instant banner', exact: true }).click()
    }

    await expect(instant).toContainText('Instant banner')
    await expect(dismissals).toHaveText('2')
  })

  test('banners render in server HTML without dismissals', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(PAGE)
      await expect(page.getByTestId('release-banner-first')).toContainText('Banner first')
      await expect(page.getByTestId('release-banner-second')).toContainText('Banner second')
      await expect(page.getByTestId('release-banner-instant')).toContainText('Instant banner')
      await expect(page.getByTestId('release-banner-dismissed')).toHaveText('')
      await expect(page.getByTestId('release-banner-instant-dismissals')).toHaveText('0')
    } finally {
      await context.close()
    }
  })
})

// ---------------------------------------------------------------------------
// Loader
// ---------------------------------------------------------------------------

async function expectAttrsLoader(page, variant) {
  const loader = page.getByTestId('release-loader-attrs')
  const reference = await page.getByTestId('release-loader-color-reference')
    .evaluate(element => getComputedStyle(element).fill)
  const defaultFill = await page.getByTestId('release-loader-default').locator('path').last().evaluate(element => getComputedStyle(element).fill)
  expect(reference).not.toBe(defaultFill)

  if (variant === 'inline') {
    // LoaderInline `sm`: h-10 w-20, three dots in the forwarded colour
    await expectBox(loader, { width: 80, height: 40 })
    await expect(loader.locator('circle')).toHaveCount(3)
    await expect(loader.locator('path')).toHaveCount(0)
    const fills = await loader.locator('circle').evaluateAll(circles => circles.map(circle => getComputedStyle(circle).fill))
    expect(fills).toEqual([reference, reference, reference])
  } else {
    // LoaderBlock `sm`: h-10 w-10, the coloured arc uses the forwarded colour
    await expectBox(loader, { width: 40, height: 40 })
    await expect(loader.locator('circle')).toHaveCount(0)
    await expect(loader.locator('path')).toHaveCount(3)
    expect(await loader.locator('path').last().evaluate(element => getComputedStyle(element).fill)).toBe(reference)
  }
}

test.describe('Loader', () => {
  test('size and colour reach the chosen variant through $attrs and survive variant switch and remount', async ({ page }) => {
    await open(page)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('16px')
    await expectAttrsLoader(page, 'inline')
    // Default Loader: block variant, `md` = h-12 w-12
    await expectBox(page.getByTestId('release-loader-default'), { width: 48, height: 48 })
    // Numeric LoaderInline size keeps the spacing scale: 13 * 0.25rem
    await expectBox(page.getByTestId('release-loader-numeric'), { width: 52, height: 52 })

    await page.getByLabel('Attrs loader variant', { exact: true }).selectOption('block')
    await expectAttrsLoader(page, 'block')
    await page.getByRole('button', { name: 'Toggle primitives owner', exact: true }).click()
    await expect(page.getByTestId('release-display-primitives-owner')).toHaveCount(0)
    await page.getByRole('button', { name: 'Toggle primitives owner', exact: true }).click()
    await expectAttrsLoader(page, 'block')
    await expectBox(page.getByTestId('release-loader-numeric'), { width: 52, height: 52 })
    await page.getByLabel('Attrs loader variant', { exact: true }).selectOption('inline')
    await expectAttrsLoader(page, 'inline')
  })

  test('loaders keep their size and colour in server HTML', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(PAGE)
      await expectAttrsLoader(page, 'inline')
      await expectBox(page.getByTestId('release-loader-default'), { width: 48, height: 48 })
      await expectBox(page.getByTestId('release-loader-numeric'), { width: 52, height: 52 })
    } finally {
      await context.close()
    }
  })

  for (const javaScriptEnabled of [false, true]) {
    test(`Btn loading renders a sized Loader inside the button (javaScript=${javaScriptEnabled})`, async ({ browser, baseURL }) => {
      const context = await createObservedContext(browser, { baseURL, javaScriptEnabled })
      try {
        const page = await context.newPage()
        await page.goto('/cs-CZ/vapor-button?loading=true')
        if (javaScriptEnabled) {
          await expect(page.getByTestId('button-example')).toHaveAttribute('data-ready', 'true')
        }

        const button = page.getByTestId('subject')
        const loader = button.locator('.btn-loading svg')
        await expect(loader).toBeVisible()
        // Btn `md` passes `h-5.5 w-5.5` to the block Loader
        await expectBox(loader, { width: 22, height: 22 })
        await expect(loader.locator('path')).toHaveCount(3)
        const [buttonBox, loaderBox] = [await button.boundingBox(), await loader.boundingBox()]
        expect(loaderBox.x).toBeGreaterThanOrEqual(buttonBox.x)
        expect(loaderBox.y).toBeGreaterThanOrEqual(buttonBox.y)
        expect(loaderBox.x + loaderBox.width).toBeLessThanOrEqual(buttonBox.x + buttonBox.width)
        expect(loaderBox.y + loaderBox.height).toBeLessThanOrEqual(buttonBox.y + buttonBox.height)
      } finally {
        await context.close()
      }
    })
  }
})

// ---------------------------------------------------------------------------
// Separator, Skeleton, Heading, Marquee
// ---------------------------------------------------------------------------

function computed(locator, pseudo, properties) {
  return locator.evaluate((element, { pseudo, properties }) => {
    const style = getComputedStyle(element, pseudo)

    return Object.fromEntries(properties.map(property => [property, style.getPropertyValue(property)]))
  }, { pseudo, properties })
}

async function expectHorizontalSeparator(page) {
  const separator = page.getByTestId('release-separator')
  await expect(separator).toHaveAttribute('data-orientation', 'horizontal')
  await expect(separator).toHaveAttribute('role', 'separator')
  // Host is 320 px wide; inset removes 0.5rem on each side
  await expectBox(separator, { width: 304, height: 62 })
  expect(await computed(separator, null, [
    'border-bottom-width',
    'border-right-width',
    'margin-left',
    'margin-bottom',
    'padding-bottom',
  ])).toEqual({
    'border-bottom-width': '1px',
    'border-right-width': '0px',
    'margin-left': '8px',
    'margin-bottom': '2px',
    'padding-bottom': '2px',
  })
}

async function expectSkeleton(page, variant) {
  const skeleton = page.getByTestId('release-skeleton')
  await expect(skeleton).toHaveAttribute('data-variant', variant)
  // Scoped keyframes are hashed, so match the name prefix
  const keyframes = { wave: /^skeleton-wave-/, blink: /^skeleton-fade-/, pulse: /^skeleton-pulse-/ }[variant]
  const animated = await computed(skeleton, variant === 'pulse' ? null : '::after', ['animation-name', 'animation-duration'])
  expect(animated['animation-name']).toMatch(keyframes)
  expect(animated['animation-duration']).toBe('1.2s')
  const box = await skeleton.boundingBox()
  expect(box.height).toBeGreaterThan(0)
}

async function expectHeadings(page) {
  const highlighted = page.getByTestId('release-heading-highlighted')
  await expect(highlighted).toHaveText('Highlighted heading')
  expect(await computed(highlighted, '::before', ['content', 'height', 'position'])).toEqual({
    content: '""',
    height: '4px',
    position: 'absolute',
  })
  // `filled` drops the highlight bar even when highlighted and widens the padding. The prop docs
  // promise a `bg-ca` background with a left highlight instead; that is not implemented.
  const filled = page.getByTestId('release-heading-filled')
  expect(await computed(filled, '::before', ['content'])).toEqual({ content: 'none' })
  expect(await computed(filled, null, ['padding-left'])).toEqual({ 'padding-left': '16px' })
}

async function expectMarquee(page, direction) {
  const tracks = page.getByTestId('release-marquee').locator(':scope > div')
  await expect(tracks).toHaveCount(2)
  const styles = await tracks.evaluateAll(elements => elements.map(element => {
    const style = getComputedStyle(element)

    return [style.animationName.replace(/-\w+$/, ''), style.animationDirection, style.animationDuration]
  }))
  expect(styles).toEqual([['marquee', direction, '9s'], ['marquee', direction, '9s']])
}

test.describe('Separator, Skeleton, Heading and Marquee', () => {
  test('apply their computed styles, react to prop changes and survive remount', async ({ page }) => {
    await open(page)
    await expectHorizontalSeparator(page)
    await expectSkeleton(page, 'wave')
    await expectHeadings(page)
    // The inline style must override the stylesheet's horizontal `reverse`
    await expectMarquee(page, 'normal')

    const tracks = page.getByTestId('release-marquee').locator(':scope > div')
    await page.mouse.move(0, 0)
    await expect.poll(() => tracks.first().evaluate(element => getComputedStyle(element).animationPlayState)).toBe('running')
    await page.getByTestId('release-marquee').hover()
    await expect.poll(() => tracks.evaluateAll(elements => elements.map(element => getComputedStyle(element).animationPlayState)))
      .toEqual(['paused', 'paused'])
    await page.mouse.move(0, 0)
    await expect.poll(() => tracks.evaluateAll(elements => elements.map(element => getComputedStyle(element).animationPlayState)))
      .toEqual(['running', 'running'])

    await page.getByRole('button', { name: 'Toggle separator orientation', exact: true }).click()
    const separator = page.getByTestId('release-separator')
    await expect(separator).toHaveAttribute('data-orientation', 'vertical')
    await expect(separator).toHaveAttribute('aria-orientation', 'vertical')
    // Host is 64 px high; inset removes 0.25rem at the top and bottom, spaced adds 2 px right padding
    await expectBox(separator, { width: 3, height: 56 })
    expect(await computed(separator, null, ['border-right-width', 'border-bottom-width', 'margin-top'])).toEqual({
      'border-right-width': '1px',
      'border-bottom-width': '0px',
      'margin-top': '4px',
    })

    for (const variant of ['blink', 'pulse']) {
      await page.getByLabel('Release skeleton variant', { exact: true }).selectOption(variant)
      await expectSkeleton(page, variant)
    }

    await page.getByRole('button', { name: 'Toggle marquee direction', exact: true }).click()
    await expectMarquee(page, 'reverse')

    await page.getByRole('button', { name: 'Toggle primitives owner', exact: true }).click()
    await expect(page.getByTestId('release-display-primitives-owner')).toHaveCount(0)
    await page.getByRole('button', { name: 'Toggle primitives owner', exact: true }).click()
    await expect(separator).toHaveAttribute('data-orientation', 'vertical')
    await expectBox(separator, { width: 3, height: 56 })
    await expectSkeleton(page, 'pulse')
    await expectHeadings(page)
    await expectMarquee(page, 'reverse')
  })

  test('render their computed styles in server HTML', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(PAGE)
      await expectHorizontalSeparator(page)
      await expectSkeleton(page, 'wave')
      await expectHeadings(page)
      await expectMarquee(page, 'normal')
    } finally {
      await context.close()
    }
  })
})
