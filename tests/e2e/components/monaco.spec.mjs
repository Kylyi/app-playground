import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

test('Monaco offers TypeScript completions in the playground', async ({ page }) => {
  await gotoHydrated(page, '/components/monaco-editor?isolated=true')
  const editor = page.getByTestId('demo-monaco-editor')
  await expect(editor.locator('.view-lines')).toContainText('openTasks')
  await editor.locator('.view-line').first().click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('const task = { completed: true }\ntask')
  await page.keyboard.press('.')
  // Suggestions render in Monaco's overflow host outside the editor.
  await expect(page.getByRole('listbox', { name: 'Suggest' })).toContainText('completed', { timeout: 15000 })
  await page.keyboard.press('Enter')
  await expect(editor.locator('.view-lines')).toContainText('task.completed')
})
