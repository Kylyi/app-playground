import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PATH = '/cs-CZ/release-cross-cutting-query-builder'

async function openPage(page) {
  await page.goto(PATH)
  await expect(page.getByTestId('release-cross-cutting-query-builder')).toHaveAttribute('data-ready', 'true')
}

async function stateOf(page, testId) {
  return JSON.parse(await page.getByTestId(testId).textContent())
}

test('the time-ago editor emits relative date payloads and keeps unit and exact choices', async ({ page }) => {
  await openPage(page)
  const ago = page.getByTestId('release-qb-ago')
  const number = ago.locator('input[data-slot="control"]')
  const unitButton = ago.locator('.btn').filter({ hasText: /^(měsíc|měsíce|měsíců)$/i })
  const exact = ago.getByRole('button', { name: 'přesný' })
  await expect(number).toHaveValue('3')
  await expect(unitButton).toBeVisible()
  await expect(exact).toHaveAttribute('aria-pressed', 'false')

  await number.click()
  await number.press('ControlOrMeta+a')
  await number.pressSequentially('5')
  await expect.poll(async () => (await stateOf(page, 'release-qb-ago-state')).value).toBe('5m')

  // Unit: day
  await unitButton.click()
  const menu = page.locator('.menu')
  await expect(menu).toBeVisible()
  await menu.locator('.btn').filter({ hasText: /^(den|dny|dnů)$/i }).click()
  await expect.poll(async () => (await stateOf(page, 'release-qb-ago-state')).value).toBe('5d')
  await expect(menu).toHaveCount(0)

  // Exact, then another unit keeps it
  await exact.click()
  await expect(exact).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await stateOf(page, 'release-qb-ago-state')).value).toBe('5de')
  await ago.locator('.btn').filter({ hasText: /^(den|dny|dnů)$/i }).click()
  await page.locator('.menu .btn').filter({ hasText: /^(týden|týdny|týdnů)$/i }).click()
  await expect.poll(async () => (await stateOf(page, 'release-qb-ago-state')).value).toBe('5we')

  // A cleared number empties the value; the unit and exact choice survive for the next number
  await number.click()
  await number.press('ControlOrMeta+a')
  await number.press('Backspace')
  await expect.poll(async () => (await stateOf(page, 'release-qb-ago-state')).value).toBe('')
  await number.pressSequentially('2')
  await expect.poll(async () => (await stateOf(page, 'release-qb-ago-state')).value).toBe('2we')

  const { emits } = await stateOf(page, 'release-qb-ago-state')
  expect(emits.at(-1)).toBe('2we')
  expect(emits).toEqual(expect.arrayContaining(['5m', '5d', '5de', '5we', '']))
})

test('the boolean editor reads string models and writes booleans', async ({ page }) => {
  await openPage(page)
  const editor = page.getByTestId('release-qb-boolean')
  const yes = editor.getByRole('button', { name: 'Ano', exact: true })
  const no = editor.getByRole('button', { name: 'Ne', exact: true })
  await expect(yes).toHaveAttribute('aria-pressed', 'true')
  await expect(no).toHaveAttribute('aria-pressed', 'false')

  await no.click()
  await expect(no).toHaveAttribute('aria-pressed', 'true')
  await expect(yes).toHaveAttribute('aria-pressed', 'false')
  expect((await stateOf(page, 'release-qb-boolean-state')).value).toBe(false)

  await yes.click()
  expect((await stateOf(page, 'release-qb-boolean-state')).value).toBe(true)

  // The trash button removes the item, not the value
  await editor.locator('.btn').last().click()
  expect(await stateOf(page, 'release-qb-boolean-state')).toMatchObject({ value: true, removed: 1 })
})

test('a readonly boolean editor cannot change and has no remove button', async ({ page }) => {
  await openPage(page)
  const editor = page.getByTestId('release-qb-boolean-readonly')
  await expect(editor.locator('.btn')).toHaveCount(2)
  await expect(editor.getByRole('button', { name: 'Ano', exact: true })).toBeDisabled()
  await expect(editor.getByRole('button', { name: 'Ne', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await editor.getByRole('button', { name: 'Ano', exact: true }).click({ force: true })
  expect((await stateOf(page, 'release-qb-boolean-state')).readonly).toBe(false)
})

test('the query builder editors render on the server', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(PATH)
    await expect(page.getByTestId('release-qb-ago').locator('input[data-slot="control"]')).toHaveValue('3')
    await expect(page.getByTestId('release-qb-ago').getByRole('button', { name: 'přesný' }))
      .toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByTestId('release-qb-boolean').getByRole('button', { name: 'Ano', exact: true }))
      .toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('release-qb-shortcut-string').locator('.data-type-icon')).toHaveClass(/i-mi-text/)
    await expect(page.getByTestId('release-qb-shortcut-number').locator('.data-type-icon'))
      .toHaveClass(/i-ant-design:number-outlined/)
    await expect(page.getByTestId('release-qb-shortcut-custom').locator('.data-type-icon'))
      .toHaveClass(/i-carbon:area-custom/)
  } finally {
    await context.close()
  }
})
