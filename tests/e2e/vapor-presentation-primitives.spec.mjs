import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { expectTextContrast } from './text-contrast.mjs'
import { expectCircleFixtureLayout } from './presentation-geometry.mjs'

assertRendererDiagnostics(test)

function fillRatio(progress) {
  return progress.locator('[data-slot="bar"]').evaluate(fill => {
    return fill.getBoundingClientRect().width / fill.parentElement.getBoundingClientRect().width
  })
}

// The ProgressBar fill and the CircleProgress stroke follow the progress value
async function expectProgress(page, value) {
  const progress = page.getByTestId('presentation-progress')
  const circle = page.getByTestId('presentation-circle')
  await expect(progress).toContainText(`Loaded ${value}%`)
  await expect.poll(() => fillRatio(progress)).toBeCloseTo(value / 100, 2)
  await expect(circle).toContainText(`${value}%`)
  await expect(circle.locator('.circle-progress__circle')).toHaveAttribute('stroke-dasharray', `${value}, 100`)
}

// The home crumb from the UI config, then the given crumbs, each pair split by a chevron hidden from assistive tech
async function expectBreadcrumbTrail(page) {
  const trail = page.getByTestId('presentation-breadcrumbs').getByRole('navigation')
  const items = trail.getByRole('listitem')
  const links = trail.locator('[data-slot="link"]')
  await expect(items).toHaveCount(3)
  await expect(links.nth(0)).toHaveAttribute('href', '/')
  await expect(links.nth(0).locator('[data-icon="lucide:home"]')).toHaveCount(1)
  const separators = trail.locator('[data-slot="separator"]')
  await expect(separators).toHaveCount(2)
  for (const separator of [0, 1]) {
    await expect(separators.nth(separator)).toHaveClass(/(?:^|\s)i-flowbite:chevron-right-outline(?:\s|$)/)
    await expect(separators.nth(separator)).toHaveAttribute('aria-hidden', 'true')
  }
  await expect(links.nth(1)).toHaveAccessibleName('Library')
  await expect(links.nth(2)).toHaveAccessibleName('Current page')
  await expect(trail.locator('[aria-current="page"]')).toHaveCount(1)
  await expect(links.nth(2)).toHaveAttribute('aria-current', 'page')
}

test('ProgressBar default label remains readable over both filled and empty surfaces', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-presentation-primitives')
  await expect(page.getByTestId('presentation-primitives-example')).toHaveAttribute('data-ready', 'true')
  const progress = page.getByTestId('presentation-progress')
  for (const expected of ['Loaded 25%', 'Loaded 70%']) {
    await expect(progress).toContainText(expected)
    await expectTextContrast(progress, {
      foreground: '[data-slot="label"]',
      backgrounds: ['[data-slot="track"]', '[data-slot="tint"]'],
    })
    if (expected === 'Loaded 25%') {
      await page.getByRole('button', { name: 'Change progress', exact: true }).click()
    }
  }
})

test('mobile breadcrumbs expose the current item without covering append content', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/cs-CZ/vapor-presentation-primitives')
  await expect(page.getByTestId('presentation-primitives-example')).toHaveAttribute('data-ready', 'true')
  const breadcrumbs = page.getByTestId('presentation-breadcrumbs')
  const current = breadcrumbs.getByRole('button', { name: 'Current page', exact: true })
  await current.focus()
  await current.scrollIntoViewIfNeeded()
  const bounds = await current.boundingBox()
  const appendBounds = await page.getByTestId('breadcrumbs-append').boundingBox()
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(appendBounds.x)
  await expect(current).toHaveAttribute('aria-current', 'page')
  await expect(current).not.toHaveClass(/(?:^|\s)is-dimmed(?:\s|$)/)
})

test('presentation primitives update, switch variants and remount without renderer errors', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-presentation-primitives')
  const example = page.getByTestId('presentation-primitives-example')
  await expect(example).toHaveAttribute('data-ready', 'true')

  await expect(page.getByTestId('presentation-navigation')).toHaveClass(/(?:^|\s)is-sticky(?:\s|$)/)
  await expect(page.getByTestId('navigation-content')).toHaveText('Navigation content')
  await expect(page.getByTestId('presentation-main-bar')).toContainText('Presentation main bar')
  await expect(page.getByTestId('presentation-main-bar')).toContainText('Main bar subtitle')
  await expect(page.getByTestId('main-bar-left')).toHaveText('Left')
  await expect(page.getByTestId('main-bar-title-append')).toHaveText('Append')
  await expect(page.getByTestId('main-bar-right')).toHaveText('Right')
  await expect(page.getByTestId('main-bar-inner')).toHaveText('Inner')
  await expect(page.getByTestId('presentation-breadcrumbs').getByRole('link', { name: 'Library', exact: true }))
    .toHaveAttribute('href', '/')
  await expect(page.getByTestId('presentation-breadcrumbs')).toContainText('Current page')
  await expectBreadcrumbTrail(page)
  await expect(page.getByTestId('breadcrumbs-append')).toHaveText('Append')
  await expect(page.getByTestId('breadcrumbs-right')).toHaveText('Right')
  await expect(page.getByTestId('presentation-banner')).toContainText('Banner content')
  await expect(page.getByTestId('presentation-banner').locator('[data-slot="badge"]')).toHaveText('1')
  await expect(page.getByTestId('presentation-section')).toContainText('Presentation section')
  await expect(page.getByTestId('presentation-section')).toContainText('Section subtitle')
  await expect(page.getByTestId('section-content')).toHaveText('Section content')
  await expect(page.getByTestId('presentation-section').locator('h6[data-slot="heading"]')).toHaveText('Presentation section')
  await page.getByRole('button', { name: 'Toggle section heading tag', exact: true }).click()
  await expect(page.getByTestId('presentation-section').locator('h2[data-slot="title"]')).toHaveText('Presentation section')
  await expect(page.getByTestId('presentation-section').locator('[data-slot="skeleton"]')).toHaveCount(0)
  // A fieldset Section names its group of fields with the title in its legend
  await expect(page.getByRole('group', { name: 'Fieldset section', exact: true })).toBeVisible()
  await expect(page.getByTestId('presentation-fieldset').locator('legend[data-slot="legend"]')).toHaveText('Fieldset section')
  await expect(page.getByTestId('presentation-page-title')).toContainText('BeforePresentation titleAfter')
  await expect(page.getByTestId('page-title-below')).toHaveText('Below')
  await expect(page.getByTestId('presentation-collapse')).toHaveAttribute('data-state', 'closed')
  await expect(page.getByTestId('collapse-content')).not.toBeVisible()
  await page.getByTestId('presentation-collapse').locator('.collapse__header').click()
  await expect(page.getByTestId('presentation-collapse')).toHaveAttribute('data-state', 'open')
  await expect(page.getByTestId('collapse-content')).toBeVisible()
  await expect(page.getByTestId('presentation-heading')).toHaveText('Presentation primitives')
  await expect(page.getByTestId('presentation-heading')).toHaveCSS('min-height', '32px')
  await expect(page.getByTestId('formatted-field')).toContainText('field-value')
  await expect(page.getByTestId('formatted-append')).toHaveText('append')
  await expect(page.getByTestId('formatted-current')).toHaveText('formatted:current')
  await expect(page.getByTestId('formatted-previous')).toHaveText('formatted:previous')
  await expect(page.getByTestId('formatter-empty-case')).toHaveText(['Empty', 'Empty', 'Empty', 'Empty', '0', 'false'])
  await expect(page.getByTestId('formatter-empty-previous')).toHaveText('CurrentEmpty')
  await expect(page.getByTestId('formatter-custom-empty')).toHaveText('Empty')
  await expect(page.getByTestId('presentation-separator')).toHaveAttribute('data-orientation', 'horizontal')
  await expect(page.getByTestId('presentation-skeleton')).toHaveAttribute('data-variant', 'wave')
  // Variants are told apart by their shapes and sizes by the rendered box, not by classes or ids
  const loaderSize = testId => page.getByTestId(testId).evaluate(svg => {
    const { width, height } = svg.getBoundingClientRect()

    return [Math.round(width), Math.round(height)]
  })
  await expect(page.getByTestId('presentation-loader').locator('path')).toHaveCount(3)
  expect(await loaderSize('presentation-loader')).toEqual([48, 48])
  expect(await loaderSize('presentation-loader-block')).toEqual([24, 24])
  await expect(page.getByTestId('presentation-loader-inline').locator('circle')).toHaveCount(3)
  expect(await loaderSize('presentation-loader-inline')).toEqual([24, 24])
  await expect(page.getByTestId('presentation-progress')).toContainText('Loaded 25%')
  await page.getByRole('button', { name: 'Toggle progress label', exact: true }).click()
  await expect(page.getByTestId('presentation-progress').locator('[data-slot="label"]')).toHaveCount(0)
  await expect(page.getByTestId('presentation-progress')).toHaveText('')
  await page.getByRole('button', { name: 'Toggle progress label', exact: true }).click()
  await expectProgress(page, 25)
  await expect(page.getByTestId('circle-slot')).toHaveText('slot')
  await expectCircleFixtureLayout(page.getByTestId('presentation-circle'))

  await page.getByRole('button', { name: 'Increment banner', exact: true }).click()
  await expect(page.getByTestId('presentation-banner').locator('[data-slot="badge"]')).toHaveText('2')
  await page.getByTestId('presentation-banner').click()
  await expect(page.getByTestId('presentation-banner')).toHaveCount(0)
  await page.getByRole('button', { name: 'Show banner', exact: true }).click()
  await expect(page.getByTestId('presentation-banner')).toContainText('Banner content')
  await page.getByRole('button', { name: 'Toggle section loading', exact: true }).click()
  await expect(page.getByTestId('presentation-section').locator('[data-slot="skeleton"]')).toBeVisible()
  const changeProgress = page.getByRole('button', { name: 'Change progress', exact: true })
  await changeProgress.click()
  await expectProgress(page, 70)
  await expectCircleFixtureLayout(page.getByTestId('presentation-circle'))
  // And back and forth again
  await changeProgress.click()
  await expectProgress(page, 25)
  await changeProgress.click()
  await expectProgress(page, 70)

  await page.getByRole('button', { name: 'Toggle separator', exact: true }).click()
  await expect(page.getByTestId('presentation-separator')).toHaveAttribute('data-orientation', 'vertical')
  await page.getByLabel('Skeleton variant', { exact: true }).selectOption('blink')
  await expect(page.getByTestId('presentation-skeleton')).toHaveAttribute('data-variant', 'blink')
  await page.getByLabel('Loader variant', { exact: true }).selectOption('inline')
  await expect(page.getByTestId('presentation-loader').locator('circle')).toHaveCount(3)
  expect(await loaderSize('presentation-loader')).toEqual([96, 48])

  await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
  await expect(page.getByTestId('presentation-owner')).toHaveCount(0)
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
  await expectProgress(page, 70)
  await expect(page.getByTestId('presentation-banner').locator('[data-slot="badge"]')).toHaveText('2')
  await expect(page.getByTestId('presentation-navigation')).toHaveClass(/(?:^|\s)is-sticky(?:\s|$)/)
  await expect(page.getByTestId('navigation-content')).toHaveText('Navigation content')
  await expectBreadcrumbTrail(page)
  await expect(page.getByTestId('breadcrumbs-append')).toHaveText('Append')
  await expect(page.getByTestId('presentation-page-title')).toContainText('BeforePresentation titleAfter')
  await expect(page.getByTestId('page-title-below')).toHaveText('Below')
  await expect(page.getByTestId('presentation-section').locator('[data-slot="skeleton"]')).toBeVisible()
  await expect(page.getByTestId('presentation-skeleton')).toHaveAttribute('data-variant', 'blink')
  await expect(page.getByTestId('presentation-collapse')).toHaveAttribute('data-state', 'open')
  await page.getByTestId('presentation-collapse').locator('.collapse__header').click()
  await expect(page.getByTestId('collapse-content')).not.toBeVisible()
})

test('presentation primitives and localized navigation render during SSR', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-presentation-primitives')
    await expect(page.getByTestId('presentation-navigation')).toHaveClass(/(?:^|\s)is-sticky(?:\s|$)/)
    await expect(page.getByTestId('navigation-content')).toHaveText('Navigation content')
    await expect(page.getByTestId('presentation-main-bar')).toContainText('Presentation main bar')
    await expect(page.getByTestId('main-bar-left')).toHaveText('Left')
    await expect(page.getByTestId('main-bar-right')).toHaveText('Right')
    await expect(page.getByTestId('presentation-breadcrumbs')).toContainText('Library')
    await expect(page.getByTestId('breadcrumbs-append')).toHaveText('Append')
    await expect(page.getByTestId('presentation-banner')).toContainText('Banner content')
    await expect(page.getByTestId('presentation-banner').locator('[data-slot="badge"]')).toHaveText('1')
    await expect(page.getByTestId('presentation-section')).toContainText('Presentation section')
    await expect(page.getByTestId('section-content')).toHaveText('Section content')
    await expect(page.getByTestId('presentation-section').locator('h6[data-slot="heading"]')).toHaveText('Presentation section')
    await expect(page.getByTestId('presentation-page-title')).toContainText('Presentation title')
    await expect(page.getByTestId('presentation-collapse')).toHaveAttribute('data-state', 'closed')
    await expect(page.getByTestId('collapse-content')).not.toBeVisible()
    await expect(page.getByTestId('presentation-heading')).toHaveText('Presentation primitives')
    await expect(page.getByTestId('formatted-field')).toContainText('field-value')
    await expect(page.getByTestId('formatted-current')).toHaveText('formatted:current')
    await expect(page.getByTestId('formatter-empty-case')).toHaveText(['Empty', 'Empty', 'Empty', 'Empty', '0', 'false'])
    await expect(page.getByTestId('formatter-empty-previous')).toHaveText('CurrentEmpty')
    await expect(page.getByTestId('formatter-custom-empty')).toHaveText('Empty')
    await expectProgress(page, 25)
    await expect(page.getByRole('link', { name: 'Prezentační prvky · Vapor', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-presentation-primitives')
  } finally {
    await context.close()
  }
})
