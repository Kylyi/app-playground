import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-field-shell'

async function open(page, query = '') {
  await page.goto(`${PAGE}${query}`)
  await expect(page.getByTestId('field-shell-section-example')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('field-shell-required-example')).toHaveAttribute('data-ready', 'true')
}

async function expectLoading(page, loading) {
  const customLoading = page.getByTestId('field-shell-custom-loading')
  const customSection = page.getByTestId('field-shell-custom-loading-section')
  const fallbackSkeleton = page.getByTestId('field-shell-fallback-loading-section').locator('[data-slot="skeleton"]')

  await expect(page.getByTestId('field-shell-loading-state')).toHaveText(String(loading))
  // The custom #loading content replaces the Skeleton and exists only while loading
  await expect(customSection.locator('[data-slot="skeleton"]')).toHaveCount(0)
  await expect(customSection).toContainText('Custom loading content')
  await expect(customLoading).toHaveCount(loading ? 1 : 0)
  await expect(fallbackSkeleton).toHaveCount(loading ? 1 : 0)
  if (loading) {
    await expect(customLoading).toHaveText('Custom loading')
  }
}

async function expectBlankTitles(page) {
  const zero = page.getByTestId('field-shell-zero-section')
  await expect(zero.locator(':scope > [data-slot="heading"]')).toHaveText('0')
  await expect(zero.locator(':scope > p[data-slot="subtitle"]')).toHaveText('0')

  for (const testId of ['field-shell-false-section', 'field-shell-empty-section', 'field-shell-null-section']) {
    const section = page.getByTestId(testId)
    await expect(section.locator(':scope > [data-slot="content"]')).toBeVisible()
    await expect(section.locator(':scope > [data-slot="heading"]')).toHaveCount(0)
    await expect(section.locator(':scope > [data-slot="subtitle"]')).toHaveCount(0)
  }
}

async function expectNoBold(page) {
  const bold = page.getByTestId('field-shell-bold-block').locator('[data-slot="value"]')
  const plain = page.getByTestId('field-shell-no-bold-block').locator('[data-slot="value"]')
  await expect(bold).toContainText('Bold value')
  await expect(bold).toHaveClass(/(?:^|\s)font-semibold(?:\s|$)/)
  await expect(plain).toContainText('Plain value')
  await expect(plain).not.toHaveClass(/(?:^|\s)font-semibold(?:\s|$)/)
}

const REQUIRED_FIELDS = {
  'field-shell-required-name': true,
  'field-shell-required-street': true,
  'field-shell-required-zip': false,
  'field-shell-required-tag-label': true,
  'field-shell-required-tag-note': false,
}

async function expectRequiredMarkers(page) {
  for (const [testId, required] of Object.entries(REQUIRED_FIELDS)) {
    const label = page.getByTestId(testId).locator('label.label')
    await expect(label, testId).toHaveCount(1)
    if (required) {
      await expect(label, testId).toHaveAttribute('data-required')
    } else {
      await expect(label, testId).not.toHaveAttribute('data-required')
    }
  }
}

/** Not editable: the readonly MiniCard shows and the v-show editor is display:none; editable: the reverse */
async function expectEditable(page, editable, value = 'Editor value') {
  const block = page.getByTestId('field-shell-editable-block')
  const readonly = block.locator('.input-block__readonly')
  const editor = block.locator('.input-block')
  await expect(editor).toHaveCount(1)
  if (editable) {
    await expect(readonly).toHaveCount(0)
    await expect(editor).toBeVisible()
    await expect(page.getByTestId('field-shell-block-editor')).toBeVisible()
  } else {
    await expect(readonly).toBeVisible()
    await expect(readonly).toContainText(value)
    await expect(editor).toHaveCSS('display', 'none')
    await expect(page.getByTestId('field-shell-block-editor')).toBeHidden()
  }
}

async function expectItemTag(page) {
  const item = page.getByTestId('field-shell-item-button')
  await expect(item).toHaveCount(1)
  expect(await item.evaluate(element => element.tagName)).toBe('BUTTON')
  await expect(item).toHaveText('Item as button')
  await expect(page.getByRole('button', { name: 'Item as button', exact: true })).toHaveCount(1)
}

test('a custom Section #loading slot follows the loading prop like the default Skeleton, and the hydrated shell keeps its titles, noBold and required markers', async ({ page }) => {
  await open(page)
  await expectLoading(page, false)

  const toggle = page.getByTestId('field-shell-toggle-loading')
  await toggle.click()
  await expectLoading(page, true)
  await toggle.click()
  await expectLoading(page, false)

  // The same hydrated page: Section titles, InputBlock noBold and the ArkType
  // required markers
  await expectBlankTitles(page)
  await expectNoBold(page)
  await expectRequiredMarkers(page)
})

test('a Section that starts loading hydrates its custom #loading slot and clears it', async ({ page }) => {
  await open(page, '?loading=1')
  await expectLoading(page, true)

  await page.getByTestId('field-shell-toggle-loading').click()
  await expectLoading(page, false)
  await page.getByTestId('field-shell-toggle-loading').click()
  await expectLoading(page, true)
})

test('InputBlock hides its editor while not editable and drops the readonly card while editable', async ({ page }) => {
  await open(page)
  await expectEditable(page, false)

  const toggle = page.getByTestId('field-shell-toggle-editable')
  await toggle.click()
  await expectEditable(page, true)
  await page.getByTestId('field-shell-block-editor').fill('Edited value')
  await toggle.click()
  await expectEditable(page, false, 'Edited value')
})

test('Item renders the element its tag names and keeps its click listener', async ({ page }) => {
  await open(page)
  await expectItemTag(page)
  await page.getByTestId('field-shell-item-button').click()
  await page.getByTestId('field-shell-item-button').press('Enter')
  await expect(page.getByTestId('field-shell-item-clicks')).toHaveText('2')
})

test('the field shell fixes render in server HTML without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(PAGE)
    await expectLoading(page, false)
    await expectBlankTitles(page)
    await expectNoBold(page)
    await expectRequiredMarkers(page)
    await expectEditable(page, false)
    await expectItemTag(page)

    await page.goto(`${PAGE}?loading=1&editable=1`)
    await expectLoading(page, true)
    await expectEditable(page, true)
  } finally {
    await context.close()
  }
})
