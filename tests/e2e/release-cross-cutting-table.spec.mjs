import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PATH = '/cs-CZ/release-cross-cutting-table'
const ALL = ['name', 'status', 'amount']
const DESC = ['Delta', 'Charlie', 'Bravo', 'Alpha']
const ASC = ['Alpha', 'Bravo', 'Charlie', 'Delta']

async function openPage(page) {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(PATH)
  await expect(page.getByTestId('release-cross-cutting-table')).toHaveAttribute('data-ready', 'true')
  // The first answer brings the default layout, whose sorting changes the query: `loadData` is called once more
  await expect.poll(() => tableState(page)).toMatchObject({ visible: ALL, names: DESC, fetches: 2 })
}

async function tableState(page) {
  return JSON.parse(await page.getByTestId('release-table-state').textContent())
}

async function savedLayouts(page) {
  return JSON.parse(await page.getByTestId('release-table-layouts').textContent())
}

// The toolbar buttons are found by their (container-query hidden) text
function toolbarButton(page, text) {
  return page.locator('.table-toolbar-btn').filter({ hasText: text })
}

async function openLayoutMenu(page) {
  await toolbarButton(page, 'Použít rozložení').click()
  const menu = page.locator('.menu').filter({ hasText: 'Resetovat' })
  await expect(menu).toBeVisible()

  return menu
}

function layoutRow(menu, name) {
  return menu.locator('.layout-item-actions').locator('..').filter({ hasText: name })
}

function totalsRow(page) {
  return page.locator('.table-totals')
}

test('selecting a layout applies its columns and sorting and refetches', async ({ page }) => {
  // openPage checks that the default layout applies on the first load
  await openPage(page)
  await expect(totalsRow(page)).toContainText('Celkem')
  await expect(totalsRow(page)).toContainText('100')

  let menu = await openLayoutMenu(page)
  await menu.getByText('Amounts', { exact: true }).click()
  await expect.poll(() => tableState(page)).toEqual({ visible: ['amount', 'name'], names: ASC, fetches: 3 })
  await expect(page.locator('.menu')).toHaveCount(0)
  await expect(totalsRow(page)).toContainText('100')

  // A layout without the totalled column hides the totals row
  menu = await openLayoutMenu(page)
  await menu.getByText('Names ascending', { exact: true }).click()
  await expect.poll(() => tableState(page)).toEqual({ visible: ['name'], names: ASC, fetches: 4 })
  await expect(totalsRow(page)).toHaveCount(0)

  // A layout with a filter: fewer rows, and the totals follow them
  menu = await openLayoutMenu(page)
  await menu.getByText('Active only', { exact: true }).click()
  await expect.poll(() => tableState(page)).toEqual({ visible: ALL, names: ['Charlie', 'Alpha'], fetches: 5 })
  await expect(totalsRow(page)).toContainText('40')
  await expect(totalsRow(page)).not.toContainText('100')

  // Reset returns to the default layout, unfiltered
  menu = await openLayoutMenu(page)
  await menu.getByRole('button', { name: 'Resetovat' }).click()
  await expect.poll(() => tableState(page)).toMatchObject({ visible: ALL, names: DESC })
  await expect(totalsRow(page)).toContainText('100')
})

test('saving a layout stores the current columns and sorting, and the saved layout applies', async ({ page }) => {
  await openPage(page)
  let menu = await openLayoutMenu(page)
  await menu.getByText('Amounts', { exact: true }).click()
  await expect.poll(async () => (await tableState(page)).visible).toEqual(['amount', 'name'])

  menu = await openLayoutMenu(page)
  await menu.locator('.btn').filter({ hasText: 'Uložit' }).click()
  const dialog = page.locator('.dialog__wrapper').filter({ hasText: 'Uložit rozložení tabulky' })
  await expect(dialog).toBeVisible()
  await dialog.locator('input[name="name"]').fill('Mine')
  await dialog.getByText('Uložit sloupce', { exact: true }).click()
  await dialog.getByText('Uložit řazení', { exact: true }).click()
  await dialog.getByRole('button', { name: 'Uložit', exact: true }).click()
  await expect(dialog).toHaveCount(0)

  await expect.poll(async () => (await savedLayouts(page)).map(layout => layout.name)).toContain('Mine')
  const mine = (await savedLayouts(page)).find(layout => layout.name === 'Mine')
  expect(mine?.schema).toContain('select=amount,name')
  expect(mine?.schema).toContain('order=(amount.asc)')

  // Back to the default, then the saved layout
  menu = await openLayoutMenu(page)
  await menu.getByRole('button', { name: 'Resetovat' }).click()
  await expect.poll(async () => (await tableState(page)).visible).toEqual(ALL)
  menu = await openLayoutMenu(page)
  await menu.getByText('Mine', { exact: true }).click()
  await expect.poll(() => tableState(page)).toMatchObject({ visible: ['amount', 'name'], names: ASC })
})

test('deleting a layout asks first and does not apply it', async ({ page }) => {
  await openPage(page)
  const menu = await openLayoutMenu(page)
  await layoutRow(menu, 'Names ascending').locator('.btn').filter({ hasText: /smazat/i }).click()

  // The click opens the confirmation; it must not also apply the layout
  const confirmation = page.locator('.menu').filter({ has: page.locator('.i-clarity\\:warning-solid') })
  await expect(confirmation.first()).toBeVisible()
  expect(await tableState(page)).toEqual({ visible: ALL, names: DESC, fetches: 2 })

  await confirmation.first().getByRole('button', { name: /ano|ok|potvrdit|smazat/i }).last().click()
  await expect.poll(async () => (await savedLayouts(page)).map(layout => layout.name)).toEqual(['Amounts', 'Active only'])
  // A wrongly applied layout refetches asynchronously: by now it would show here
  expect(await tableState(page)).toEqual({ visible: ALL, names: DESC, fetches: 2 })
})

test('the autofit button fits the columns to their content', async ({ page }) => {
  await openPage(page)
  const header = name => page.locator('.th').filter({ hasText: new RegExp(`^${name}$`) }).first()
  await expect.poll(async () => Math.round((await header('Name').boundingBox()).width)).toBe(160)

  await toolbarButton(page, 'Přizpůsobit').click()
  await expect.poll(async () => Math.round((await header('Name').boundingBox()).width)).toBeLessThan(140)
  // Every column was measured, not only the first
  await expect.poll(async () => Math.round((await header('Amount').boundingBox()).width)).toBeLessThan(140)
})

test('the options dialog stores the fit mode in the UI state', async ({ page, context }) => {
  await openPage(page)
  const menu = await openLayoutMenu(page)
  await menu.locator('.btn').filter({ hasText: 'Možností' }).click()
  const dialog = page.locator('.dialog__wrapper').filter({ has: page.locator('.dialog') }).last()
  await expect(dialog).toBeVisible()

  const uiState = async () => {
    const cookie = (await context.cookies()).find(item => item.name === '__ui')

    return cookie ? JSON.parse(decodeURIComponent(cookie.value)) : undefined
  }

  const checkboxes = dialog.locator('[data-slot="checkbox"]')
  await checkboxes.nth(0).click()
  await expect.poll(async () => (await uiState())?.table?.fit).toBe('fit')
  await expect(checkboxes.nth(0)).toHaveAttribute('data-state', 'checked')

  // The modes exclude each other
  await checkboxes.nth(1).click()
  await expect.poll(async () => (await uiState())?.table?.fit).toBe('fit-with-header')
  await expect(checkboxes.nth(0)).not.toHaveAttribute('data-state', 'checked')
  await expect(checkboxes.nth(1)).toHaveAttribute('data-state', 'checked')

  // Unchecking the active mode unsets it
  await checkboxes.nth(1).click()
  await expect.poll(async () => (await uiState())?.table?.fit ?? null).toBeNull()
})

test('table toolbar buttons have meaningful accessible names', async ({ page }) => {
  await openPage(page)
  await expect(page.getByRole('button', { name: /Použít rozložení/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Přizpůsobit/ })).toBeVisible()
  for (const name of await page.locator('.table-toolbar-btn').evaluateAll(els => els.map(el => el.getAttribute('aria-label')))) {
    expect(name).not.toMatch(/^i-/)
  }
})

test('the table page renders its toolbar on the server', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(PATH)
    await expect(page.getByTestId('release-cross-cutting-table')).toHaveAttribute('data-ready', 'false')
    await expect(toolbarButton(page, 'Použít rozložení')).toHaveCount(1)
    await expect(page.locator('.menu, .dialog__wrapper')).toHaveCount(0)
  } finally {
    await context.close()
  }
})
