import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/vapor-table-edit'

/** Matches a whole class name: utility classes such as `[&.is-selected]:…` contain the same words. */
function cls(name) {
  return new RegExp(`(?:^|\\s)${name}(?:\\s|$)`)
}

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('table-edit')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('.table-loading')).toHaveCount(0)
}

function cell(page, id, field) {
  return page.locator(`.td[data-key="${id}"][data-field="${field}"]`)
}

function editedRows(page) {
  return page.getByTestId('edited-rows').evaluate(el => JSON.parse(el.textContent))
}

/** The selected cell is outlined, focused and the grid's only tab stop. */
async function expectSelected(page, id, field) {
  const target = cell(page, id, field)
  await expect(target).toHaveClass(cls('is-cell-selected'))
  await expect(target).toBeFocused()
  await expect(page.locator('.td.is-cell-selected')).toHaveCount(1)
  await expect(page.locator('.td.is-editable[tabindex="0"]')).toHaveCount(1)
  await expect(target).toHaveAttribute('tabindex', '0')
  await expect(target.locator('.active-edit-cell')).toHaveCount(0)
  // No control inside the body (row checkboxes, links, buttons) is a tab stop of its own
  await expect.poll(() => tabStopsInBody(page)).toEqual([`${id}:${field}`])
}

function tabStopsInBody(page) {
  return page.locator('.table-content').evaluate(body => [...body.querySelectorAll('*')]
    .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.checkVisibility())
    .map(el => `${el.dataset.key}:${el.dataset.field}`))
}

async function expectEditor(page, id, field, value) {
  const input = cell(page, id, field).locator('input')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue(value)

  return input
}

test('cell selection follows clicks, arrows and Tab focus and skips read-only cells', async ({ page }) => {
  await open(page)
  // Before any selection the first editable cell is the grid's only tab stop
  await expect(page.locator('.td.is-editable[tabindex="0"]')).toHaveCount(1)
  await expect(cell(page, 1, 'name')).toHaveAttribute('tabindex', '0')
  await expect(page.locator('.td.is-cell-selected')).toHaveCount(0)

  // Tab from the last header control enters the grid on that cell (after the keyboard-scrollable
  // body, which is a tab stop of its own) and selects it
  await page.getByRole('button', { name: 'Možnosti sloupce Aktivní', exact: true }).focus()
  await page.keyboard.press('Tab')
  if (await page.evaluate(() => !document.activeElement?.matches('.td'))) {
    await expect(page.locator('.table-content')).toBeFocused()
    await page.keyboard.press('Tab')
  }
  await expectSelected(page, 1, 'name')

  // A click selects without starting an edit
  await cell(page, 2, 'quantity').click()
  await expectSelected(page, 2, 'quantity')
  await cell(page, 1, 'name').click()
  await expectSelected(page, 1, 'name')

  await page.keyboard.press('ArrowRight')
  await expectSelected(page, 1, 'quantity')
  await page.keyboard.press('ArrowDown')
  await expectSelected(page, 2, 'quantity')
  await page.keyboard.press('ArrowLeft')
  await expectSelected(page, 2, 'name')
  // The read-only ID column is skipped, so the selection stays
  await page.keyboard.press('ArrowLeft')
  await expectSelected(page, 2, 'name')
  await page.keyboard.press('ArrowUp')
  await expectSelected(page, 1, 'name')
  await page.keyboard.press('ArrowUp')
  await expectSelected(page, 1, 'name')

  // Tab moves across editable cells and wraps to the next row past the ID column
  await cell(page, 1, 'quantity').click()
  await page.keyboard.press('ArrowRight')
  await expectSelected(page, 1, 'active')
  await page.keyboard.press('Tab')
  await expectSelected(page, 2, 'name')
  await page.keyboard.press('Shift+Tab')
  await expectSelected(page, 1, 'active')

  // Nothing was edited along the way
  expect((await editedRows(page))[0]).toEqual({ id: 1, name: 'Položka 1', quantity: 10, active: true })
})

test('keyboard editing starts, saves, moves and cancels like a spreadsheet', async ({ page }) => {
  await open(page)
  await cell(page, 1, 'name').click()
  await expectSelected(page, 1, 'name')

  // A printable key starts editing and replaces the value
  await page.keyboard.press('X')
  await expectEditor(page, 1, 'name', 'X')
  // Enter saves and moves down
  await page.keyboard.press('Enter')
  await expectSelected(page, 2, 'name')
  expect((await editedRows(page))[0].name).toBe('X')

  // F2 edits the current value; Tab saves and moves right
  await page.keyboard.press('F2')
  const name = await expectEditor(page, 2, 'name', 'Položka 2')
  await name.fill('Y')
  await page.keyboard.press('Tab')
  await expectSelected(page, 2, 'quantity')
  expect((await editedRows(page))[1].name).toBe('Y')

  // Enter edits; Ctrl/Cmd + Enter saves and closes without moving
  await page.keyboard.press('Enter')
  const quantity = await expectEditor(page, 2, 'quantity', '11')
  await quantity.fill('99')
  await page.keyboard.press('ControlOrMeta+Enter')
  await expectSelected(page, 2, 'quantity')
  expect((await editedRows(page))[1].quantity).toBe(99)

  // Shift+Tab saves and moves left
  await page.keyboard.press('F2')
  await (await expectEditor(page, 2, 'quantity', '99')).fill('50')
  await page.keyboard.press('Shift+Tab')
  await expectSelected(page, 2, 'name')
  expect((await editedRows(page))[1].quantity).toBe(50)

  // Escape cancels the edit and keeps the selection
  await page.keyboard.press('F2')
  await (await expectEditor(page, 2, 'name', 'Y')).fill('Discarded')
  await page.keyboard.press('Escape')
  await expectSelected(page, 2, 'name')
  expect((await editedRows(page))[1]).toEqual({ id: 2, name: 'Y', quantity: 50, active: false })

  // A digit starts editing a number cell the same way
  await cell(page, 3, 'quantity').click()
  await expectSelected(page, 3, 'quantity')
  await page.keyboard.press('7')
  await expectEditor(page, 3, 'quantity', '7')
  await page.keyboard.press('Enter')
  await expectSelected(page, 4, 'quantity')
  expect((await editedRows(page))[2].quantity).toBe(7)

  // Read-only cells never select or edit
  await cell(page, 3, 'id').dblclick()
  await expect(cell(page, 3, 'id').locator('input')).toHaveCount(0)
  await expect(cell(page, 3, 'id')).not.toHaveClass(cls('is-cell-selected'))
})

test('Tab past the last editable cell leaves the grid without editing', async ({ page }) => {
  await open(page)
  await cell(page, 5, 'quantity').click()
  await page.keyboard.press('ArrowRight')
  await expectSelected(page, 5, 'active')
  await page.keyboard.press('Tab')
  // Focus moves on to the next control after the body, not back into the header
  await expect.poll(() => page.evaluate(() => {
    const active = document.activeElement
    const body = document.querySelector('.table-content')

    return !!active && active !== document.body && !body.contains(active)
      && !!(body.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING)
  })).toBe(true)
  await expect(page.locator('.active-edit-cell')).toHaveCount(0)
  expect((await editedRows(page))[4]).toEqual({ id: 5, name: 'Položka 5', quantity: 14, active: true })

  // An open editor saves on that Tab too
  await cell(page, 5, 'name').click()
  await page.keyboard.press('F2')
  await (await expectEditor(page, 5, 'name', 'Položka 5')).fill('Last')
  await page.keyboard.press('Tab')
  await expectSelected(page, 5, 'quantity')
  expect((await editedRows(page))[4].name).toBe('Last')
})

test('cell editing example renders on the server with its localized links', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(PAGE)
    await expect(cell(page, 1, 'name')).toHaveText('Položka 1')
    await expect(page.locator('.active-edit-cell, .td.is-cell-selected')).toHaveCount(0)
    for (const [label, href] of [
      ['Table · editace buněk', '/cs-CZ/vapor-table-edit'],
      ['Table · editace 1 000 řádků', '/cs-CZ/vapor-table-edit?virtual=true'],
    ]) {
      await expect(page.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', href)
    }
  } finally {
    await context.close()
  }
})
