import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

async function open(page) {
  await page.goto('/cs-CZ/release-navigation-shell-drawer')
  await expect(page.getByTestId('release-navigation-shell-drawer')).toHaveAttribute('data-ready', 'true')
}

test('a transition inside the drawer does not repeat its show/hide emits', async ({ page }) => {
  await open(page)
  const emits = page.getByTestId('release-shell-drawer-emits')
  const collapse = page.getByTestId('release-shell-drawer-collapse')
  await expect(emits).toHaveText('')

  // Count the chevron's own rotation transitions (Tailwind 4 rotates with `rotate`), so the check is not vacuous
  const childTransitions = await collapse.evaluate(element => {
    window.__childTransitionEnds = 0
    element.addEventListener('transitionend', event => {
      if (event.target !== element.closest('.drawer') && ['transform', 'rotate'].includes(event.propertyName)) {
        window.__childTransitionEnds++
      }
    })

    return window.__childTransitionEnds
  })
  expect(childTransitions).toBe(0)

  await collapse.getByText('Drawer section', { exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.__childTransitionEnds)).toBeGreaterThan(0)
  await collapse.getByText('Drawer section', { exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.__childTransitionEnds)).toBeGreaterThan(1)
  await expect(emits).toHaveText('')

  // The drawer's own slide still reports
  await page.getByRole('button', { name: 'Toggle drawer', exact: true }).click()
  await expect(emits).toHaveText('before-hide,hide')
  await page.getByRole('button', { name: 'Toggle drawer', exact: true }).click()
  await expect(emits).toHaveText('before-hide,hide,before-show,show')
})

test('an outside click closes the menu above a Drawer first, then the drawer', async ({ page }) => {
  await open(page)
  const state = page.getByTestId('release-shell-drawer-open')

  await page.getByTestId('release-shell-drawer-menu-trigger').click()
  await expect(page.getByTestId('release-shell-drawer-menu-content')).toBeVisible()

  const outside = page.getByTestId('release-shell-drawer-outside')
  await outside.click()
  await expect(page.getByTestId('release-shell-drawer-menu-content')).toHaveCount(0)
  await expect(state).toHaveText(JSON.stringify({ drawerOpen: true, menuOpen: false }))

  await outside.click()
  await expect(state).toHaveText(JSON.stringify({ drawerOpen: false, menuOpen: false }))
})

test('the resizer stays on the drawer edge, unclipped, while the content scrolls', async ({ page }) => {
  await open(page)
  const drawer = page.getByTestId('release-shell-scroll-drawer')
  const resizer = drawer.locator('.drawer-resizer')
  await expect(resizer).toHaveCount(1)
  await drawer.scrollIntoViewIfNeeded()

  // Scroll whatever scrolls inside the drawer to its end
  await drawer.evaluate(element => {
    for (const scroller of [element, ...element.querySelectorAll('*')]) {
      if (scroller.scrollHeight > scroller.clientHeight + 1) {
        scroller.scrollTop = scroller.scrollHeight
      }
    }
  })

  const hit = await drawer.evaluate(element => {
    const drawerBox = element.getBoundingClientRect()
    const resizerBox = element.querySelector('.drawer-resizer').getBoundingClientRect()
    const y = drawerBox.top + drawerBox.height / 2
    const outsideEdge = document.elementFromPoint(drawerBox.right + 3, y)

    return {
      top: Math.round(resizerBox.top - drawerBox.top),
      bottom: Math.round(drawerBox.bottom - resizerBox.bottom),
      outsideEdgeIsResizer: !!outsideEdge?.closest('.drawer-resizer'),
    }
  })

  expect(hit).toEqual({ top: 0, bottom: 0, outsideEdgeIsResizer: true })

  // The slot content keeps the drawer's own gap
  const gaps = await drawer.evaluate(element => [
    getComputedStyle(element).rowGap,
    getComputedStyle(element.querySelector('.drawer-content')).rowGap,
  ])
  expect(gaps[1]).toBe(gaps[0])
})

test('a relative drawer collapses, reports its own width transition and keeps its resizer outside', async ({ page }) => {
  await open(page)
  const drawer = page.getByTestId('release-shell-relative-drawer')
  const emits = page.getByTestId('release-shell-relative-emits')
  const outsideEdgeIsResizer = () => drawer.evaluate(element => {
    const box = element.getBoundingClientRect()

    return !!document.elementFromPoint(box.left - 3, box.top + box.height / 2)?.closest('.drawer-resizer')
  })

  await expect(drawer.locator('.drawer-resizer')).toHaveCount(1)
  await drawer.scrollIntoViewIfNeeded()
  expect(await outsideEdgeIsResizer()).toBe(true)

  await page.getByRole('button', { name: 'Toggle relative drawer', exact: true }).click()
  await expect(emits).toHaveText('hide')
  await expect.poll(() => drawer.evaluate(element => element.getBoundingClientRect().width)).toBe(0)
  await expect(drawer.locator('.drawer-resizer')).toHaveCount(0)

  await page.getByRole('button', { name: 'Toggle relative drawer', exact: true }).click()
  await expect(emits).toHaveText('hide,show')
  await expect.poll(() => drawer.evaluate(element => Math.round(element.getBoundingClientRect().width))).toBe(280)
  await drawer.scrollIntoViewIfNeeded()
  expect(await outsideEdgeIsResizer()).toBe(true)
})
