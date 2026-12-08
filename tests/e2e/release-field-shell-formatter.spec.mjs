import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PATH = 'release-field-shell-formatter'
const VALUE = '2026-11-20T23:30:00Z'

// 23:30 UTC is 00:30 on the 21st in Prague (CET); the literal dates below are written for that zone.
// The server and the browser share this machine's zone, so elsewhere the dates only keep the locale's shape.
const PRAGUE_ZONE = new Date(VALUE).getTimezoneOffset() === -60
const DATE_SHAPES = {
  'cs-CZ': {
    'formatter-date': /^\d{2}\.\d{2}\.\d{4}$/,
    'formatter-datetime': /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/,
  },
  'en-US': {
    'formatter-date': /^\d{2}\/\d{2}\/\d{4}$/,
    'formatter-datetime': /^\d{2}\/\d{2}\/\d{4}, \d{1,2}:\d{2} [AP]M$/,
  },
}

const EXPECTED = {
  'cs-CZ': {
    'formatter-number': '1 234,5',
    'formatter-currency': '1 234,50',
    'formatter-boolean': 'Ano',
    'formatter-date': '21.11.2026',
    'formatter-datetime': '21.11.2026 00:30',
    'formatter-field': '1 234,5',
  },
  'en-US': {
    'formatter-number': '1,234.5',
    'formatter-currency': '1,234.50',
    'formatter-boolean': 'Yes',
    'formatter-date': '11/21/2026',
    'formatter-datetime': '11/21/2026, 12:30 AM',
    'formatter-field': '1,234.5',
  },
}

/** en-US is the default locale of the prefix_and_default strategy, so its path has no prefix */
function pathOf(locale) {
  return locale === 'en-US' ? `/${PATH}` : `/${locale}/${PATH}`
}

/** Whitespace-insensitive: a thousand separator may be a (narrow) no-break space */
function normalize(text) {
  return text.replace(/\s/g, ' ').trim()
}

async function expectFormatted(page, locale) {
  for (const [testId, expected] of Object.entries(EXPECTED[locale])) {
    if (testId === 'formatter-field') {
      continue
    }
    // The attrs reach the one default span; the row holds nothing else formatted
    const formatted = page.getByTestId(testId)
    await expect(formatted).toHaveCount(1)
    expect(await formatted.evaluate(element => element.tagName)).toBe('SPAN')
    await expect(page.getByTestId(`${testId}-row`).locator('span[data-testid]')).toHaveCount(1)
    const shape = DATE_SHAPES[locale][testId]
    if (shape && !PRAGUE_ZONE) {
      await expect.poll(async () => normalize(await formatted.textContent()), testId).toMatch(shape)
    } else {
      await expect.poll(async () => normalize(await formatted.textContent()), testId).toBe(expected)
    }
  }

  const field = page.getByTestId('formatter-field')
  await expect(field.locator('label.label')).toHaveText('Formatted field')
  await expect.poll(async () => normalize(await field.locator('span[data-slot="control"]').textContent()))
    .toBe(EXPECTED[locale]['formatter-field'])
}

async function open(page, locale) {
  await page.goto(pathOf(locale))
  await expect(page.getByTestId('field-shell-formatter-example')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('field-shell-formatter-example')).toHaveAttribute('data-locale', locale)
}

for (const locale of ['cs-CZ', 'en-US']) {
  test(`typed values follow the ${locale} locale in server HTML and after hydration`, async ({ browser, baseURL, page }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const noJs = await context.newPage()
      await noJs.goto(pathOf(locale))
      await expectFormatted(noJs, locale)
    } finally {
      await context.close()
    }

    await open(page, locale)
    await expectFormatted(page, locale)
  })
}

test('a live locale switch re-formats every typed value', async ({ page }) => {
  await open(page, 'cs-CZ')
  await expectFormatted(page, 'cs-CZ')
  // A marker on the window survives only if the switch does not reload the document
  await page.evaluate(() => window.__formatterDocument = 'kept')

  await page.getByRole('button', { name: 'Formatter to English', exact: true }).click()
  await expect(page.getByTestId('field-shell-formatter-example')).toHaveAttribute('data-locale', 'en-US')
  await expect(page).toHaveURL(/\/\/[^/]+\/release-field-shell-formatter$/)
  await expectFormatted(page, 'en-US')

  await page.getByRole('button', { name: 'Formatter to Czech', exact: true }).click()
  await expect(page.getByTestId('field-shell-formatter-example')).toHaveAttribute('data-locale', 'cs-CZ')
  await expectFormatted(page, 'cs-CZ')
  expect(await page.evaluate(() => window.__formatterDocument)).toBe('kept')
})

// A browser zone that differs from the server's (this machine's) zone, with
// its local rendering of VALUE
const BROWSER_ZONE = new Date(VALUE).getTimezoneOffset() === -14 * 60
  ? { timezoneId: 'Pacific/Pago_Pago', datetime: '20.11.2026 12:30', date: '20.11.2026' }
  : { timezoneId: 'Pacific/Kiritimati', datetime: '21.11.2026 13:30', date: '21.11.2026' }

test('a browser in another time zone hydrates the datetime without a mismatch', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, timezoneId: BROWSER_ZONE.timezoneId })
  try {
    const page = await context.newPage()
    await open(page, 'cs-CZ')
    // Locale-only values are zone-independent
    for (const testId of ['formatter-number', 'formatter-currency', 'formatter-boolean']) {
      await expect.poll(async () => normalize(await page.getByTestId(testId).textContent()))
        .toBe(EXPECTED['cs-CZ'][testId])
    }
    // Once mounted, the browser shows its own local time, like DateTimeFullInput does
    await expect.poll(async () => normalize(await page.getByTestId('formatter-datetime').textContent()))
      .toBe(BROWSER_ZONE.datetime)
    await expect.poll(async () => normalize(await page.getByTestId('formatter-date').textContent()))
      .toBe(BROWSER_ZONE.date)
  } finally {
    // Closing asserts the diagnostics, including any hydration mismatch
    await context.close()
  }
})
