import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

// The standalone DatePicker of the fixture starts on 2026-05-20

async function openPicker(page) {
  await page.goto('/cs-CZ/release-date-time-picker')
  await expect(page.getByTestId('release-date-time-picker')).toHaveAttribute('data-ready', 'true')
  const picker = page.getByTestId('edit-picker')

  return {
    picker,
    value: page.getByTestId('edit-picker-value'),
    updates: async () => JSON.parse(await page.getByTestId('edit-picker-events').textContent()).update,
    year: picker.locator('input[data-picker-years]'),
    month: picker.locator('button[data-picker-months]'),
    yearGrid: picker.locator('[data-picker-year-grid]'),
    monthGrid: picker.locator('[data-picker-month-grid]'),
    // Wait for a month change to finish: the leaving grid keeps its days
    settled: () => expect(picker.locator('[data-slot="grid"]')).toHaveCount(1),
    day: dayOfMonth => picker.locator('[data-slot="grid"]:not([inert]) [data-slot="day"]:not([data-outside])')
      .filter({ has: page.locator('[data-slot="day-no"]').getByText(String(dayOfMonth), { exact: true }) }),
  }
}

test('DatePicker swaps the year and month grids and commits only a picked day', async ({ page }) => {
  const { picker, value, updates, year, month, yearGrid, monthGrid, day, settled } = await openPicker(page)
  // A month picked from the grid the month button opened returns to the calendar
  await month.click()
  await expect(monthGrid).toBeVisible()
  await monthGrid.locator('[data-picker-month="0"]').click()
  await expect(monthGrid).toHaveCount(0)
  await expect(picker.locator('[data-slot="calendar"]')).toBeVisible()
  await expect(month).toHaveText(/leden/i)
  await settled()

  await year.click()
  await expect(yearGrid).toBeVisible()
  await month.click()
  await expect(yearGrid).toHaveCount(0)
  await expect(monthGrid).toBeVisible()
  await year.click()
  await expect(monthGrid).toHaveCount(0)
  await expect(yearGrid).toBeVisible()

  await yearGrid.locator('[data-picker-year="2027"]').click()
  await expect(yearGrid).toHaveCount(0)
  await expect(monthGrid).toBeVisible()
  await monthGrid.locator('[data-picker-month="5"]').click()
  await expect(monthGrid).toHaveCount(0)
  await expect(picker.locator('[data-slot="calendar"]')).toBeVisible()
  await expect(month).toHaveText(/červen/i)
  await expect(year).toHaveValue('2027')
  await expect(value).toHaveText('2026-05-20')
  expect(await updates()).toBe(0)

  await settled()
  await day(20).click()
  await expect(value).toHaveText('2027-06-20')
  expect(await updates()).toBe(1)
})

test('DatePicker accepts a typed year without committing a day or a partial year', async ({ page }) => {
  const { picker, value, updates, year, month, yearGrid } = await openPicker(page)
  await year.click()
  await expect(yearGrid).toBeVisible()
  await year.press('ControlOrMeta+a')
  await year.pressSequentially('203')
  // A partial year does not navigate
  await expect(yearGrid.locator('[data-picker-year="2026"]')).toHaveAttribute('aria-pressed', 'true')
  await year.pressSequentially('5')
  await expect(yearGrid.locator('[data-picker-year="2035"]')).toHaveAttribute('aria-pressed', 'true')
  await year.press('Enter')
  await expect(yearGrid).toHaveCount(0)
  await expect(picker.locator('[data-slot="calendar"]')).toBeVisible()
  await expect(month).toHaveText(/květen/i)
  await expect(year).toHaveValue('2035')
  expect(await updates()).toBe(0)

  await picker.locator('[data-picker-next-month]').click()
  await expect(month).toHaveText(/červen/i)
  await picker.locator('[data-picker-next]').click()
  await expect(year).toHaveValue('2036')
  await expect(month).toHaveText(/červen/i)
  await expect(value).toHaveText('2026-05-20')
  expect(await updates()).toBe(0)
})

test('DatePicker pages years by twenty-four and closes the grid on Escape', async ({ page }) => {
  const { picker, value, updates, year, yearGrid } = await openPicker(page)
  await year.click()
  const years = yearGrid.locator('[data-picker-year]')
  await expect(years).toHaveCount(24)
  const first = Number(await years.first().getAttribute('data-picker-year'))
  expect(first).toBe(2016)

  await picker.locator('[data-picker-next]').click()
  await expect(years.first()).toHaveAttribute('data-picker-year', String(first + 24))
  await expect(years).toHaveCount(24)
  await picker.locator('[data-picker-previous]').click()
  await expect(years.first()).toHaveAttribute('data-picker-year', String(first))
  await expect(value).toHaveText('2026-05-20')
  expect(await updates()).toBe(0)

  await year.click()
  await year.press('Escape')
  await expect(yearGrid).toHaveCount(0)
  await expect(year).toHaveValue('2026')
})

test('DatePicker moves by years in the month grid and keeps array disabled days', async ({ page }) => {
  const { picker, value, updates, year, month, monthGrid, day, settled } = await openPicker(page)
  await month.click()
  await expect(monthGrid).toBeVisible()
  await picker.locator('[data-picker-next]').click()
  await expect(year).toHaveValue('2027')
  await expect(monthGrid).toBeVisible()
  await monthGrid.locator('[data-picker-month="5"]').click()
  await expect(month).toHaveText(/červen/i)

  // Dayjs values set after navigation still reach the day cell
  await settled()
  await page.getByRole('button', { name: 'Disable 2027-06-20', exact: true }).click()
  await expect(day(20)).toHaveAttribute('data-disabled')
  await expect(day(21)).not.toHaveAttribute('data-disabled')
  await day(20).dispatchEvent('click')
  await expect(value).toHaveText('2026-05-20')
  expect(await updates()).toBe(0)
  await day(21).click()
  await expect(value).toHaveText('2027-06-21')
})

test('DatePicker hydrates without a mismatch on a touch device', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-date-time-picker')
    await expect(page.getByTestId('release-date-time-picker')).toHaveAttribute('data-ready', 'true')
    await expect(page.getByTestId('edit-picker').locator('button[data-picker-years]')).toHaveText('2026')
  } finally {
    await context.close()
  }
})
