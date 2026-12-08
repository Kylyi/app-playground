import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const DISPLAY = {
  'cs-CZ': { low: '10.03.2026', high: '25.03.2026', picked: '16.03.2026', replaced: '05.11.2026', month: /březen/i },
  'en-US': { low: '03/10/2026', high: '03/25/2026', picked: '03/16/2026', replaced: '11/05/2026', month: /march/i },
}

function selectedDay(scope) {
  return scope.locator('[data-slot="day"][data-selected] [data-slot="day-no"]')
}

function day(scope, dayOfMonth) {
  return scope.locator('[data-slot="day"]').filter({ has: scope.page().locator('[data-slot="day-no"]').getByText(dayOfMonth, { exact: true }) })
}

// #203: a `format` other than YYYY-MM-DD must be read back through its pattern
for (const locale of ['cs-CZ', 'en-US']) {
  test(`DateInput reads a DD.MM.YYYY model through its pattern (${locale})`, async ({ page }) => {
    const display = DISPLAY[locale]
    await page.goto(`/${locale}/release-date-time`)
    await expect(page.getByTestId('release-date-time-example')).toHaveAttribute('data-ready', 'true')
    const low = page.getByTestId('format-low-field').locator('input')
    const high = page.getByTestId('format-high-field').locator('input')
    await expect(low).toHaveValue(display.low)
    await expect(high).toHaveValue(display.high)

    await low.click()
    const menu = page.locator('.menu')
    await expect(menu).toHaveAttribute('data-state', 'open')
    await expect(selectedDay(menu)).toHaveText('10')
    await expect(menu.locator('button[data-picker-months]').first()).toHaveText(display.month)
    await expect(menu.locator('input[data-picker-years]')).toHaveValue('2026')
    await day(menu, '16').click()
    await expect(page.getByTestId('format-low-value')).toHaveText('16.03.2026')
    await expect(low).toHaveValue(display.picked)
    await expect(menu).toHaveCount(0)

    await page.getByRole('button', { name: 'Replace low day', exact: true }).click()
    await expect(low).toHaveValue(display.replaced)
    await expect(page.getByTestId('format-low-value')).toHaveText('05.11.2026')

    await high.click()
    await expect(menu).toHaveAttribute('data-state', 'open')
    await expect(selectedDay(menu)).toHaveText('25')
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('format-high-value')).toHaveText('25.03.2026')
  })
}

test('DateInput renders a DD.MM.YYYY model through its pattern in SSR', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-date-time')
    await expect(page.getByTestId('format-low-field').locator('input')).toHaveValue('10.03.2026')
    await expect(page.getByTestId('format-high-field').locator('input')).toHaveValue('25.03.2026')
  } finally {
    await context.close()
  }
})

// #203: without a `utc` prop the inputs follow the public runtime `useUtc`.
// The fixture instant is the 15th in UTC and the 16th in the local zone.
const RUNTIME_UTC = {
  off: { query: '', date: '16.06.2026', dateTime: '16.06.2026 01:30', day: '16', picked: '2026-06-19T22:00:00.000Z' },
  on: { query: '?utc=true', date: '15.06.2026', dateTime: '15.06.2026 23:30', day: '15', picked: '2026-06-20T00:00:00.000Z' },
}

for (const [mode, expected] of Object.entries(RUNTIME_UTC)) {
  test(`date inputs follow the runtime useUtc default (${mode})`, async ({ page }) => {
    test.skip(new Date('2026-06-15T23:30:00.000Z').getTimezoneOffset() !== -120, 'needs the Europe/Prague zone')
    await page.goto(`/cs-CZ/release-date-time${expected.query}`)
    const example = page.getByTestId('release-date-time-example')
    await expect(example).toHaveAttribute('data-ready', 'true')
    await expect(example).toHaveAttribute('data-runtime-utc', String(mode === 'on'))
    await expect(page.getByTestId('runtime-utc-date-field').locator('input')).toHaveValue(expected.date)
    await expect(page.getByTestId('runtime-utc-datetime-field').locator('input')).toHaveValue(expected.dateTime)
    const picker = page.getByTestId('runtime-utc-picker')
    await expect(selectedDay(picker)).toHaveText(expected.day)
    await day(picker, '20').click()
    await expect(page.getByTestId('runtime-utc-picker-value')).toHaveText(expected.picked)
  })

  test(`date inputs render the runtime useUtc default in SSR (${mode})`, async ({ browser, baseURL }) => {
    test.skip(new Date('2026-06-15T23:30:00.000Z').getTimezoneOffset() !== -120, 'needs the Europe/Prague zone')
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(`/cs-CZ/release-date-time${expected.query}`)
      await expect(page.getByTestId('runtime-utc-date-field').locator('input')).toHaveValue(expected.date)
      await expect(page.getByTestId('runtime-utc-datetime-field').locator('input')).toHaveValue(expected.dateTime)
      await expect(selectedDay(page.getByTestId('runtime-utc-picker'))).toHaveText(expected.day)
    } finally {
      await context.close()
    }
  })
}

// DatePicker read "today", the month an empty picker opens on, stored
// instants, event dates and day rules in the zone the code runs in, so a
// browser on another calendar date than the server rendered other cells. The
// fixture renders the server's zone, read once per test, and every expected
// day is computed for the zones the test runs at that moment.
async function getServerTimeZone(request) {
  const html = await (await request.get('/cs-CZ/release-date-time')).text()
  const zone = html.match(/data-server-time-zone="([^"]+)"/)?.[1]
  expect(zone, 'the fixture renders the server zone').toBeTruthy()

  return zone
}

function getCalendarDate(timeZone, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(date)
  const part = type => Number(parts.find(item => item.type === type).value)

  return { year: part('year'), month: part('month'), day: String(part('day')) }
}

function isSameCalendarDate(date, timeZones) {
  const [first, ...rest] = timeZones.map(timeZone => JSON.stringify(getCalendarDate(timeZone, date)))

  return rest.every(value => value === first)
}

// UTC+14 and UTC-11 are 25 hours apart, so at every moment the server's date
// differs from the date in at least one of them. Only during the two minutes
// before the server's midnight does neither keep differing for the margin
const OTHER_DAY_ZONES = ['Pacific/Kiritimati', 'Pacific/Pago_Pago']
const OTHER_DAY_MARGIN = 2 * 60 * 1000

/** A browser zone on another calendar date than the server, now and for the margin. */
async function getOtherDayZone(serverTimeZone) {
  for (;;) {
    const now = Date.now()
    const timeZone = OTHER_DAY_ZONES.find(zone => [now, now + OTHER_DAY_MARGIN]
      .every(time => !isSameCalendarDate(new Date(time), [zone, serverTimeZone])))

    if (timeZone) {
      return timeZone
    }

    // Let the server's midnight pass; the tests waiting here are marked slow
    await new Promise(resolve => setTimeout(resolve, 10000))
  }
}

function getMonthLabel({ year, month }) {
  return new Intl.DateTimeFormat('cs-CZ', { month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, month - 1, 15)))
}

function todayCells(scope) {
  return scope.locator('[data-slot="day"][data-today] [data-slot="day-no"]')
}

test('DatePicker renders today and a stored instant in the server zone without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-date-time')
    const serverTimeZone = await page.getByTestId('release-date-time-example').getAttribute('data-server-time-zone')
    const today = getCalendarDate(serverTimeZone)
    const picker = page.getByTestId('empty-picker')
    await expect(picker.locator('[data-picker-months]')).toHaveText(getMonthLabel(today))
    await expect(todayCells(picker)).toHaveText([today.day])
    await expect(picker.locator('[data-slot="day"][data-today]')).not.toHaveAttribute('data-outside')
    const instantDay = getCalendarDate(serverTimeZone, new Date('2026-06-15T23:30:00.000Z')).day
    await expect(selectedDay(page.getByTestId('runtime-utc-picker'))).toHaveText(instantDay)
  } finally {
    await context.close()
  }
})

test('DatePicker shows the browser\'s today after hydration without a mismatch', async ({ browser, baseURL, request }) => {
  // Waits for the server's midnight when the test starts right before it
  test.slow()
  const serverTimeZone = await getServerTimeZone(request)
  const browserTimeZone = await getOtherDayZone(serverTimeZone)
  const today = getCalendarDate(browserTimeZone)
  const hydrated = await createObservedContext(browser, { baseURL, timezoneId: browserTimeZone })
  try {
    const page = await hydrated.newPage()
    await page.goto('/cs-CZ/release-date-time')
    await expect(page.getByTestId('release-date-time-example')).toHaveAttribute('data-ready', 'true')
    expect(isSameCalendarDate(new Date(), [browserTimeZone, serverTimeZone]), 'the server is on another date').toBe(false)
    const picker = page.getByTestId('empty-picker')
    // Hydrated with the server's today and month, then moved to the browser's
    await expect(picker.locator('[data-picker-months]')).toHaveText(getMonthLabel(today))
    await expect(todayCells(picker)).toHaveText([today.day])
    await expect(picker.locator('[data-slot="day"][data-today]')).not.toHaveAttribute('data-outside')
    await expect(page.getByTestId('empty-picker-value')).toHaveText('empty')

    // "Today" selects the browser's calendar date
    await picker.getByRole('button', { name: 'Dnes', exact: true }).click()
    await expect(selectedDay(picker)).toHaveText(today.day)
  } finally {
    // Closing asserts the diagnostics, including any hydration mismatch
    await hydrated.close()
  }
})

test('a UTC DatePicker marks the browser\'s today after hydration without a mismatch', async ({ browser, baseURL, request }) => {
  test.slow()
  const serverTimeZone = await getServerTimeZone(request)
  const browserTimeZone = await getOtherDayZone(serverTimeZone)
  const today = getCalendarDate(browserTimeZone)
  const hydrated = await createObservedContext(browser, { baseURL, timezoneId: browserTimeZone })
  try {
    const page = await hydrated.newPage()
    await page.goto('/cs-CZ/release-date-time?utc=true')
    await expect(page.getByTestId('release-date-time-example')).toHaveAttribute('data-ready', 'true')
    expect(isSameCalendarDate(new Date(), [browserTimeZone, serverTimeZone]), 'the server is on another date').toBe(false)
    const picker = page.getByTestId('empty-picker')
    // A UTC picker opens on the UTC month, the same one in every zone
    await expect(picker.locator('[data-picker-months]')).toHaveText(getMonthLabel(getCalendarDate('UTC')))
    // Today is still the browser's calendar date: marked when that date is in
    // the UTC month, and nowhere in the month otherwise
    const utcMonth = getCalendarDate('UTC')
    const todayShown = today.year === utcMonth.year && today.month === utcMonth.month
    await expect(picker.locator('[data-slot="day"]:not([data-outside])[data-today] [data-slot="day-no"]')).toHaveText(todayShown ? [today.day] : [])
    // Nothing else is marked: at most one today cell, in or out of the month
    await expect.poll(async () => {
      const days = await todayCells(picker).allTextContents()

      return days.every(day => day.trim() === today.day) && days.length <= 1
    }).toBe(true)
    await expect(selectedDay(page.getByTestId('runtime-utc-picker'))).toHaveText('15')
  } finally {
    await hydrated.close()
  }
})

// The stored instant, the event and the day rules of `?instants=true` are all
// at 23:30 UTC, so the zone that puts them on another day than the server
// does not depend on the time of day
const INSTANTS = {
  stored: '2026-06-15T23:30:00.000Z',
  event: '2026-06-15T23:30:00.000Z',
  disabled: '2026-06-10T23:30:00.000Z',
  allowed: '2026-06-05T23:30:00.000Z',
}

function getInstantDays(timeZone) {
  return Object.fromEntries(Object.entries(INSTANTS)
    .map(([name, instant]) => [name, getCalendarDate(timeZone, new Date(instant)).day]))
}

async function expectInstantDays(page, days) {
  await expect(selectedDay(page.getByTestId('runtime-utc-picker'))).toHaveText(days.stored)
  const rules = page.getByTestId('instant-rules-picker')
  await expect(rules.locator('[data-slot="day"]:has(.instant-event) [data-slot="day-no"]')).toHaveText([days.event])
  await expect(rules.locator('[data-slot="day"][data-disabled] [data-slot="day-no"]')).toHaveText([days.disabled])
  await expect(page.getByTestId('instant-allowed-picker').locator('[data-slot="day"]:not([data-disabled]) [data-slot="day-no"]'))
    .toHaveText([days.allowed])
}

test('DatePicker renders instant events and day rules in the server zone without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-date-time?instants=true')
    const serverTimeZone = await page.getByTestId('release-date-time-example').getAttribute('data-server-time-zone')
    await expectInstantDays(page, getInstantDays(serverTimeZone))
  } finally {
    await context.close()
  }
})

test('DatePicker shows instant events and day rules in the browser zone after hydration without a mismatch', async ({ browser, baseURL, request }) => {
  const serverTimeZone = await getServerTimeZone(request)
  const browserTimeZone = OTHER_DAY_ZONES.find(zone => Object.values(INSTANTS)
    .every(instant => !isSameCalendarDate(new Date(instant), [zone, serverTimeZone])))
  expect(browserTimeZone, 'a zone that puts the instants on another day than the server').toBeTruthy()
  const hydrated = await createObservedContext(browser, { baseURL, timezoneId: browserTimeZone })
  try {
    const page = await hydrated.newPage()
    await page.goto('/cs-CZ/release-date-time?instants=true')
    await expect(page.getByTestId('release-date-time-example')).toHaveAttribute('data-ready', 'true')
    // Hydrated on the server's days, then moved to the browser's
    await expectInstantDays(page, getInstantDays(browserTimeZone))
    await expect(page.getByTestId('runtime-utc-picker-value')).toHaveText(INSTANTS.stored)
  } finally {
    await hydrated.close()
  }
})

// #204: compact RGBA values carry their opacity into the picker
test('ColorPicker reads the opacity of a compact rgba model', async ({ page }) => {
  await page.goto('/cs-CZ/release-date-time-color')
  await expect(page.getByTestId('release-color-example')).toHaveAttribute('data-ready', 'true')
  const palette = page.getByTestId('release-color-palette')
  await expect(palette.locator('input[type="range"]')).toHaveValue('7')
  await expect(palette.locator('input:not([type="range"])')).toHaveValue('7')

  await page.getByTestId('release-color-field').locator('input').click()
  const menu = page.locator('.menu')
  await expect(menu).toBeVisible()
  const opacity = menu.locator('input:not([type="range"])')
  await expect(opacity).toHaveValue('50')
  await menu.locator('input[type="range"]').fill('75')
  await expect(page.getByTestId('release-color-value')).toHaveText('rgba(1, 2, 3, 0.75)')
  await expect(opacity).toHaveValue('75')
})

// #206: the search reaches Iconify encoded once, and a bare prefix sends nothing
async function openIconPicker(page) {
  const queries = []
  await page.route('https://api.iconify.design/search?*', async route => {
    queries.push(new URL(route.request().url()).searchParams.get('query'))
    await route.fulfill({ json: { icons: ['carbon:arrow-left', 'carbon:arrow-right'] } })
  })
  await page.goto('/cs-CZ/vapor-icon-picker')
  await expect(page.getByTestId('icon-picker-example')).toHaveAttribute('data-ready', 'true')
  const field = page.getByTestId('icon-picker-field')

  return {
    queries,
    search: field.getByPlaceholder('Search icons'),
    items: field.locator('.icon-picker__content-item'),
  }
}

test('IconPicker sends a multi-word or non-ASCII search encoded once', async ({ page }) => {
  const { queries, search, items } = await openIconPicker(page)
  await search.fill('arrow left')
  await expect.poll(() => queries).toContain('arrow left')
  await expect(items).toHaveCount(2)
  await search.fill('šipka')
  await expect.poll(() => queries).toContain('šipka')
})

test('IconPicker clears its results for a bare collection prefix', async ({ page }) => {
  // A fake clock runs the debounced search and the throttled watcher
  await page.clock.install()
  const { queries, search, items } = await openIconPicker(page)
  await search.fill('arrow')
  await expect(items).toHaveCount(2)
  const sent = queries.length
  await search.fill('mdi:')
  await expect(items).toHaveCount(0)
  await page.clock.runFor(1200)
  // Requests go out in order: a query for the bare prefix would come before
  // the next real search
  await search.fill('arrow right')
  await page.clock.runFor(1200)
  await expect.poll(() => queries.slice(sent)).toEqual(['arrow right'])
})
