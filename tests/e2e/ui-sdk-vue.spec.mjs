import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('ui-sdk Vue components hydrate inside a Vapor page and work by keyboard', async ({ page }) => {
  await page.goto('/cs-CZ/ui-sdk-vue')
  await expect(page.getByTestId('ui-sdk-vue-page')).toHaveAttribute('data-ready', 'true')
  const listbox = page.getByRole('listbox', { name: 'Fruits' })
  await listbox.getByRole('option', { name: 'Apple' }).click()
  // (a click toggles an option of a multiple list)
  await expect(page.getByTestId('sdk-listbox-value')).toHaveText('banana,apple')
  await page.keyboard.press('ArrowDown')
  await expect(listbox.getByRole('option', { name: 'Banana' })).toHaveAttribute('data-highlighted', '')
  // typeahead
  await page.keyboard.press('d')
  await expect(listbox.getByRole('option', { name: 'Date' })).toHaveAttribute('data-highlighted', '')

  const trigger = page.getByTestId('sdk-select-trigger')
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('option', { name: 'Cherry' }).last()).toBeVisible()
  await page.keyboard.type('ch')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('sdk-select-value')).toHaveText('cherry')
  await expect(trigger).toHaveText('Cherry')
})

test('a ui-sdk Listbox drives our virtual scroller: keys, typeahead and End reach unrendered options', async ({ page }) => {
  await page.goto('/cs-CZ/ui-sdk-vue')
  await expect(page.getByTestId('ui-sdk-vue-page')).toHaveAttribute('data-ready', 'true')
  const listbox = page.getByTestId('sdk-virtual-listbox')
  await expect.poll(() => listbox.getByRole('option').count()).toBeLessThan(40)
  await listbox.focus()
  await page.keyboard.press('End')
  await expect(listbox.getByRole('option', { name: 'Item 999', exact: true })).toHaveAttribute('data-highlighted', '')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('sdk-virtual-value')).toHaveText('item-999')
  await page.keyboard.press('Home')
  await expect(listbox.getByRole('option', { name: 'Item 0', exact: true })).toHaveAttribute('data-highlighted', '')
  await expect(listbox.getByRole('option', { name: 'Item 0', exact: true })).toHaveAttribute('aria-setsize', '1000')
})

test('the ui-sdk Vue example is in the navigation', async ({ page }) => {
  await page.goto('/cs-CZ/ui-sdk-vue')
  await expect(page.getByRole('link', { name: 'ui-sdk Vue · Listbox a Select ve Vapor', exact: true })).toHaveAttribute('href', '/cs-CZ/ui-sdk-vue')
})
