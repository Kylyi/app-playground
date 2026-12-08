import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const url = '/cs-CZ/release-table-header-booleans'

// Checked state of rows 1-5 per field: the fixture's 0/1, '1', 'true', '0' and
// 'TRUE' values across the boolean, booleanSimple and bool data types.
const checkedByField = {
  active: [true, true, true, false, true],
  flag: [true, false, true, false, true],
  enabled: [true, true, false, false, true],
}
const expected = Object.entries(checkedByField)
  .flatMap(([field, states]) => states.map((checked, index) => [index + 1, field, checked]))

function checkbox(page, id, field) {
  return page.locator(`.td[data-key="${id}"][data-field="${field}"] [role="checkbox"]`)
}

async function expectCell(page, [id, field, checked]) {
  const box = checkbox(page, id, field)
  await expect(box, `${field} of row ${id}`).toHaveAttribute('aria-checked', String(checked))
  await expect(box, `${field} of row ${id}`).toHaveText(checked ? 'Ano' : 'Ne')
}

async function openPage(page, query = '') {
  await page.goto(`${url}${query}`)
  await expect(page.getByTestId('release-table-booleans')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('.table-loading')).toHaveCount(0)
}

function storedRow(page, id) {
  return page.getByTestId('release-table-booleans-rows')
    .evaluate((el, key) => JSON.parse(el.textContent).find(row => row.id === key), id)
}

test('server HTML checks every boolean type beside "Ano" for 1, \'1\', \'true\' and \'TRUE\'', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(url)
    for (const cell of expected) {
      await expectCell(page, cell)
    }
  } finally {
    await context.close()
  }
})

test('hydrated boolean cells keep the check and text and flip both with one click or Space', async ({ page }) => {
  await openPage(page)
  for (const cell of expected) {
    await expectCell(page, cell)
  }

  // A 1 is checked, so one click must write false (not true) and show "Ne".
  await checkbox(page, 1, 'active').click()
  await expectCell(page, [1, 'active', false])
  expect((await storedRow(page, 1)).active).toBe(false)

  // booleanSimple and bool columns toggle in place like boolean ones.
  await checkbox(page, 3, 'flag').click()
  await expectCell(page, [3, 'flag', false])
  expect((await storedRow(page, 3)).flag).toBe(false)
  await checkbox(page, 4, 'enabled').click()
  await expectCell(page, [4, 'enabled', true])
  expect((await storedRow(page, 4)).enabled).toBe(true)

  // Space on the selected cell reads '1' as checked as well.
  const cell = page.locator('.td[data-key="2"][data-field="active"]')
  await cell.focus()
  await expect(cell).toBeFocused()
  await page.keyboard.press('Space')
  await expectCell(page, [2, 'active', false])
  expect((await storedRow(page, 2)).active).toBe(false)
})

test('a null boolean is indeterminate in the server HTML, after hydration and in the row editor', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const server = await context.newPage()
    await server.goto(url)
    await expect(checkbox(server, 6, 'active')).toHaveAttribute('aria-checked', 'mixed')
    await expect(checkbox(server, 6, 'flag')).toHaveAttribute('aria-checked', 'true')
  } finally {
    await context.close()
  }

  await openPage(page)
  await expect(checkbox(page, 6, 'active')).toHaveAttribute('aria-checked', 'mixed')
  await expect(checkbox(page, 6, 'active')).toHaveClass(/(?:^|\s)is-indeterminate(?:\s|$)/)

  // The boolean editor compares null with the indeterminate value too
  await openPage(page, '?mode=row')
  await expect(checkbox(page, 6, 'active')).toHaveAttribute('aria-checked', 'mixed')
  await page.locator('[data-row-edit="6"]').click()
  await expect(page.getByRole('button', { name: 'Cancel row', exact: true })).toBeVisible()
  await expect(checkbox(page, 6, 'active')).toHaveAttribute('aria-checked', 'mixed')
})

test('a missing or empty boolean is unchecked in the server HTML, after hydration and in the row editor', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const server = await context.newPage()
    await server.goto(url)
    for (const id of [7, 8]) {
      await expect(checkbox(server, id, 'active'), `row ${id}`).toHaveAttribute('aria-checked', 'false')
    }
  } finally {
    await context.close()
  }

  await openPage(page)
  for (const id of [7, 8]) {
    await expect(checkbox(page, id, 'active'), `row ${id}`).toHaveAttribute('aria-checked', 'false')
  }

  // The editor compares neither undefined nor '' with the indeterminate null
  await openPage(page, '?mode=row')
  for (const id of [7, 8]) {
    await expect(checkbox(page, id, 'active'), `row ${id}`).toHaveAttribute('aria-checked', 'false')
    await page.locator(`[data-row-edit="${id}"]`).click()
    await expect(page.getByRole('button', { name: 'Cancel row', exact: true })).toBeVisible()
    await expect(checkbox(page, id, 'active'), `editor of row ${id}`).toHaveAttribute('aria-checked', 'false')
    await expect(checkbox(page, id, 'active'), `editor of row ${id}`).not.toHaveClass(/(?:^|\s)is-indeterminate(?:\s|$)/)
    await page.getByRole('button', { name: 'Cancel row', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Cancel row', exact: true })).toHaveCount(0)
  }
})

test('the row editor checks a boolean stored as 1 or \'true\'', async ({ page }) => {
  await openPage(page, '?mode=row')
  await page.locator('[data-row-edit="1"]').click()
  for (const [field, checked] of [['active', true], ['flag', true], ['enabled', true]]) {
    await expect(checkbox(page, 1, field), field).toHaveAttribute('aria-checked', String(checked))
  }
  await checkbox(page, 1, 'active').click()
  await expect(checkbox(page, 1, 'active')).toHaveAttribute('aria-checked', 'false')
  await page.getByRole('button', { name: 'Cancel row', exact: true }).click()
  await expectCell(page, [1, 'active', true])
  expect((await storedRow(page, 1)).active).toBe(1)

  await page.locator('[data-row-edit="2"]').click()
  for (const [field, checked] of [['active', true], ['flag', false], ['enabled', true]]) {
    await expect(checkbox(page, 2, field), field).toHaveAttribute('aria-checked', String(checked))
  }
})
