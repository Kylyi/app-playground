import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-crud-form-controls'

async function open(page, query) {
  await page.goto(`${PAGE}?${query}`)
  await expect(page.getByTestId('release-crud-form-controls').locator('[data-ready]')).toHaveAttribute('data-ready', 'true')
}

function submitBtn(page, form) {
  return page.getByTestId(form).locator('button[type="submit"]')
}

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

test.describe('Enter', () => {
  test('plain Enter in an input does not submit unless the form opts out', async ({ page }) => {
    await open(page, 'mode=enter')
    const counts = page.getByTestId('enter-submits')
    const url = page.url()

    await page.getByTestId('form-guarded').getByRole('textbox').press('Enter')
    await settle(page)
    await expect(counts).toHaveText('0:0')
    expect(page.url()).toBe(url)

    // The same key press submits a form with `preventSubmitOnEnter: false`
    await page.getByTestId('form-open').getByRole('textbox').press('Enter')
    await expect(counts).toHaveText('0:1')
    await settle(page)
    await expect(counts).toHaveText('0:1')
    expect(page.url()).toBe(url)
  })
})

test('the form element exposes handleEnter, which submits once on Ctrl+Enter', async ({ page }) => {
  await open(page, 'mode=enter')
  const counts = page.getByTestId('enter-submits')
  const form = page.getByTestId('form-guarded').locator('form')

  await form.evaluate(element => element.handleEnter(new KeyboardEvent('keydown', { key: 'Enter' })))
  await settle(page)
  await expect(counts).toHaveText('0:0')
  await form.evaluate(element => element.handleEnter(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true })))
  await expect(counts).toHaveText('1:0')
  await settle(page)
  await expect(counts).toHaveText('1:0')
})

test.describe('submitDisabled and loading', () => {
  test('a disabled submit blocks the button, Ctrl+Enter and requestSubmit', async ({ page }) => {
    await open(page, 'mode=states&disabled=true')
    const submits = page.getByTestId('states-submits')
    const button = submitBtn(page, 'form-states')
    const input = page.getByTestId('form-states').getByRole('textbox')

    await expect(button).toBeDisabled()
    await input.press('ControlOrMeta+Enter')
    await page.getByTestId('form-states').locator('form').evaluate(form => form.requestSubmit())
    await settle(page)
    await expect(submits).toHaveText('0')

    // The same paths submit once the flag is off
    await page.getByTestId('toggle-disabled').uncheck()
    await expect(button).toBeEnabled()
    await input.press('ControlOrMeta+Enter')
    await expect(submits).toHaveText('1')
    await settle(page)
    await expect(submits).toHaveText('1')
  })

  test('a loading submit shows its busy state and suppresses every submit path', async ({ page }) => {
    await open(page, 'mode=states&loading=true')
    const submits = page.getByTestId('states-submits')
    const button = submitBtn(page, 'form-states')
    const input = page.getByTestId('form-states').getByRole('textbox')

    await expect(button).toHaveAttribute('aria-busy', 'true')
    await expect(button.locator('.btn-loading')).toBeVisible()
    await button.click({ force: true })
    await input.press('ControlOrMeta+Enter')
    await page.getByTestId('form-states').locator('form').evaluate(form => form.requestSubmit())
    await settle(page)
    await expect(submits).toHaveText('0')

    await page.getByTestId('toggle-loading').uncheck()
    await expect(button).not.toHaveAttribute('aria-busy')
    await expect(button.locator('.btn-loading')).toHaveCount(0)
    await button.click()
    await expect(submits).toHaveText('1')
    await settle(page)
    await expect(submits).toHaveText('1')
  })

  test('the disabled and loading states render on the server and hydrate', async ({ browser, baseURL, page }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const ssr = await context.newPage()
      await ssr.goto(`${PAGE}?mode=states&disabled=true&loading=true`)
      const button = submitBtn(ssr, 'form-states')
      await expect(button).toBeDisabled()
      await expect(button).toHaveAttribute('aria-busy', 'true')
      await expect(button.locator('.btn-loading')).toHaveCount(1)
      await expect(ssr.getByTestId('form-states').getByRole('textbox')).toHaveValue('Draft')
    } finally {
      await context.close()
    }

    await open(page, 'mode=states&disabled=true&loading=true')
    await expect(submitBtn(page, 'form-states')).toBeDisabled()
    await expect(submitBtn(page, 'form-states')).toHaveAttribute('aria-busy', 'true')
  })
})

test.describe('edit controls', () => {
  test('Edit enters editing and focuses the field, Cancel leaves it once', async ({ page }) => {
    await open(page, 'mode=edit')
    const form = page.getByTestId('form-edit')
    const counts = page.getByTestId('edit-counts')
    const state = page.getByTestId('edit-state')
    const edit = form.getByRole('button', { name: 'Upravit', exact: true })
    const cancel = form.locator('button', { hasText: 'Zrušit' })
    const input = form.getByRole('textbox')

    // Readonly: only Edit is usable, and the hidden submit cannot submit
    await expect(state).toHaveText('false')
    await expect(edit).toBeVisible()
    await expect(submitBtn(page, 'form-edit')).toBeHidden()
    await expect(cancel).toBeHidden()
    await input.press('ControlOrMeta+Enter')
    await settle(page)
    await expect(counts).toHaveText('0:0:0')

    await edit.click()
    await expect(state).toHaveText('true')
    await expect(input).toBeFocused()
    await expect(edit).toHaveCount(0)
    await expect(submitBtn(page, 'form-edit')).toBeVisible()
    await expect(cancel).toBeVisible()

    await input.fill('Draft name')
    await cancel.click()
    await expect(state).toHaveText('false')
    await expect(counts).toHaveText('0:1:1')
    await expect(page.getByTestId('edit-name')).toHaveText('Saved name')
    await expect(form.getByRole('button', { name: 'Upravit', exact: true })).toBeVisible()
    await expect(submitBtn(page, 'form-edit')).toBeHidden()
    await settle(page)
    await expect(counts).toHaveText('0:1:1')

    // Editing again submits
    await form.getByRole('button', { name: 'Upravit', exact: true }).click()
    await submitBtn(page, 'form-edit').click()
    await expect(counts).toHaveText('1:1:1')
  })

  test('the readonly state renders on the server and hydrates', async ({ browser, baseURL, page }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const ssr = await context.newPage()
      await ssr.goto(`${PAGE}?mode=edit`)
      const form = ssr.getByTestId('form-edit')
      await expect(form.getByRole('button', { name: 'Upravit', exact: true })).toBeVisible()
      await expect(submitBtn(ssr, 'form-edit')).toBeHidden()
      await expect(form.locator('button', { hasText: 'Zrušit' })).toBeHidden()
      await expect(form.getByRole('textbox')).toHaveValue('Saved name')
      await expect(ssr.getByTestId('edit-state')).toHaveText('false')
    } finally {
      await context.close()
    }

    await open(page, 'mode=edit')
    await expect(page.getByTestId('edit-state')).toHaveText('false')
    await expect(page.getByTestId('form-edit').getByRole('button', { name: 'Upravit', exact: true })).toBeVisible()
    await expect(page.getByTestId('edit-counts')).toHaveText('0:0:0')
  })
})

test.describe('submit confirmation', () => {
  for (const mobile of [false, true]) {
    test(`submit asks for confirmation before it emits (mobile=${mobile})`, async ({ page }) => {
      if (mobile) {
        await page.setViewportSize({ width: 390, height: 844 })
      }
      await open(page, 'mode=confirm')
      const submits = page.getByTestId('confirm-submits')
      const button = submitBtn(page, 'form-confirm')
      const confirm = page.locator('[data-cy="confirm-delete"]')
      const container = mobile ? page.locator('.dialog') : page.locator('.menu [data-slot="content"]')

      await button.click()
      await expect(confirm).toBeVisible()
      await expect(confirm).toBeFocused()
      // The custom text and the default title
      await expect(container.filter({ hasText: 'Opravdu odeslat objednávku?' })).toBeVisible()
      await expect(page.getByText('Potvrdit akci', { exact: true })).toBeVisible()
      if (!mobile) {
        // Anchored on the submit button: just above it and horizontally over it
        // (a menu without its anchor opens in the top left corner)
        const buttonBox = await button.boundingBox()
        await expect.poll(async () => {
          const menuBox = await container.boundingBox()
          const bottom = menuBox.y + menuBox.height
          const gap = buttonBox.y - bottom

          return gap > -8 && gap < 40
            && menuBox.x < buttonBox.x + buttonBox.width
            && menuBox.x + menuBox.width > buttonBox.x
        }).toBe(true)
      }
      await settle(page)
      await expect(submits).toHaveText('0')

      await page.keyboard.press('Escape')
      await expect(confirm).toHaveCount(0)
      await settle(page)
      await expect(submits).toHaveText('0')

      await button.click()
      await expect(confirm).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(submits).toHaveText('1')
      await expect(confirm).toHaveCount(0)
      await settle(page)
      await expect(submits).toHaveText('1')
      await expect(confirm).toHaveCount(0)

      // Ctrl/Cmd+Enter from the field asks too
      await page.getByTestId('form-confirm').getByRole('textbox').press('ControlOrMeta+Enter')
      await expect(confirm).toBeFocused()
      await expect(submits).toHaveText('1')
      await confirm.click()
      await expect(submits).toHaveText('2')
      await expect(confirm).toHaveCount(0)
      await settle(page)
      await expect(submits).toHaveText('2')
      await expect(confirm).toHaveCount(0)
    })
  }
})
