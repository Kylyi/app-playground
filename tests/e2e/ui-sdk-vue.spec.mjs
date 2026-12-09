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

test('the spike combobox mounts only once opened', async ({ page }) => {
  await page.goto('/cs-CZ/ui-sdk-vue')
  await expect(page.getByTestId('ui-sdk-vue-page')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('spike-content')).toHaveCount(0)
  await page.getByTestId('spike-control').click()
  await expect(page.getByTestId('spike-content').getByRole('combobox', { name: 'Search' })).toBeFocused()
})

test('a pointer pick in a combobox inside our Menu keeps the menu open', async ({ page }) => {
  await page.goto('/cs-CZ/ui-sdk-vue')
  await expect(page.getByTestId('ui-sdk-vue-page')).toHaveAttribute('data-ready', 'true')
  await page.getByTestId('spike-menu-trigger').click()
  const menu = page.getByTestId('spike-menu')
  await page.getByTestId('spike-in-menu-control').click()
  const content = page.getByTestId('spike-in-menu-content')
  await content.getByRole('option', { name: 'Option 3', exact: true }).click()
  await expect(page.getByTestId('spike-in-menu-value')).toHaveText('o-3')
  await expect(content).toBeHidden()
  await expect(menu).toBeVisible()
  // Escape in the popup closes only the popup
  await page.getByTestId('spike-in-menu-control').click()
  await expect(content).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(content).toBeHidden()
  await expect(menu).toBeVisible()
})

for (const where of ['spike', 'spike-in-dialog']) {
  test(`a ui-sdk Combobox opened from our control, grouped rows in our scroller (${where})`, async ({ page }) => {
    await page.goto('/cs-CZ/ui-sdk-vue')
    await expect(page.getByTestId('ui-sdk-vue-page')).toHaveAttribute('data-ready', 'true')

    if (where === 'spike-in-dialog') {
      await page.getByTestId('spike-dialog-trigger').click()
    }

    const control = page.getByTestId(`${where}-control`)
    await control.click()
    const content = page.getByTestId(`${where}-content`)
    const search = content.getByRole('combobox', { name: 'Search' })
    await expect(search).toBeFocused()
    await expect.poll(() => content.getByRole('option').count()).toBeLessThan(40)

    // keys skip the group rows; ArrowUp wraps to an unrendered option (Home and End move the caret in the search)
    await page.keyboard.press('ArrowDown')
    await expect(content.getByRole('option', { name: 'Option 0', exact: true })).toHaveAttribute('data-highlighted', '')
    await page.keyboard.press('ArrowUp')
    await expect(content.getByRole('option', { name: 'Option 499', exact: true })).toHaveAttribute('data-highlighted', '')

    // search filters (our rows), Enter picks
    await search.fill('Option 12')
    await expect(content.getByRole('option').first()).toHaveText('Option 12')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId(`${where}-value`)).toHaveText(/^o-12\d*$/)
    await expect(content).toBeHidden()
    await expect(control).toHaveText(/Option 12/)

    // Escape closes only the popup: a dialog around it stays open
    await control.click()
    await expect(content).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(content).toBeHidden()

    if (where === 'spike-in-dialog') {
      await expect(page.getByTestId('spike-dialog')).toBeVisible()
      // an outside press inside the dialog closes only the popup
      await control.click()
      await expect(content).toBeVisible()
      await page.getByTestId('spike-dialog').click({ position: { x: 5, y: 5 } })
      await expect(content).toBeHidden()
      await expect(page.getByTestId('spike-dialog')).toBeVisible()
    }
  })
}
