import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

for (const mobile of [false, true]) {
  test(`confirmation focus and stages survive remount (mobile=${mobile})`, async ({ page }) => {
    if (mobile) {
      await page.setViewportSize({ width: 390, height: 844 })
    }
    await page.goto('/vapor-menu-confirmation')
    await expect(page.getByTestId('menu-confirmation')).toHaveAttribute('data-ready', 'true')
    const confirm = page.locator('[data-cy="confirm-delete"]')
    // Space opens it from the keyboard; Escape closes it without confirming
    await page.getByRole('button', { name: 'Open confirmation', exact: true }).focus()
    await page.keyboard.press('Space')
    await expect(confirm).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(confirm).toHaveCount(0)
    await expect(page.getByTestId('confirmation-count')).toHaveText('0')

    await page.getByRole('button', { name: 'Open confirmation', exact: true }).click()
    await expect(confirm).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('confirmation-count')).toHaveText('1')
    await expect(confirm).toHaveCount(0)

    await page.getByRole('button', { name: 'Toggle second stage' }).click()
    await page.getByRole('button', { name: 'Open confirmation', exact: true }).click()
    await expect(confirm).toBeFocused()
    await confirm.click()
    await expect(page.getByTestId('confirmed-message')).toBeVisible()
    await expect(page.getByTestId('confirmation-state')).toHaveText('true')
    await expect(confirm).toHaveCount(0)
    await page.getByRole('button', { name: 'Close confirmation', exact: true }).evaluate(el => el.click())
    await expect(page.getByTestId('confirmation-state')).toHaveText('false')
    await expect(page.getByTestId('confirmation-hides')).toHaveText('3')

    await page.getByRole('button', { name: 'Toggle confirmation owner' }).click()
    await page.getByRole('button', { name: 'Toggle confirmation owner' }).click()
    await page.getByRole('button', { name: 'Open confirmation', exact: true }).click()
    await expect(confirm).toBeFocused()
    await page.getByRole('button', { name: 'Focus confirm', exact: true }).evaluate(el => {
      el.focus()
      el.click()
    })
    await expect(confirm).toBeFocused()
    await page.getByRole('button', { name: 'Toggle confirmation owner' }).evaluate(el => el.click())
    await expect(confirm).toHaveCount(0)
    await page.getByRole('button', { name: 'Focus link' }).click()
    await expect(page.getByRole('link', { name: 'Example link', exact: true })).toBeFocused()
  })
}

test('touch users can change panels and confirm without a mouse', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, hasTouch: true, viewport: { width: 390, height: 844 } })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-tabs')
    await expect(page.getByTestId('tabs-example')).toHaveAttribute('data-ready', 'true')
    await page.locator('[data-slot="navigation"]').getByRole('tab', { name: 'Beta', exact: true }).tap()
    await expect(page.getByTestId('panel-beta')).toBeVisible()
    await page.getByRole('button', { name: 'Count beta: 0', exact: true }).tap()
    await expect(page.getByTestId('panel-beta')).toContainText('Count beta: 1')
    await page.goto('/cs-CZ/vapor-menu-confirmation')
    await expect(page.getByTestId('menu-confirmation')).toHaveAttribute('data-ready', 'true')
    await page.getByRole('button', { name: 'Open confirmation', exact: true }).tap()
    await page.locator('[data-cy="confirm-delete"]').tap()
    await expect(page.getByTestId('confirmation-count')).toHaveText('1')
    await expect(page.locator('[data-cy="confirm-delete"]')).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('confirmation example renders closed with SSR and localized navigation', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-menu-confirmation')
    await expect(page.getByRole('button', { name: 'Open confirmation', exact: true })).toBeVisible()
    await expect(page.locator('[data-cy="confirm-delete"]')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'MenuConfirmation · focus', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-menu-confirmation')
  } finally {
    await context.close()
  }
})
