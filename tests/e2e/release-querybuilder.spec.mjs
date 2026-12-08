import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-querybuilder'
const SEEDED = 'root@0[A@0.children.0,G@0.children.1[X@0.children.1.children.0],B@0.children.2]'

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('release-querybuilder')).toHaveAttribute('data-ready', 'true')
}

function chip(page, section, text) {
  return page.getByTestId(section).locator('li.qb-item').filter({ hasText: text })
}

test('inline add after a removal opens the new condition, not a renumbered one', async ({ page }) => {
  await open(page)
  await chip(page, 'inline-remove', 'Xray').locator('.qb-item__remove').click()
  await expect(page.getByTestId('inline-remove-structure')).toHaveText('root@0[A@0.children.0,B@0.children.1]')

  // The root's add button follows its last row and is named by its action
  await expect(page.getByTestId('inline-remove').locator('.close-bracket').last())
    .toHaveAccessibleName('Přidat podmínku')
  await page.getByTestId('inline-remove').locator('.close-bracket').last().click()
  await expect(page.getByTestId('inline-remove-structure')).toHaveText(/,B@0\.children\.1,[\w-]+@0\.children\.2\]$/)
  const editor = page.locator('.menu:visible').filter({ has: page.locator('.qb-item-editor') })
  await expect(editor).toHaveCount(1)
  await expect(editor.locator('.qb-item-editor__item')).toHaveAttribute('data-path', '0.children.2')
  await expect(editor.locator('.qb-item__content-value input')).toHaveValue('')
})

test('closing the inline editor of an empty nested condition removes its group only', async ({ page }) => {
  await open(page)
  const structure = page.getByTestId('inline-close-structure')
  await expect(structure).toHaveText(SEEDED)

  const items = page.getByTestId('inline-close').locator('li.qb-item')
  await expect(items).toHaveCount(3)
  // X has no value: its chip is the one without Alpha or Bravo
  await items.nth(1).click()
  const editor = page.locator('.menu:visible').filter({ has: page.locator('.qb-item-editor') })
  await expect(editor).toHaveCount(1)
  // Close every open menu (the editor may also open its field selector)
  await expect(async () => {
    await page.keyboard.press('Escape')
    await expect(page.locator('.menu:visible')).toHaveCount(0, { timeout: 500 })
  }).toPass()

  await expect(structure).toHaveText('root@0[A@0.children.0,B@0.children.1]')
  await expect(items).toHaveCount(2)

  // A later removal by the renumbered path hits the right row
  await expect(chip(page, 'inline-close', 'Bravo')).toHaveAttribute('data-path', '0.children.1')
  await chip(page, 'inline-close', 'Bravo').locator('.qb-item__remove').click()
  await expect(structure).toHaveText('root@0[A@0.children.0]')
  await expect(items).toHaveText([/Alpha/])
})
