import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

async function open(page, query = '') {
  await page.goto(`/cs-CZ/release-navigation-shell-page${query}`)
  await expect(page.getByTestId('release-navigation-shell-page')).toHaveAttribute('data-ready', 'true')
}

// The page's offset from its host; `is-mounted` adds a transition after 250ms
function pageOffset(page) {
  return page.evaluate(() => {
    const host = document.querySelector('[data-testid="release-shell-page-host"]')
    const wrapper = document.querySelector('[data-testid="release-shell-page-wrapper"]')

    return Math.round(wrapper.getBoundingClientRect().left - host.getBoundingClientRect().left)
  })
}

function edges(locator) {
  return locator.evaluate(element => {
    const { left, right } = element.getBoundingClientRect()

    return { left: Math.round(left), right: Math.round(right) }
  })
}

test('a move-content page moves away from a right drawer and combines both sides', async ({ page }) => {
  await open(page)
  const wrapper = page.getByTestId('release-shell-page-wrapper')
  const rightDrawer = page.getByTestId('release-shell-right-drawer')

  // Only the right drawer (240px) is open: the page moves left, out from under it
  await expect.poll(() => pageOffset(page)).toBe(-240)
  const pageEdges = await edges(wrapper)
  const drawerEdges = await edges(rightDrawer)
  expect(pageEdges.right).toBeLessThanOrEqual(drawerEdges.left)

  // Both open: +200 from the left one, -240 from the right one
  await page.getByRole('button', { name: 'Toggle left drawer', exact: true }).click()
  await expect.poll(() => pageOffset(page)).toBe(-40)

  // The right drawer in its mini state offsets by its own mini width
  await rightDrawer.locator('.page-drawer-bottom').getByRole('button').click()
  await expect(rightDrawer).toHaveClass(/(?:^|\s)is-mini(?:\s|$)/)
  await expect.poll(() => pageOffset(page)).toBe(200 - 56)

  await page.getByRole('button', { name: 'Toggle right drawer', exact: true }).click()
  await expect.poll(() => pageOffset(page)).toBe(200)
})

test('a page without move-content makes room by its margins on both sides', async ({ page }) => {
  await open(page, '?mode=plain')
  const wrapper = page.getByTestId('release-shell-page-wrapper')
  const margins = () => wrapper.evaluate(element => {
    const { marginLeft, marginRight, transform } = getComputedStyle(element)

    return { marginLeft, marginRight, transform }
  })

  await expect.poll(margins).toEqual({ marginLeft: '0px', marginRight: '240px', transform: 'none' })
  await page.getByRole('button', { name: 'Toggle left drawer', exact: true }).click()
  await expect.poll(margins).toEqual({ marginLeft: '200px', marginRight: '240px', transform: 'none' })

  await page.getByTestId('release-shell-left-drawer').locator('.page-drawer-bottom').getByRole('button').click()
  await page.getByTestId('release-shell-right-drawer').locator('.page-drawer-bottom').getByRole('button').click()
  await expect.poll(margins).toEqual({ marginLeft: '48px', marginRight: '56px', transform: 'none' })

  await page.getByRole('button', { name: 'Toggle right drawer', exact: true }).click()
  await expect.poll(margins).toEqual({ marginLeft: '48px', marginRight: '0px', transform: 'none' })
})

test('the mini toggle chevron points towards the edge it collapses to', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Toggle left drawer', exact: true }).click()
  const leftToggle = page.getByTestId('release-shell-left-drawer').locator('.page-drawer-bottom').getByRole('button')
  const rightToggle = page.getByTestId('release-shell-right-drawer').locator('.page-drawer-bottom').getByRole('button')

  // Expanded: left points left (rotated right chevron), right points right
  await expect(leftToggle).toHaveClass(/(?:^|\s)rotate-180(?:\s|$)/)
  await expect(rightToggle).not.toHaveClass(/(?:^|\s)rotate-180(?:\s|$)/)

  await leftToggle.click()
  await rightToggle.click()
  await expect(leftToggle).not.toHaveClass(/(?:^|\s)rotate-180(?:\s|$)/)
  await expect(rightToggle).toHaveClass(/(?:^|\s)rotate-180(?:\s|$)/)
})

test('the page transitions only margin and transform, and not with reduced motion', async ({ page }) => {
  await open(page)
  const wrapper = page.getByTestId('release-shell-page-wrapper')
  await expect(wrapper).toHaveClass(/(?:^|\s)is-mounted(?:\s|$)/)
  await expect.poll(() => wrapper.evaluate(element => getComputedStyle(element).transitionProperty))
    .toBe('margin, transform')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(() => wrapper.evaluate(element => getComputedStyle(element).transitionDuration))
    .toBe('0s')
})

test('an outside click closes the menu above a PageDrawer first, then the drawer', async ({ page }) => {
  await open(page)
  const state = page.getByTestId('release-shell-drawer-state')

  await page.getByTestId('release-shell-right-menu-trigger').click()
  await expect(page.getByTestId('release-shell-right-menu-content')).toBeVisible()

  const outside = page.getByTestId('release-shell-page-outside')
  await outside.click()
  await expect(page.getByTestId('release-shell-right-menu-content')).toHaveCount(0)
  await expect(state).toContainText('"rightOpen":true')

  await outside.click()
  await expect(state).toContainText('"rightOpen":false')
})
