import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

for (const locale of ['cs-CZ', 'en-US']) {
  test(`date and time masks, pickers and slots survive remount (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/vapor-date-time-inputs`)
    await expect(page.getByTestId('date-time-example')).toHaveAttribute('data-ready', 'true')
    const date = page.getByTestId('date-field').locator('input')
    const time = page.getByTestId('time-field').locator('input')
    // The SSR values survive hydration: no model change and no open menu
    await expect(date).toHaveValue(locale === 'cs-CZ' ? '15.06.2026' : '06/15/2026')
    await expect(time).toHaveValue(locale === 'cs-CZ' ? '14:30' : '02:30')
    await expect(page.getByTestId('date-value')).toHaveText('2026-06-15')
    await expect(page.getByTestId('time-value')).toHaveText('14:30')
    await expect(page.locator('.menu')).toHaveCount(0)
    if (locale === 'en-US') {
      await expect(page.getByTestId('time-field').getByRole('button', { name: /^PM$/i })).toBeVisible()
    }
    await date.fill(locale === 'cs-CZ' ? '21.06.2026' : '06/21/2026')
    await page.getByRole('button', { name: 'Select date', exact: true }).click()
    expect(await date.evaluate(el => [el.selectionStart, el.selectionEnd])).toEqual([0, 10])
    await expect(page.getByTestId('date-value')).toHaveText('2026-06-21')
    await expect(date).toBeFocused()
    await expect(page.locator('.menu')).toHaveAttribute('data-state', 'open')
    await page.locator('.menu [data-slot="day"]').filter({ has: page.locator('[data-slot="day-no"]').getByText('16', { exact: true }) }).click()
    await expect(page.getByTestId('date-value')).toHaveText('2026-06-16')
    await expect(page.locator('.menu')).toHaveCount(0)
    await time.click()
    await page.locator('.menu').getByText('Morning', { exact: true }).click()
    await expect(page.getByTestId('time-value')).toHaveText('09:15')
    await page.locator('.menu').getByText('Evening', { exact: true }).click()
    await expect(page.getByTestId('time-value')).toHaveText('18:45')
    await page.keyboard.press('Escape')
    await expect(page.locator('.menu')).toHaveCount(0)
    await page.getByRole('button', { name: 'Toggle slots', exact: true }).click()
    await expect(page.getByTestId('date-field').locator('label')).toHaveText('Custom Date')
    await expect(page.getByTestId('time-field').locator('label')).toHaveText('Custom Time')
    await time.click()
    await expect(page.getByTestId('custom-shortcuts')).toBeVisible()
    await expect(page.locator('.menu').getByText('Morning', { exact: true })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.locator('.menu')).toHaveCount(0)
    await page.getByRole('button', { name: 'Focus date', exact: true }).click()
    await expect(date).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.locator('.menu')).toHaveCount(0)
    await page.getByRole('button', { name: 'Clear date', exact: true }).click()
    await expect(page.getByTestId('date-value')).toHaveText('empty')
    await page.getByRole('button', { name: 'Toggle slots', exact: true }).click()
    await page.getByRole('button', { name: 'Replace time', exact: true }).click()
    await expect(time).toHaveValue(locale === 'cs-CZ' ? '23:10' : '11:10')
    await expect(page.getByTestId('time-value')).toHaveText('23:10')
    if (locale === 'en-US') {
      await expect(page.getByTestId('time-field').getByRole('button', { name: /^PM$/i })).toBeVisible()
    }
    await page.getByRole('button', { name: 'Toggle readonly', exact: true }).click()
    await expect(time).toHaveAttribute('readonly', '')
    await expect(page.getByTestId('time-field').locator('button')).toHaveCount(0)
    await time.click()
    await expect(page.locator('.menu')).toHaveCount(0)
    await page.getByRole('button', { name: 'Toggle readonly', exact: true }).click()
    await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
    await expect(time).toHaveCount(0)
    await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
    await page.getByRole('button', { name: 'Select time', exact: true }).click()
    expect(await time.evaluate(el => [el.selectionStart, el.selectionEnd])).toEqual([0, 5])
    await page.getByRole('button', { name: 'Blur time', exact: true }).click()
    await expect(time).not.toBeFocused()
  })
}

test('date and time render localized values and navigation in SSR', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-date-time-inputs')
    await expect(page.getByTestId('date-field').locator('input')).toHaveValue('15.06.2026')
    await expect(page.getByTestId('time-field').locator('input')).toHaveValue('14:30')
    await expect(page.getByTestId('year-month-field')).toContainText('Červen 2026')
    await expect(page.locator('.menu')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Datum a čas · masky a pickery', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-date-time-inputs')
  } finally {
    await context.close()
  }
})
