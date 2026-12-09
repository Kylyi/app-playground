import { expect, test } from '@playwright/test'
import { allowDiagnostic, assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('ScrollArea initializes after its DOM ancestor transition and follows slot changes', async ({ page }) => {
  allowDiagnostic('scroll-linked positioning effect', 'Firefox notes any scroll handler that moves elements, and the ScrollArea moves its thumb from the scroll position by design')
  await page.goto('/cs-CZ/vapor-scroll-area')
  await expect(page.getByTestId('scroll-area-fixture')).toHaveAttribute('data-ready', 'true')
  const area = page.locator('[data-slot="scroll-area"]')
  await expect(area.locator('.ps__rail-y')).toHaveCount(1)
  await expect(area).not.toHaveClass(/ps--active-y/)
  await page.getByRole('button', { name: 'Resize content' }).click()
  await expect(area).toHaveClass(/ps--active-y/)
  await page.getByRole('button', { name: 'Scroll to bottom' }).click()
  await expect.poll(() => area.evaluate(el => el.scrollTop)).toBeGreaterThan(200)
  await page.getByRole('button', { name: 'Resize content' }).click()
  await expect(area).not.toHaveClass(/ps--active-y/)
  await page.getByRole('button', { name: 'Toggle child' }).click()
  await expect(area).toHaveClass(/ps--active-y/)
  await page.getByRole('button', { name: 'Toggle child' }).click()
  await expect(area).not.toHaveClass(/ps--active-y/)

  const toggleArea = page.getByRole('button', { name: 'Toggle area' })
  await toggleArea.click()
  // Read the new DOM and dispose it before the transition timer can run.
  // Keep the detached element to check that its pending timer never fires.
  const unmountedArea = await toggleArea.evaluateHandle(async button => {
    button.click()
    await Promise.resolve()
    const element = document.querySelector('[data-slot="scroll-area"]')
    const rails = element?.querySelectorAll('.ps__rail-y').length
    button.click()

    return { element, rails }
  })
  expect(await unmountedArea.evaluate(({ element, rails }) => ({ mounted: Boolean(element), rails })))
    .toEqual({ mounted: true, rails: 0 })
  // Two frames after mount: well inside the 350 ms delay, so only an
  // immediate initialization can have created the rails by then
  const railsAfterMount = () => toggleArea.evaluate(async button => {
    button.click()
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))

    return document.querySelectorAll('[data-slot="scroll-area"] .ps__rail-y').length
  })
  expect(await railsAfterMount()).toBe(0)
  await expect(area.locator('.ps__rail-y')).toHaveCount(1)
  // This later mount has passed the same delay, so the unmounted area's timer
  // would have run by now; it must not have initialized the detached element
  expect(await unmountedArea.evaluate(({ element }) => ({
    connected: element.isConnected,
    rails: element.querySelectorAll('.ps__rail-y').length,
  }))).toEqual({ connected: false, rails: 0 })
  await unmountedArea.dispose()
  await toggleArea.click()
  await expect(area).toHaveCount(0)
  await page.getByRole('button', { name: 'Toggle immediate' }).click()
  expect(await railsAfterMount()).toBe(1)
  await page.getByRole('button', { name: 'Scroll to bottom' }).dispatchEvent('click')
  await page.getByRole('button', { name: 'Toggle area' }).click()
  await expect(area).toHaveCount(0)
})

test('ScrollArea leaves server content intact without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { javaScriptEnabled: false, baseURL })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-scroll-area')
    await expect(page.getByTestId('scroll-child')).toBeVisible()
    await expect(page.locator('.ps__rail-y')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'ScrollArea', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-scroll-area')
  } finally {
    await context.close()
  }
})
