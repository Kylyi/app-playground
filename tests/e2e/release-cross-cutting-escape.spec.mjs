import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

async function openPage(page) {
  await page.goto('/cs-CZ/release-cross-cutting-escape')
  await expect(page.getByTestId('release-cross-cutting-escape')).toHaveAttribute('data-ready', 'true')
}

async function state(page) {
  return JSON.parse(await page.getByTestId('release-escape-state').textContent())
}

function inputOf(page, testId) {
  return page.locator(`[data-testid="${testId}"] input`).first()
}

async function openDialog(page) {
  await page.getByRole('button', { name: 'Open escape dialog', exact: true }).click()
  await expect(page.getByTestId('release-escape-menu-trigger')).toBeVisible()
}

test('Escape first dismisses a visible notification, then closes the dialog', async ({ page }) => {
  await openPage(page)
  await page.getByRole('button', { name: 'Notify sticky', exact: true }).click()
  await expect(page.locator('[data-slot="notification"]')).toHaveCount(1)
  await openDialog(page)
  await page.getByTestId('release-escape-menu-trigger').focus()

  await page.keyboard.press('Escape')
  await expect(page.locator('[data-slot="notification"]')).toHaveCount(0)
  // The same press must not also close the dialog
  await expect(page.getByTestId('release-escape-menu-trigger')).toBeVisible()
  expect((await state(page)).dialog).toBe(true)

  await page.keyboard.press('Escape')
  await expect(page.getByTestId('release-escape-menu-trigger')).toHaveCount(0)
  expect((await state(page)).dialog).toBe(false)
})

test('Escape in an emit-on-blur input discards the draft although the plugin blurs it', async ({ page }) => {
  await openPage(page)
  const input = inputOf(page, 'release-escape-page-input')
  await input.click()
  await input.fill('Discarded draft')

  await page.keyboard.press('Escape')
  await expect(input).toHaveValue('Page committed')
  // A second Escape blurs the unchanged input; the draft must not come back as a commit
  await page.keyboard.press('Escape')
  await input.evaluate(element => element.blur())
  await expect(input).toHaveValue('Page committed')
  expect((await state(page)).pageText).toBe('Page committed')

  // A blur still commits a draft
  await input.click()
  await input.fill('Kept draft')
  await page.getByTestId('release-escape-state').click()
  await expect.poll(async () => (await state(page)).pageText).toBe('Kept draft')
})

test('Escape in a cell input discards the draft', async ({ page }) => {
  await openPage(page)
  const input = inputOf(page, 'release-escape-cell-input')
  await input.click()
  await input.press('ControlOrMeta+a')
  await input.pressSequentially('99')
  // The draft exists before Escape, so a revert is what restores 10
  await expect(input).toHaveValue('99')

  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await state(page)).cellNumber).toBe(10)
  await expect(input).toHaveValue('10')

  // A blur still commits a draft
  await input.click()
  await input.press('ControlOrMeta+a')
  await input.pressSequentially('42')
  await page.getByTestId('release-escape-state').click()
  await expect.poll(async () => (await state(page)).cellNumber).toBe(42)
})

test('Escape in a dialog input discards its draft and keeps the dialog open', async ({ page }) => {
  await openPage(page)
  await openDialog(page)
  const input = inputOf(page, 'release-escape-dialog-input')
  await input.click()
  await input.fill('Dialog draft value')

  await page.keyboard.press('Escape')
  await expect(input).toHaveValue('Committed')
  expect(await state(page)).toMatchObject({ dialog: true, dialogText: 'Committed' })

  // The unchanged input lets the next Escape through to the dialog
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('release-escape-menu-trigger')).toHaveCount(0)
  expect(await state(page)).toMatchObject({ dialog: false, dialogText: 'Committed' })
})

test('Escape in a dialog cell input discards its draft, then reaches the dialog', async ({ page }) => {
  await openPage(page)
  await openDialog(page)
  const input = inputOf(page, 'release-escape-dialog-cell-input')
  await input.click()
  await input.press('ControlOrMeta+a')
  await input.pressSequentially('25')
  await expect(input).toHaveValue('25')

  // The cell keeps the Escape that discards its draft
  await page.keyboard.press('Escape')
  await expect(input).toHaveValue('12')
  expect(await state(page)).toMatchObject({ dialog: true, dialogNumber: 12 })

  // The unchanged cell lets the next Escape bubble up and close the dialog
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('release-escape-menu-trigger')).toHaveCount(0)
  expect(await state(page)).toMatchObject({ dialog: false, dialogNumber: 12 })
})

test('the escape page renders closed overlays on the server', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/release-cross-cutting-escape')
    await expect(page.getByRole('button', { name: 'Open escape dialog', exact: true })).toBeVisible()
    await expect(inputOf(page, 'release-escape-page-input')).toHaveValue('Page committed')
    await expect(page.locator('.dialog__wrapper, .menu, [data-slot="notification"]')).toHaveCount(0)
  } finally {
    await context.close()
  }
})
