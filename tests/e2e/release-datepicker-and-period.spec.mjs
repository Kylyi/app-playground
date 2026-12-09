import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { tabKey } from './keyboard.mjs'

assertRendererDiagnostics(test)

// The class itself, not the `[&.is-selected]:…` utilities every month button carries
const SELECTED_CLASS = /(?:^|\s)is-selected(?:\s|$)/

const LABELS = {
  'cs-CZ': {
    previousYear: 'Předchozí rok',
    nextYear: 'Další rok',
    earlierYears: 'Dřívější roky',
    laterYears: 'Pozdější roky',
    previousMonth: 'Předchozí měsíc',
    nextMonth: 'Další měsíc',
    clear: 'Vymazat',
    may: 'květen',
    june: 'červen',
    july: 'červenec',
    january: 'leden',
  },
  'en-US': {
    previousYear: 'Previous year',
    nextYear: 'Next year',
    earlierYears: 'Earlier years',
    laterYears: 'Later years',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    clear: 'Clear',
    may: 'May',
    june: 'June',
    july: 'July',
    january: 'January',
  },
}

/** The Czech name a month button shows for the date in the zone (the test's own zone by default) */
function czechMonth(date, timeZone) {
  return new Intl.DateTimeFormat('cs-CZ', { month: 'long', timeZone }).format(date)
}

async function openExample(page, locale = 'cs-CZ') {
  await page.goto(`/${locale}/release-datepicker-and-period`)
  await expect(page.getByTestId('release-period-example')).toHaveAttribute('data-ready', 'true')
}

/** A month label is CSS-capitalized; its text keeps the formatter's case */
function monthName(name) {
  return new RegExp(`^\\s*${name}\\s*$`, 'i')
}

async function expectFocusedName(page, name) {
  await expect.poll(() => page.evaluate(() => {
    const el = document.activeElement

    return el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? ''
  })).toBe(name)
}

// #173: the chevrons were tabindex="-1" and announced by their icon class
for (const locale of ['cs-CZ', 'en-US']) {
  test(`YearSelector and MonthSelector chevrons are named and reachable by Tab (${locale})`, async ({ page, browserName }) => {
    const labels = LABELS[locale]
    await openExample(page, locale)

    const yearSelector = page.getByTestId('year-selector')
    await expect(yearSelector.getByRole('button', { name: labels.previousYear, exact: true })).toBeVisible()
    await expect(yearSelector.getByRole('button', { name: labels.nextYear, exact: true })).toBeVisible()

    await page.getByTestId('before-year').focus()
    await page.keyboard.press(tabKey(browserName))
    await expectFocusedName(page, labels.previousYear)
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('year-value')).toHaveText('2023-06-15')

    const monthSelector = page.getByTestId('month-selector')
    await expect(monthSelector.getByRole('button', { name: labels.previousMonth, exact: true })).toBeVisible()
    await expect(monthSelector.getByRole('button', { name: labels.nextMonth, exact: true })).toBeVisible()

    await page.getByTestId('before-month').focus()
    await page.keyboard.press(tabKey(browserName))
    await expectFocusedName(page, labels.previousMonth)
    // The month button between the chevrons shows the month they moved to
    const trigger = monthSelector.getByRole('button').nth(1)
    await expect(trigger).toHaveText(monthName(labels.june))
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('month-value')).toHaveText('2024-05')
    await expect(trigger).toHaveText(monthName(labels.may))
    await page.keyboard.press(tabKey(browserName))
    await expectFocusedName(page, labels.may)
    await page.keyboard.press(tabKey(browserName))
    await expectFocusedName(page, labels.nextMonth)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('month-value')).toHaveText('2024-07')
    await expect(trigger).toHaveText(monthName(labels.july))
  })
}

// #173: the up caret was named "increment" but went to earlier years
test('YearSelector carets are named by direction and stop on pointerup', async ({ page }) => {
  const labels = LABELS['cs-CZ']
  // A fake clock checks that no repeat timer survives without waiting for one
  await page.clock.install()
  await openExample(page)

  const input = page.getByTestId('year-selector').locator('input')
  const menu = page.locator('.year-options')
  await input.click()
  await expect(menu.locator('[name="year"]')).toHaveText(['2022', '2023', '2024', '2025', '2026'])

  const earlier = menu.getByRole('button', { name: labels.earlierYears, exact: true })
  const later = menu.getByRole('button', { name: labels.laterYears, exact: true })
  await expect(earlier).toHaveAttribute('name', 'decrement')
  await expect(later).toHaveAttribute('name', 'increment')

  // The up caret is first, above the year options
  await expect(menu.getByRole('button').first()).toHaveAttribute('name', 'decrement')

  await earlier.dispatchEvent('pointerdown', { pointerId: 1 })
  await expect.poll(async () => Number(await input.inputValue())).toBeLessThan(2024)
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup')))
  const stoppedEarlier = Number(await input.inputValue())
  // Longer than the 120ms repeat period, to catch a surviving repeat timer.
  await page.clock.runFor(260)
  await expect(input).toHaveValue(String(stoppedEarlier))

  await later.dispatchEvent('pointerdown', { pointerId: 1 })
  await expect.poll(async () => Number(await input.inputValue())).toBeGreaterThan(stoppedEarlier)
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup')))
  const stoppedLater = Number(await input.inputValue())
  await page.clock.runFor(260)
  await expect(input).toHaveValue(String(stoppedLater))

  // Draft navigation alone does not change the model
  await expect(page.getByTestId('year-value')).toHaveText('2024-06-15')
})

// #173: a year change in timestamp mode kept the day and time
test('YearMonthSelector stores the start of the month after a year change in timestamp mode', async ({ page }) => {
  const labels = LABELS['cs-CZ']
  await openExample(page)

  await expect(page.getByTestId('timestamp-value')).toHaveText('2024-06-15 12:34:00')
  await page.getByTestId('timestamp-field').locator('.input-wrapper__input').click()
  const menu = page.locator('.menu').filter({ has: page.locator('.month-selector-grid') })
  await expect(menu).toBeVisible()
  await menu.locator('.year-selector').getByRole('button', { name: labels.nextYear, exact: true }).click()
  await expect(page.getByTestId('timestamp-value')).toHaveText('2025-06-01 00:00:00')
  await expect(page.getByTestId('timestamp-field')).toContainText('Červen 2025')

  await menu.getByRole('button', { name: labels.january, exact: true }).click()
  await expect(page.getByTestId('timestamp-value')).toHaveText('2025-01-01 00:00:00')
})

// #173: clear was declared but never emitted, and the button read props.modelValue
test('uncontrolled YearMonthSelector shows its clear button and emits clear', async ({ page }) => {
  const labels = LABELS['cs-CZ']
  await openExample(page)

  const field = page.getByTestId('uncontrolled-field')
  const clear = field.getByRole('button', { name: labels.clear, exact: true })
  await expect(clear).toHaveCount(0)

  await field.locator('.input-wrapper__input').click()
  const menu = page.locator('.menu').filter({ has: page.locator('.month-selector-grid') })
  await menu.getByRole('button', { name: labels.january, exact: true }).click()
  await expect(menu).toHaveCount(0)
  await expect(page.getByTestId('uncontrolled-value')).toHaveText(/^\d{4}-01$/)

  await expect(clear).toBeVisible()
  await clear.click()
  await expect(page.getByTestId('clear-count')).toHaveText('1')
  await expect(page.getByTestId('uncontrolled-value')).toHaveText('empty')
  await expect(clear).toHaveCount(0)
})

// #173: the current-month marker was hidden without a value and ignored the year
test('month grids mark the current month only in the current year', async ({ page }) => {
  await openExample(page)
  const currentIdx = await page.evaluate(() => new Date().getMonth())

  const emptyGrid = page.getByTestId('empty-grid')
  await expect(emptyGrid.getByRole('button')).toHaveCount(12)
  await expect(emptyGrid.locator('.is-selected')).toHaveCount(0)
  await expect(emptyGrid.locator('.is-current')).toHaveCount(1)
  await expect(emptyGrid.getByRole('button').nth(currentIdx)).toHaveClass(/\bis-current\b/)

  // A `null` model is empty too: it marks today's month and picks in this year
  const nullGrid = page.getByTestId('null-grid')
  await expect(nullGrid.locator('.is-selected')).toHaveCount(0)
  await expect(nullGrid.locator('.is-current')).toHaveCount(1)
  await expect(nullGrid.getByRole('button').nth(currentIdx)).toHaveClass(/\bis-current\b/)
  await nullGrid.getByRole('button').first().click()
  const currentYear = await page.evaluate(() => new Date().getFullYear())
  await expect(page.getByTestId('null-grid-value')).toHaveText(`${currentYear}-01-01 00:00`)

  const otherYearGrid = page.getByTestId('other-year-grid')
  await expect(otherYearGrid.locator('.is-selected')).toHaveCount(1)
  await expect(otherYearGrid.getByRole('button').nth(2)).toHaveClass(/\bis-selected\b/)
  await expect(otherYearGrid.locator('.is-current')).toHaveCount(0)

  // The standalone MonthSelector shows June 2024, not the current year
  await page.getByTestId('month-selector').getByRole('button', { name: LABELS['cs-CZ'].june, exact: true }).click()
  const monthMenu = page.locator('.menu')
  await expect(monthMenu).toBeVisible()
  await expect(monthMenu.locator('.is-selected')).toHaveCount(1)
  await expect(monthMenu.getByRole('button').nth(5)).toHaveClass(/\bis-selected\b/)
  await expect(monthMenu.locator('.is-current')).toHaveCount(0)
})

test('selector names render on the server without JavaScript', async ({ browser, baseURL }) => {
  const labels = LABELS['cs-CZ']
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-datepicker-and-period')
    for (const name of [labels.previousYear, labels.nextYear]) {
      await expect(page.getByTestId('year-selector').getByRole('button', { name, exact: true })).toBeVisible()
    }
    for (const name of [labels.previousMonth, labels.nextMonth]) {
      await expect(page.getByTestId('month-selector').getByRole('button', { name, exact: true })).toBeVisible()
    }
    // The month button between the chevrons is named and shows the month
    await expect(page.getByTestId('month-selector').getByRole('button', { name: labels.june, exact: true }))
      .toHaveText(monthName(labels.june))
    await expect(page.getByTestId('month-selector').getByRole('button')).toHaveCount(3)
    await expect(page.getByTestId('empty-grid').locator('.is-current')).toHaveCount(1)
    await expect(page.getByTestId('other-year-grid').locator('.is-current')).toHaveCount(0)
    // The test runs on the server's machine, so its zone and clock are the server's
    await expect(page.getByTestId('null-month-selector').getByRole('button', { name: czechMonth(new Date()), exact: true }))
      .toBeVisible()
  } finally {
    await context.close()
  }
})

// A `null` model was read as `$date(null)`, so the year showed NaN and a
// step emitted NaN, or `Invalid Date` through YearMonthSelector
test('YearSelector and YearMonthSelector step from today with a null model', async ({ page }) => {
  const labels = LABELS['cs-CZ']
  await openExample(page)
  const { year, month } = await page.evaluate(() => ({
    year: new Date().getFullYear(),
    month: String(new Date().getMonth() + 1).padStart(2, '0'),
  }))

  const selector = page.getByTestId('null-year-selector')
  await expect(selector.locator('input')).toHaveValue(String(year))
  await expect(page.getByTestId('null-year-value')).toHaveText('empty')
  await selector.getByRole('button', { name: labels.nextYear, exact: true }).click()
  await expect(page.getByTestId('null-year-value')).toHaveText(String(year + 1))
  await expect(selector.locator('input')).toHaveValue(String(year + 1))

  await page.getByTestId('null-period-field').locator('.input-wrapper__input').click()
  const menu = page.locator('.menu').filter({ has: page.locator('.month-selector-grid') })
  await expect(menu).toBeVisible()
  await expect(menu.locator('.year-selector input')).toHaveValue(String(year))
  await menu.locator('.year-selector').getByRole('button', { name: labels.previousYear, exact: true }).click()
  await expect(page.getByTestId('null-period-value')).toHaveText(`${year - 1}-${month}-01 00:00`)
})

// A `null` model left the month button without a label, so it had no name
test('MonthSelector names its month button and steps from today with a null model', async ({ page }) => {
  const labels = LABELS['cs-CZ']
  await openExample(page)
  const { name, next } = await page.evaluate(() => {
    const now = new Date()
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1)

    return {
      name: new Intl.DateTimeFormat('cs-CZ', { month: 'long' }).format(now),
      next: `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`,
    }
  })

  const selector = page.getByTestId('null-month-selector')
  await expect(selector.getByRole('button', { name, exact: true })).toBeVisible()
  await expect(page.getByTestId('null-month-value')).toHaveText('empty')
  await selector.getByRole('button', { name: labels.nextMonth, exact: true }).click()
  await expect(page.getByTestId('null-month-value')).toHaveText(next)
})

// The month labels ignored the display zone. The start of June in a
// Prague server's zone is still May in New York, so the browser hydrated May
// over the server's June
const isPragueZone = new Date('2026-05-31T22:00:00.000Z').getTimezoneOffset() === -120

test('month labels render a local instant in the server zone without JavaScript', async ({ browser, baseURL }) => {
  test.skip(!isPragueZone, 'needs the Europe/Prague zone')
  const labels = LABELS['cs-CZ']
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-datepicker-and-period')
    await expect(page.getByTestId('zone-month-selector').getByRole('button', { name: labels.june, exact: true }))
      .toBeVisible()
    await expect(page.getByTestId('zone-period-field')).toContainText('Červen 2026')
    await expect(page.getByTestId('zone-navigation').locator('[data-picker-months]')).toHaveText(labels.june)
    await expect(page.getByTestId('zone-month-grid').getByRole('button', { name: labels.june, exact: true }))
      .toHaveClass(SELECTED_CLASS)
    // 23:30 UTC on New Year's Eve is already the new year in Prague
    await expect(page.getByTestId('zone-year-selector').locator('input')).toHaveValue('2027')
  } finally {
    await context.close()
  }
})

test('month labels show a local instant in the browser zone after hydration without a mismatch', async ({ browser, baseURL }) => {
  test.skip(!isPragueZone, 'needs the Europe/Prague zone')
  const labels = LABELS['cs-CZ']
  const hydrated = await createObservedContext(browser, { baseURL, timezoneId: 'America/New_York' })
  try {
    const page = await hydrated.newPage()
    await openExample(page)
    await expect(page.getByTestId('zone-month-selector').getByRole('button', { name: labels.may, exact: true }))
      .toBeVisible()
    await expect(page.getByTestId('zone-period-field')).toContainText('Květen 2026')
    await expect(page.getByTestId('zone-navigation').locator('[data-picker-months]')).toHaveText(labels.may)
    // The grid hydrates with the server's month selected, then moves to the browser's month
    await expect(page.getByTestId('zone-month-grid').getByRole('button', { name: labels.may, exact: true }))
      .toHaveClass(SELECTED_CLASS)
    await expect(page.getByTestId('zone-month-grid').getByRole('button', { name: labels.june, exact: true }))
      .not
      .toHaveClass(SELECTED_CLASS)
    // The year hydrates as the server's 2027, then shows New York's 2026
    await expect(page.getByTestId('zone-year-selector').locator('input')).toHaveValue('2026')
  } finally {
    // Closing asserts the diagnostics, including any hydration mismatch
    await hydrated.close()
  }
})

// Today was read in the browser's zone, so in the first hours of a Prague month
// a browser in New York hydrated the previous month over the server's one
test('null month models hydrate today in the server zone near a month boundary', async ({ browser, baseURL }) => {
  test.skip(!isPragueZone, 'needs the Europe/Prague zone')
  const now = new Date()
  // The server's real month began at least half an hour earlier in Prague,
  // while New York is still in the month before
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 30)
  const hydrated = await createObservedContext(browser, { baseURL, timezoneId: 'America/New_York' })
  try {
    const page = await hydrated.newPage()
    await page.clock.setFixedTime(monthStart)
    await openExample(page)
    const browserMonth = czechMonth(monthStart, 'America/New_York')
    expect(browserMonth).not.toBe(czechMonth(monthStart))
    await expect(page.getByTestId('null-month-selector').getByRole('button', { name: browserMonth, exact: true }))
      .toBeVisible()
  } finally {
    // Closing asserts the diagnostics, including any hydration mismatch
    await hydrated.close()
  }
})

// In UTC mode today was read in the browser's zone while the model's month was UTC,
// so at the start of a UTC month a browser in New York marked the month before
test('a null UTC month grid marks the UTC month as current in another zone', async ({ browser, baseURL }) => {
  const now = new Date()
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 30))
  const hydrated = await createObservedContext(browser, { baseURL, timezoneId: 'America/New_York' })
  try {
    const page = await hydrated.newPage()
    await page.clock.setFixedTime(monthStart)
    await page.goto('/cs-CZ/release-datepicker-and-period?utc=true')
    await expect(page.getByTestId('release-period-example')).toHaveAttribute('data-ready', 'true')
    const utcMonth = czechMonth(monthStart, 'UTC')
    expect(utcMonth).not.toBe(czechMonth(monthStart, 'America/New_York'))
    const grid = page.getByTestId('null-utc-grid')
    await expect(grid.getByRole('button', { name: utcMonth, exact: true })).toHaveClass(/(?:^|\s)is-current(?:\s|$)/)
    await expect(grid.locator('.is-current')).toHaveCount(1)
  } finally {
    // Closing asserts the diagnostics: the dev build reports the hydration class
    // mismatch, while production keeps the server's classes without a warning
    await hydrated.close()
  }
})
