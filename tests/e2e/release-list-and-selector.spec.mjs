import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-list-and-selector'

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('release-list-and-selector')).toHaveAttribute('data-ready', 'true')
}

function row(scope, label) {
  return scope.locator('.list-row-item').filter({ hasText: label })
}

// Playwright's click waits for an aria-disabled option to become enabled, and a forced click skips the wait for a
// stable (opening menu) position too: hover waits for that, then the mouse clicks where it is
async function clickDisabled(locator) {
  await locator.hover()
  await locator.page().mouse.down()
  await locator.page().mouse.up()
}

// The keyboard moves only while focus is inside the List, so it starts from the search input
async function focusSearch(scope) {
  await scope.locator('input').first().focus()
}

test('List keyboard passes over disabled rows and Enter selects an enabled one', async ({ page }) => {
  await open(page)
  const list = page.getByTestId('list-disabled')
  const focused = list.locator('.list-row-item[data-highlighted]')
  await expect(row(list, 'Alpha')).toHaveAttribute('aria-disabled', 'true')
  await focusSearch(list)

  await page.keyboard.press('ArrowDown')
  await expect(focused).toHaveText(/Bravo/)
  await page.keyboard.press('ArrowDown')
  await expect(focused).toHaveText(/Delta/)
  await page.keyboard.press('ArrowUp')
  await expect(focused).toHaveText(/Bravo/)
  // Above Bravo is only the disabled Alpha, so the move wraps to the end
  await page.keyboard.press('ArrowUp')
  await expect(focused).toHaveText(/Echo/)
  // PageDown past the end wraps to the top, where Alpha is disabled
  await page.keyboard.press('PageDown')
  await expect(focused).toHaveText(/Bravo/)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('list-disabled-value')).toHaveText('d')
})

test('hovering a disabled List row does not focus it, so Enter selects nothing', async ({ page }) => {
  await open(page)
  const list = page.getByTestId('list-disabled')
  await focusSearch(list)
  await row(list, 'Alpha').hover()
  await expect(list.locator('.list-row-item[data-highlighted]')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('list-disabled-value')).toHaveText('none')

  await clickDisabled(row(list, 'Alpha'))
  await expect(page.getByTestId('list-disabled-value')).toHaveText('none')
})

test('Enter on a disabled row focused on mount does not unselect it', async ({ page }) => {
  await open(page)
  const list = page.getByTestId('list-disabled-multi')
  // The List focuses its only selected row on mount, here the disabled Alpha
  // data-selected, not a class match: the row's utility classes contain `.is-selected` variants
  await expect(row(list, 'Alpha')).toHaveAttribute('data-selected', 'true')
  await focusSearch(list)
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('list-disabled-multi-value')).toHaveText('["a"]')
  await page.keyboard.press('ArrowDown')
  await expect(list.locator('.list-row-item[data-highlighted]')).toHaveText(/Bravo/)
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('list-disabled-multi-value')).toHaveText('["a","b"]')
})

test('keyboard moves in Lists without an enabled row end without a focused row', async ({ page }) => {
  await open(page)
  const groups = page.getByTestId('list-all-groups')
  await expect(groups.locator('.list-row-group')).toHaveText([/Team A/, /Team B/])
  await expect(groups.locator('.list-row-item')).toHaveCount(0)

  // A lap over only disabled rows or group headers must end instead of
  // recursing (a stack overflow is a page error)
  for (const testId of ['list-all-disabled', 'list-all-groups']) {
    const list = page.getByTestId(testId)
    await focusSearch(list)
    for (const key of ['ArrowDown', 'PageDown', 'ArrowUp', 'PageUp', 'Enter']) {
      await page.keyboard.press(key)
    }
    await expect(list.locator('.list-row-item[data-highlighted]')).toHaveCount(0)
    await expect(page.getByTestId(`${testId}-value`)).toHaveText('none')
  }

  // The same keys still move and select in a List with enabled rows
  const enabled = page.getByTestId('list-disabled')
  await focusSearch(enabled)
  await page.keyboard.press('ArrowDown')
  await expect(enabled.locator('.list-row-item[data-highlighted]')).toHaveText(/Bravo/)
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('list-disabled-value')).toHaveText('b')
})

test('transformAddedItem can use its callback on the row being added', async ({ page }) => {
  await open(page)
  const list = page.getByTestId('list-transform')
  await list.locator('input').first().fill('Zulu')
  const created = list.locator('.list-row-item[data-new]')
  await expect(created).toContainText('Zulu')
  await created.click()
  await expect(page.getByTestId('list-transform-added'))
    .toHaveText(JSON.stringify({ id: 'new-Zulu', label: 'Zulu (custom)' }))
})

test('Selector listProps disable options, reach the rows and keep the keyboard off them', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('selector-disabled')
  const value = page.getByTestId('selector-disabled-value')
  await field.locator('[data-slot="control"]').click()
  const menu = page.locator('.selector-menu:visible')
  await expect(menu).toHaveCount(1)
  await expect(menu.locator('.list-content')).toHaveAttribute('data-dense')
  await expect(row(menu, 'Alpha')).toHaveAttribute('aria-disabled', 'true')
  await expect(row(menu, 'Charlie')).toHaveAttribute('aria-disabled', 'true')
  await expect(row(menu, 'Bravo')).not.toHaveAttribute('aria-disabled', 'true')

  // A click on a disabled option neither selects it nor closes the menu
  await clickDisabled(row(menu, 'Alpha'))
  await expect(value).toHaveText('none')
  await expect(menu).toHaveCount(1)

  await focusSearch(menu)
  const focused = menu.locator('.list-row-item[data-highlighted]')
  const focusedLabel = () => focused.locator('[data-slot="label"]').first().textContent()
  const seen = []
  for (let step = 0; step < 4; step++) {
    await page.keyboard.press('ArrowDown')
    await expect(focused).toHaveCount(1)
    seen.push(await focusedLabel())
  }
  expect(seen.join(',')).not.toMatch(/Alpha|Charlie/)
  expect(seen).toContain('Delta')
  while (await focusedLabel() !== 'Delta') {
    await page.keyboard.press('ArrowDown')
  }
  await page.keyboard.press('Enter')
  await expect(value).toHaveText('4')
  await expect(menu).toHaveCount(0)
})

test('no-items-remove hides the chip remove buttons', async ({ page }) => {
  await open(page)
  const plain = page.getByTestId('selector-removable')
  const locked = page.getByTestId('selector-no-remove')
  await expect(plain.locator('[data-slot="chip"]')).toHaveCount(2)
  await expect(plain.locator('[data-slot="chip"] button')).toHaveCount(2)
  await expect(locked.locator('[data-slot="chip"]')).toHaveCount(2)
  await expect(locked.locator('[data-slot="chip"]')).toHaveText([/Bravo/, /Delta/])
  await expect(locked.locator('[data-slot="chip"] button')).toHaveCount(0)
})

test('no-truncate lets the single value wrap and no-append drops the append slot', async ({ page }) => {
  await open(page)
  const whiteSpace = locator => locator.evaluate(el => getComputedStyle(el).whiteSpace)
  const truncated = page.getByTestId('selector-truncated').getByText(/A very long/)
  const wrapped = page.getByTestId('selector-no-truncate').getByText(/A very long/)
  expect(await whiteSpace(truncated)).toBe('nowrap')
  expect(await whiteSpace(wrapped)).not.toBe('nowrap')
  await expect(page.getByTestId('append-shown')).toBeVisible()
  await expect(page.getByTestId('append-hidden')).toHaveCount(0)
})
