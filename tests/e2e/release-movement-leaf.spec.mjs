import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-movement-leaf'

function delay(page) {
  return page.getByTestId('release-leaf-movement').evaluate(el => el.style.getPropertyValue('--delay'))
}

test('MovementElement renders a zero delay on the server and randomises it after mount', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const serverPage = await context.newPage()
    await serverPage.goto(PAGE)
    await expect(serverPage.getByTestId('release-leaf-movement')).toHaveText('Attention')
    expect(await delay(serverPage)).toBe('0ms')
  } finally {
    await context.close()
  }

  // A fixed random source makes the post-mount delay exact: 0.25 * 2000ms.
  await page.addInitScript(() => {
    Math.random = () => 0.25
  })
  await page.goto(PAGE)
  await expect(page.getByTestId('release-movement-leaf')).toHaveAttribute('data-ready', 'true')
  await expect.poll(() => delay(page)).toBe('500ms')
  await expect(page.getByTestId('release-leaf-movement'))
    .toHaveCSS('animation-name', /vibrate/)
})

test('RadioButton applies string fill colours without prop warnings', async ({ page }) => {
  await page.goto(PAGE)
  await expect(page.getByTestId('release-movement-leaf')).toHaveAttribute('data-ready', 'true')
  const radio = page.getByTestId('release-leaf-radio')
  await expect(radio.locator('.outer')).toHaveClass(/(?:^|\s)fill-blue-500(?:\s|$)/)
  await expect(radio.locator('.inner')).toHaveClass(/(?:^|\s)fill-red-500(?:\s|$)/)
  await expect(radio.locator('.inner')).toHaveClass(/(?:^|\s)is-checked(?:\s|$)/)
  await expect(radio.locator('.inner')).not.toHaveClass(/(?:^|\s)fill-current(?:\s|$)/)
})
