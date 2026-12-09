import { expect, test } from '@playwright/test'

// The DatePicker's calendar is an APG date grid: one tab stop, arrows by day and
// week, Page keys by month (Shift: year), Home/End to the row's ends, Enter and
// Space select. DateInput and DateTimeFullInput hand the focus into it with
// Alt + ArrowDown and take it back on Escape or a pick

const focusedDate = page => page.evaluate(() => document.activeElement?.getAttribute('data-date'))

test.describe('calendar grid', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/cs-CZ/vapor-date-picker-keyboard')
    await expect(page.getByTestId('date-picker-keyboard')).toHaveAttribute('data-ready', 'true')
  })

  test('has one tab stop on the selected day, named by its full date', async ({ page }) => {
    const picker = page.getByTestId('single-picker')
    const grid = picker.getByRole('grid')
    await expect(grid.getByRole('gridcell')).toHaveCount(42)
    const stop = grid.locator('[tabindex="0"]')
    await expect(stop).toHaveCount(1)
    await expect(stop).toHaveAttribute('data-date', '2026-06-15')
    await expect(stop).toHaveAttribute('aria-selected', 'true')
    await expect(stop).toHaveAccessibleName('pondělí 15. června 2026')
  })

  test('moves by day, week, row end, month and year', async ({ page }) => {
    const picker = page.getByTestId('single-picker')
    await picker.getByRole('gridcell', { name: 'pondělí 15. června 2026' }).focus()

    const steps = [
      ['ArrowRight', '2026-06-16'],
      ['ArrowDown', '2026-06-23'],
      ['End', '2026-06-28'],
      ['Home', '2026-06-22'],
      ['ArrowUp', '2026-06-15'],
      ['ArrowLeft', '2026-06-14'],
      ['PageDown', '2026-07-14'],
      ['PageUp', '2026-06-14'],
      ['Shift+PageDown', '2027-06-14'],
      ['Shift+PageUp', '2026-06-14'],
    ]

    for (const [key, date] of steps) {
      await page.keyboard.press(key)
      await expect.poll(() => focusedDate(page), { message: key }).toBe(date)
    }
  })

  test('crosses into the next month and shows it', async ({ page }) => {
    const picker = page.getByTestId('single-picker')
    await picker.getByRole('gridcell', { name: 'pondělí 15. června 2026' }).focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect.poll(() => focusedDate(page)).toBe('2026-07-06')
    await expect(picker.locator('[data-picker-months]')).toHaveText(/červenec/i)
    await expect(picker.locator('[data-slot="grid"]')).toHaveCount(1)
    await expect(picker.locator('[data-slot="grid"] [tabindex="0"]')).toHaveAttribute('data-date', '2026-07-06')
  })

  test('selects with Enter and Space', async ({ page }) => {
    const picker = page.getByTestId('single-picker')
    await picker.getByRole('gridcell', { name: 'pondělí 15. června 2026' }).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('single-value')).toHaveText('2026-06-16')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press(' ')
    await expect(page.getByTestId('single-value')).toHaveText('2026-06-17')
    await expect(picker.locator('[data-slot="day"][data-selected]')).toHaveAttribute('data-date', '2026-06-17')
  })

  test('skips the excluded weekdays', async ({ page }) => {
    const picker = page.getByTestId('workdays-picker')
    await expect(picker.getByRole('gridcell')).toHaveCount(30)
    await picker.getByRole('gridcell', { name: 'pátek 12. června 2026' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => focusedDate(page)).toBe('2026-06-15')
    await page.keyboard.press('ArrowLeft')
    await expect.poll(() => focusedDate(page)).toBe('2026-06-12')
    await page.keyboard.press('End')
    await expect.poll(() => focusedDate(page)).toBe('2026-06-12')
  })

  test('toggles a day with Enter and Space in a multi picker', async ({ page }) => {
    const picker = page.getByTestId('multi-picker')
    await picker.getByRole('gridcell', { name: 'pondělí 15. června 2026' }).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('multi-value')).toHaveText('2026-06-15,2026-06-16')
    await page.keyboard.press('Space')
    await expect(page.getByTestId('multi-value')).toHaveText('2026-06-15')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('multi-value')).toHaveText('')
  })
})

test.describe('focus handoff from the inputs', () => {
  test('DateInput: Alt + ArrowDown into the calendar, Escape back to the input', async ({ page }) => {
    await page.goto('/cs-CZ/vapor-date-time-inputs')
    await expect(page.getByTestId('date-time-example')).toHaveAttribute('data-ready', 'true')
    const input = page.getByTestId('date-field').locator('input')
    await input.focus()
    const menu = page.locator('[data-onboarding="date-picker-menu"]')
    await expect(menu).toBeVisible()

    await page.keyboard.press('Alt+ArrowDown')
    await expect.poll(() => focusedDate(page)).toBe('2026-06-15')

    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(input).toBeFocused()
    await expect(page.getByTestId('date-value')).toHaveText('2026-06-15')
  })

  test('DateInput: a key pick closes the picker and the focus comes back', async ({ page }) => {
    await page.goto('/cs-CZ/vapor-date-time-inputs')
    await expect(page.getByTestId('date-time-example')).toHaveAttribute('data-ready', 'true')
    const input = page.getByTestId('date-field').locator('input')
    await input.focus()
    await page.keyboard.press('Alt+ArrowDown')
    await expect.poll(() => focusedDate(page)).toBe('2026-06-15')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')

    await expect(page.locator('[data-onboarding="date-picker-menu"]')).toBeHidden()
    await expect(input).toBeFocused()
    await expect(input).toHaveValue('16.06.2026')
    await expect(page.getByTestId('date-value')).toHaveText('2026-06-16')
  })

  test('DateTimeFullInput: Alt + ArrowDown into the calendar, Escape back', async ({ page }) => {
    await page.goto('/cs-CZ/vapor-datetime-full')
    await expect(page.getByTestId('datetime-full-example')).toHaveAttribute('data-ready', 'true')
    const input = page.getByTestId('datetime-full-field').locator('input')
    await input.focus()
    const menu = page.locator('[data-onboarding="datetime-full-picker-menu"]')
    await expect(menu).toBeVisible()

    await page.keyboard.press('Alt+ArrowDown')
    await expect.poll(() => focusedDate(page)).toBeTruthy()

    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(input).toBeFocused()
  })
})
