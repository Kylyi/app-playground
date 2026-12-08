import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const GRID = '/cs-CZ/vapor-table-grid'
const GRID_LABELS = ['ID · pouze čtení', 'Název', 'Počet', 'Aktivní']
const DEFAULT_LABELS = ['ID', 'Name', 'City', 'Qty']

/** The table root: the element that holds both the header and the body. */
function tableWidth(scope) {
  return scope.locator('.table-content').evaluate(el => {
    let root = el.parentElement
    while (root && !root.querySelector(':scope .table-header')) {
      root = root.parentElement
    }

    return root.getBoundingClientRect().width
  })
}

/**
 * Asserts the layout for a column count: 0 means table rows, otherwise that many
 * cards per line, side by side, each with a label/value grid.
 */
async function expectLayout(scope, { cards, rows, labels }) {
  if (!cards) {
    await expect(scope.locator('.tr-split')).toHaveCount(0)
    await expect(scope.locator('.tr[data-view="row"]')).toHaveCount(rows)
    await expect(scope.locator('.tr[data-view="card"]')).toHaveCount(0)
    await expect(scope.locator('.td-label')).toHaveCount(0)
    // Row mode resizes columns through the header splitters
    await expect(scope.locator('.table-header .splitter')).not.toHaveCount(0)

    return
  }

  const splits = scope.locator('.tr-split')
  await expect(splits).toHaveCount(Math.ceil(rows / cards))
  await expect(scope.locator('.tr[data-view="row"]')).toHaveCount(0)
  await expect(scope.locator('.tr[data-view="card"]')).toHaveCount(rows)
  await expect(splits.first()).toHaveCSS('--cols', String(cards))
  await expect(splits.first().locator('.tr[data-view="card"]')).toHaveCount(cards)
  await expect(splits.first().locator('.tr[data-view="card"]').first().locator('.td-label'))
    .toHaveText(labels.map(label => new RegExp(`^\\s*${label}\\s*$`)))
  await expect(scope.locator('.table-header .splitter')).toHaveCount(0)

  const boxes = await splits.first().locator('.tr[data-view="card"]').evaluateAll(els => els.map(el => {
    const { x, y, width } = el.getBoundingClientRect()

    return { x, y, width }
  }))
  for (const [index, box] of boxes.entries()) {
    expect(Math.abs(box.y - boxes[0].y), `card ${index} shares the line`).toBeLessThan(1)
    if (index) {
      expect(box.x, `card ${index} sits right of the previous one`).toBeGreaterThan(boxes[index - 1].x + boxes[index - 1].width - 1)
    }
  }
}

function gridBand(width) {
  if (width >= 960) {
    return 0
  }

  return width >= 560 ? 2 : 1
}

test('responsive grid switches between rows, two cards and one card with the table width', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(GRID)
  const fixture = page.getByTestId('table-edit')
  await expect(fixture).toHaveAttribute('data-ready', 'true')

  const seen = new Set()
  for (const width of [1440, 1100, 900, 720, 600, 390]) {
    await page.setViewportSize({ width, height: 900 })
    // The layout follows a ResizeObserver and the next frame; the assertions retry
    const band = gridBand(await tableWidth(fixture))
    seen.add(band)
    await expectLayout(fixture, { cards: band, rows: 5, labels: GRID_LABELS })
  }
  // Every band was exercised, so the viewports above still match the layout
  expect([...seen].sort()).toEqual([0, 1, 2])
})

test('a narrow panel shows one card per line', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`${GRID}?small=true`)
  const fixture = page.getByTestId('table-edit')
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  expect(await tableWidth(fixture)).toBeLessThanOrEqual(390)
  await expectLayout(fixture, { cards: 1, rows: 5, labels: GRID_LABELS })
  // Card values show the formatted value beside each label
  const card = fixture.locator('.tr[data-view="card"]').first()
  await expect(card.locator('.td[data-field="name"]')).toContainText('Položka 1')
  await expect(card.locator('.td[data-field="quantity"]')).toContainText('10')
})

test('server HTML renders table rows that hydrate into cards in a narrow viewport', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false, viewport: { width: 1280, height: 900 } })
  try {
    const server = await context.newPage()
    await server.goto(GRID)
    // The server cannot measure the table, so it renders rows
    await expect(server.locator('.tr[data-view="row"]')).toHaveCount(5)
    await expect(server.locator('.tr-split')).toHaveCount(0)
    await expect(server.locator('.td[data-key="1"][data-field="name"]')).toHaveText('Položka 1')
    for (const [label, href] of [
      ['Table · responzivní grid', GRID],
      ['Table · grid v úzkém panelu', `${GRID}?small=true`],
    ]) {
      await expect(server.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', href)
    }
  } finally {
    await context.close()
  }

  // Hydration starts from the same rows (the diagnostics fail on a mismatch) and then switches
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto(GRID)
  const fixture = page.getByTestId('table-edit')
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expectLayout(fixture, { cards: 1, rows: 5, labels: GRID_LABELS })
})

test('the default breakpoint and split rows give rows, three, two and one card', async ({ page }) => {
  await page.goto('/cs-CZ/release-table-header-interactions?cards=default')
  const fixture = page.getByTestId('release-table-interactions')
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expect(fixture.getByTestId('fetch-count')).not.toHaveText('0')

  // Default config: breakpoint 600, split rows { 600: 2, 800: 3, 1000: 1 }
  for (const [width, cards] of [[1100, 0], [900, 3], [700, 2], [400, 1], [1100, 0]]) {
    await fixture.getByRole('button', { name: `Width ${width}`, exact: true }).click()
    await expect.poll(() => tableWidth(fixture)).toBe(width)
    await expectLayout(fixture, { cards, rows: 6, labels: DEFAULT_LABELS })
  }
})
