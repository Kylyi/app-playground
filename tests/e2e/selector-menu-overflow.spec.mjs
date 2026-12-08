import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('a single selector option fits without a vertical scrollbar after the UI preferences are cleared', async ({ page, context }) => {
  await page.goto('/cs-CZ/vapor-query-builder-dom?small=true')
  await expect(page.getByTestId('query-builder-dom')).toHaveAttribute('data-ready', 'true')

  // Deleting the preference cookie on a live page nulls the cookie ref; the UI store restores
  // the defaults, which writes the cookie back
  const uiCookie = async () => (await context.cookies()).find(cookie => cookie.name === '__ui')?.value
  await expect.poll(uiCookie).toContain('confirmation')
  await context.clearCookies({ name: '__ui' })
  await expect.poll(uiCookie).toContain('confirmation')

  await page.locator('.qb-item__content-field').first().click()
  const content = page.locator('.selector-menu:visible .list-content')
  await expect(content.locator('.content-row')).toHaveCount(1)
  await expect.poll(() => content.evaluate(element => {
    return element.scrollHeight - element.clientHeight
  })).toBe(0)
})
