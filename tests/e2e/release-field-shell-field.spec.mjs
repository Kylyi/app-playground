import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'
import { tabKey } from './keyboard.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-field-shell-field'

async function open(page, query = '') {
  await page.goto(`${PAGE}${query}`)
  await expect(page.getByTestId('field-shell-field-example')).toHaveAttribute('data-ready', 'true')
}

function counts(page) {
  return page.getByTestId('field-shell-field-counts')
}

function control(page) {
  return page.getByTestId('shell-plain-field').locator('span[data-slot="control"]')
}

async function expectCounts(page, { focus, blur, click }) {
  await expect(counts(page)).toHaveText(`${focus} / ${blur} / ${click}`)
}

/** The control is labelled and described by ids that exist; errors set aria-invalid */
async function expectControlAria(page, errors) {
  const field = page.getByTestId('shell-plain-field')
  const span = control(page)
  const id = await span.getAttribute('id')
  expect(id).toBeTruthy()
  await expect(field.locator('label.label')).toHaveAttribute('for', id)
  await expect(span).toHaveAttribute('tabindex', '0')
  await expect(page.locator(`[id="${id}-hint"]`)).toHaveText('Field hint')

  if (errors) {
    await expect(page.locator(`[id="${id}-error"]`)).toContainText('Field error')
    await expect(span).toHaveAttribute('aria-invalid', 'true')
    await expect(span).toHaveAttribute('aria-describedby', `${id}-error ${id}-hint`)
  } else {
    await expect(page.locator(`[id="${id}-error"]`)).toHaveCount(0)
    await expect(span).not.toHaveAttribute('aria-invalid', /.*/)
    await expect(span).toHaveAttribute('aria-describedby', `${id}-hint`)
  }
}

test('the Field control takes Tab focus and emits exactly one focus and one blur', async ({ page, browserName }) => {
  await open(page)
  await page.getByTestId('field-shell-before').focus()

  await page.keyboard.press(tabKey(browserName))
  await expect(control(page)).toBeFocused()
  await expectCounts(page, { focus: 1, blur: 0, click: 0 })

  await page.keyboard.press(tabKey(browserName))
  await expect(page.getByTestId('field-shell-after')).toBeFocused()
  await expectCounts(page, { focus: 1, blur: 1, click: 0 })

  // Back again through the control
  await page.keyboard.press(tabKey(browserName, true))
  await expect(control(page)).toBeFocused()
  await expectCounts(page, { focus: 2, blur: 1, click: 0 })
})

test('a click on the control or the wrapper reaches the consumer once', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('shell-plain-field')

  // The control: focus first, then one click (the listener falls through to the wrapper root)
  await control(page).click()
  await expect(control(page)).toBeFocused()
  await expectCounts(page, { focus: 1, blur: 0, click: 1 })

  // The hint under the control is part of the wrapper too
  await page.getByRole('button', { name: 'Reset counts', exact: true }).click()
  await field.locator('.input-hint-container').click()
  await expectCounts(page, { focus: 0, blur: 0, click: 1 })

  // The label
  await page.getByRole('button', { name: 'Reset counts', exact: true }).click()
  await field.locator('label.label').click()
  await expectCounts(page, { focus: 0, blur: 0, click: 1 })

  // Content and a value change keep a single listener
  await page.getByRole('button', { name: 'Toggle field value', exact: true }).click()
  await expect(page.getByTestId('shell-plain-field-value')).toHaveText('Picked value')
  await page.getByRole('button', { name: 'Reset counts', exact: true }).click()
  await page.getByTestId('shell-plain-field-value').click()
  await expectCounts(page, { focus: 1, blur: 0, click: 1 })
})

test('the Field placeholder shows while empty and gives way to content', async ({ page }) => {
  await open(page)
  const span = control(page)
  await expect(span).toHaveAttribute('data-placeholder-shown')
  expect(await span.evaluate(element => getComputedStyle(element, '::after').content)).toBe('"Field placeholder"')

  await page.getByRole('button', { name: 'Toggle field value', exact: true }).click()
  await expect(page.getByTestId('shell-plain-field-value')).toBeVisible()
  await expect(span).not.toHaveAttribute('data-placeholder-shown')
  expect(await span.evaluate(element => getComputedStyle(element, '::after').content)).toBe('none')
})

test('parent errors reach the Field control as aria-invalid and aria-describedby', async ({ page }) => {
  await open(page)
  await expectControlAria(page, false)

  const toggle = page.getByRole('button', { name: 'Toggle field errors', exact: true })
  await toggle.click()
  await expectControlAria(page, true)
  await expect(page.getByTestId('shell-plain-field')).toHaveAttribute('data-invalid')
  await toggle.click()
  await expectControlAria(page, false)
})

test('the Field control renders its label, aria and errors in server HTML and hydrates them', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  let serverId
  try {
    const noJs = await context.newPage()
    await noJs.goto(`${PAGE}?errors=1`)
    await expectControlAria(noJs, true)
    await expect(control(noJs)).toHaveAttribute('data-placeholder-shown')
    serverId = await control(noJs).getAttribute('id')
  } finally {
    await context.close()
  }

  await open(page, '?errors=1')
  expect(await control(page).getAttribute('id')).toBe(serverId)
  await expectControlAria(page, true)
  await page.getByRole('button', { name: 'Toggle field errors', exact: true }).click()
  await expectControlAria(page, false)
})
