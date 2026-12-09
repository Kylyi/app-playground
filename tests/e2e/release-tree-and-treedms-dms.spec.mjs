import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const path = '/cs-CZ/release-tree-and-treedms-dms'

const row = (page, id) => page.locator(`.tree-node[data-id="${id}"]`)
const nameOf = (page, id) => row(page, id).locator('.file__name, .folder__name')
const menu = page => page.locator('.menu[data-state="open"]')
const menuButtons = page => menu(page).getByRole('button')
const editing = page => page.locator('.tree [contenteditable="true"]')
const folderIcon = (page, state) => row(page, 'docs').locator(`[class~="i-hugeicons:folder-${state}"]`)

async function open(page, query = '') {
  await page.goto(`${path}${query}`)
  await expect(page.getByTestId('release-tree-dms')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('.tree-node')).toHaveCount(4)
}

async function items(page) {
  return JSON.parse(await page.getByTestId('release-dms-items').textContent())
}

async function expandDocuments(page) {
  await row(page, 'docs').locator('.tree-collapse-btn').click()
  await expect(row(page, 'report')).toBeVisible()
}

async function contextMenu(page, id) {
  const target = row(page, id).locator('.file__name, .folder__name')
  await target.click({ button: 'right' })
  await expect(menu(page)).toBeVisible()
}

// P0: TreeDms renders folders, files and their icons on the server and after hydration.
test('TreeDms renders folders and files with labelKey names and icons in SSR and after hydration', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const ssr = await context.newPage()
    await ssr.goto(path)
    await expect(ssr.getByTestId('release-tree-dms')).toHaveAttribute('data-ready', 'false')
    await expect(ssr.locator('.tree-node .folder .folder__name')).toHaveText(['Documents'])
    // A name becomes editable only when a rename starts
    await expect(nameOf(ssr, 'docs')).not.toHaveAttribute('contenteditable', 'true')
    await expect(ssr.locator('.tree-node .file .file__name')).toHaveText(['alpha.txt', 'beta.txt', 'gamma.txt'])
    await expect(folderIcon(ssr, '01')).toHaveCount(1)
    await expect(ssr.locator('.tree-node .file [class~="i-hugeicons:file-01"]')).toHaveCount(3)
    // Collapsed on the server: the nested file is not rendered yet.
    await expect(ssr.locator('.tree-node[data-id="report"]')).toHaveCount(0)

    await ssr.goto(`${path}?noFileIcon=true`)
    await expect(ssr.locator('.tree-node .file__name')).toHaveCount(3)
    await expect(ssr.locator('.tree-node [class~="i-hugeicons:file-01"]')).toHaveCount(0)
    await expect(folderIcon(ssr, '01')).toHaveCount(1)
  } finally {
    await context.close()
  }

  await open(page)
  await expect(folderIcon(page, '01')).toBeVisible()
  await expandDocuments(page)
  await expect(page.locator('.tree-node .file__name'))
    .toHaveText(['report.txt', 'summary.txt', 'alpha.txt', 'beta.txt', 'gamma.txt'])
  await expect(folderIcon(page, '02')).toBeVisible()
  await expect(folderIcon(page, '01')).toHaveCount(0)
  await row(page, 'docs').locator('.tree-collapse-btn').click()
  await expect(row(page, 'report')).toHaveCount(0)
  await expect(folderIcon(page, '01')).toBeVisible()

  await open(page, '?noFileIcon=true')
  await expandDocuments(page)
  await expect(page.locator('.tree-node .file__name')).toHaveCount(5)
  await expect(page.locator('.tree-node [class~="i-hugeicons:file-01"]')).toHaveCount(0)
  await expect(folderIcon(page, '02')).toBeVisible()
})

// P0: the header shows the label (prop or slot) and creates editable items.
test('TreeDms header shows its label and creates, cancels and escapes new items', async ({ page }) => {
  await open(page, '?mode=header')
  await expect(page.locator('.tree-dms__header h6')).toHaveText('Dokumenty')
  const addFile = page.getByRole('button', { name: 'Vytvořit soubor', exact: true })
  const addFolder = page.getByRole('button', { name: 'Vytvořit složku', exact: true })

  await addFile.click()
  await expect(editing(page)).toHaveCount(1)
  await expect(editing(page)).toBeFocused()
  await page.keyboard.type('new.txt')
  await page.keyboard.press('Enter')
  await expect(editing(page)).toHaveCount(0)
  await expect(page.getByText('new.txt', { exact: true })).toBeVisible()
  await expect.poll(async () => (await items(page)).some(item => item.name === 'new.txt')).toBe(true)
  const created = (await items(page)).find(item => item.name === 'new.txt')
  expect(created).toMatchObject({ type: 'file' })
  expect(created).not.toHaveProperty('__isNew')
  // The label is written under labelKey ("name") only.
  expect(created).not.toHaveProperty('label')

  // Escape removes the new row, and the buttons keep working afterwards.
  await addFolder.click()
  await expect(editing(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(editing(page)).toHaveCount(0)
  await expect(page.locator('.tree-node')).toHaveCount(5)

  // Cancel removes the new row, and a later create still works.
  await addFolder.click()
  await expect(editing(page)).toBeFocused()
  await page.locator('.tree .cancel-btn').click()
  await expect(editing(page)).toHaveCount(0)
  await expect(page.locator('.tree-node')).toHaveCount(5)
  await addFile.click()
  await expect(editing(page)).toBeFocused()
  await page.keyboard.type('after-cancel.txt')
  await page.keyboard.press('Enter')
  await expect(page.getByText('after-cancel.txt', { exact: true })).toBeVisible()
  await expect.poll(async () => (await items(page)).map(item => item.name)).toContain('after-cancel.txt')

  await open(page, '?mode=header&labelSlot=true')
  await expect(page.getByTestId('release-dms-label-slot')).toHaveText('Vlastní hlavička')
  await expect(page.locator('.tree-dms__header h6')).toHaveCount(0)
})

// P0: the context menu offers options for the clicked target and closes again.
test('TreeDms context menu offers file, folder and empty-area options and closes on Escape and outside click', async ({ page }) => {
  await open(page, '?mode=menu')
  await expandDocuments(page)

  await contextMenu(page, 'report')
  await expect(menuButtons(page)).toHaveText(['Přejmenovat', 'Smazat'])
  // A right-click does not select the row.
  await expect(page.getByTestId('release-dms-selection')).toHaveText('')
  await expect(row(page, 'report')).not.toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)

  // The menu opens at the pointer (placement right-start, no offset), not at the row.
  const folderName = await nameOf(page, 'docs').boundingBox()
  const pointer = { x: folderName.x + 12, y: folderName.y + folderName.height / 2 }
  await page.mouse.click(pointer.x, pointer.y, { button: 'right' })
  await expect(menuButtons(page)).toHaveText(['Vytvořit soubor', 'Vytvořit složku', 'Přejmenovat', 'Smazat'])
  await expect.poll(async () => {
    const box = await menu(page).boundingBox()

    return Math.max(Math.abs(box.x - pointer.x), Math.abs(box.y - pointer.y))
  }, { message: 'menu top-left corner lies at the pointer' }).toBeLessThan(4)
  await page.mouse.click(5, 700)
  await expect(menu(page)).toHaveCount(0)

  const content = await page.locator('.tree__content').boundingBox()
  const empty = { x: content.x + 150, y: content.y + content.height - 20 }
  // The point lies in the content below the last row.
  expect(await page.evaluate(({ x, y }) => {
    const target = document.elementFromPoint(x, y)

    return !!target?.closest('.tree__content') && !target.closest('.tree-node')
  }, empty)).toBe(true)
  await page.mouse.click(empty.x, empty.y, { button: 'right' })
  await expect(menu(page)).toBeVisible()
  await expect(menuButtons(page)).toHaveText(['Vytvořit soubor', 'Vytvořit složku'])
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
})

// iOS fires no `contextmenu`: a held touch on the empty area or on a row opens the same menus
test('TreeDms opens its context menus on a held touch, without the browser firing contextmenu', async ({ page }) => {
  await open(page, '?mode=menu')
  await expandDocuments(page)
  const hold = async point => {
    const touch = type => page.evaluate(({ type, x, y }) => {
      document.elementFromPoint(x, y).dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 9,
        pointerType: 'touch',
        isPrimary: true,
        button: type === 'pointerdown' ? 0 : -1,
        clientX: x,
        clientY: y,
      }))
    }, { type, ...point })
    await touch('pointerdown')
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 800)))
    await touch('pointerup')
  }

  const content = await page.locator('.tree__content').boundingBox()
  await hold({ x: content.x + 150, y: content.y + content.height - 20 })
  await expect(menuButtons(page)).toHaveText(['Vytvořit soubor', 'Vytvořit složku'])
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)

  const folderName = await nameOf(page, 'docs').boundingBox()
  await hold({ x: folderName.x + 12, y: folderName.y + folderName.height / 2 })
  await expect(menuButtons(page)).toHaveText(['Vytvořit soubor', 'Vytvořit složku', 'Přejmenovat', 'Smazat'])
})

// P0: create inside a folder, rename with Escape, delete with confirmation.
test('TreeDms context menu creates inside a folder, restores a cancelled rename and deletes after confirmation', async ({ page }) => {
  await open(page, '?mode=menu')
  const folder = page.getByTestId('release-dms-folder')

  // Create in the collapsed folder: it expands and the prefilled name keeps the caret at its end.
  await contextMenu(page, 'docs')
  await menu(page).getByRole('button', { name: 'Vytvořit soubor', exact: true }).click()
  await expect(menu(page)).toHaveCount(0)
  await expect(row(page, 'report')).toBeVisible()
  await expect(editing(page)).toBeFocused()
  await expect(editing(page)).toHaveText('new-')
  await page.keyboard.type('x.txt')
  await page.keyboard.press('Enter')
  await expect(folder).toContainText('new-x.txt')
  await expect(page.locator('.tree .file__name').filter({ hasText: 'new-x.txt' })).toHaveText('new-x.txt')
  expect(await folder.textContent()).toMatch(/^(?:[^,]+,)*new-x\.txt(?:,[^,]+)*$/)
  await expect(page.getByTestId('release-dms-root')).toHaveText('Documents,alpha.txt,beta.txt,gamma.txt')

  // Rename, then Escape: the label and the model stay unchanged.
  const before = await page.getByTestId('release-dms-items').textContent()
  await contextMenu(page, 'beta')
  await menu(page).getByRole('button', { name: 'Přejmenovat', exact: true }).click()
  await expect(nameOf(page, 'beta')).toHaveAttribute('contenteditable', 'true')
  await page.keyboard.type('zzz')
  await page.keyboard.press('Escape')
  await expect(nameOf(page, 'beta')).toHaveAttribute('contenteditable', 'false')
  await expect(nameOf(page, 'beta')).toHaveText('beta.txt')
  await expect(page.getByTestId('release-dms-items')).toHaveText(before)

  // Rename and commit: the label is written in place, once.
  await contextMenu(page, 'beta')
  await menu(page).getByRole('button', { name: 'Přejmenovat', exact: true }).click()
  await expect(nameOf(page, 'beta')).toHaveAttribute('contenteditable', 'true')
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('beta-2.txt')
  await page.keyboard.press('Enter')
  await expect(nameOf(page, 'beta')).toHaveAttribute('contenteditable', 'false')
  await expect(nameOf(page, 'beta')).toHaveText('beta-2.txt')
  await expect(page.getByTestId('release-dms-root')).toHaveText('Documents,alpha.txt,beta-2.txt,gamma.txt')

  // Delete a selected file: back first, then confirm; the selection clears.
  await nameOf(page, 'alpha').click()
  await expect(page.getByTestId('release-dms-selection')).toHaveText('alpha.txt')
  await contextMenu(page, 'alpha')
  await menu(page).getByRole('button', { name: 'Smazat', exact: true }).click()
  await expect(menu(page)).toContainText('Opravdu chcete smazat tuto položku?')
  await menu(page).locator('.btn').first().click()
  await expect(menuButtons(page)).toHaveText(['Přejmenovat', 'Smazat'])
  await menu(page).getByRole('button', { name: 'Smazat', exact: true }).click()
  await expect(menu(page)).toContainText('Opravdu chcete smazat tuto položku?')
  await menu(page).getByRole('button', { name: 'Smazat', exact: true }).click()
  await expect(menu(page)).toHaveCount(0)
  await expect(row(page, 'alpha')).toHaveCount(0)
  await expect(page.getByTestId('release-dms-root')).toHaveText('Documents,beta-2.txt,gamma.txt')
  await expect(page.getByTestId('release-dms-selection')).toHaveText('')
})

// P0: modifiers run for create, rename, delete and move; a rejection keeps the previous state.
test('TreeDms modifiers adjust created items, keep editing on a rejected rename and keep a rejected delete', async ({ page }) => {
  await open(page, '?mode=menu&modifiers=true')
  const log = page.getByTestId('release-dms-log')

  await contextMenu(page, 'docs')
  await menu(page).getByRole('button', { name: 'Vytvořit soubor', exact: true }).click()
  await expect(editing(page)).toBeFocused()
  await page.keyboard.type('made.txt')
  await page.keyboard.press('Enter')
  await expect(log).toHaveText('create:new-made.txt@Documents')
  await expect(page.getByTestId('release-dms-folder')).toContainText('new-made.txt')
  await expect.poll(async () => {
    return (await items(page))[0].children.find(item => item.name === 'new-made.txt')?.id
  }).toBe('created-1')

  await page.getByRole('button', { name: 'Toggle modifier rejection', exact: true }).click()
  const before = await page.getByTestId('release-dms-items').textContent()
  await contextMenu(page, 'gamma')
  await menu(page).getByRole('button', { name: 'Přejmenovat', exact: true }).click()
  await expect(nameOf(page, 'gamma')).toHaveAttribute('contenteditable', 'true')
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('rejected.txt')
  await page.keyboard.press('Enter')
  await expect(log).toHaveText('create:new-made.txt@Documents,rename:rejected.txt')
  // The rejected rename keeps the row editable with its text selected.
  await expect(nameOf(page, 'gamma')).toHaveAttribute('contenteditable', 'true')
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('rejected.txt')
  await expect(page.getByTestId('release-dms-items')).toHaveText(before)
  await page.keyboard.press('Escape')
  await expect(nameOf(page, 'gamma')).toHaveText('gamma.txt')

  await contextMenu(page, 'beta')
  await menu(page).getByRole('button', { name: 'Smazat', exact: true }).click()
  await expect(menu(page)).toContainText('Opravdu chcete smazat tuto položku?')
  await menu(page).getByRole('button', { name: 'Smazat', exact: true }).click()
  await expect(log).toHaveText('create:new-made.txt@Documents,rename:rejected.txt,delete:beta.txt')
  // The rejected delete returns before removing: the confirmation stays open and the row stays.
  await expect(menu(page)).toContainText('Opravdu chcete smazat tuto položku?')
  await expect(row(page, 'beta')).toBeVisible()
  await expect(page.getByTestId('release-dms-root')).toHaveText('Documents,alpha.txt,beta.txt,gamma.txt')
})

test('TreeDms onItemMove receives the target folder of a dragged file', async ({ page }) => {
  await open(page, '?mode=menu&modifiers=true')
  const from = await row(page, 'alpha').boundingBox()
  const to = await row(page, 'docs').boundingBox()
  await page.mouse.move(from.x + 70, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + 100, to.y + to.height / 2, { steps: 12 })
  await expect(page.locator('.ghost')).toHaveCount(1)
  await page.mouse.up()
  await expect(page.getByTestId('release-dms-log')).toHaveText('move:alpha.txt@Documents')
  await expect(page.getByTestId('release-dms-root')).toHaveText('Documents,beta.txt,gamma.txt')
  await expect(page.getByTestId('release-dms-folder')).toContainText('alpha.txt')
})

test('TreeDms keeps the position of an item renamed through onItemRename', async ({ page }) => {
  await open(page, '?mode=menu&modifiers=true')
  await contextMenu(page, 'beta')
  await menu(page).getByRole('button', { name: 'Přejmenovat', exact: true }).click()
  await expect(nameOf(page, 'beta')).toHaveAttribute('contenteditable', 'true')
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('beta-renamed.txt')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('release-dms-log')).toHaveText('rename:beta-renamed.txt')
  await expect(page.getByTestId('release-dms-root')).toHaveText('Documents,alpha.txt,beta-renamed.txt,gamma.txt')

  await expandDocuments(page)
  await contextMenu(page, 'summary')
  await menu(page).getByRole('button', { name: 'Přejmenovat', exact: true }).click()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('summary-2.txt')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('release-dms-folder')).toHaveText('report.txt,summary-2.txt')
})

test('TreeDms keeps the selection on an item renamed through onItemRename', async ({ page }) => {
  await open(page, '?mode=menu&modifiers=true')
  const selected = page.getByTestId('release-dms-selection')
  await nameOf(page, 'beta').click()
  await expect(selected).toHaveText('beta.txt')

  // The default single, non-clearable selection must hold the renamed object.
  await contextMenu(page, 'beta')
  await menu(page).getByRole('button', { name: 'Přejmenovat', exact: true }).click()
  await expect(nameOf(page, 'beta')).toHaveAttribute('contenteditable', 'true')
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('beta-renamed.txt')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('release-dms-log')).toHaveText('rename:beta-renamed.txt')
  await expect(nameOf(page, 'beta')).toHaveText('beta-renamed.txt')
  await expect(selected).toHaveText('beta-renamed.txt')
})

test('TreeDms deletes the confirmed item when another node opens the menu during a pending onItemDelete', async ({ page }) => {
  await open(page, '?mode=menu&modifiers=true')
  await page.getByRole('button', { name: 'Toggle held deletes', exact: true }).click()

  await contextMenu(page, 'alpha')
  await menu(page).getByRole('button', { name: 'Smazat', exact: true }).click()
  await menu(page).getByRole('button', { name: 'Smazat', exact: true }).click()
  await expect(page.getByTestId('release-dms-log')).toHaveText('delete:alpha.txt')

  // The menu stays open while the delete waits, so another row can take it over.
  await contextMenu(page, 'beta')
  // The fixture's release event resolves the delete without an outside click.
  await page.evaluate(() => window.dispatchEvent(new Event('release-dms-deletes')))

  await expect(row(page, 'alpha')).toHaveCount(0)
  await expect(page.getByTestId('release-dms-root')).toHaveText('Documents,beta.txt,gamma.txt')
  await expect(row(page, 'beta')).toBeVisible()
  // The menu now belongs to Beta and stays open.
  await expect(menu(page)).toBeVisible()
})
