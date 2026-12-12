import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

function attachErrorCollector(page) {
  const pageErrors = []
  const consoleErrors = []

  page.on('pageerror', err => pageErrors.push(err.message))
  page.on('console', msg => {
    const type = msg.type()
    const text = msg.text()

    if (type === 'error') {
      consoleErrors.push(text)
    } else if (type === 'warning' && text.includes('[Menu] No trigger')) {
      consoleErrors.push(text)
    }
  })

  return {
    assertClean() {
      expect(pageErrors, 'Unexpected pageerror(s)').toEqual([])
      expect(consoleErrors, 'Unexpected console error/warning(s)').toEqual([])
    },
  }
}

test.describe('Table Component E2E', () => {
  test('search, search help menu, single & multi-column sorting, QB dialog, presets and pagination', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const mainTable = page.getByTestId('demo-table')
    await expect(mainTable).toBeVisible()
    await expect(mainTable.locator('.tr[data-view]')).toHaveCount(12)

    // Search filters rows and search help menu opens with searchable columns
    const searchInput = mainTable.locator('.table-search input').first()
    await searchInput.fill('Amina')
    await expect(mainTable.locator('.tr[data-view]')).toHaveCount(1)
    await expect(mainTable.locator('.tr[data-view]').first()).toContainText('Amina Lindqvist')

    await mainTable.locator('.table-search__help').first().click()
    const helpMenu = page.locator('.table-search-help').last()
    await expect(helpMenu).toBeVisible()
    await expect(helpMenu).toContainText('Name')
    await expect(helpMenu).toContainText('Department')
    await expect(helpMenu).toContainText('Role')
    await page.keyboard.press('Escape')
    await expect(helpMenu).toBeHidden()

    await searchInput.fill('')
    await expect(mainTable.locator('.tr[data-view]')).toHaveCount(12)

    // Quick-sort (Shift+click) asc -> desc, multi-sort second column, and remove sort chips
    const nameFilterBtn = mainTable.locator('.th[data-column="name"] .filter-btn').first()
    const salaryFilterBtn = mainTable.locator('.th[data-column="salary"] .filter-btn').first()

    await nameFilterBtn.click({ modifiers: ['Shift'] })
    await expect(mainTable.locator('[data-slot="sorting-chip"]')).toHaveCount(1)
    await expect(mainTable.locator('[data-slot="sorting-chip"]').first()).toContainText('Name')
    await expect(mainTable.locator('.tr[data-view]').first()).toContainText('Amina Lindqvist')

    await nameFilterBtn.click({ modifiers: ['Shift'] })
    await expect(mainTable.locator('.tr[data-view]').first()).toContainText('Sofia Rossi')

    await salaryFilterBtn.click({ modifiers: ['Shift'] })
    await expect(mainTable.locator('[data-slot="sorting-chip"]')).toHaveCount(2)

    await mainTable.locator('[data-slot="sorting-chip"]').first().click()
    await expect(mainTable.locator('[data-slot="sorting-chip"]')).toHaveCount(1)
    await mainTable.locator('[data-slot="sorting-chip"]').first().click()
    await expect(mainTable.locator('[data-slot="sorting-chip"]')).toHaveCount(0)

    // QueryBuilder dialog opens and closes cleanly
    await mainTable.locator('.qb-dialog-btn').first().click()
    const qbDialog = page.locator('dialog[open]').last()
    await expect(qbDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(qbDialog).toBeHidden()

    // Paginated preset: page 1 -> page 2
    await page.getByTestId('preset-paginated').click()
    await expect(mainTable.locator('.tr[data-view]')).toHaveCount(5)
    await expect(mainTable.locator('.table-bottom')).toContainText('1 - 5 out of 12')
    await mainTable.locator('.table-pagination button').filter({ hasText: /^2$/ }).first().click()
    await expect(mainTable.locator('.table-bottom')).toContainText('6 - 10 out of 12')

    // Grouped preset (renders card-group in card view or group-row in row view)
    await page.getByTestId('preset-grouped').click()
    await expect(mainTable.locator('[data-slot="group-row"], [data-slot="card-group"]').first()).toBeVisible()

    // Reset back to default
    await page.getByTestId('preset-default').click()
    await expect(mainTable.locator('.tr[data-view]')).toHaveCount(12)

    collector.assertClean()
  })

  test('filtering section: presets, Remove filters btn for root-group QB filters, distinct header filter and filter chips', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#filtering')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')

    // Initial active QueryBuilder filter inside root group shows matched subset AND Remove filters button (regression)
    await expect(section.locator('.section-meta')).toContainText('Showing 26 of 48 rows')
    const removeFiltersBtn = table.locator('[data-cy="remove-filters"]')
    await expect(removeFiltersBtn).toBeVisible()

    // Switch quick presets
    await section.getByRole('button', { name: 'Engineering OR Design' }).click()
    await expect(section.locator('.section-meta')).toContainText('Showing 20 of 48 rows')

    // Clear all filters via TableTopRemoveFiltersBtn menu
    await removeFiltersBtn.click()
    const removeAllBtn = page.locator('[data-cy="remove-all-filters"]').last()
    await expect(removeAllBtn).toBeVisible()
    await removeAllBtn.click()
    await expect(section.locator('.section-meta')).toContainText('Showing 48 of 48 rows')
    await expect(removeFiltersBtn).toBeHidden()

    // Column header distinct-value filter on Department -> Engineering
    await table.locator('.th[data-column="department"] .filter-btn').click()
    const filterMenu = page.locator('.floating-element.menu').last()
    await expect(filterMenu).toBeVisible()
    await filterMenu.getByText('Engineering', { exact: true }).first().click()
    await expect(section.locator('.section-meta')).toContainText('Showing 10 of 48 rows')
    await page.keyboard.press('Escape')

    // Filter chip renders and clicking its remove button clears the filter
    const filterChip = table.locator('.table-filter-chip').first()
    await expect(filterChip).toBeVisible()
    await expect(filterChip).toContainText('Department')
    await expect(filterChip).toContainText('Engineering')

    await filterChip.locator('.table-filter-chip__remove').click()
    await expect(table.locator('.table-filter-chip')).toHaveCount(0)
    await expect(section.locator('.section-meta')).toContainText('Showing 48 of 48 rows')

    collector.assertClean()
  })

  test('grouping section: presets, group collapse/expand, Group By menu levels/reorder/add/remove and totals footer', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#grouping')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')

    await expect(table.locator('[data-slot="group-row"]').first()).toBeVisible()
    await expect(table.locator('[data-slot="totals"]')).toBeVisible()
    await expect(table.locator('[data-slot="totals"]')).toContainText('5,454,700.00')
    await expect(section.locator('.section-readout')).toContainText('levels: department:value › city:value')

    // Click first group row to collapse and expand
    await table.locator('[data-slot="group-row"]').first().click()
    await expect(section.locator('.section-readout')).toContainText('collapsed: 1')
    await table.locator('[data-slot="group-row"]').first().click()
    await expect(section.locator('.section-readout')).toContainText('collapsed: 0')

    // Open Group By menu: Collapse all -> Expand all -> Alt+ArrowDown reorder -> remove -> add
    await table.locator('[data-slot="group-by-button"]').click()
    await expect(page.locator('[data-slot="group-by-levels"]')).toBeVisible()

    await page.locator('[data-slot="group-by-collapse-all"]').click()
    await expect(section.locator('.section-readout')).toContainText('collapsed: 8')

    await page.locator('[data-slot="group-by-expand-all"]').click()
    await expect(section.locator('.section-readout')).toContainText('collapsed: 0')

    const firstLevel = page.locator('[data-slot="group-by-levels"] [data-slot="group-by-option"]').first()
    await firstLevel.focus()
    await page.keyboard.press('Alt+ArrowDown')
    await expect(section.locator('.section-readout')).toContainText('levels: city:value › department:value')

    await page.locator('[data-slot="group-by-remove"]').last().click()
    await expect(section.locator('.section-readout')).toContainText('levels: city:value')

    await page.locator('[data-slot="group-by-add"]').click()
    const column = page.locator('li:has(> [data-slot="group-by-option"])').first()
    await expect(column).toHaveCSS('list-style-type', 'none')
    await page.locator('[data-slot="group-by-option"]').filter({ hasText: 'Salary' }).click()
    await page.locator('[data-slot="group-by-confirm"]').click()
    await expect(section.locator('.section-readout')).toContainText('levels: city:value › salary:tier')
    await page.keyboard.press('Escape')

    // Verify custom & band presets
    await section.getByRole('button', { name: 'Salary bands (25k)' }).click()
    await expect(section.locator('.section-readout')).toContainText('levels: salary:band:25000')
    await section.getByRole('button', { name: 'Custom salary tier' }).click()
    await expect(table.locator('[data-slot="group-row"]').first()).toContainText('Principal ($140k+)')

    collector.assertClean()
  })

  test('editing & row detail section: async detail load/retry, full-row edit/save/error-rollback/cancel, and single-cell edit', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#editing')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')

    // Initial expanded row #1 renders detail card
    await expect(table.locator('.detail-card').first()).toBeVisible()
    await expect(table.locator('.detail-card').first()).toContainText('Amina Lindqvist')

    // Row #4 fails on first detail load -> Retry succeeds
    const row4 = table.locator('.tr[data-view="row"]').nth(3)
    await row4.locator('button').first().click()
    const retryBtn = table.locator('[data-slot="detail-row"] button').filter({ hasText: /retry/i }).first()
    await expect(retryBtn).toBeVisible()
    await retryBtn.click()
    await expect(table.locator('.detail-card').filter({ hasText: 'Sofia Rossi' })).toBeVisible()

    // Collapse all & Expand all
    await section.getByRole('button', { name: 'Collapse all' }).click()
    await expect(section.locator('.section-readout')).toContainText('expanded: []')
    await section.getByRole('button', { name: 'Expand all details' }).click()
    await expect(table.locator('.detail-card').first()).toBeVisible()

    // Full-row edit -> save
    const row1 = table.locator('.tr[data-view="row"]').first()
    await row1.locator('.row-edit-btn').click()
    const nameInput = row1.locator('[data-field="name"] input').first()
    await expect(nameInput).toBeVisible()
    await nameInput.fill('Amina Updated')
    await table.locator('.row-save-btn').first().click()
    await expect(section.locator('.section-readout')).toContainText('saved: 1')
    await expect(row1.locator('[data-field="name"]')).toContainText('Amina Updated')

    // Simulated save error keeps editor open and cancel restores prior value
    await section.getByText('Simulate row save error', { exact: true }).click()
    await row1.locator('.row-edit-btn').click()
    await row1.locator('[data-field="name"] input').first().fill('Rejected Name')
    await table.locator('.row-save-btn').first().click()
    await expect(table.locator('.row-save-btn').first()).toBeVisible()
    await table.locator('.row-cancel-btn').first().click()
    await expect(section.locator('.section-readout')).toContainText('cancelled: 1')
    await expect(row1.locator('[data-field="name"]')).toContainText('Amina Updated')
    await section.getByText('Simulate row save error', { exact: true }).click()

    // Single-cell edit mode: double-click Role cell, edit, press Enter
    await section.getByRole('button', { name: 'Single-cell edit mode' }).click()
    const roleCell = row1.locator('[data-field="role"]')
    await roleCell.dblclick()
    const roleInput = roleCell.locator('input').first()
    await expect(roleInput).toBeVisible()
    await roleInput.fill('Principal Architect')
    await roleInput.press('Enter')
    await expect(roleCell).toContainText('Principal Architect')
    await expect(section.locator('.section-readout')).toContainText('saved: 2')

    collector.assertClean()
  })

  test('selection section: toolbar selection menu, header select-all skipping locked rows, single-select & card-view locked row guard', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#selection')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')

    await expect(section.locator('.section-readout')).toContainText('selected keys: [101,102]')

    // Regression: toolbar Selected button opens selection-menu (no console warning)
    const selMenuTrigger = table.locator('.table-toolbar button').filter({ hasText: /Selected: 2/i }).first()
    await expect(selMenuTrigger).toBeVisible()
    await selMenuTrigger.click()

    const selMenu = page.locator('.floating-element.menu').last()
    await expect(selMenu).toBeVisible()
    await selMenu.getByRole('button', { name: 'Approve selected' }).click()
    await expect(section.locator('.section-readout')).toContainText('Marked 2 invoice(s) as approved')
    await selMenu.getByRole('button', { name: 'Clear selection' }).click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: []')
    await page.keyboard.press('Escape')

    // Regression: header Select-All selects only 8 unlocked rows (never locked 104 or 108) and toggles back to empty
    const headerSelectAll = table.locator('.th[data-column="_selectable"] [role="checkbox"], .th[data-column="_selectable"] input').first()
    await headerSelectAll.click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: [101,102,103,105,106,107,109,110]')
    await expect(section.locator('.section-readout')).toContainText('Header select-all selected 8 unlocked rows')

    await headerSelectAll.click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: []')

    // Single-select mode hides header select-all and replaces selection on click
    await section.getByText('Multi-select', { exact: true }).click()
    await expect(table.locator('.th[data-column="_selectable"] [role="checkbox"]')).toHaveCount(0)
    await table.locator('.tr[data-view="row"]').nth(2).locator('[data-field="_selectable"]').click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: [103]')
    await table.locator('.tr[data-view="row"]').nth(0).locator('[data-field="_selectable"]').click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: [101]')
    // Locked row #104 cannot be selected in row view
    await table.locator('.tr[data-view="row"]').nth(3).locator('[data-field="_selectable"]').click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: [101]')

    // Regression: locked row #104 cannot be selected in card view either
    await section.getByText('Multi-select', { exact: true }).click()
    await section.getByRole('button', { name: 'Clear', exact: true }).click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: []')

    await page.setViewportSize({ width: 900, height: 900 })
    await section.scrollIntoViewIfNeeded()
    await expect(table.locator('.tr[data-view="card"]')).toHaveCount(10)
    await table.locator('.tr[data-view="card"]').nth(3).click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: []')
    await table.locator('.tr[data-view="card"]').nth(0).click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: [101]')

    collector.assertClean()
  })

  test('layouts, column chooser, resizing, card view, loading, empty state, fetch-more and dark/light alignment', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#layouts-loading')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')

    await expect(section.locator('.section-readout')).toContainText('loaded: 30 / 60')

    // Apply Compact Overview layout -> narrows visible columns to 4
    await section.getByRole('button', { name: 'Compact Overview' }).click()
    await expect(table.locator('.th')).toHaveCount(4)
    await expect(table.locator('.th[data-column="account"]')).toBeVisible()
    await expect(table.locator('.th[data-column="arr"]')).toBeVisible()
    await expect(table.locator('[data-slot="grid"]')).not.toHaveAttribute('aria-busy', 'true')

    // Restore All Columns layout -> 8 columns and wait for layout fetch + autofit to settle
    await section.getByRole('button', { name: 'All Columns' }).click()
    await expect(table.locator('.th')).toHaveCount(8)
    await expect(table.locator('[data-slot="grid"]')).not.toHaveAttribute('aria-busy', 'true')

    // Header and body cells stay aligned horizontally
    const alignmentDiffs = await table.evaluate(el => {
      const ths = [...el.querySelectorAll('.th')]
      const firstRow = el.querySelector('.tr[data-view="row"]')
      const tds = firstRow ? [...firstRow.querySelectorAll('.td')] : []
      const diffs = []

      for (let i = 0; i < Math.min(ths.length, tds.length); i++) {
        const thR = ths[i].getBoundingClientRect()
        const tdR = tds[i].getBoundingClientRect()
        if (Math.abs(thR.left - tdR.left) > 2 || Math.abs(thR.width - tdR.width) > 2) {
          diffs.push({ i, leftDiff: thR.left - tdR.left, wDiff: thR.width - tdR.width })
        }
      }

      return diffs
    })
    expect(alignmentDiffs).toEqual([])

    // Pinned row action triggers inspection readout
    await table.locator('.tr[data-view="row"]').first().locator('[aria-label="Inspect account"]').click()
    await expect(section.locator('.section-readout')).toContainText('Workspace 01 Co.')

    // Column chooser dialog opens
    await table.locator('[data-cy="columns-button"]').click()
    const colDialog = page.locator('dialog[open]').last()
    await expect(colDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(colDialog).toBeHidden()
    await expect(page.locator('dialog')).toHaveCount(0)

    // Column resize splitter adjusts column width
    const accountTh = table.locator('.th[data-column="account"]')
    const firstSplitter = table.locator('[data-slot="splitter"]').first()
    await firstSplitter.scrollIntoViewIfNeeded()
    const widthBefore = (await accountTh.boundingBox()).width
    const splitterBox = await firstSplitter.boundingBox()
    await page.mouse.move(splitterBox.x + splitterBox.width / 2, splitterBox.y + splitterBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(splitterBox.x + splitterBox.width / 2 + 50, splitterBox.y + splitterBox.height / 2, { steps: 4 })
    await expect(page.locator('[data-slot="splitter-active"]')).toBeVisible()
    await page.mouse.up()
    await expect.poll(async () => Math.round((await accountTh.boundingBox()).width)).toBeGreaterThan(Math.round(widthBefore) + 30)

    // Responsive card view toggle
    await section.getByText('Card view', { exact: true }).click()
    await expect(table.locator('.tr[data-view="card"]').first()).toBeVisible()
    await section.getByText('Card view', { exact: true }).click()
    await expect(table.locator('.tr[data-view="row"]').first()).toBeVisible()

    // Loading after the first load: a slim bar on top, no overlay, the rows stay visible
    const progress = table.locator('[data-slot="progress"]')
    await expect(progress).toHaveAttribute('data-state', 'idle')
    await section.getByText('Loading state', { exact: true }).click()
    await expect(progress).toHaveAttribute('data-state', 'loading')
    await expect(progress).toBeVisible()
    await expect(table.locator('.table-loading')).toHaveCount(0)
    await expect(table.locator('.tr[data-view="row"]').first()).toBeVisible()
    await section.getByText('Loading state', { exact: true }).click()
    await expect(progress).toHaveAttribute('data-state', 'idle')

    // Empty state & restore
    await section.getByRole('button', { name: 'Empty state' }).click()
    await expect(table.locator('.empty-state')).toBeVisible()
    await section.getByRole('button', { name: 'Restore 60 accounts' }).click()
    await expect(section.locator('.section-readout')).toContainText('loaded: 30 / 60')

    // Infinite scroll fetch-more loads next batch
    await table.evaluate(el => {
      const scroller = el.querySelector('.virtual-scroll') || el.querySelector('[data-slot="content"]')
      if (scroller) {
        scroller.scrollTop = scroller.scrollHeight
      }
    })
    await expect(section.locator('.section-readout')).toContainText('loaded: 45 / 60')

    // Dark & Light mode toggle without errors
    const initialDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
    await page.getByTestId('theme-toggle').click()
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!initialDark)
    await page.getByTestId('theme-toggle').click()
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(initialDark)

    collector.assertClean()
  })
})

test.describe('Pivot Component E2E', () => {
  test('main pivot: alignment, row/cell click events, row collapse/expand, presets, export menu and isolated mode', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/pivot')

    const pivot = page.getByTestId('demo-pivot')
    await expect(pivot).toBeVisible()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(10)

    // Verify row header/body vertical alignment and value header/cell horizontal alignment
    const alignmentReport = await pivot.evaluate(el => {
      const rowItems = [...el.querySelectorAll('.pivot-row-item')]
      const valItems = [...el.querySelectorAll('.pivot-value-item:not(.pivot-value-context)')]
      const verticalDiffs = []

      for (let i = 0; i < Math.min(rowItems.length, valItems.length); i++) {
        const r = rowItems[i].getBoundingClientRect()
        const v = valItems[i].getBoundingClientRect()
        if (Math.abs(r.top - v.top) > 1.5 || Math.abs(r.height - v.height) > 1.5) {
          verticalDiffs.push({ i, topDiff: r.top - v.top, hDiff: r.height - v.height })
        }
      }

      const gridRect = el.querySelector('.pivot-value-header__grid')?.getBoundingClientRect()
      const leafHeaders = gridRect
        ? [...el.querySelectorAll('.pivot-value-header-cell')]
            .filter(c => Math.abs(c.getBoundingClientRect().bottom - gridRect.bottom) <= 2)
            .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
        : []
      const firstValCells = valItems[0] ? [...valItems[0].querySelectorAll('.pivot-value-item-cell')] : []
      const horizDiffs = []

      for (let i = 0; i < Math.min(leafHeaders.length, firstValCells.length); i++) {
        const h = leafHeaders[i].getBoundingClientRect()
        const c = firstValCells[i].getBoundingClientRect()
        if (Math.abs(h.left - c.left) > 1.5 || Math.abs(h.width - c.width) > 1.5) {
          horizDiffs.push({ i, leftDiff: h.left - c.left, wDiff: h.width - c.width })
        }
      }

      return { verticalDiffs, horizDiffs }
    })
    expect(alignmentReport.verticalDiffs).toEqual([])
    expect(alignmentReport.horizDiffs).toEqual([])

    // Row click and cell click update readout
    await pivot.locator('.pivot-row-item').first().click()
    await expect(page.getByTestId('model-value')).toContainText('row: AMER')

    await pivot.locator('.pivot-value-item-cell').first().click()
    await expect(page.getByTestId('model-value')).toContainText('cell: AMER')

    // Collapse & re-expand first row group
    await pivot.locator('.pivot-row-item button').first().click()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(8)
    await pivot.locator('.pivot-row-item button').first().click()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(10)

    // Export menu opens with Raw data toggle + XLSX/CSV/JSON options
    await pivot.locator('[data-slot="top"] button').filter({ hasText: /export/i }).first().click()
    const exportMenu = page.locator('.floating-element.menu').last()
    await expect(exportMenu).toBeVisible()
    await expect(exportMenu).toContainText('Raw data')
    await expect(exportMenu).toContainText('Excel')
    await expect(exportMenu).toContainText('CSV')
    await expect(exportMenu).toContainText('JSON')
    await page.keyboard.press('Escape')
    await expect(exportMenu).toBeHidden()

    // Presets: values-on-rows, spaced, loading, default
    await page.getByTestId('preset-values-on-rows').click()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(20)

    await page.getByTestId('preset-spaced').click()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(19)

    await page.getByTestId('preset-loading').click()
    await expect(pivot.locator('[data-slot="loading"]')).toBeVisible()

    await page.getByTestId('preset-default').click()
    await expect(pivot.locator('[data-slot="loading"]')).toBeHidden()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(10)

    // Isolated mode renders cleanly
    await gotoHydrated(page, '/components/pivot?isolated=true')
    await expect(page.getByTestId('isolated-shell')).toBeVisible()
    await expect(page.getByTestId('demo-pivot')).toBeVisible()

    collector.assertClean()
  })

  test('configuration drawer (search, icon type filters, inline aggregator, remove, valuesOnRows, tabs, Apply) & row resizer bounds regression', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/pivot')

    const section = page.locator('#configuration')
    await section.scrollIntoViewIfNeeded()
    const pivot = section.locator('[data-slot="pivot"]')

    // Switch layout preset
    await section.getByRole('button', { name: 'Product › Region × Quarter' }).click()
    await expect(section.locator('.section-readout')).toContainText('rows: [Product › Region] · cols: [Quarter]')

    await section.getByRole('button', { name: 'Region › City × Product' }).click()
    await expect(section.locator('.section-readout')).toContainText('rows: [Region › City] · cols: [Product]')

    // Verify derived Net Margin (col 1) differs from Revenue (col 0) before & after Configuration Apply
    const initialCol0 = (await pivot.locator('.pivot-value-item').first().locator('.pivot-value-item-cell').nth(0).textContent())?.trim()
    const initialCol1 = (await pivot.locator('.pivot-value-item').first().locator('.pivot-value-item-cell').nth(1).textContent())?.trim()
    expect(initialCol0).not.toEqual(initialCol1)

    // Open Configuration drawer
    await pivot.locator('[data-slot="title"] button').first().click()
    const cfgDrawer = pivot.locator('[data-slot="pivot-configuration-drawer"]')
    await expect(cfgDrawer).toBeVisible()
    // No draft status while nothing changed
    await expect(cfgDrawer.locator('[data-slot="draft-status"]')).toHaveCount(0)

    // Icon data-type filter strip sits on a single row and filters fields cleanly
    const typeFilters = cfgDrawer.locator('[data-slot="data-type-filters"]')
    await expect(typeFilters).toBeVisible()
    const filterRowHeights = await typeFilters.evaluate(el => {
      const tops = [...el.querySelectorAll('button')].map(btn => Math.round(btn.getBoundingClientRect().top))

      return Math.max(...tops) - Math.min(...tops)
    })
    expect(filterRowHeights).toBeLessThanOrEqual(2)

    await typeFilters.locator('button[data-type="currency"]').click()
    await expect(cfgDrawer.locator('[data-role="all"] .pivot-configuration__row')).toHaveCount(1)
    await typeFilters.locator('button[data-type="text"]').click()
    await expect(cfgDrawer.locator('[data-role="all"] .pivot-configuration__row')).toHaveCount(5)
    await typeFilters.locator('button[data-type="all"]').click()

    // Search filters field list and highlights matches
    const fieldSearch = cfgDrawer.locator('[data-slot="fields-search"]')
    await fieldSearch.fill('Rev')
    await expect(cfgDrawer.locator('[data-role="all"] .pivot-configuration__row')).toHaveCount(1)
    await expect(cfgDrawer.locator('[data-role="all"] mark')).toHaveText('Rev')
    await fieldSearch.fill('')

    // Remove Units measure -> the draft counts one change
    await cfgDrawer.locator('button[aria-label="Remove measure Units"]').click()
    await expect(cfgDrawer.locator('button[aria-label="Remove measure Units"]')).toHaveCount(0)
    await expect(cfgDrawer.locator('[data-slot="draft-status"]')).toContainText('1 unsaved')

    // Change Revenue aggregator via inline segmented control (no nested popover)
    await cfgDrawer.locator('[data-slot="measure-summary-trigger"]').first().click()
    const aggOptions = cfgDrawer.locator('[data-slot="measure-summary-options"]')
    await expect(aggOptions).toBeVisible()
    await aggOptions.getByRole('radio', { name: 'Average' }).click()
    await expect(aggOptions).toBeHidden()
    await expect(cfgDrawer.locator('[data-slot="measure-summary-trigger"]').first()).toContainText('Average')

    // Toggle values on rows and Apply
    await cfgDrawer.getByText('Show values on rows', { exact: true }).click()
    await cfgDrawer.locator('[data-slot="configuration-footer"] button').filter({ hasText: /Apply/ }).click()
    await expect(cfgDrawer).toBeHidden()
    await expect(section.locator('.section-readout')).toContainText('measures: 2')

    // Re-open and verify Escape closes the drawer cleanly
    await pivot.locator('[data-slot="title"] button').first().click()
    await expect(cfgDrawer).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(cfgDrawer).toBeHidden()

    // Regression: dragging row resize splitter when vertical virtual scroller is taller than viewport keeps guide inside pivot
    const rowHeaderCell = pivot.locator('.pivot-row-header-cell').first()
    const widthBefore = (await rowHeaderCell.boundingBox()).width
    const pivotBox = await pivot.boundingBox()
    const splitterBox = await pivot.locator('.pivot-row-header .splitter').first().boundingBox()

    await page.mouse.move(splitterBox.x + splitterBox.width / 2, splitterBox.y + splitterBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(splitterBox.x + splitterBox.width / 2 + 40, splitterBox.y + splitterBox.height / 2, { steps: 4 })

    const activeGuideBox = await page.locator('.splitter--active').boundingBox()
    expect(activeGuideBox).not.toBeNull()
    expect(activeGuideBox.y + activeGuideBox.height).toBeLessThanOrEqual(pivotBox.y + pivotBox.height + 2)

    await page.mouse.up()
    await expect.poll(async () => Math.round((await rowHeaderCell.boundingBox()).width)).toBeGreaterThan(Math.round(widthBefore) + 25)

    collector.assertClean()
  })

  test('filters, sorting, formatting, empty state and immediate-Escape filter clear regression', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/pivot')

    const section = page.locator('#filters-sorting')
    await section.scrollIntoViewIfNeeded()
    const pivot = section.locator('[data-slot="pivot"]')

    await expect(section.locator('.section-readout')).toContainText('region: in ["EMEA","AMER"]')

    // Switch filter presets
    await section.getByRole('button', { name: 'Year = 2025' }).click()
    await expect(section.locator('.section-readout')).toContainText('year: eq 2025')

    await section.getByRole('button', { name: 'All deals' }).click()
    await expect(section.locator('.section-readout')).toContainText('active filters: none')

    // Toggle numeric Tier grouping
    await section.getByText('Group by numeric Tier', { exact: true }).click()
    await expect(pivot.locator('.pivot-row-header')).toContainText('Tier (numeric order)')
    await section.getByText('Group by numeric Tier', { exact: true }).click()

    // Filter Product column to impossible value -> Pivot empty state appears
    const productFilterBtn = pivot.locator('.pivot-top button').filter({ hasText: 'Product' }).first()
    await productFilterBtn.click()
    const menu = page.locator('.floating-element.menu').last()
    await expect(menu).toBeVisible()
    const filterInput = menu.locator('input').first()
    await filterInput.fill('NONEXISTENT_PRODUCT')
    await expect(pivot.locator('[data-slot="empty"]')).toBeVisible()
    await expect(productFilterBtn).toHaveAttribute('data-filtered', 'true')

    // Regression: clearing input and immediately pressing Escape flushes pending edit and clears data-filtered
    await filterInput.fill('')
    await page.keyboard.press('Escape')
    await expect(pivot.locator('[data-slot="empty"]')).toBeHidden()
    await expect(pivot.locator('.pivot-row-item').first()).toBeVisible()
    await expect(productFilterBtn).not.toHaveAttribute('data-filtered', 'true')

    collector.assertClean()
  })

  test('dates/timezone, column collapse, click inspection, horizontal/vertical scroll sync and dark/light mode', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1100, height: 900 })
    await gotoHydrated(page, '/components/pivot')

    // Dates & Timezone section
    const datesSec = page.locator('#dates-timezone')
    await datesSec.scrollIntoViewIfNeeded()
    await datesSec.getByRole('button', { name: 'Year-Month (YYYY-MM)' }).click()
    await expect(datesSec.locator('.pivot-row-item').first()).toContainText('2025')
    await datesSec.getByRole('button', { name: 'UTC Instants (ISO datetime)' }).click()
    await expect(datesSec.locator('.pivot-row-item').first()).toContainText('2025')

    // Export & Click inspection section + column group collapse
    const expSec = page.locator('#export-and-events')
    await expSec.scrollIntoViewIfNeeded()
    const expPivot = expSec.locator('[data-slot="pivot"]')

    const valueCellsBefore = await expPivot.locator('.pivot-value-item').first().locator('.pivot-value-item-cell').count()
    await expPivot.locator('.pivot-value-header button').first().click()
    await expect(expPivot.locator('.pivot-value-item').first().locator('.pivot-value-item-cell')).toHaveCount(valueCellsBefore - 1)

    await expPivot.locator('.pivot-value-item-cell').first().click()
    await expect(expSec.locator('.inspector-dl')).toContainText('@click:cell')
    await expPivot.locator('.pivot-row-item').first().click()
    await expect(expSec.locator('.inspector-dl')).toContainText('@click:row')

    await expSec.getByRole('button', { name: 'Inspect current view export' }).click()
    await expect(expSec.locator('.snapshot-pre')).toBeVisible()
    await expect(expSec.locator('.snapshot-pre')).toContainText('collapsedColumnGroups')

    // Horizontal & vertical scroll sync on #configuration at 1100px (both axes scrollable when valuesOnRows is on)
    const cfgSec = page.locator('#configuration')
    await cfgSec.scrollIntoViewIfNeeded()
    await cfgSec.getByText('Values on rows', { exact: true }).click()
    const cfgPivot = cfgSec.locator('[data-slot="pivot"]')

    await cfgPivot.evaluate(el => {
      const vals = el.querySelector('.pivot-content__values')
      if (vals) {
        vals.scrollTop = 120
        vals.scrollLeft = 160
      }
    })

    await expect.poll(() => cfgPivot.evaluate(el => {
      const vals = el.querySelector('.pivot-content__values')
      const rows = el.querySelector('.pivot-content__rows')
      const valHeader = el.querySelector('.pivot-value-header')

      return {
        vSynced: Math.abs((vals?.scrollTop ?? 0) - (rows?.scrollTop ?? 0)) <= 2 && (rows?.scrollTop ?? 0) >= 100,
        hSynced: Math.abs((vals?.scrollLeft ?? 0) - (valHeader?.scrollLeft ?? 0)) <= 2 && (valHeader?.scrollLeft ?? 0) >= 140,
      }
    })).toEqual({ vSynced: true, hSynced: true })

    // Dark & light theme toggle without errors
    const initialDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
    await page.getByTestId('theme-toggle').click()
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!initialDark)
    await page.getByTestId('theme-toggle').click()
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(initialDark)

    collector.assertClean()
  })
})

test.describe('pivot touch configuration', () => {
  test.use({ hasTouch: true, viewport: { width: 844, height: 430 } })

  test('dragging a row reorders it without panning the drawer or page', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch swipes use the Chromium DevTools protocol')
    await gotoHydrated(page, '/components/pivot')
    const pivot = page.locator('#configuration [data-slot="pivot"]')
    await pivot.locator('[data-slot="title"] button').first().tap()

    const roles = pivot.locator('.pivot-configuration__roles')
    const rows = roles.locator('.pivot-configuration__item[data-role="row"]')
    await expect(rows).toHaveText(['Region', 'City'])
    await expect(rows.first()).toBeInViewport({ ratio: 1 })
    const scrollPosition = () => roles.evaluate(el => [el.scrollTop, window.scrollY])
    const before = await scrollPosition()
    const source = await rows.last().boundingBox()
    const target = await rows.first().boundingBox()
    const session = await page.context().newCDPSession(page)
    const touch = (type, y) => session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: source.x + 12, y }],
    })

    await touch('touchStart', source.y + source.height / 2)
    await touch('touchMove', source.y - 4)
    await touch('touchMove', target.y + 5)
    await expect(roles.locator('.pivot-configuration__drop-line')).toBeVisible()
    await touch('touchEnd')
    await expect(rows).toHaveText(['City', 'Region'])
    expect(await scrollPosition()).toEqual(before)
  })
})
