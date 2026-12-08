import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

async function openPage(page) {
  await page.goto('/cs-CZ/vapor-menu-trigger')
  await expect(page.getByTestId('menu-trigger-page')).toHaveAttribute('data-ready', 'true')
}

test('the trigger slot puts the popup attributes on the consumer\'s button, also in the server HTML', async ({ page, request }) => {
  const html = await (await request.get('/cs-CZ/vapor-menu-trigger')).text()
  expect(html).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*aria-expanded="false"/)

  await openPage(page)
  const trigger = page.getByTestId('plain-trigger')
  await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')

  await trigger.click()
  const menu = page.getByTestId('plain-menu')
  await expect(menu).toBeVisible()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')

  const panelId = await trigger.getAttribute('aria-controls')
  const panel = page.locator(`[id="${panelId}"]`)
  await expect(panel).toHaveAttribute('role', 'dialog')
  await expect(panel).toContainText('Inside plain menu')
})

test('the trigger toggles the menu, Escape closes it and returns the focus', async ({ page }) => {
  await openPage(page)
  const trigger = page.getByTestId('plain-trigger')
  const menu = page.getByTestId('plain-menu')

  await trigger.click()
  await expect(menu).toBeVisible()
  await trigger.click()
  await expect(menu).toHaveCount(0)

  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(menu).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('a press outside closes a menu, but a persistent one stays open', async ({ page }) => {
  await openPage(page)
  await page.getByTestId('plain-trigger').click()
  await expect(page.getByTestId('plain-menu')).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(page.getByTestId('plain-menu')).toHaveCount(0)

  await page.getByTestId('persistent-toggle').check()
  await page.getByTestId('persistent-trigger').click()
  await expect(page.getByTestId('persistent-menu')).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(page.getByTestId('persistent-menu')).toBeVisible()
})

test('in a dialog, Escape closes the menu first, and a choice in it keeps the dialog open', async ({ page }) => {
  await openPage(page)
  await page.getByTestId('dialog-open').click()
  await expect(page.getByTestId('dialog-body')).toBeVisible()

  await page.getByTestId('dialog-menu-trigger').click()
  await page.getByTestId('dialog-menu-pick').click()
  await expect(page.getByTestId('dialog-picks')).toHaveText('1')
  await expect(page.getByTestId('dialog-body')).toBeVisible()

  await expect(page.getByTestId('dialog-menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('dialog-menu')).toHaveCount(0)
  await expect(page.getByTestId('dialog-body')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.getByTestId('dialog-body')).toHaveCount(0)
})
