import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const DISPLAY = {
  'cs-CZ': {
    date: '15.06.2026',
    datePattern: 'DD.MM.YYYY',
    partialDate: '210',
    time: '14:30',
    dateTime: '15.06.2026 14:30',
    dateTimePattern: 'DD.MM.YYYY HH:mm',
  },
  'en-US': {
    date: '06/15/2026',
    datePattern: 'MM/DD/YYYY',
    partialDate: '062',
    time: '02:30',
    dateTime: '06/15/2026 02:30 PM',
    dateTimePattern: 'MM/DD/YYYY HH:mm AA',
  },
}

async function openEditing(page, locale = 'cs-CZ') {
  await page.goto(`/${locale}/release-date-time-editing`)
  await expect(page.getByTestId('release-date-time-editing')).toHaveAttribute('data-ready', 'true')
}

function events(page, name) {
  return page.getByTestId(`${name}-events`)
}

async function emittedValues(page, name) {
  return JSON.parse(await page.getByTestId(`${name}-emitted`).textContent())
}

function clearButton(field) {
  return field.locator('button').filter({ has: field.page().locator('.i-eva\\:close-fill') })
}

function periodButton(scope) {
  return scope.locator('button').filter({ hasText: /^(?:AM|PM|dop\.|odp\.)$/i })
}

// ---------------------------------------------------------------------------
// Server HTML and hydration
// ---------------------------------------------------------------------------

test('en-US date and time render 12h values in SSR without an open menu', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/en-US/vapor-date-time-inputs')
    await expect(page.getByTestId('date-field').locator('input')).toHaveValue('06/15/2026')
    await expect(page.getByTestId('time-field').locator('input')).toHaveValue('02:30')
    await expect(periodButton(page.getByTestId('time-field'))).toHaveText(/^PM$/i)
    await expect(page.locator('.menu')).toHaveCount(0)
  } finally {
    await context.close()
  }
})

for (const locale of ['cs-CZ', 'en-US']) {
  test(`DateTimeFullInput renders its UTC value in SSR and hydrates it unchanged (${locale})`, async ({ browser, baseURL }) => {
    const display = DISPLAY[locale]
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(`/${locale}/vapor-datetime-full?utc=true`)
      await expect(page.getByTestId('datetime-full-field').locator('input')).toHaveValue(display.dateTime)
      await expect(page.locator('.menu')).toHaveCount(0)
    } finally {
      await context.close()
    }

    const hydrated = await createObservedContext(browser, { baseURL, timezoneId: 'America/New_York' })
    try {
      const page = await hydrated.newPage()
      await page.goto(`/${locale}/vapor-datetime-full?utc=true`)
      await expect(page.getByTestId('datetime-full-example')).toHaveAttribute('data-ready', 'true')
      await expect(page.getByTestId('datetime-full-field').locator('input')).toHaveValue(display.dateTime)
      await expect(page.getByTestId('datetime-full-value')).toHaveText('2026-06-15T14:30Z')
    } finally {
      await hydrated.close()
    }
  })
}

test('DateTimeFullInput renders a local value in the server zone without JavaScript', async ({ browser, baseURL }) => {
  // The server renders in its own zone; this machine's zone is Europe/Prague
  test.skip(new Date('2026-06-15T14:30:00.000Z').getTimezoneOffset() !== -120, 'needs the Europe/Prague zone')
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/en-US/vapor-datetime-full')
    await expect(page.getByTestId('datetime-full-field').locator('input')).toHaveValue('06/15/2026 04:30 PM')
  } finally {
    await context.close()
  }
})

test('DateTimeFullInput shows a local value in the browser zone after hydration without a mismatch', async ({ browser, baseURL }) => {
  test.skip(new Date('2026-06-15T14:30:00.000Z').getTimezoneOffset() !== -120, 'needs the Europe/Prague zone')
  // A browser in another zone shows its own local time once mounted, and the
  // stored instant does not move
  const hydrated = await createObservedContext(browser, { baseURL, timezoneId: 'America/New_York' })
  try {
    const page = await hydrated.newPage()
    await page.goto('/en-US/vapor-datetime-full')
    await expect(page.getByTestId('datetime-full-example')).toHaveAttribute('data-ready', 'true')
    await expect(page.getByTestId('datetime-full-field').locator('input')).toHaveValue('06/15/2026 10:30 AM')
    await expect(page.getByTestId('datetime-full-value')).toHaveText('2026-06-15T14:30Z')
  } finally {
    await hydrated.close()
  }
})

test('DateInput renders a local instant in the server zone without JavaScript', async ({ browser, baseURL }) => {
  // 23:30 UTC is the 16th in Prague summer time and the 15th in New York
  test.skip(new Date('2026-06-15T23:30:00.000Z').getTimezoneOffset() !== -120, 'needs the Europe/Prague zone')
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-date-time-editing')
    await expect(page.getByTestId('zone-date').locator('input')).toHaveValue('16.06.2026')
  } finally {
    await context.close()
  }
})

test('DateInput shows a local instant in the browser zone after hydration without a mismatch', async ({ browser, baseURL }) => {
  test.skip(new Date('2026-06-15T23:30:00.000Z').getTimezoneOffset() !== -120, 'needs the Europe/Prague zone')
  const hydrated = await createObservedContext(browser, { baseURL, timezoneId: 'America/New_York' })
  try {
    const page = await hydrated.newPage()
    await openEditing(page)
    await expect(page.getByTestId('zone-date').locator('input')).toHaveValue('15.06.2026')
  } finally {
    await hydrated.close()
  }
})

test('a browser east of the server hydrates dates without a zone without a mismatch', async ({ browser, baseURL }) => {
  test.skip(new Date('2026-06-15T23:30:00.000Z').getTimezoneOffset() !== -120, 'needs the Europe/Prague zone')
  // A date without a zone is the same day in every zone. Only the instant
  // follows the browser zone, and 23:30 UTC is the 16th in Tokyo too
  const hydrated = await createObservedContext(browser, { baseURL, timezoneId: 'Asia/Tokyo' })
  try {
    const page = await hydrated.newPage()
    await openEditing(page)
    await expect(page.getByTestId('edit-date').locator('input')).toHaveValue('15.06.2026')
    await expect(page.getByTestId('confirm-date').locator('input')).toHaveValue('15.06.2026')
    await expect(page.getByTestId('zone-date').locator('input')).toHaveValue('16.06.2026')
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 300)))
    await expect(page.getByTestId('edit-date-value')).toHaveText('2026-06-15')
    await expect(events(page, 'edit-date')).toHaveText('{"update":0,"clear":0}')
    await expect(page.getByTestId('zone-date-emitted')).toHaveText('[]')
  } finally {
    // Closing asserts the diagnostics, including any hydration mismatch
    await hydrated.close()
  }
})

// The parent moved the time and kept the day, so the mask's text did not
// change and its last valid value stayed the old instant: a click away from
// the open picker wrote that old instant back
for (const [name, mode] of [['same-day-date', 'default'], ['same-day-draft', 'emitOnBlur']]) {
  test(`DateInput keeps a same-day value the parent set after focus and a click away (${mode})`, async ({ page }) => {
    await openEditing(page)
    await page.getByRole('button', { name: 'Move same-day time', exact: true }).click()
    await expect(page.getByTestId(`${name}-value`)).toHaveText('2026-06-15T12:00:00.000Z')

    const input = page.getByTestId(name).locator('input')
    await expect(input).toHaveValue('15.06.2026')
    await input.click()
    await expect(page.locator('.date-picker')).toBeVisible()
    await page.getByTestId(`${name}-value`).click()
    await expect(page.locator('.date-picker')).toHaveCount(0)
    await expect(input).not.toBeFocused()

    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 300)))
    await expect(page.getByTestId(`${name}-value`)).toHaveText('2026-06-15T12:00:00.000Z')
    await expect(page.getByTestId(`${name}-emitted`)).toHaveText('[]')
    await expect(input).toHaveValue('15.06.2026')
  })
}

test.describe('touch pick in the default commit mode', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('an auto-closing DateInput emits the picked day once', async ({ page }) => {
    await openEditing(page)
    const input = page.getByTestId('edit-date').locator('input')
    await input.tap()
    const dialog = page.locator('.dialog__wrapper')
    await expect(dialog).toBeVisible()
    await dialog.locator('[data-slot="day"]:not([data-outside])').filter({ has: page.locator('[data-slot="day-no"]').getByText('16', { exact: true }) }).tap()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByTestId('edit-date-value')).toHaveText('2026-06-16')
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
    await expect(events(page, 'edit-date')).toHaveText('{"update":1,"clear":0}')
  })

  test('a DateInput without format emits the picked day once when the backdrop closes it', async ({ page }) => {
    await openEditing(page)
    const input = page.getByTestId('zone-date').locator('input')
    await input.tap()
    const dialog = page.locator('.dialog__wrapper')
    await expect(dialog).toBeVisible()
    // Mounting and opening the picker emit nothing
    expect(await emittedValues(page, 'zone-date')).toEqual([])
    await dialog.locator('[data-slot="day"]:not([data-outside])').filter({ has: page.locator('[data-slot="day-no"]').getByText('18', { exact: true }) }).tap()
    await page.mouse.click(5, 5)
    await expect(dialog).toHaveCount(0)
    await expect(input).toHaveValue('18.06.2026')
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
    const emitted = await emittedValues(page, 'zone-date')
    expect(emitted.map(instant => new Date(instant).getDate())).toEqual([18])
  })
})

// ---------------------------------------------------------------------------
// Partial values and blur
// ---------------------------------------------------------------------------

for (const locale of ['cs-CZ', 'en-US']) {
  test(`DateInput keeps a partial date as a draft and restores the last date on blur (${locale})`, async ({ page }) => {
    const display = DISPLAY[locale]
    await openEditing(page, locale)
    const input = page.getByTestId('edit-date').locator('input')
    await expect(input).toHaveValue(display.date)

    await input.click()
    await input.press('ControlOrMeta+a')
    await input.pressSequentially(display.partialDate)
    await expect(input).not.toHaveValue(display.date)
    await expect(page.getByTestId('edit-date-value')).toHaveText('2026-06-15')
    // Tab moves on to the time field, which opens its own picker
    await page.keyboard.press('Tab')
    await expect(page.getByTestId('edit-time').locator('input')).toBeFocused()
    await expect(input).toHaveValue(display.date)
    await expect(page.getByTestId('edit-date-value')).toHaveText('2026-06-15')
    await expect(events(page, 'edit-date')).toHaveText('{"update":0,"clear":0}')
    await page.keyboard.press('Escape')
    await expect(page.locator('.menu')).toHaveCount(0)

    // An empty field returns to its placeholder pattern
    await page.getByRole('button', { name: 'Empty date', exact: true }).click()
    await expect(input).toHaveValue(display.datePattern)
    await input.click()
    await input.press('ControlOrMeta+a')
    await input.pressSequentially(display.partialDate)
    await expect(input).not.toHaveValue(display.datePattern)
    // Escape closes the picker and blurs the field (floating-ui-esc.client.ts)
    await page.keyboard.press('Escape')
    await expect(page.locator('.menu')).toHaveCount(0)
    await expect(input).not.toBeFocused()
    await expect(input).toHaveValue(display.datePattern)
    await expect(page.getByTestId('edit-date-value')).toHaveText('empty')
    // Only the external 'Empty date' write changed the model
    await expect(events(page, 'edit-date')).toHaveText('{"update":0,"clear":0}')
  })

  test(`DateTimeFullInput keeps a partial value as a draft and restores it on blur (${locale})`, async ({ page }) => {
    const display = DISPLAY[locale]
    await openEditing(page, locale)
    const input = page.getByTestId('edit-datetime').locator('input')
    await expect(input).toHaveValue(display.dateTime)

    await input.click()
    await input.press('ControlOrMeta+a')
    await input.pressSequentially(locale === 'cs-CZ' ? '210620260' : '062120260')
    await expect(input).not.toHaveValue(display.dateTime)
    await expect(page.getByTestId('edit-datetime-value')).toHaveText('2026-06-15T14:30Z')
    await page.keyboard.press('Tab')
    await expect(input).not.toBeFocused()
    await expect(input).toHaveValue(display.dateTime)
    await expect(page.getByTestId('edit-datetime-value')).toHaveText('2026-06-15T14:30Z')
    // No other instant, and never the partial 21st, may reach the model
    const changed = (await emittedValues(page, 'edit-datetime')).filter(value => !value.endsWith(':2026-06-15T14:30:00.000Z'))
    expect(changed).toEqual([])

    // An empty value shows the placeholder pattern
    await page.getByRole('button', { name: 'Empty datetime', exact: true }).click()
    await expect(input).toHaveValue(display.dateTimePattern)
    await expect(page.getByTestId('edit-datetime-value')).toHaveText('empty')
  })
}

for (const method of ['typing', 'insertion']) {
  test(`DateInput pads a single-digit month in compact entry by ${method}`, async ({ page }) => {
    await openEditing(page)
    const input = page.getByTestId('edit-date').locator('input')
    await page.getByRole('button', { name: 'Empty date', exact: true }).click()
    await expect(input).toHaveValue('DD.MM.YYYY')

    await input.click()
    await input.press('ControlOrMeta+a')
    if (method === 'typing') {
      await input.pressSequentially('2062026')
    } else {
      // One input event with the whole text, as a paste or an IME commit sends it
      await page.keyboard.insertText('2062026')
    }
    await expect(input).toHaveValue('20.06.2026')
    await expect(page.getByTestId('edit-date-value')).toHaveText('2026-06-20')
    await expect(events(page, 'edit-date')).toHaveText('{"update":1,"clear":0}')
  })
}

// Deleting one digit leaves the other date parts in place. Typing a digit back
// commits a changed date once, and restoring the original date emits nothing.
const DATE_PART_DELETIONS = {
  'cs-CZ': [
    { key: 'Delete', index: 4, partial: '15.0M.2026', digit: '7', after: '15.07.2026', date: '2026-07-15' },
    { key: 'Backspace', index: 4, partial: '15.0M.2026', digit: '7', after: '15.07.2026', date: '2026-07-15' },
    { key: 'Delete', index: 3, partial: '15.M6.2026', digit: '0', after: '15.06.2026' },
    { key: 'Delete', index: 6, partial: '15.06.Y026', digit: '2', after: '15.06.2026' },
    { key: 'Delete', index: 1, partial: '1D.06.2026', digit: '6', after: '16.06.2026', date: '2026-06-16' },
  ],
  'en-US': [
    { key: 'Delete', index: 1, partial: '0M/15/2026', digit: '7', after: '07/15/2026', date: '2026-07-15' },
    { key: 'Backspace', index: 6, partial: '06/15/Y026', digit: '2', after: '06/15/2026' },
  ],
}

for (const [locale, deletions] of Object.entries(DATE_PART_DELETIONS)) {
  test(`DateInput Delete and Backspace keep the other date parts (${locale})`, async ({ page }) => {
    for (const { key, index, partial, digit, after, date } of deletions) {
      await openEditing(page, locale)
      const input = page.getByTestId('edit-date').locator('input')
      await expect(input).toHaveValue(DISPLAY[locale].date)
      await input.click()
      const cursor = key === 'Backspace' ? index + 1 : index
      await input.evaluate((el, at) => el.setSelectionRange(at, at), cursor)
      await input.press(key)
      await expect(input, `${key} at ${index}`).toHaveValue(partial)
      await expect(events(page, 'edit-date')).toHaveText('{"update":0,"clear":0}')

      await input.evaluate((el, at) => el.setSelectionRange(at, at), index)
      await input.press(digit)
      await expect(input, `${digit} at ${index}`).toHaveValue(after)
      await expect(page.getByTestId('edit-date-value')).toHaveText(date ?? '2026-06-15')
      await expect(events(page, 'edit-date')).toHaveText(`{"update":${date ? 1 : 0},"clear":0}`)
    }
  })
}

// ---------------------------------------------------------------------------
// Typed time and the 12h period
// ---------------------------------------------------------------------------

test('TimeInput commits a typed 24h time, clamps the hour and restores a partial time', async ({ page }) => {
  await openEditing(page)
  const input = page.getByTestId('edit-time').locator('input')
  const value = page.getByTestId('edit-time-value')
  await input.click()
  await input.press('ControlOrMeta+a')
  await input.pressSequentially('0745')
  await expect(value).toHaveText('07:45')
  await expect(input).toHaveValue('07:45')

  // The hour block accepts 0-23 only: 25 is clamped to 23 (autofix: 'pad')
  await input.press('ControlOrMeta+a')
  await input.pressSequentially('25')
  await expect(input).toHaveValue('23:mm')
  await expect(value).toHaveText('07:45')

  await input.press('ControlOrMeta+a')
  await input.pressSequentially('1')
  await expect(input).toHaveValue('1H:mm')
  await page.keyboard.press('Escape')
  await expect(input).not.toBeFocused()
  await expect(input).toHaveValue('07:45')
  await expect(value).toHaveText('07:45')
})

test('TimeInput shows the 12h period and toggles the stored 24h hour (en-US)', async ({ page }) => {
  await openEditing(page, 'en-US')
  const field = page.getByTestId('edit-time')
  const input = field.locator('input')
  const period = periodButton(field)
  const value = page.getByTestId('edit-time-value')
  const settle = () => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  await expect(input).toHaveValue('02:30')
  await expect(period).toHaveText(/^PM$/i)
  // The mask accepts its value after mount; the unchanged 14:30 is not re-emitted
  await settle()
  const mounted = await emittedValues(page, 'edit-time')
  expect(mounted).toEqual([])

  await period.click()
  await expect(value).toHaveText('02:30')
  await expect(period).toHaveText(/^AM$/i)
  await expect(input).toHaveValue('02:30')
  await settle()
  expect((await emittedValues(page, 'edit-time')).slice(mounted.length)).toEqual(['02:30'])

  await period.click()
  await expect(value).toHaveText('14:30')
  await expect(period).toHaveText(/^PM$/i)
  await expect(input).toHaveValue('02:30')
  await settle()
  expect((await emittedValues(page, 'edit-time')).slice(mounted.length)).toEqual(['02:30', '14:30'])
})

// ---------------------------------------------------------------------------
// Clear
// ---------------------------------------------------------------------------

const CLEARABLE = [
  { name: 'date', empty: 'DD.MM.YYYY', shown: 'empty' },
  { name: 'time', empty: 'HH:mm', shown: 'empty' },
  { name: 'datetime', empty: 'DD.MM.YYYY HH:mm', shown: 'empty' },
]

// Btn no longer names an icon-only button by its icon class, so the clear
// button needs its own localized name, also when it asks for confirmation
const NAMED_CLEAR_FIELDS = ['edit-date', 'edit-time', 'edit-datetime', 'confirm-date', 'confirm-time', 'confirm-datetime']

for (const [locale, clearName] of [['cs-CZ', 'Vymazat'], ['en-US', 'Clear']]) {
  test(`date, time and datetime clear buttons are named ${clearName} (${locale})`, async ({ page }) => {
    await openEditing(page, locale)
    for (const testId of NAMED_CLEAR_FIELDS) {
      const field = page.getByTestId(testId)
      await expect(clearButton(field), testId).toHaveCount(1)
      await expect(clearButton(field), testId).toHaveAccessibleName(clearName)
      await expect(field.getByRole('button', { name: clearName, exact: true }), testId).toHaveCount(1)
    }
  })
}

for (const { name, empty, shown } of CLEARABLE) {
  test(`${name} input clears with the built-in button, emits clear once and keeps focus`, async ({ page }) => {
    await openEditing(page)
    const field = page.getByTestId(`edit-${name}`)
    const input = field.locator('input')
    const clears = async () => JSON.parse(await events(page, `edit-${name}`).textContent()).clear

    // A focused field stays focused, with its picker still open
    await input.click()
    await expect(input).toBeFocused()
    await expect(page.locator('.menu')).toHaveAttribute('data-state', 'open')
    await clearButton(field).click()
    await expect(page.getByTestId(`edit-${name}-value`)).toHaveText(shown)
    await expect(input).toHaveValue(empty)
    await expect.poll(clears).toBe(1)
    await expect(input).toBeFocused()
    await expect(clearButton(field)).toHaveCount(0)

    // A field that was not focused is not focused by the clear
    await input.pressSequentially(name === 'time' ? '0745' : name === 'date' ? '20062026' : '200620260745')
    await expect(page.getByTestId(`edit-${name}-value`)).not.toHaveText(shown)
    await page.keyboard.press('Escape')
    await expect(input).not.toBeFocused()
    await clearButton(field).click()
    await expect(page.getByTestId(`edit-${name}-value`)).toHaveText(shown)
    await expect.poll(clears).toBe(2)
    await expect(input).not.toBeFocused()
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
    expect(await clears()).toBe(2)
  })

  test(`${name} input asks before clearing: cancel keeps the value, OK clears it once`, async ({ page }) => {
    await openEditing(page)
    const field = page.getByTestId(`confirm-${name}`)
    const input = field.locator('input')
    const original = await input.inputValue()
    const valueOutput = page.getByTestId(`confirm-${name}-value`)
    const before = await valueOutput.textContent()
    const confirm = page.locator('[data-cy="confirm-delete"]')

    await clearButton(field).click()
    await expect(confirm).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(confirm).toHaveCount(0)
    await expect(input).toHaveValue(original)
    await expect(valueOutput).toHaveText(before)

    await clearButton(field).click()
    await expect(confirm).toBeVisible()
    await confirm.click()
    await expect(confirm).toHaveCount(0)
    await expect(valueOutput).toHaveText(shown)
    await expect(input).toHaveValue(empty)
    const clears = async () => JSON.parse(await events(page, `confirm-${name}`).textContent()).clear
    await expect.poll(clears).toBe(1)
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
    expect(await clears()).toBe(1)
  })
}

// ---------------------------------------------------------------------------
// Duration rounding
// ---------------------------------------------------------------------------

test('DurationInput switches units without rewriting a non-integral duration', async ({ page }) => {
  await openEditing(page)
  const field = page.getByTestId('edit-duration')
  const input = field.locator('input')
  const value = page.getByTestId('edit-duration-value')
  const updates = async () => JSON.parse(await events(page, 'edit-duration').textContent()).update

  await page.getByRole('button', { name: 'Set 100000', exact: true }).click()
  await expect(value).toHaveText('100000')
  await expect(input).toHaveValue('0,03')
  await field.getByRole('button', { name: /hodin/ }).click()
  await page.getByRole('button', { name: 'Minut', exact: true }).click()
  await expect(input).toHaveValue('1,67')
  await expect(value).toHaveText('100000')
  await field.getByRole('button', { name: /minut/ }).click()
  await page.getByRole('button', { name: 'Hodin', exact: true }).click()
  await expect(input).toHaveValue('0,03')
  // A rounded write-back would be emitted after the display updates
  const settle = () => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  await settle()
  await expect(value).toHaveText('100000')
  expect(await updates()).toBe(0)

  await page.getByRole('button', { name: 'Set 5400000', exact: true }).click()
  await expect(input).toHaveValue('1,5')
  await settle()
  await expect(value).toHaveText('5400000')
  expect(await updates()).toBe(0)
})
