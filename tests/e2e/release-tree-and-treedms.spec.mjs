import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { tabKey } from './keyboard.mjs'

assertRendererDiagnostics(test)

const path = '/cs-CZ/release-tree-and-treedms'

async function openTree(page) {
  await page.goto(path)
  await expect(page.getByTestId('release-tree')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('.tree-node')).not.toHaveCount(0)
}

function isFocusInTree(page) {
  return page.evaluate(() => !!document.activeElement?.closest('.tree'))
}

// Records whether the Tree's window keystroke handler cancelled the key. The
// listener runs after the Tree's own window listener, which is registered on mount.
async function recordDefaultPrevented(page) {
  await page.evaluate(() => {
    window.__treeKeys = []
    window.addEventListener('keydown', ev => window.__treeKeys.push(`${ev.key}:${ev.defaultPrevented}`))
  })

  return () => page.evaluate(() => window.__treeKeys.splice(0))
}

// Card #160: the Tree must not trap Tab or Shift+Tab (WCAG 2.1.2).
test('Tree releases Tab and Shift+Tab from the rows and the search input', async ({ page, browserName }) => {
  await openTree(page)
  const search = page.locator('[data-tree-search] input')
  const content = page.locator('.tree__content')
  const after = page.getByTestId('release-tree-after')
  const takeKeys = await recordDefaultPrevented(page)

  await content.focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.tree-node[data-focused]')).toHaveAttribute('data-id', 'node-1')
  await page.keyboard.press(tabKey(browserName))
  await expect(content).not.toBeFocused()
  // Rendered rows may hold native buttons; Tab walks through them and out.
  for (let presses = 0; presses < 30 && await isFocusInTree(page); presses++) {
    await page.keyboard.press(tabKey(browserName))
  }
  await expect(after).toBeFocused()
  // Leaving the tree clears its virtual focus.
  await expect(page.locator('.tree-node[data-focused]')).toHaveCount(0)
  expect((await takeKeys()).filter(key => key === 'Tab:true')).toEqual([])

  await page.keyboard.press(tabKey(browserName, true))
  expect(await isFocusInTree(page)).toBe(true)
  // Shift+Tab walks back through the content, the search actions and the search input.
  await content.focus()
  let reachedSearch = false
  for (let presses = 0; presses < 10 && await isFocusInTree(page); presses++) {
    await page.keyboard.press(tabKey(browserName, true))
    reachedSearch ||= await search.evaluate(el => el === document.activeElement)
  }
  expect(reachedSearch).toBe(true)
  await expect(page.getByTestId('release-tree-before')).toBeFocused()

  await page.keyboard.press(tabKey(browserName))
  await expect(search).toBeFocused()
  await page.keyboard.press(tabKey(browserName))
  await expect(search).not.toBeFocused()
  expect((await takeKeys()).filter(key => key === 'Tab:true')).toEqual([])
})

// Card #160: arrow navigation scrolls the newly focused row into view.
test('Tree keeps the keyboard-focused row inside its viewport while stepping and wrapping', async ({ page }) => {
  await openTree(page)
  const content = page.locator('.tree__content')
  await content.focus()

  async function expectFocusedRowVisible(id) {
    const row = page.locator('.tree-node[data-focused]')
    await expect(row).toHaveAttribute('data-id', id)
    await expect.poll(async () => {
      const [rowBox, viewport] = await Promise.all([row.boundingBox(), content.boundingBox()])

      return !!rowBox && !!viewport
        && rowBox.y >= viewport.y - 1
        && rowBox.y + rowBox.height <= viewport.y + viewport.height + 1
    }, { message: `${id} lies inside .tree__content` }).toBe(true)
  }

  for (let index = 1; index <= 12; index++) {
    await page.keyboard.press('ArrowDown')
    await expectFocusedRowVisible(`node-${index}`)
  }

  for (let index = 11; index >= 1; index--) {
    await page.keyboard.press('ArrowUp')
    await expectFocusedRowVisible(`node-${index}`)
  }

  // Wrap first -> last and last -> first.
  await page.keyboard.press('ArrowUp')
  await expectFocusedRowVisible('node-30')
  await page.keyboard.press('ArrowUp')
  await expectFocusedRowVisible('node-29')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expectFocusedRowVisible('node-1')
})

// Card #212 (3): the search input keeps caret keys; Enter only selects a focused node.
test('Tree search keeps caret keys and Enter without a focused node', async ({ page }) => {
  await openTree(page)
  const search = page.locator('[data-tree-search] input')
  await search.focus()
  const takeKeys = await recordDefaultPrevented(page)

  await page.keyboard.type('Node')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.type('X')
  await expect(search).toHaveValue('NodXe')
  await search.fill('Node')

  await takeKeys()
  await page.keyboard.press('Enter')
  expect(await takeKeys()).toEqual(['Enter:false'])
  await expect(page.getByTestId('release-tree-selection')).toHaveText('')

  // ArrowDown still moves the virtual focus from the search box; Enter selects it.
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.tree-node[data-focused]')).toHaveAttribute('data-id', 'node-1')
  await page.keyboard.press('Enter')
  expect(await takeKeys()).toEqual(['ArrowDown:true', 'Enter:true'])
  await expect(page.getByTestId('release-tree-selection')).toHaveText('node-1')
  await expect(search).toBeFocused()
})

// Card #189: the documented default `fuseSearchToken` ("'", contains) applies.
test('Tree search matches contained text instead of fuzzy matches by default', async ({ page }) => {
  await openTree(page)
  const search = page.locator('[data-tree-search] input')
  await search.fill('ode 2')
  await expect(page.locator('.tree-node__content-label')).toHaveText(
    ['Node 2', ...Array.from({ length: 10 }, (_, index) => `Node ${index + 20}`)],
  )
  // "Nde" is a fuzzy match for every node but is not contained in any label.
  await search.fill('Nde')
  await expect(page.locator('.tree-node')).toHaveCount(0)
  await search.fill('')
  await expect(page.locator('.tree-node').first()).toHaveAttribute('data-id', 'node-1')
})

// Card #212 (2b): a custom #loading slot follows the Tree's loading state.
test('Tree renders a custom loading slot only while loading, in SSR and after hydration', async ({ browser, page, baseURL }) => {
  const slot = page.getByTestId('release-tree-loading-slot')
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const ssr = await context.newPage()
    for (const [query, loading] of [['mode=loading', false], ['mode=loading&loading=true', true]]) {
      await ssr.goto(`${path}?${query}`)
      await expect(ssr.getByTestId('release-tree')).toHaveAttribute('data-ready', 'false')
      await expect(ssr.getByTestId('release-tree-loading-slot')).toHaveCount(loading ? 1 : 0)
      await expect(ssr.locator('.tree__content')).toHaveCount(loading ? 0 : 1)
    }
  } finally {
    await context.close()
  }

  await page.goto(`${path}?mode=loading`)
  await expect(page.getByTestId('release-tree')).toHaveAttribute('data-ready', 'true')
  await expect(slot).toHaveCount(0)
  await expect(page.locator('.tree-node')).not.toHaveCount(0)
  const toggle = page.getByRole('button', { name: 'Toggle loading', exact: true })
  await toggle.click()
  await expect(slot).toBeVisible()
  await expect(page.locator('.tree__content')).toHaveCount(0)
  await toggle.click()
  await expect(slot).toHaveCount(0)
  await expect(page.locator('.tree-node').first()).toHaveAttribute('data-id', 'node-1')

  await page.goto(`${path}?mode=loading&loading=true`)
  await expect(page.getByTestId('release-tree')).toHaveAttribute('data-ready', 'true')
  await expect(slot).toBeVisible()
  await toggle.click()
  await expect(slot).toHaveCount(0)
  await expect(page.locator('.tree-node').first()).toHaveAttribute('data-id', 'node-1')
})
