import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

// Without a query the fields opt into `emitOnBlur`; `?mode=cell` renders the
// `cell` variant, which commits on blur or Enter as well
const MODES = [
  { name: 'emit-on-blur', query: '' },
  { name: 'cell', query: '?mode=cell' },
]

const BLUR = MODES[0]

const FIELDS = {
  date: {
    original: '2026-06-15',
    shown: '15.06.2026',
    picked: '2026-06-16',
    typed: '20062026',
    typedValue: '2026-06-20',
  },
  time: {
    original: '14:30',
    shown: '14:30',
    picked: '09:15',
    typed: '0745',
    typedValue: '07:45',
  },
  datetime: {
    original: '2026-06-15T14:30Z',
    shown: '15.06.2026 14:30',
    picked: '2026-06-16T14:30Z',
    typed: '200620260745',
    typedValue: '2026-06-20T07:45Z',
  },
}

async function openCommit(page, query) {
  await page.goto(`/cs-CZ/release-date-time-commit${query}`)
  await expect(page.getByTestId('release-date-time-commit')).toHaveAttribute('data-ready', 'true')
}

async function emittedTimes(page) {
  return JSON.parse(await page.getByTestId('commit-time-emitted').textContent())
}

async function emittedDateTimes(page) {
  return JSON.parse(await page.getByTestId('commit-datetime-emitted').textContent())
}

async function updates(page) {
  return JSON.parse(await page.getByTestId('commit-updates').textContent())
}

/**
 * Clicks outside the field, which blurs it and closes its picker. The
 * datetime picker opens upwards over the Outside button, so that field
 * clicks the outputs under it.
 */
/** Runs the fake clock past the deferred emits, so a late second emit would be counted */
function settle(page) {
  return page.clock.runFor(100)
}

function clickOutside(page, name) {
  return page.getByTestId(name === 'datetime' ? 'commit-updates' : 'commit-outside').click()
}

/** Picks the field's choice in its open picker: day 16, or the 'Morning' shortcut. */
function choice(page, scope, name) {
  return name === 'time'
    ? scope.getByText('Morning', { exact: true })
    : scope.locator('[data-slot="day"]:not([data-outside])').filter({ has: page.locator('[data-slot="day-no"]').getByText('16', { exact: true }) })
}

// The `cell` variant shares the commit code of `emitOnBlur`, so only the
// Enter commit runs in both modes
for (const mode of MODES) {
  test.describe(`${mode.name} commit`, () => {
    for (const [name, field] of Object.entries(FIELDS)) {
      test(`${name} commits a typed value on Enter and discards a draft on Escape (${mode.name})`, async ({ page }) => {
        await openCommit(page, mode.query)
        const input = page.getByTestId(`commit-${name}`).locator('input')
        const value = page.getByTestId(`commit-${name}-value`)

        await input.click()
        await input.press('ControlOrMeta+a')
        await input.pressSequentially(field.typed)
        await expect(value).toHaveText(field.original)
        await input.press('Escape')
        await expect(input).toHaveValue(field.shown)
        await expect(value).toHaveText(field.original)
        // Blur without moving focus into the next field and its picker
        await clickOutside(page, name)
        await expect(input).not.toBeFocused()
        await expect(value).toHaveText(field.original)
        if (name === 'datetime') {
          // No emitted instant may differ from the original; that the
          // unchanged instant is not re-emitted is covered below
          const changed = (await emittedDateTimes(page)).filter(instant => instant !== '2026-06-15T14:30:00.000Z')
          expect(changed).toEqual([])
        } else {
          expect((await updates(page))[name]).toBe(0)
        }
        const before = (await updates(page))[name]
        await expect(page.locator('.menu')).toHaveCount(0)

        await input.click()
        await input.press('ControlOrMeta+a')
        await input.pressSequentially(field.typed)
        await expect(value).toHaveText(field.original)
        await input.press('Enter')
        await expect(value).toHaveText(field.typedValue)
        expect((await updates(page))[name]).toBe(before + 1)
      })
    }
  })
}

test.describe(`${BLUR.name} commit`, () => {
  // A fake clock runs the deferred emits before the "emitted once" checks
  test.beforeEach(async ({ page }) => {
    await page.clock.install()
  })

  for (const [name, field] of Object.entries(FIELDS)) {
    test(`${name} picked with the mouse commits on blur only (${BLUR.name})`, async ({ page }) => {
      await openCommit(page, BLUR.query)
      const input = page.getByTestId(`commit-${name}`).locator('input')
      const value = page.getByTestId(`commit-${name}-value`)
      await input.click()
      await expect(page.locator('.menu')).toHaveAttribute('data-state', 'open')
      await choice(page, page.locator('.menu'), name).click()
      await expect(input).not.toHaveValue(field.shown)
      await expect(value).toHaveText(field.original)
      expect((await updates(page))[name]).toBe(0)

      await input.press('Tab')
      await expect(value).toHaveText(field.picked)
      expect((await updates(page))[name]).toBe(1)
    })

    test(`${name} picked with the mouse commits once when a click outside closes the picker (${BLUR.name})`, async ({ page }) => {
      await openCommit(page, BLUR.query)
      const input = page.getByTestId(`commit-${name}`).locator('input')
      const value = page.getByTestId(`commit-${name}-value`)
      await input.click()
      await expect(page.locator('.menu')).toHaveAttribute('data-state', 'open')
      await choice(page, page.locator('.menu'), name).click()
      await expect(input).not.toHaveValue(field.shown)
      await expect(value).toHaveText(field.original)

      // The blur commits and the picker's hide must not commit a second time
      await clickOutside(page, name)
      await expect(input).not.toBeFocused()
      await expect(page.locator('.menu')).toHaveCount(0)
      await expect(value).toHaveText(field.picked)
      await settle(page)
      if (name === 'datetime') {
        const changed = (await emittedDateTimes(page)).filter(instant => instant !== '2026-06-15T14:30:00.000Z')
        expect(changed).toEqual(['2026-06-16T14:30:00.000Z'])
      } else {
        expect((await updates(page))[name]).toBe(1)
      }
    })
  }

  for (const name of Object.keys(FIELDS)) {
    test(`${name} focused and blurred without an edit emits nothing (${BLUR.name})`, async ({ page }) => {
      await openCommit(page, BLUR.query)
      const input = page.getByTestId(`commit-${name}`).locator('input')
      await input.click()
      await expect(page.locator('.menu')).toHaveAttribute('data-state', 'open')
      await input.press('Tab')
      await expect(input).not.toBeFocused()
      // The picker emits its hide once it has left: one menu remains, the next
      // field's (Tab focuses it) or, for the last field, its own still open one
      await expect(page.locator('.menu')).toHaveCount(1)
      await settle(page)
      expect((await updates(page))[name]).toBe(0)
    })
  }

  // A 12h locale shows 02:30 for the bound 14:30: the draft and the bound
  // value must compare in the stored 24h form, or every blur and picker
  // close re-emits the unchanged value
  for (const close of ['Tab', 'click outside']) {
    test(`time in a 12h locale focused and closed by ${close} without an edit emits nothing (${BLUR.name})`, async ({ page }) => {
      await page.goto(`/en-US/release-date-time-commit${BLUR.query}`)
      await expect(page.getByTestId('release-date-time-commit')).toHaveAttribute('data-ready', 'true')
      const input = page.getByTestId('commit-time').locator('input')
      await expect(input).toHaveValue('02:30')
      await input.click()
      await expect(page.locator('.menu')).toHaveAttribute('data-state', 'open')
      if (close === 'Tab') {
        await input.press('Tab')
      } else {
        await clickOutside(page, 'time')
      }
      await expect(input).not.toBeFocused()
      // The picker emits its hide once it has left; Tab focuses the datetime
      // field, whose own picker then stays open
      await expect(page.locator('.menu')).toHaveCount(close === 'Tab' ? 1 : 0)
      await settle(page)
      expect(await emittedTimes(page)).toEqual([])
    })
  }

  test.describe('touch', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

    for (const name of Object.keys(FIELDS)) {
      test(`${name} opened and closed by touch without a pick emits nothing (${BLUR.name})`, async ({ page }) => {
        await openCommit(page, BLUR.query)
        const input = page.getByTestId(`commit-${name}`).locator('input')
        await input.tap()
        const dialog = page.locator('.dialog__wrapper')
        await expect(dialog).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
        await settle(page)
        expect((await updates(page))[name]).toBe(0)
      })
    }

    test(`datetime picked by touch commits once on Apply (${BLUR.name})`, async ({ page }) => {
      await openCommit(page, BLUR.query)
      const input = page.getByTestId('commit-datetime').locator('input')
      await input.tap()
      const dialog = page.locator('.dialog__wrapper')
      await expect(dialog).toBeVisible()
      await choice(page, dialog, 'datetime').tap()
      await dialog.getByRole('button', { name: 'Aplikovat', exact: true }).tap()
      await expect(dialog).toHaveCount(0)
      await expect(page.getByTestId('commit-datetime-value')).toHaveText('2026-06-16T14:30Z')
      const changed = (await emittedDateTimes(page)).filter(instant => instant !== '2026-06-15T14:30:00.000Z')
      expect(changed).toEqual(['2026-06-16T14:30:00.000Z'])
    })

    test(`time in a 12h locale opened and closed by touch without a pick emits nothing (${BLUR.name})`, async ({ page }) => {
      await page.goto(`/en-US/release-date-time-commit${BLUR.query}`)
      await expect(page.getByTestId('release-date-time-commit')).toHaveAttribute('data-ready', 'true')
      const input = page.getByTestId('commit-time').locator('input')
      await input.tap()
      const dialog = page.locator('.dialog__wrapper')
      await expect(dialog).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await settle(page)
      expect(await emittedTimes(page)).toEqual([])
    })

    test(`time picked by touch stores the 24h value in a 12h locale (${BLUR.name})`, async ({ page }) => {
      await page.goto(`/en-US/release-date-time-commit${BLUR.query}`)
      await expect(page.getByTestId('release-date-time-commit')).toHaveAttribute('data-ready', 'true')
      const input = page.getByTestId('commit-time').locator('input')
      await input.tap()
      const dialog = page.locator('.dialog__wrapper')
      await expect(dialog).toBeVisible()
      await dialog.getByText('Evening', { exact: true }).tap()
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(page.getByTestId('commit-time-value')).toHaveText('18:45')
      await expect(input).toHaveValue('06:45')
      // The pick is emitted once, in 24h, and the unchanged 14:30 never
      await settle(page)
      expect(await emittedTimes(page)).toEqual(['18:45'])
    })

    for (const name of ['date', 'time', 'datetime']) {
      test(`${name} picked by touch commits when the picker closes (${BLUR.name})`, async ({ page }) => {
        await openCommit(page, BLUR.query)
        const input = page.getByTestId(`commit-${name}`).locator('input')
        const value = page.getByTestId(`commit-${name}-value`)
        await input.tap()
        const dialog = page.locator('.dialog__wrapper')
        await expect(dialog).toBeVisible()
        // Touch never focuses the field, so the picker's close is its only blur
        await expect(input).not.toBeFocused()
        await choice(page, dialog, name).tap()
        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
        await expect(value).toHaveText(FIELDS[name].picked)
        await settle(page)
        if (name === 'datetime') {
          const changed = (await emittedDateTimes(page)).filter(instant => instant !== '2026-06-15T14:30:00.000Z')
          expect(changed).toEqual(['2026-06-16T14:30:00.000Z'])
        } else {
          expect((await updates(page))[name]).toBe(1)
        }
      })
    }
  })
})

test('commit page renders its values without JavaScript (cell)', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-date-time-commit?mode=cell')
    await expect(page.getByTestId('release-date-time-commit')).toHaveAttribute('data-variant', 'cell')
    for (const [name, field] of Object.entries(FIELDS)) {
      await expect(page.getByTestId(`commit-${name}`).locator('input')).toHaveValue(field.shown)
    }
  } finally {
    await context.close()
  }
})
