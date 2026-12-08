import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const CONTROLS = '/cs-CZ/release-crud-form-controls'

/**
 * Moves the page's fake clock past the 500 ms submit throttles, so a late
 * second submit would be counted. Needs `page.clock.install()` before the
 * page loads.
 */
async function settle(page) {
  await page.clock.runFor(600)
}

test.beforeEach(async ({ page }) => {
  await page.clock.install()
})

test.describe('CrudBtnDelete and CrudBtns', () => {
  async function openActions(page) {
    await page.goto('/cs-CZ/vapor-action-primitives')
    await expect(page.getByTestId('action-primitives-example')).toHaveAttribute('data-ready', 'true')
    // The open drawer panel covers part of the owner
    const drawerPanel = page.getByTestId('action-drawer-panel')
    await drawerPanel.locator('.drawer-title').getByRole('button').click()
    await expect.poll(() => drawerPanel.evaluate(element => element.classList.contains('is-open'))).toBe(false)
  }

  test('cancelling the delete confirmation never deletes', async ({ page }) => {
    await openActions(page)
    const counts = page.getByTestId('action-counts')
    const trigger = page.getByRole('button', { name: 'Delete record', exact: true })
    const confirm = page.locator('[data-cy="confirm-delete"]')
    await expect(counts).toHaveText('0:0:0')

    // Escape closes and returns the focus to the trigger
    await trigger.click()
    await expect(confirm).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(confirm).toHaveCount(0)
    await expect(trigger).toBeFocused()
    await settle(page)
    await expect(counts).toHaveText('0:0:0')

    // A click outside the menu, on inert text
    await trigger.click()
    await expect(confirm).toBeVisible()
    // The counts sit at the bottom edge of the viewport; a raw mouse click must land on screen
    await counts.scrollIntoViewIfNeeded()
    const box = await counts.boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(confirm).toHaveCount(0)
    await settle(page)
    await expect(counts).toHaveText('0:0:0')

    // Confirming with the keyboard deletes exactly once
    await trigger.click()
    await expect(confirm).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(counts).toHaveText('0:0:1')
    await expect(confirm).toHaveCount(0)
    await settle(page)
    await expect(counts).toHaveText('0:0:1')
  })

  test('CrudBtns emits one event per confirmed action and renders only the requested buttons', async ({ page }) => {
    await openActions(page)
    const group = page.getByTestId('crud-group')
    const restoreGroup = page.getByTestId('crud-restore-group')
    const counts = page.getByTestId('crud-group-counts')
    const confirm = page.locator('[data-cy="confirm-delete"]')

    await expect(group.getByRole('button')).toHaveText(['Uložit', 'Smazat', 'Archivovat'])
    await expect(group.getByRole('link')).toHaveCount(0)
    await expect(restoreGroup.getByRole('button')).toHaveText(['Obnovit'])

    // counts: save:delete:restore:archive
    await group.getByRole('button', { name: 'Uložit', exact: true }).click()
    await expect(counts).toHaveText('1:0:0:0')

    await group.getByRole('button', { name: 'Smazat', exact: true }).click()
    await expect(page.locator('.menu [data-slot="content"]').filter({ hasText: 'Delete from grouped actions?' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(confirm).toHaveCount(0)
    await expect(counts).toHaveText('1:0:0:0')
    await group.getByRole('button', { name: 'Smazat', exact: true }).click()
    await confirm.click()
    await expect(confirm).toHaveCount(0)
    await expect(counts).toHaveText('1:1:0:0')

    await group.getByRole('button', { name: 'Archivovat', exact: true }).click()
    await confirm.click()
    await expect(confirm).toHaveCount(0)
    await expect(counts).toHaveText('1:1:0:1')

    await restoreGroup.getByRole('button', { name: 'Obnovit', exact: true }).click()
    await confirm.click()
    await expect(confirm).toHaveCount(0)
    await expect(counts).toHaveText('1:1:1:1')
  })

  test('the add action links to the localized create route', async ({ page }) => {
    await page.goto(`${CONTROLS}?mode=crud`)
    await expect(page.getByTestId('crud-form-crud')).toHaveAttribute('data-ready', 'true')
    const group = page.getByTestId('crud-add-group')
    await expect(group.getByRole('link', { name: 'Přidat', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/release-crud-form-controls/create')
    await expect(group.getByRole('button')).toHaveText(['Uložit'])
    await group.getByRole('button', { name: 'Uložit', exact: true }).click()
    await expect(page.getByTestId('crud-counts')).toHaveText('1:0')

    // A disabled Cancel cannot cancel
    const cancel = page.getByTestId('crud-cancel').getByRole('button', { name: 'Zrušit', exact: true })
    await expect(cancel).toBeDisabled()
    await cancel.click({ force: true })
    await expect(page.getByTestId('crud-counts')).toHaveText('1:0')
  })

  test('CrudBtns without labels name each icon-only action', async ({ page }) => {
    await page.goto(`${CONTROLS}?mode=crud`)
    await expect(page.getByTestId('crud-form-crud')).toHaveAttribute('data-ready', 'true')
    const group = page.getByTestId('crud-icon-group')
    await expect(group.getByRole('link')).toHaveAccessibleName('Přidat')
    await expect(group.getByRole('button')).toHaveText(['', '', ''])
    for (const [index, name] of ['Uložit', 'Smazat', 'Archivovat'].entries()) {
      await expect(group.getByRole('button').nth(index)).toHaveAccessibleName(name)
    }
    await expect(page.getByTestId('crud-icon-restore-group').getByRole('button')).toHaveAccessibleName('Obnovit')
  })
})

test.describe('Form keyboard submit in a validated consumer', () => {
  function field(form, name) {
    return form.getByTestId(`${name}-field`).getByRole('textbox')
  }

  async function fillValid(form) {
    await field(form, 'name').fill('Jan Novák')
    await field(form, 'city').fill('Praha')
    await field(form, 'zip').fill('11000')
  }

  async function open(page) {
    await page.goto('/cs-CZ/vapor-form')
    await expect(page.getByTestId('vapor-form-page')).toHaveAttribute('data-ready', 'true')
  }

  for (const key of ['Control+Enter', 'Meta+Enter']) {
    test(`${key} submits the validated model exactly once and blurs the field`, async ({ page }) => {
      await open(page)
      const base = page.getByTestId('form-base')
      const billing = page.getByTestId('form-billing')
      const url = page.url()

      // Plain Enter in the empty form does not submit: a submit would show
      // the validation errors
      await field(base, 'name').press('Enter')
      await settle(page)
      await expect(page.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)

      await fillValid(base)
      await field(base, 'zip').press(key)
      await expect(base.getByTestId('submissions')).toHaveText('1')
      await expect(base.getByTestId('submitted')).toHaveText(JSON.stringify({
        name: 'Jan Novák',
        address: { city: 'Praha', zip: '11000' },
      }))
      await expect(field(base, 'zip')).not.toBeFocused()
      await settle(page)
      await expect(base.getByTestId('submissions')).toHaveText('1')
      await expect(billing.getByTestId('submissions')).toHaveText('0')
      await expect(billing.locator('[data-slot="input-wrapper"][data-invalid]')).toHaveCount(0)
      expect(page.url()).toBe(url)
    })
  }
})

test('Ctrl+Enter on a List item inside a Form submits the Form exactly once', async ({ page }) => {
  await page.goto(`${CONTROLS}?mode=list`)
  await expect(page.getByTestId('crud-form-list')).toHaveAttribute('data-ready', 'true')
  const submits = page.getByTestId('list-form-submits')

  // Inline List: the Form's own Ctrl+Enter handler submits
  const item = page.getByTestId('form-list').getByRole('button', { name: 'Alpha', exact: true })
  await item.focus()
  await item.press('ControlOrMeta+Enter')
  await expect(submits).toHaveText('1')
  await settle(page)
  await expect(submits).toHaveText('1')

  // Selector menu: teleported out of the form, so only the injected submit can
  // reach the Form
  await page.getByTestId('form-list-selector').locator('[data-slot="control"]').click()
  const menu = page.locator('.selector-menu:visible')
  await expect(menu).toHaveCount(1)
  await menu.locator('input').first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(menu.locator('.list-row-item[data-highlighted]')).toHaveCount(1)
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(submits).toHaveText('2')
  await settle(page)
  await expect(submits).toHaveText('2')
})

test('Confirmation renders its default checkmark and text and closes once', async ({ page }) => {
  await page.goto(`${CONTROLS}?mode=crud`)
  await expect(page.getByTestId('crud-form-crud')).toHaveAttribute('data-ready', 'true')
  const confirmation = page.getByTestId('default-confirmation')
  await expect(confirmation.locator('.confirmation')).toHaveCount(0)

  await page.getByRole('button', { name: 'Show default confirmation', exact: true }).click()
  await expect(confirmation.locator('.confirmation-text')).toHaveText('Záznam byl uložen')
  await expect(confirmation.locator('svg.animated-check')).toBeVisible()
  await confirmation.getByRole('button', { name: 'Zavřít', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('default-confirmation-state')).toHaveText('false:1')
  await expect(confirmation.locator('.confirmation')).toHaveCount(0)
})

test('Form errors and MainBar actions render on the server without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-crud-form')
    await expect(page.getByTestId('form-errors').locator('.banner-text')).toHaveText(['Error one', 'Error two'])
    const actions = page.getByTestId('main-bar-actions')
    await expect(actions.getByRole('button')).toHaveText(['Uložit', 'Smazat', 'Archivovat'])
    await expect(actions.locator('[data-slot="breadcrumbs"]')).toHaveCount(0)
    await expect(page.getByTestId('main-bar-restore').getByRole('button')).toHaveText(['Obnovit'])
    await expect(page.locator('[data-cy="confirm-delete"]')).toHaveCount(0)
  } finally {
    await context.close()
  }
})
