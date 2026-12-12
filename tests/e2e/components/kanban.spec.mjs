import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

test('Kanban keeps repeated top drops in order when another column changes', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 })
  await gotoHydrated(page, '/components/kanban?isolated=true')
  const board = page.getByTestId('demo-kanban')
  const todo = board.locator('.kanban__column').first()
  const cards = todo.locator('.kanban-card')
  const ids = cards.locator('.font-mono')
  await expect(ids).toHaveText(['GEN-1', 'GEN-2', 'GEN-3'])

  async function move(source, target, edge) {
    await source.scrollIntoViewIfNeeded()
    const id = await source.locator('.font-mono').textContent()
    const start = await source.boundingBox()
    const end = await target.boundingBox()
    await page.mouse.move(start.x + 60, start.y + 40)
    await page.mouse.down()
    await page.mouse.move(end.x + 55, end.y + (edge === 'top' ? 8 : end.height - 6), { steps: 24 })
    const destination = edge === 'top' ? ids.first() : ids.last()
    await expect(destination).toHaveText(id)
    await page.mouse.up()
  }

  // Integer positions starting at 1000 run out of space after ten halvings.
  for (const id of [3, 2, 1, 3, 2, 1, 3, 2, 1, 3, 2, 1, 3]) {
    const card = board.locator(`[data-id="${id}"] > .kanban-card`)
    await move(card, cards.first(), 'top')
    await expect(ids.first()).toHaveText(`GEN-${id}`)
    await expect.poll(() => todo.locator('.dnd-item').evaluateAll(rows =>
      rows.every(row => !row.getAnimations().length))).toBe(true)
  }

  // Sortable can look correct until Vue reconciles a new item with the stored order.
  await move(board.locator('[data-id="4"] > .kanban-card'), cards.last(), 'bottom')
  await expect(ids).toHaveText(['GEN-3', 'GEN-1', 'GEN-2', 'GEN-4'])
  await todo.getByRole('checkbox').click()
  await expect(todo.locator('.dnd-item--selected')).toHaveCount(4)
})
