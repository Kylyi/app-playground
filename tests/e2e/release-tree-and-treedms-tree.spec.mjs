import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const selectionPath = '/cs-CZ/release-tree-and-treedms-selection'
const controlsPath = '/cs-CZ/vapor-tree-drag?controls=true'

const row = (page, id) => page.locator(`.tree-node[data-id="${id}"]`)
const checkbox = (page, id) => row(page, id).getByRole('checkbox')

async function openSelection(page, query = '') {
  await page.goto(`${selectionPath}${query}`)
  await expect(page.getByTestId('release-tree-selection')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('.tree-node')).toHaveCount(2)
}

async function selectionValue(page) {
  return JSON.parse(await page.getByTestId('release-tree-selection-value').textContent())
}

async function openControls(page) {
  await page.goto(controlsPath)
  await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('.tree-node')).toHaveCount(2)
}

// P0: the server rows are hydrated in place (not re-created) and stay interactive.
test('Tree hydrates its server rows in place and its rows, checkboxes and search stay interactive', async ({ page }) => {
  // The server renders the row and the search input, so the first matching
  // elements the observer sees below are the parsed server ones.
  const html = await (await page.request.get(controlsPath)).text()
  expect(html).toContain('data-id="node-1"')
  expect(html).toContain('data-tree-search')

  // Keep the first parsed (server) elements, before any client script runs.
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      window.__ssrRow ??= document.querySelector('.tree-node[data-id="node-1"]')
      window.__ssrSearch ??= document.querySelector('[data-tree-search] input')
      if (window.__ssrRow && window.__ssrSearch) {
        observer.disconnect()
      }
    })
    observer.observe(document, { childList: true, subtree: true })
  })
  await openControls(page)
  expect(await page.evaluate(() => ({
    row: window.__ssrRow === document.querySelector('.tree-node[data-id="node-1"]'),
    search: window.__ssrSearch === document.querySelector('[data-tree-search] input'),
  }))).toEqual({ row: true, search: true })

  // The collapse button is named by its action and exposes the row's state
  const collapseBtn = row(page, 'node-1').locator('.tree-collapse-btn')
  await expect(collapseBtn).toHaveAccessibleName('Rozbalit')
  await expect(collapseBtn).toHaveAttribute('aria-expanded', 'false')
  await collapseBtn.click()
  await expect(page.locator('.tree-node__content-label')).toHaveText(['Parent', 'Child', 'Sibling'])
  await expect(collapseBtn).toHaveAccessibleName('Sbalit')
  await expect(collapseBtn).toHaveAttribute('aria-expanded', 'true')
  await checkbox(page, 'node-2').click()
  await expect(page.getByTestId('tree-selection')).toHaveText('node-2')
  await expect(checkbox(page, 'node-2')).toHaveAttribute('aria-checked', 'true')
  await expect(checkbox(page, 'node-1')).toHaveAttribute('aria-checked', 'false')

  // Expanding and selecting kept the server row as the live one.
  expect(await page.evaluate(() => window.__ssrRow.isConnected)).toBe(true)

  await page.locator('[data-tree-search] input').fill('Sib')
  await expect(page.locator('.tree-node__content-label')).toHaveText(['Sibling'])
  await page.locator('[data-tree-search] input').fill('')
  await expect(page.locator('.tree-node__content-label')).toHaveText(['Parent', 'Child', 'Sibling'])

  // A search keeps the matched child's parent, and collapsing that parent hides the child
  await page.locator('[data-tree-search] input').fill('Child')
  await expect(page.locator('.tree-node__content-label')).toHaveText(['Parent', 'Child'])
  await collapseBtn.click()
  await expect(page.locator('.tree-node__content-label')).toHaveText(['Parent'])
  // Clearing the search restores the open state from before it
  await page.locator('[data-tree-search] input').fill('')
  await expect(page.locator('.tree-node__content-label')).toHaveText(['Parent', 'Child', 'Sibling'])
})

// A consumer label or tooltip on collapseConfig.btnProps names the collapse
// button instead of the default "Rozbalit" / "Sbalit"; aria-expanded stays.
for (const [collapse, name] of [['label', 'Větev'], ['tooltip', 'Přepnout větev']]) {
  test(`Tree collapse button keeps the consumer ${collapse} as its name`, async ({ page }) => {
    await page.goto(`${controlsPath}&collapse=${collapse}`)
    await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
    const collapseBtn = row(page, 'node-1').locator('.tree-collapse-btn')

    await expect(collapseBtn).toHaveAccessibleName(name)
    await expect(collapseBtn).toHaveAttribute('aria-expanded', 'false')
    await collapseBtn.click()
    await expect(page.locator('.tree-node__content-label')).toHaveText(['Parent', 'Child', 'Sibling'])
    await expect(collapseBtn).toHaveAccessibleName(name)
    await expect(collapseBtn).toHaveAttribute('aria-expanded', 'true')
  })
}

// An app-set aria-label in collapseConfig.btnProps wins over the default
// expand / collapse name, in the server HTML and after hydration and toggling.
test('Tree collapse button keeps an app-set aria-label as its name', async ({ page, browser, baseURL }) => {
  const path = `${controlsPath}&collapse=aria`
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const ssr = await context.newPage()
    await ssr.goto(path)
    const ssrBtn = row(ssr, 'node-1').locator('.tree-collapse-btn')
    await expect(ssrBtn).toHaveAccessibleName('Rozbalení uzlu')
    await expect(ssrBtn).toHaveAttribute('aria-expanded', 'false')
  } finally {
    await context.close()
  }

  await page.goto(path)
  await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
  const collapseBtn = row(page, 'node-1').locator('.tree-collapse-btn')
  await expect(collapseBtn).toHaveAccessibleName('Rozbalení uzlu')
  await expect(collapseBtn).toHaveAttribute('aria-expanded', 'false')
  await collapseBtn.click()
  await expect(page.locator('.tree-node__content-label')).toHaveText(['Parent', 'Child', 'Sibling'])
  await expect(collapseBtn).toHaveAccessibleName('Rozbalení uzlu')
  await expect(collapseBtn).toHaveAttribute('aria-expanded', 'true')
})

// P0: single selection by click, with and without `clearable`.
test('Tree single selection selects by click, keeps it without clearable and clears it with clearable', async ({ page }) => {
  await openSelection(page)
  const events = page.getByTestId('release-tree-selection-events')

  await row(page, 'node-3').locator('.tree-node__content').click()
  await expect.poll(() => selectionValue(page)).toBe('node-3')
  await expect(row(page, 'node-3')).toHaveAttribute('aria-selected', 'true')
  await expect(events).toHaveText('select:node-3')

  // Not clearable: a second click keeps the selection and emits nothing.
  await row(page, 'node-3').locator('.tree-node__content').click()
  await expect.poll(() => selectionValue(page)).toBe('node-3')
  await expect(row(page, 'node-3')).toHaveAttribute('aria-selected', 'true')
  await expect(events).toHaveText('select:node-3')

  // Selecting another row moves the selection.
  await row(page, 'node-1').locator('.tree-node__content').click()
  await expect.poll(() => selectionValue(page)).toBe('node-1')
  await expect(row(page, 'node-3')).not.toHaveAttribute('aria-selected', 'true')
  await expect(row(page, 'node-1')).toHaveAttribute('aria-selected', 'true')

  await page.getByRole('button', { name: 'Toggle clearable', exact: true }).click()
  await expect(page.getByTestId('release-tree-clearable')).toHaveText('true')
  await row(page, 'node-1').locator('.tree-node__content').click()
  await expect.poll(() => selectionValue(page)).toBeNull()
  await expect(page.locator('.tree-node[aria-selected="true"]')).toHaveCount(0)
  await expect(events).toHaveText('select:node-3,select:node-1,unselect:node-1')
})

test('Tree single selection emits the item object without emitKey, also with a custom idKey', async ({ page }) => {
  await openSelection(page, '?emitKey=false')
  await row(page, 'node-3').locator('.tree-node__content').click()
  await expect.poll(() => selectionValue(page)).toEqual({ id: 'node-3', label: 'Sibling' })
  await expect(row(page, 'node-3')).toHaveAttribute('aria-selected', 'true')

  // idKey="key": rows are identified by `key`; a clearable second click unselects.
  await openSelection(page, '?emitKey=false&idKey=key&clearable=true')
  await row(page, 'node-3').locator('.tree-node__content').click()
  await expect.poll(() => selectionValue(page)).toEqual({ key: 'node-3', label: 'Sibling' })
  await expect(row(page, 'node-3')).toHaveAttribute('aria-selected', 'true')
  await row(page, 'node-3').locator('.tree-node__content').click()
  await expect.poll(() => selectionValue(page)).toBeNull()
  await expect(page.locator('.tree-node[aria-selected="true"]')).toHaveCount(0)
  await expect(page.getByTestId('release-tree-selection-events')).toHaveText('select:node-3,unselect:node-3')
})

// P0: multi selection through checkboxes includes descendants and can be undone.
test('Tree multi selection checks a node with its descendants and unchecking removes them', async ({ page }) => {
  await openControls(page)
  const selection = page.getByTestId('tree-selection')
  await row(page, 'node-1').locator('.tree-collapse-btn').click()
  await expect(page.locator('.tree-node')).toHaveCount(3)

  await checkbox(page, 'node-1').click()
  await expect(selection).toHaveText('node-1,node-2')
  await expect(checkbox(page, 'node-1')).toHaveAttribute('aria-checked', 'true')
  await expect(checkbox(page, 'node-2')).toHaveAttribute('aria-checked', 'true')
  await expect(checkbox(page, 'node-3')).toHaveAttribute('aria-checked', 'false')

  await checkbox(page, 'node-1').click()
  await expect(selection).toHaveText('')
  await expect(page.locator('.tree [role="checkbox"][aria-checked="true"]')).toHaveCount(0)

  await checkbox(page, 'node-2').click()
  await expect(selection).toHaveText('node-2')
  await checkbox(page, 'node-2').click()
  await expect(selection).toHaveText('')
})

test('Tree multi selection with object items and a custom idKey keeps checkboxes and selection in sync', async ({ page }) => {
  await openSelection(page, '?select=multi&emitKey=false&idKey=key')
  const keys = async () => (await selectionValue(page)).map(item => item.key)
  await row(page, 'node-1').locator('.tree-collapse-btn').click()
  await expect(page.locator('.tree-node')).toHaveCount(3)

  await checkbox(page, 'node-1').click()
  await expect.poll(keys).toEqual(['node-1', 'node-2'])
  await expect(checkbox(page, 'node-1')).toHaveAttribute('aria-checked', 'true')
  await expect(checkbox(page, 'node-2')).toHaveAttribute('aria-checked', 'true')

  await checkbox(page, 'node-1').click()
  await expect.poll(keys).toEqual([])
  await expect(page.locator('.tree [role="checkbox"][aria-checked="true"]')).toHaveCount(0)

  // A second click on a checked child unselects it instead of adding a duplicate.
  await checkbox(page, 'node-3').click()
  await expect.poll(keys).toEqual(['node-3'])
  await expect(checkbox(page, 'node-3')).toHaveAttribute('aria-checked', 'true')
  await checkbox(page, 'node-3').click()
  await expect.poll(keys).toEqual([])
  await expect(page.getByTestId('release-tree-selection-events'))
    .toHaveText('select:node-1,unselect:node-1,select:node-3,unselect:node-3')
})

// P0: keyboard navigation in a virtualized tree of 1,000 rows.
test('Tree keyboard wraps between the first and last of 1,000 rows and keeps the focused row in view', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-tree-drag')
  await expect(page.getByTestId('tree-drag')).toHaveAttribute('data-ready', 'true')
  const content = page.locator('.tree__content')
  const focused = page.locator('.tree-node[data-focused]')
  const scrollTop = () => content.evaluate(el => el.scrollTop)
  await content.focus()

  async function expectFocusedInView(id) {
    await expect(focused).toHaveAttribute('data-id', id)
    await expect.poll(async () => {
      const [rowBox, box] = await Promise.all([focused.boundingBox(), content.boundingBox()])

      return !!rowBox && !!box && rowBox.y >= box.y - 1 && rowBox.y + rowBox.height <= box.y + box.height + 1
    }, { message: `${id} lies inside .tree__content` }).toBe(true)
  }

  await page.keyboard.press('ArrowDown')
  await expectFocusedInView('node-1')
  // Rows already in view do not scroll the viewport.
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expectFocusedInView('node-3')
  expect(await scrollTop()).toBe(0)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expectFocusedInView('node-1')
  expect(await scrollTop()).toBe(0)

  await page.keyboard.press('ArrowUp')
  await expectFocusedInView('node-1000')
  expect(await scrollTop()).toBeGreaterThan(30000)
  await page.keyboard.press('ArrowUp')
  await expectFocusedInView('node-999')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expectFocusedInView('node-1')
  await expect.poll(scrollTop).toBe(0)
})

test('Tree keyboard expands and collapses with ArrowRight and ArrowLeft and selects with Enter', async ({ page }) => {
  await openControls(page)
  const focused = page.locator('.tree-node[data-focused]')
  await page.locator('.tree__content').focus()

  await page.keyboard.press('ArrowDown')
  await expect(focused).toHaveAttribute('data-id', 'node-1')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.tree-node__content-label')).toHaveText(['Parent', 'Child', 'Sibling'])
  await expect(row(page, 'node-1')).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('ArrowDown')
  await expect(focused).toHaveAttribute('data-id', 'node-2')
  // Enter on a leaf selects only that leaf; a second Enter releases it
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('tree-selection')).toHaveText('node-2')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('tree-selection')).toHaveText('')
  await page.keyboard.press('ArrowUp')
  await expect(focused).toHaveAttribute('data-id', 'node-1')
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.tree-node__content-label')).toHaveText(['Parent', 'Sibling'])
  await expect(row(page, 'node-1')).toHaveAttribute('aria-expanded', 'false')
  // Collapsing again is a no-op; the focused row stays.
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.tree-node')).toHaveCount(2)
  await expect(focused).toHaveAttribute('data-id', 'node-1')

  await page.keyboard.press('Enter')
  await expect(page.getByTestId('tree-selection')).toHaveText('node-1,node-2')

  // An unmounted Tree releases the keyboard, and a remounted one takes it again
  const toggle = page.getByRole('button', { name: 'Toggle tree', exact: true })
  await toggle.click()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.tree-node')).toHaveCount(0)
  await toggle.click()
  await page.locator('.tree__content').focus()
  await page.keyboard.press('ArrowDown')
  await expect(focused).toHaveAttribute('data-id', 'node-1')
})
