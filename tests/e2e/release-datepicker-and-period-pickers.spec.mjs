import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const LABELS = {
  'cs-CZ': {
    previousMonth: 'Předchozí měsíc',
    nextMonth: 'Další měsíc',
    previousYear: 'Předchozí rok',
    nextYear: 'Další rok',
    year: 'Rok',
    earlierYears: 'Dřívější roky',
    laterYears: 'Pozdější roky',
    today: 'Dnes',
    weekdays: ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'],
    months: { 0: 'leden', 5: 'červen', 6: 'červenec', 11: 'prosinec' },
  },
  'en-US': {
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    previousYear: 'Previous year',
    nextYear: 'Next year',
    year: 'Year',
    earlierYears: 'Earlier years',
    laterYears: 'Later years',
    today: 'Today',
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    months: { 0: 'January', 5: 'June', 6: 'July', 11: 'December' },
  },
}

// Month and weekday labels are CSS-capitalized; their text keeps the
// formatter's case
function monthLabel(name) {
  return new RegExp(`^\\s*${name}\\s*$`, 'i')
}

// -----------------------------------------------------------------------------
// DatePicker month navigation
// -----------------------------------------------------------------------------

for (const locale of ['cs-CZ', 'en-US']) {
  test(`DatePicker month chevrons cross the year boundary and keep the selection (${locale})`, async ({ page }) => {
    const labels = LABELS[locale]
    // A fake clock checks the quiet period after load without waiting for it
    await page.clock.install()
    await page.goto(`/${locale}/vdom-date-picker-events`)
    await expect(page.getByTestId('date-picker-events')).toHaveAttribute('data-ready', 'true')

    const picker = page.getByTestId('date-picker')
    const previous = picker.locator('[data-picker-previous-month]')
    const next = picker.locator('[data-picker-next-month]')
    const label = picker.locator('[data-picker-months]')
    const year = picker.locator('[data-picker-years]')
    const days = picker.locator('[data-slot="grid"]:not([inert])')
    const updates = page.getByTestId('period-updates')
    const periodMonth = page.getByTestId('period-month')
    // The VDOM owner feeds the picker events derived from its period
    const eventDays = days.locator('[data-slot="day"]:has(.period-event) [data-slot="day-no"]')

    // The chevrons were announced as "Previous Months" / "Předchozí Měsíce"
    await expect(previous).toHaveAccessibleName(labels.previousMonth)
    await expect(next).toHaveAccessibleName(labels.nextMonth)
    await expect(picker.locator('[data-picker-previous]')).toHaveAccessibleName(labels.previousYear)
    await expect(picker.locator('[data-picker-next]')).toHaveAccessibleName(labels.nextYear)
    await expect(year).toHaveAccessibleName(labels.year)

    await expect(periodMonth).toHaveText('2026-06')
    await expect(label).toHaveText(monthLabel(labels.months[5]))
    await expect(year).toHaveValue('2026')
    await expect(days.locator('[data-slot="day"][data-selected]:not([data-outside]) [data-slot="day-no"]')).toHaveText(['15'])
    await expect(eventDays).toHaveText(['3', '16'])

    // The picker announces its initial period exactly once, and re-rendering
    // the owner with new events does not emit the unchanged period again
    await expect(updates).toHaveText('1')
    const baseline = 1
    await page.clock.runFor(500)
    await expect(updates).toHaveText(String(baseline))

    const backwards = ['2026-05', '2026-04', '2026-03', '2026-02', '2026-01', '2025-12']
    for (const [idx, expected] of backwards.entries()) {
      await previous.click()
      await expect(periodMonth).toHaveText(expected)
      // One navigation emits update:period exactly once
      await expect(updates).toHaveText(String(baseline + idx + 1))
      if (idx === 0) {
        await expect(eventDays).toHaveText(['3', '16'])
        await page.clock.runFor(300)
        await expect(updates).toHaveText(String(baseline + 1))
      }
    }

    await expect(label).toHaveText(monthLabel(labels.months[11]))
    await expect(year).toHaveValue('2025')
    const december = days.locator('[data-slot="day"]:not([data-outside]) [data-slot="day-no"]')
    await expect(december).toHaveCount(31)
    await expect(december.first()).toHaveText('1')
    await expect(december.last()).toHaveText('31')
    // 15 June is not shown, so nothing in December may look selected
    await expect(picker.locator('[data-slot="day"][data-selected]')).toHaveCount(0)

    await next.click()
    await expect(periodMonth).toHaveText('2026-01')
    await expect(updates).toHaveText(String(baseline + 7))
    await expect(label).toHaveText(monthLabel(labels.months[0]))
    await expect(year).toHaveValue('2026')
    await expect(days.locator('[data-slot="day"]:not([data-outside]) [data-slot="day-no"]')).toHaveCount(31)
    await expect(picker.locator('[data-slot="day"][data-selected]')).toHaveCount(0)

    for (let idx = 0; idx < 5; idx++) {
      await next.click()
    }
    await expect(periodMonth).toHaveText('2026-06')
    await expect(updates).toHaveText(String(baseline + 12))
    await expect(label).toHaveText(monthLabel(labels.months[5]))
    await expect(days.locator('[data-slot="day"][data-selected]:not([data-outside]) [data-slot="day-no"]')).toHaveText(['15'])

    // The year chevrons keep the month and emit once each
    await picker.locator('[data-picker-next]').click()
    await expect(periodMonth).toHaveText('2027-06')
    await expect(updates).toHaveText(String(baseline + 13))
    await expect(label).toHaveText(monthLabel(labels.months[5]))
    await expect(year).toHaveValue('2027')
    await expect(picker.locator('[data-slot="day"][data-selected]')).toHaveCount(0)
    await picker.locator('[data-picker-previous]').click()
    await expect(periodMonth).toHaveText('2026-06')
    await expect(updates).toHaveText(String(baseline + 14))
    await expect(year).toHaveValue('2026')
    await expect(days.locator('[data-slot="day"][data-selected]:not([data-outside]) [data-slot="day-no"]')).toHaveText(['15'])
  })
}

test('DatePicker events and localized navigation render on the server', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vdom-date-picker-events')
    await expect(page.getByTestId('period-month')).toHaveText('2026-06')
    await expect(page.getByTestId('date-picker').locator('[data-slot="day"]:has(.period-event) [data-slot="day-no"]')).toHaveText(['3', '16'])
    await expect(page.getByRole('link', { name: 'DatePicker · události z VDOM rodiče', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vdom-date-picker-events')
  } finally {
    await context.close()
  }
})

// The calendar text of DateInput; the remount and slot contract stays in
// vapor-date-time-inputs.spec.mjs
for (const locale of ['cs-CZ', 'en-US']) {
  test(`DateInput calendar is localized and steps months from its chevrons (${locale})`, async ({ page }) => {
    const labels = LABELS[locale]
    await page.goto(`/${locale}/vapor-date-time-inputs`)
    await expect(page.getByTestId('date-time-example')).toHaveAttribute('data-ready', 'true')

    await page.getByTestId('date-field').locator('input').click()
    const menu = page.locator('.menu')
    await expect(menu).toHaveAttribute('data-state', 'open')

    await expect(menu.locator('[data-picker-months]')).toHaveText(monthLabel(labels.months[5]))
    await expect(menu.locator('[data-picker-years]')).toHaveValue('2026')
    await expect(menu.locator('[data-slot="weekday"]')).toHaveText(labels.weekdays.map(monthLabel))
    await expect(menu.locator('.date-picker-controls').getByRole('button', { name: labels.today, exact: true }))
      .toBeVisible()
    // 1 June 2026 is a Monday, so it sits under the first weekday label
    const june = menu.locator('[data-slot="grid"]:not([inert]) [data-slot="day"]')
    await expect(june.nth(0).locator('[data-slot="day-no"]')).toHaveText('1')
    await expect(june.nth(0)).not.toHaveAttribute('data-outside')

    await menu.getByRole('button', { name: labels.nextMonth, exact: true }).click()
    await expect(menu.locator('[data-picker-months]')).toHaveText(monthLabel(labels.months[6]))
    await menu.getByRole('button', { name: labels.previousMonth, exact: true }).click()
    await expect(menu.locator('[data-picker-months]')).toHaveText(monthLabel(labels.months[5]))
    await expect(page.getByTestId('date-value')).toHaveText('2026-06-15')

    // The year page chevrons were "Předchozí Let" / "Previous Years"
    await menu.locator('[data-picker-years]').click()
    await expect(menu.locator('[data-picker-year-grid]')).toBeVisible()
    await expect(menu.locator('[data-picker-previous-years]')).toHaveAccessibleName(labels.earlierYears)
    await expect(menu.locator('[data-picker-next-years]')).toHaveAccessibleName(labels.laterYears)
  })
}

// -----------------------------------------------------------------------------
// VerticalScrollPicker (TimeInput desktop menu)
// -----------------------------------------------------------------------------

// What the user sees in each wheel: the item under the indicator centre and
// how far its centre is from the indicator centre
function readWheels(page) {
  return page.locator('.menu .scroll-picker').evaluateAll(pickers => pickers.map(picker => {
    const scroller = picker.querySelector('.scroll-picker__scroller')
    const indicator = picker.querySelector('.scroll-picker__indicator').getBoundingClientRect()
    const x = indicator.left + indicator.width / 2
    const y = indicator.top + indicator.height / 2
    // The indicator and shades are pointer-events: none, so the hit is the item
    const item = document.elementFromPoint(x, y)?.closest('.scroll-picker__item')
    const itemRect = item?.getBoundingClientRect()

    return {
      text: item?.textContent.trim() ?? null,
      index: Math.round(scroller.scrollTop / 40),
      offset: itemRect ? Math.abs(itemRect.top + itemRect.height / 2 - y) <= 1 : false,
    }
  }))
}

function wheel(text) {
  return { text, index: Number(text), offset: true }
}

async function openTimeMenu(page) {
  // A mouse click keeps the desktop branch (no touch header inputs)
  await page.getByTestId('time-field').locator('input').click()
  const menu = page.locator('.menu').filter({ has: page.locator('.scroll-picker') })
  await expect(menu).toBeVisible()
  await expect(menu.locator('.scroll-picker')).toHaveCount(2)

  return menu
}

test('time wheels scroll the current value under the indicator when the menu opens', async ({ page }) => {
  // A fake clock runs the wheels' scroll idle without waiting for it
  await page.clock.install()
  await page.goto('/cs-CZ/vapor-date-time-inputs')
  await expect(page.getByTestId('date-time-example')).toHaveAttribute('data-ready', 'true')

  const menu = await openTimeMenu(page)
  // An unsynced wheel stays at scrollTop 0 and shows "00"
  await expect.poll(() => readWheels(page)).toEqual([wheel('14'), wheel('30')])
  // Past the 240ms scroll idle: settling on the synced position emits nothing
  await page.clock.runFor(400)
  await expect(page.getByTestId('time-value')).toHaveText('14:30')
  await expect(menu.locator('input')).toHaveCount(0)

  // A model change while open moves both wheels
  await menu.getByText('Morning', { exact: true }).click()
  await expect(page.getByTestId('time-value')).toHaveText('09:15')
  await expect.poll(() => readWheels(page)).toEqual([wheel('09'), wheel('15')])

  await page.keyboard.press('Escape')
  await expect(page.locator('.menu')).toHaveCount(0)

  // Reopening syncs to a value that changed while the menu was closed
  await page.getByRole('button', { name: 'Replace time', exact: true }).click()
  await expect(page.getByTestId('time-value')).toHaveText('23:10')
  await openTimeMenu(page)
  await expect.poll(() => readWheels(page)).toEqual([wheel('23'), wheel('10')])
  await page.clock.runFor(400)
  await expect(page.getByTestId('time-value')).toHaveText('23:10')
})

test('clicking a wheel item selects it, centres it and keeps the input focused', async ({ page }) => {
  await page.clock.install()
  await page.goto('/cs-CZ/vapor-date-time-inputs')
  await expect(page.getByTestId('date-time-example')).toHaveAttribute('data-ready', 'true')

  const time = page.getByTestId('time-field').locator('input')
  const menu = await openTimeMenu(page)
  await expect.poll(() => readWheels(page)).toEqual([wheel('14'), wheel('30')])

  const hours = menu.locator('.scroll-picker').first()
  await hours.locator('.scroll-picker__item').getByText('16', { exact: true }).click()
  await expect(page.getByTestId('time-value')).toHaveText('16:30')
  await expect(time).toHaveValue('16:30')
  await expect.poll(() => readWheels(page)).toEqual([wheel('16'), wheel('30')])

  const minutes = menu.locator('.scroll-picker').last()
  await minutes.locator('.scroll-picker__item').getByText('28', { exact: true }).click()
  await expect(page.getByTestId('time-value')).toHaveText('16:28')
  await expect.poll(() => readWheels(page)).toEqual([wheel('16'), wheel('28')])

  // The wheels sit inside mousedown.stop.prevent: the menu stays open and the
  // input keeps focus, and the idle settle does not move the value again
  await page.clock.runFor(400)
  await expect(page.getByTestId('time-value')).toHaveText('16:28')
  await expect(menu).toBeVisible()
  await expect(time).toBeFocused()
})

test('time wheels sync and select by tap in the touch dialog', async ({ browser, browserName, baseURL }) => {
  const context = await createObservedContext(browser, {
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    ...(browserName !== 'firefox' && { isMobile: true }),
  })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-date-time-inputs')
    await expect(page.getByTestId('date-time-example')).toHaveAttribute('data-ready', 'true')
    await page.getByTestId('time-field').locator('input').tap()
    const dialog = page.locator('.dialog__wrapper')
    await expect(dialog).toBeVisible()
    const wheels = () => dialog.locator('.scroll-picker').evaluateAll(pickers => pickers.map(picker => {
      const scroller = picker.querySelector('.scroll-picker__scroller')
      const indicator = picker.querySelector('.scroll-picker__indicator').getBoundingClientRect()
      const item = document.elementFromPoint(indicator.left + indicator.width / 2, indicator.top + indicator.height / 2)
        ?.closest('.scroll-picker__item')

      return { text: item?.textContent.trim() ?? null, index: Math.round(scroller.scrollTop / 40) }
    }))
    await expect.poll(wheels).toEqual([{ text: '14', index: 14 }, { text: '30', index: 30 }])

    await dialog.locator('.scroll-picker').first().locator('.scroll-picker__item').getByText('16', { exact: true }).tap()
    await expect(page.getByTestId('time-value')).toHaveText('16:30')
    await expect.poll(wheels).toEqual([{ text: '16', index: 16 }, { text: '30', index: 30 }])
    // The header inputs follow the wheel
    await expect(dialog.locator('input').first()).toHaveValue('16')

    await dialog.locator('input').last().fill('45')
    await expect(page.getByTestId('time-value')).toHaveText('16:45')
    await expect.poll(wheels).toEqual([{ text: '16', index: 16 }, { text: '45', index: 45 }])
    // A shortcut tapped in the dialog sets the value
    await dialog.getByText('Morning', { exact: true }).tap()
    await expect(page.getByTestId('time-value')).toHaveText('09:15')
  } finally {
    await context.close()
  }
})

// -----------------------------------------------------------------------------
// DatePicker #controls slot (DateTimeFullInput)
// -----------------------------------------------------------------------------

// The footer that replaces the Today button
test('DatePicker controls slot replaces Today and its actions reach the model', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-datetime-full?utc=true')
  await expect(page.getByTestId('datetime-full-example')).toHaveAttribute('data-ready', 'true')

  const value = page.getByTestId('datetime-full-value')
  await page.getByTestId('datetime-full-field').locator('input').click()
  const controls = page.locator('.datetime-full-picker .date-picker-controls')
  await expect(controls).toBeVisible()
  await expect(controls.getByRole('button')).toHaveText(['Odebrat', 'Nyní'])
  await expect(page.locator('.menu').getByRole('button', { name: 'Dnes', exact: true })).toHaveCount(0)

  await controls.getByRole('button', { name: 'Odebrat', exact: true }).click()
  await expect(value).toHaveText('empty')

  await controls.getByRole('button', { name: 'Nyní', exact: true }).click()
  const before = Date.now()
  await expect(value).toHaveText(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/)
  const stored = Date.parse((await value.textContent()).replace('Z', ':00Z'))
  // Stored at minute precision, within the minute the click happened
  expect(Math.abs(stored - before)).toBeLessThan(2 * 60_000)
})

// -----------------------------------------------------------------------------
// DatePicker.sync() through DateInput
// -----------------------------------------------------------------------------

// Supersedes vapor-datetime-full.spec.mjs:90-92, whose sync kept the month
test('typing a date in another month moves the open calendar to it', async ({ page }) => {
  const labels = LABELS['cs-CZ']
  await page.goto('/cs-CZ/vapor-date-time-inputs')
  await expect(page.getByTestId('date-time-example')).toHaveAttribute('data-ready', 'true')

  const date = page.getByTestId('date-field').locator('input')
  await date.click()
  const menu = page.locator('.menu')
  await expect(menu).toHaveAttribute('data-state', 'open')
  await menu.getByRole('button', { name: labels.previousMonth, exact: true }).click()
  await expect(menu.locator('[data-picker-months]')).toHaveText(monthLabel('květen'))

  await date.fill('21.09.2027')
  await expect(page.getByTestId('date-value')).toHaveText('2027-09-21')
  await expect(menu.locator('[data-picker-months]')).toHaveText(monthLabel('září'))
  await expect(menu.locator('[data-picker-years]')).toHaveValue('2027')
  await expect(menu.locator('[data-slot="grid"]:not([inert]) [data-slot="day"][data-selected]:not([data-outside]) [data-slot="day-no"]'))
    .toHaveText(['21'])
  await expect(date).toBeFocused()
})

// -----------------------------------------------------------------------------
// YearSelector and YearMonthSelector
// -----------------------------------------------------------------------------

// vapor-year-selector.spec.mjs never exercised the exposed sync()
test('YearSelector sync() drops the draft year and stops a running hold', async ({ page }) => {
  // A fake clock runs the hold's repeat timers without waiting for them
  await page.clock.install()
  await page.goto('/cs-CZ/release-datepicker-and-period')
  await expect(page.getByTestId('release-period-example')).toHaveAttribute('data-ready', 'true')

  const input = page.getByTestId('year-selector').locator('input')
  const menu = page.locator('.year-options')
  const years = menu.locator('[name="year"]')
  const sync = () => page.evaluate(() => window.dispatchEvent(new Event('release-year-sync')))

  await input.click()
  await menu.dispatchEvent('wheel', { deltaY: 50 })
  await menu.dispatchEvent('wheel', { deltaY: 50 })
  await expect(input).toHaveValue('2026')
  await expect(years).toHaveText(['2024', '2025', '2026', '2027', '2028'])

  await sync()
  await expect(input).toHaveValue('2024')
  await expect(years).toHaveText(['2022', '2023', '2024', '2025', '2026'])
  await expect(menu).toBeVisible()

  await menu.locator('[name="increment"]').dispatchEvent('pointerdown', { pointerId: 1 })
  await expect.poll(async () => Number(await input.inputValue())).toBeGreaterThan(2024)
  await sync()
  await expect(input).toHaveValue('2024')
  // Longer than the 120ms repeat period: sync() also paused the hold
  await page.clock.runFor(260)
  await expect(input).toHaveValue('2024')
  await expect(menu).toBeVisible()
  await expect(page.getByTestId('year-value')).toHaveText('2024-06-15')
})

// vapor-year-selector.spec.mjs skipped the chevrons on mobile instead of
// asserting that they are gone
test('YearSelector hides its chevrons on a phone and keeps the year input', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/cs-CZ/vapor-year-selector')
  await expect(page.getByTestId('year-example')).toHaveAttribute('data-ready', 'true')

  const selector = page.getByTestId('year-selector')
  await expect(selector.locator('.previous-year')).toBeHidden()
  await expect(selector.locator('.next-year')).toBeHidden()
  await selector.locator('input').fill('2027')
  await expect(page.getByTestId('selected-date')).toHaveText('2027-06-15')

  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(selector.locator('.previous-year')).toBeVisible()
  await expect(selector.locator('.next-year')).toBeVisible()
})

test('YearMonthSelector keeps the year chosen in its menu when a month is picked', async ({ page }) => {
  const labels = LABELS['cs-CZ']
  await page.goto('/cs-CZ/vapor-date-time-inputs')
  await expect(page.getByTestId('date-time-example')).toHaveAttribute('data-ready', 'true')

  const field = page.getByTestId('year-month-field')
  const value = page.getByTestId('year-month-value')
  await expect(field).toContainText('Červen 2026')
  await field.locator('.input-wrapper__input').click()
  const menu = page.locator('.menu').filter({ has: page.locator('.month-selector-grid') })
  await expect(menu).toBeVisible()
  const grid = menu.locator('.month-selector-grid')
  await expect(grid.getByRole('button').nth(5)).toHaveClass(/\bis-selected\b/)

  await menu.locator('.year-selector').getByRole('button', { name: labels.nextYear, exact: true }).click()
  await expect(value).toHaveText('2027-06')
  await expect(menu.locator('.year-selector input')).toHaveValue('2027')

  // The chevron took focus; returning it to the field reopened the picker
  await grid.getByRole('button', { name: labels.months[0], exact: true }).click()
  await expect(value).toHaveText('2027-01')
  await expect(menu).toHaveCount(0)
  await expect(field).toContainText('Leden 2027')
  await expect(field.locator('[data-slot="control"]')).toBeFocused()

  await field.locator('.input-wrapper__input').click()
  await expect(menu.locator('.year-selector input')).toHaveValue('2027')
  await expect(grid.locator('.is-selected')).toHaveCount(1)
  await expect(grid.getByRole('button').first()).toHaveClass(/\bis-selected\b/)

  // The same through the typed year
  await menu.locator('.year-selector input').fill('2030')
  await expect(value).toHaveText('2030-01')
  await grid.getByRole('button', { name: 'březen', exact: true }).click()
  await expect(value).toHaveText('2030-03')
  await expect(menu).toHaveCount(0)
  await expect(field).toContainText('Březen 2030')
  await expect(field.locator('[data-slot="control"]')).toBeFocused()
})
