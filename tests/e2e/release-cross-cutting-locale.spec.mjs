import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const MODEL = JSON.stringify({
  date: '2026-03-14T12:00:00.000Z',
  amount: 1234.5,
  price: 1234.5,
  picked: '2026-03-14T10:00:00.000Z',
})
const NO_EMITS = JSON.stringify({ date: 0, amount: 0, price: 0, picked: 0 })

/** The models and emit counts of every input except DateInput, whose model the locale tests check separately */
async function nonDateState(page) {
  const model = JSON.parse(await page.getByTestId('release-locale-model').textContent())
  const emits = JSON.parse(await page.getByTestId('release-locale-emits').textContent())
  delete model.date
  delete emits.date

  return { model, emits }
}

const NON_DATE_STATE = {
  model: { amount: 1234.5, price: 1234.5, picked: '2026-03-14T10:00:00.000Z' },
  emits: { amount: 0, price: 0, picked: 0 },
}

const CS = {
  translation: 'Zvýšit',
  date: '14.03.2026',
  number: '1 234,5',
  currency: '1 234,50',
  symbol: 'Kč',
  weekday: /^po$/i,
}
const EN = {
  translation: 'Increase',
  date: '03/14/2026',
  number: '1,234.5',
  currency: '1,234.50',
  symbol: '$',
  weekday: /^mo/i,
}

function inputOf(page, testId) {
  return page.locator(`.wrapper[data-testid="${testId}"] input, [data-testid="${testId}"] input`).first()
}

async function expectLocale(page, expected) {
  await expect(page.getByTestId('release-locale-translation')).toHaveText(expected.translation)
  // Whitespace-insensitive: the thousand separator may be a (narrow) no-break space
  const normalized = value => value.replace(/\s/g, ' ')
  await expect.poll(async () => normalized(await inputOf(page, 'release-locale-date').inputValue())).toBe(expected.date)
  await expect.poll(async () => normalized(await inputOf(page, 'release-locale-number').inputValue())).toBe(expected.number)
  await expect.poll(async () => normalized(await inputOf(page, 'release-locale-currency').inputValue())).toBe(expected.currency)
  await expect(page.locator('.currency-input__symbol').first()).toHaveText(expected.symbol)
  await expect(page.getByTestId('release-locale-picker').locator('.date-picker-weekdays > div').first())
    .toHaveText(expected.weekday)
}

async function openPage(page, locale = 'cs-CZ') {
  await page.goto(`/${locale}/release-cross-cutting-locale`)
  await expect(page.getByTestId('release-cross-cutting-locale')).toHaveAttribute('data-ready', 'true')
}

test('switching the locale on a live page re-formats every input without emitting', async ({ page, context }) => {
  await openPage(page)
  await expectLocale(page, CS)

  await page.getByRole('button', { name: 'Switch to English', exact: true }).click()

  await expect(page.getByTestId('release-cross-cutting-locale')).toHaveAttribute('data-locale', 'en-US')
  // en-US is the default locale of the prefix_and_default strategy: its path has no prefix
  await expect(page).toHaveURL(/\/\/[^/]+\/release-cross-cutting-locale$/)
  await expectLocale(page, EN)
  expect(await nonDateState(page)).toEqual(NON_DATE_STATE)
  // The DateInput model too stays unchanged and unemitted
  await expect(page.getByTestId('release-locale-model')).toHaveText(MODEL)
  await expect(page.getByTestId('release-locale-emits')).toHaveText(NO_EMITS)
  await expect.poll(async () => (await context.cookies()).find(cookie => cookie.name === 'lang')?.value)
    .toBe('en-US')

  // And back
  await page.getByRole('button', { name: 'Switch to Czech', exact: true }).click()
  await expect(page).toHaveURL(/\/cs-CZ\/release-cross-cutting-locale$/)
  await expectLocale(page, CS)
  expect(await nonDateState(page)).toEqual(NON_DATE_STATE)
})

test('DateInput keeps its string and Dayjs models across locale switches without emitting', async ({ page }) => {
  await openPage(page)
  const input = inputOf(page, 'release-locale-edit-date')
  const updates = page.getByTestId('release-locale-edit-date-updates')
  const dayjsInput = inputOf(page, 'release-locale-dayjs-date')
  const dayjsUpdates = page.getByTestId('release-locale-dayjs-date-updates')
  await expect(input).toHaveValue('20.05.2026')
  await expect(dayjsInput).toHaveValue('09.12.2026')

  await page.getByRole('button', { name: 'Switch to English', exact: true }).click()
  await expect(page.getByTestId('release-cross-cutting-locale')).toHaveAttribute('data-locale', 'en-US')
  await expect(input).toHaveValue('05/20/2026')
  await expect(dayjsInput).toHaveValue('12/09/2026')
  // A model set after the switch is shown in the new locale
  await page.getByRole('button', { name: 'Set Dayjs date', exact: true }).click()
  await expect(dayjsInput).toHaveValue('05/20/2026')

  await page.getByRole('button', { name: 'Switch to Czech', exact: true }).click()
  await expect(page.getByTestId('release-cross-cutting-locale')).toHaveAttribute('data-locale', 'cs-CZ')
  await expect(input).toHaveValue('20.05.2026')
  await expect(dayjsInput).toHaveValue('20.05.2026')

  // An empty model stays empty through both switches
  await page.getByRole('button', { name: 'Empty date', exact: true }).click()
  await expect(input).toHaveValue('DD.MM.YYYY')
  await page.getByRole('button', { name: 'Switch to English', exact: true }).click()
  await expect(input).toHaveValue('MM/DD/YYYY')
  await page.getByRole('button', { name: 'Switch to Czech', exact: true }).click()
  await expect(input).toHaveValue('DD.MM.YYYY')

  await expect(updates).toHaveText('[]')
  await expect(dayjsUpdates).toHaveText('0')
})

for (const empty of [false, true]) {
  test(`a locale switch during a DateInput edit restores the last date (${empty ? 'empty' : '2026-05-20'})`, async ({ page }) => {
    await openPage(page)
    const input = inputOf(page, 'release-locale-edit-date')
    const updates = page.getByTestId('release-locale-edit-date-updates')
    if (empty) {
      await page.getByRole('button', { name: 'Empty date', exact: true }).click()
    }
    await input.click()
    await input.press('ControlOrMeta+a')
    await input.pressSequentially('21')
    await expect(input).toHaveValue('21.MM.YYYY')

    // Switch without moving focus, so only the locale change ends the draft
    await page.getByRole('button', { name: 'Switch to English', exact: true }).dispatchEvent('click')
    await expect(page.getByTestId('release-cross-cutting-locale')).toHaveAttribute('data-locale', 'en-US')
    await expect(input).toBeFocused()
    await expect(input).toHaveValue(empty ? 'MM/DD/YYYY' : '05/20/2026')
    await expect(updates).toHaveText('[]')

    // The next edit uses the English pattern and emits once
    await input.press('ControlOrMeta+a')
    await input.pressSequentially('06222026')
    await expect(input).toHaveValue('06/22/2026')
    await expect(updates).toHaveText('["2026-06-22"]')
  })
}

test('inputs keep working in the switched locale', async ({ page }) => {
  await openPage(page)
  await page.getByRole('button', { name: 'Switch to English', exact: true }).click()
  await expectLocale(page, EN)

  // The mask now takes the English separators
  const number = inputOf(page, 'release-locale-number')
  await number.click()
  await number.fill('')
  await number.pressSequentially('4321.5')
  await number.blur()
  await expect(page.getByTestId('release-locale-model')).toContainText('"amount":4321.5')
  await expect.poll(async () => (await number.inputValue()).replace(/\s/g, ' ')).toBe('4,321.5')

  const date = inputOf(page, 'release-locale-date')
  await date.click()
  await date.press('ControlOrMeta+a')
  await date.pressSequentially('04202026')
  await date.blur()
  await expect(date).toHaveValue('04/20/2026')
  // The model is the local day the English pattern names, not 4 August (DD.MM)
  await expect.poll(() => page.getByTestId('release-locale-model').evaluate(element => {
    const value = new Date(JSON.parse(element.textContent).date)

    return [value.getFullYear(), value.getMonth() + 1, value.getDate()]
  })).toEqual([2026, 4, 20])
})

test('the stored locale survives a reload and an unprefixed visit', async ({ page }) => {
  await openPage(page)
  await page.getByRole('button', { name: 'Switch to English', exact: true }).click()
  await expect(page).toHaveURL(/\/\/[^/]+\/release-cross-cutting-locale$/)

  await page.reload()
  await expect(page.getByTestId('release-cross-cutting-locale')).toHaveAttribute('data-ready', 'true')
  await expectLocale(page, EN)

  // Switch to Czech and visit the unprefixed path: the cookie, not the default locale, decides
  await page.getByRole('button', { name: 'Switch to Czech', exact: true }).click()
  await expect(page).toHaveURL(/\/cs-CZ\/release-cross-cutting-locale$/)
  await page.goto('/release-cross-cutting-locale')
  await expect(page.getByTestId('release-cross-cutting-locale')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('release-cross-cutting-locale')).toHaveAttribute('data-locale', 'cs-CZ')
  await expectLocale(page, CS)
})

test('a locale switch reaches the other tabs', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL })
  try {
    const first = await context.newPage()
    const second = await context.newPage()
    await openPage(first)
    await openPage(second)

    await first.getByRole('button', { name: 'Switch to English', exact: true }).click()
    await expect(second.getByTestId('release-cross-cutting-locale')).toHaveAttribute('data-locale', 'en-US')
    await expectLocale(second, EN)
    expect(await nonDateState(second)).toEqual(NON_DATE_STATE)
  } finally {
    await context.close()
  }
})

for (const [locale, expected] of [['cs-CZ', CS], ['en-US', EN]]) {
  test(`the ${locale} page renders its formats on the server`, async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(`/${locale}/release-cross-cutting-locale`)
      await expectLocale(page, expected)
      await expect(page.getByTestId('release-locale-model')).toHaveText(MODEL)
    } finally {
      await context.close()
    }
  })
}
