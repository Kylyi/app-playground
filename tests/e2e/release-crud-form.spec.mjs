import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-crud-form'

async function open(page) {
  await page.goto(PAGE)
  await expect(page.getByTestId('crud-form-shortcuts')).toHaveAttribute('data-ready', 'true')
  // Records whether the last E keydown was prevented, after every listener ran
  await page.evaluate(() => {
    window.__lastEPrevented = 'none'
    window.addEventListener('keydown', event => {
      if (event.key.toLowerCase() === 'e') {
        setTimeout(() => window.__lastEPrevented = String(event.defaultPrevented))
      }
    })
  })
}

async function pressE(page, locator, key) {
  await page.evaluate(() => window.__lastEPrevented = 'pending')
  await locator.focus()
  await locator.press(key)
  await expect.poll(() => page.evaluate(() => window.__lastEPrevented)).not.toBe('pending')

  return page.evaluate(() => window.__lastEPrevented)
}

function submit(page, form) {
  return page.getByTestId(form).locator('button[type="submit"]')
}

test('Ctrl+E inside a form without edit controls keeps every form submittable', async ({ page }) => {
  await open(page)
  const counts = page.getByTestId('shortcut-counts')
  await expect(counts).toHaveText('0:0|0:0:0|0:0|0:0')

  // Form A has a reset, so it handles the key: reset + cancel, but stays editable
  expect(await pressE(page, page.getByTestId('field-a'), 'Control+e')).toBe('true')
  await expect(counts).toHaveText('0:0|1:0:1|0:0|0:0')

  await submit(page, 'form-a').click()
  await submit(page, 'form-b').click()
  await expect(counts).toHaveText('1:1|1:0:1|0:0|0:0')
  await page.getByTestId('field-a').press('Control+Enter')
  await expect(counts).toHaveText('2:1|1:0:1|0:0|0:0')

  // Form B has no reset: the key stays the field's (end of line on macOS), the
  // cancel still reaches its own listener only
  expect(await pressE(page, page.getByTestId('field-b'), 'Control+e')).toBe('false')
  await expect(counts).toHaveText('2:1|1:1:1|0:0|0:0')
  await submit(page, 'form-b').click()
  await expect(counts).toHaveText('2:2|1:1:1|0:0|0:0')
  await expect(page.getByTestId('editing-state')).toHaveText('false:false')
})

test('E and Ctrl+E reach only the edit-controls form that owns them', async ({ page }) => {
  await open(page)
  const counts = page.getByTestId('shortcut-counts')
  const editing = page.getByTestId('editing-state')
  const editC = page.getByTestId('form-c').getByRole('button', { name: 'Upravit', exact: true })
  const fieldC = page.getByTestId('form-c').locator('input')

  // Focus outside every form while no form edits: Ctrl+E stays the browser's
  expect(await pressE(page, page.getByTestId('outside-focus'), 'Control+e')).toBe('false')
  await expect(counts).toHaveText('0:0|0:0:0|0:0|0:0')

  // E on form C's edit button opens only form C, and no "e" reaches its field
  expect(await pressE(page, editC, 'e')).toBe('true')
  await expect(editing).toHaveText('true:false')
  await expect(fieldC).toBeFocused()
  await expect(fieldC).toHaveValue('Saved C')

  // Ctrl+E inside form C cancels and resets only form C
  await fieldC.fill('Draft C')
  expect(await pressE(page, fieldC, 'Control+e')).toBe('true')
  await expect(editing).toHaveText('false:false')
  await expect(counts).toHaveText('0:0|0:0:0|1:1|0:0')
  await expect(page.getByTestId('draft-c')).toHaveText('Saved C')

  // With the focus in no form, the last mounted edit-controls form owns E
  expect(await pressE(page, page.getByTestId('outside-focus'), 'e')).toBe('true')
  await expect(editing).toHaveText('false:true')
  expect(await pressE(page, page.getByTestId('outside-focus'), 'Control+e')).toBe('true')
  await expect(editing).toHaveText('false:false')
  await expect(counts).toHaveText('0:0|0:0:0|1:1|1:1')

  // A form without edit controls never takes E from the page
  expect(await pressE(page, page.getByTestId('field-a'), 'e')).toBe('false')
  await expect(editing).toHaveText('false:false')
})

test('with the focus in no form, E and Ctrl+E reach the form whose button can act now', async ({ page }) => {
  await open(page)
  const counts = page.getByTestId('shortcut-counts')
  const editing = page.getByTestId('editing-state')
  const outside = page.getByTestId('outside-focus')
  const editC = page.getByTestId('form-c').getByRole('button', { name: 'Upravit', exact: true })

  // Form C edits and the later form D does not: D shows no cancel button, so
  // Ctrl+E from outside cancels C instead of being swallowed by D
  expect(await pressE(page, editC, 'e')).toBe('true')
  await expect(editing).toHaveText('true:false')
  expect(await pressE(page, outside, 'Control+e')).toBe('true')
  await expect(editing).toHaveText('false:false')
  await expect(counts).toHaveText('0:0|0:0:0|1:1|0:0')

  // Form D edits: its edit button is gone, so E from outside opens form C
  expect(await pressE(page, outside, 'e')).toBe('true')
  await expect(editing).toHaveText('false:true')
  expect(await pressE(page, outside, 'e')).toBe('true')
  await expect(editing).toHaveText('true:true')
})

test('E and Ctrl+E skip forms without the button, hidden, cached or in a closed drawer, and stay in the focused layer', async ({ page }) => {
  await open(page)
  const editing = page.getByTestId('editing-state')
  const owners = page.getByTestId('owner-editing-state')
  const outside = page.getByTestId('outside-focus')

  // Later forms that show no edit or cancel button leave both keys to form D
  expect(await pressE(page, outside, 'e')).toBe('true')
  await expect(editing).toHaveText('false:true')
  expect(await pressE(page, outside, 'Control+e')).toBe('true')
  await expect(editing).toHaveText('false:false')
  await expect(owners).toHaveText('false:false:false:false:false:false')

  // Ctrl+E is the cancel button's shortcut: a form that hides it keeps editing
  // and leaves the key to the field, even with the focus inside it
  const toggleNoButtons = page.getByRole('button', { name: 'Toggle editing without buttons', exact: true })
  await toggleNoButtons.click()
  await expect(owners).toHaveText('false:true:false:false:false:false')
  expect(await pressE(page, page.getByTestId('field-no-buttons'), 'Control+e')).toBe('false')
  await expect(owners).toHaveText('false:true:false:false:false:false')
  await toggleNoButtons.click()
  await expect(owners).toHaveText('false:false:false:false:false:false')

  // A form hidden by v-show owns the keys only while it is shown
  await page.getByRole('button', { name: 'Toggle hidden form', exact: true }).click()
  expect(await pressE(page, outside, 'e')).toBe('true')
  await expect(owners).toHaveText('false:false:true:false:false:false')
  expect(await pressE(page, outside, 'Control+e')).toBe('true')
  await expect(owners).toHaveText('false:false:false:false:false:false')
  await page.getByRole('button', { name: 'Toggle hidden form', exact: true }).click()
  expect(await pressE(page, outside, 'e')).toBe('true')
  await expect(editing).toHaveText('false:true')
  await expect(owners).toHaveText('false:false:false:false:false:false')
  expect(await pressE(page, outside, 'Control+e')).toBe('true')

  // A form cached by KeepAlive keeps its slot but gives the keys back
  const toggleCached = page.getByRole('button', { name: 'Toggle cached form', exact: true })
  await toggleCached.click()
  expect(await pressE(page, outside, 'e')).toBe('true')
  await expect(owners).toHaveText('false:false:false:true:false:false')
  await toggleCached.click()
  await expect(page.getByTestId('form-cached')).toHaveCount(0)
  // Ctrl+E outside does not cancel the cached form, it stays editing
  expect(await pressE(page, outside, 'Control+e')).toBe('false')
  expect(await pressE(page, outside, 'e')).toBe('true')
  await expect(editing).toHaveText('false:true')
  expect(await pressE(page, outside, 'Control+e')).toBe('true')
  await expect(editing).toHaveText('false:false')
  await toggleCached.click()
  await expect(owners).toHaveText('false:false:false:true:false:false')
  // KeepAlive brought back the same instance, so it stayed registered meanwhile
  await expect(page.getByTestId('cached-mounts')).toHaveText('1')
  expect(await pressE(page, outside, 'Control+e')).toBe('true')
  await expect(owners).toHaveText('false:false:false:false:false:false')
  await toggleCached.click()

  // With the focus in a native dialog outside its form, the dialog's form owns E
  await page.getByRole('button', { name: 'Open native dialog', exact: true }).click()
  const nativeAction = page.getByTestId('native-dialog-action')
  expect(await pressE(page, nativeAction, 'e')).toBe('true')
  await expect(owners).toHaveText('false:false:false:false:true:false')
  expect(await pressE(page, nativeAction, 'Control+e')).toBe('true')
  await expect(owners).toHaveText('false:false:false:false:false:false')
  await page.getByRole('button', { name: 'Close native dialog', exact: true }).click()

  // The same in a UI Dialog
  await page.getByRole('button', { name: 'Open shortcut dialog', exact: true }).click()
  const dialogAction = page.getByTestId('shortcut-dialog-action')
  expect(await pressE(page, dialogAction, 'e')).toBe('true')
  await expect(owners).toHaveText('false:false:false:false:false:true')
  expect(await pressE(page, dialogAction, 'Control+e')).toBe('true')
  await expect(owners).toHaveText('false:false:false:false:false:false')
  await page.getByRole('button', { name: 'Close shortcut dialog', exact: true }).click()
  await expect(dialogAction).toHaveCount(0)

  // Neither dialog's form keeps the keys once it is closed
  expect(await pressE(page, outside, 'e')).toBe('true')
  await expect(editing).toHaveText('false:true')
  await expect(owners).toHaveText('false:false:false:false:false:false')
  // Nor does the form a closed drawer keeps mounted
  await expect(page.getByTestId('drawer-editing-state')).toHaveText('false')
})

test('Cancel resets the form, a parent ending the edit does not', async ({ page }) => {
  await open(page)
  const counts = page.getByTestId('shortcut-counts')
  const formC = page.getByTestId('form-c')
  const fieldC = formC.locator('input')

  await formC.getByRole('button', { name: 'Upravit', exact: true }).click()
  await fieldC.fill('Draft C')
  await formC.getByRole('button', { name: 'Zrušit', exact: true }).click()
  await expect(page.getByTestId('editing-state')).toHaveText('false:false')
  await expect(counts).toHaveText('0:0|0:0:0|1:1|0:0')
  await expect(page.getByTestId('draft-c')).toHaveText('Saved C')

  // The parent turning editing off (for example after a save) keeps the model
  await formC.getByRole('button', { name: 'Upravit', exact: true }).click()
  await fieldC.fill('Saved by parent')
  await page.getByRole('button', { name: 'Finish C from parent', exact: true }).click()
  await expect(page.getByTestId('editing-state')).toHaveText('false:false')
  await expect(counts).toHaveText('0:0|0:0:0|2:1|0:0')
  await expect(page.getByTestId('draft-c')).toHaveText('Saved by parent')
})

test('form controls expose their shortcuts and keep ids unique', async ({ page }) => {
  await open(page)
  await expect(submit(page, 'form-a')).toHaveAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter')
  // Form B ignores Ctrl+Enter, so it does not announce it
  await expect(submit(page, 'form-b')).not.toHaveAttribute('aria-keyshortcuts')
  const formC = page.getByTestId('form-c')
  await expect(formC.getByRole('button', { name: 'Upravit', exact: true }))
    .toHaveAttribute('aria-keyshortcuts', 'E')
  await formC.getByRole('button', { name: 'Upravit', exact: true }).click()
  await expect(formC.getByRole('button', { name: 'Zrušit', exact: true }))
    .toHaveAttribute('aria-keyshortcuts', 'Control+E Meta+E')

  const duplicateIds = await page.evaluate(() => {
    const ids = Array.from(document.querySelectorAll('[id]'), element => element.id)

    return ids.filter((id, idx) => ids.indexOf(id) !== idx)
  })
  expect(duplicateIds).toEqual([])
})

test('dismissing a form error removes it from the errors model', async ({ page }) => {
  await open(page)
  const owner = page.getByTestId('form-errors')
  const model = page.getByTestId('errors-model')
  await expect(owner.locator('.banner-text')).toHaveText(['Error one', 'Error two'])
  // The errors are an alert the form names as its description
  const summaryId = await owner.locator('form').getAttribute('aria-describedby')
  await expect(page.locator(`[id="${summaryId}"]`)).toHaveAttribute('role', 'alert')
  await expect(page.locator(`[id="${summaryId}"]`)).toContainText('Error one')

  await owner.locator('.banner').filter({ hasText: 'Error one' }).click()
  await expect(model).toHaveText('Error two')
  await expect(owner.locator('.banner-text')).toHaveText(['Error two'])

  // Setting the same error again shows it again
  await page.getByRole('button', { name: 'Set errors again', exact: true }).click()
  await expect(model).toHaveText('Error one|Error two')
  await expect(owner.locator('.banner-text')).toHaveText(['Error one', 'Error two'])
})

test('MainBar emits its own event for every confirmed action', async ({ page }) => {
  await open(page)
  const counts = page.getByTestId('main-bar-counts')
  const actions = page.getByTestId('main-bar-actions')
  const confirm = page.locator('[data-cy="confirm-delete"]')

  await actions.getByRole('button', { name: 'Uložit', exact: true }).click()
  await expect(counts).toHaveText('1:0:0:0')

  await actions.getByRole('button', { name: 'Archivovat', exact: true }).click()
  await confirm.click()
  await expect(confirm).toHaveCount(0)
  await expect(counts).toHaveText('1:0:1:0')

  await actions.getByRole('button', { name: 'Smazat', exact: true }).click()
  await confirm.click()
  await expect(confirm).toHaveCount(0)
  await expect(counts).toHaveText('1:1:1:0')

  await page.getByTestId('main-bar-restore').getByRole('button', { name: 'Obnovit', exact: true }).click()
  await confirm.click()
  await expect(confirm).toHaveCount(0)
  await expect(counts).toHaveText('1:1:1:1')
})
