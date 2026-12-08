import { Buffer } from 'node:buffer'
import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-file-inputs-field'

const fixture = page => page.getByTestId('release-file-input-fixture')
const field = page => page.getByTestId('release-file-input-field')
const names = page => page.getByTestId('release-file-input-names')
const events = page => page.getByTestId('release-file-input-events')
const removed = page => page.getByTestId('release-file-input-removed')
const inner = page => field(page).locator('.file-input__inner')
const previews = page => field(page).locator('.file-preview')
const filenames = page => field(page).locator('.file-preview__filename')
const removeButtons = page => field(page).locator('.file-preview__header button')
const addButton = page => field(page).locator('.file-add')

function textFile(name) {
  return { name, mimeType: 'text/plain', buffer: Buffer.from(name) }
}

async function open(page, query = '') {
  await page.goto(`${PAGE}${query}`)
  await expect(fixture(page)).toHaveAttribute('data-ready', 'true')
}

/**
 * Clicks the inner area itself, away from the first grid cell, so the click
 * does not land on a preview (previews stop click propagation).
 */
async function clickInnerArea(page) {
  const bounds = await inner(page).boundingBox()
  await inner(page).click({ position: { x: bounds.width - 8, y: bounds.height - 8 } })
}

async function chooseThroughInner(page, files) {
  const chooserPromise = page.waitForEvent('filechooser')
  await clickInnerArea(page)
  const chooser = await chooserPromise
  expect(chooser.isMultiple()).toBe(false)
  await chooser.setFiles(files)
}

async function chooseThroughAdd(page, files) {
  const chooserPromise = page.waitForEvent('filechooser')
  await addButton(page).click()
  const chooser = await chooserPromise
  expect(chooser.isMultiple()).toBe(true)
  await chooser.setFiles(files)
}

async function createTransfer(page, name) {
  return page.evaluateHandle(fileName => {
    const data = new DataTransfer()
    data.items.add(new File([fileName], fileName, { type: 'text/plain' }))

    return data
  }, name)
}

// ---------------------------------------------------------------------------
// Default UI
// ---------------------------------------------------------------------------

test('FileInput single mode: clicking the default inner area chooses and replaces the file', async ({ page }) => {
  await open(page)
  await expect(field(page).locator('.file-input__empty')).toHaveCount(1)
  await expect(previews(page)).toHaveCount(0)

  await chooseThroughInner(page, textFile('a.txt'))
  await expect(names(page)).toHaveText('a.txt')
  await expect(filenames(page)).toHaveText(['a.txt'])
  await expect(field(page).locator('.file-input__empty')).toHaveCount(0)

  await chooseThroughInner(page, textFile('b.txt'))
  await expect(names(page)).toHaveText('b.txt')
  await expect(filenames(page)).toHaveText(['b.txt'])
  await expect(events(page)).toHaveText(/^2\/\d+$/)
})

test('FileInput multi mode: the default add button appends one preview per chosen file', async ({ page }) => {
  await open(page, '?multi=true')
  await expect(field(page).locator('.file-input__empty')).toHaveCount(0)
  await expect(addButton(page)).toBeVisible()

  await chooseThroughAdd(page, [textFile('a.txt'), textFile('b.txt')])
  await expect(names(page)).toHaveText('a.txt,b.txt')
  await expect(filenames(page)).toHaveText(['a.txt', 'b.txt'])

  await chooseThroughAdd(page, textFile('c.txt'))
  await expect(names(page)).toHaveText('a.txt,b.txt,c.txt')
  await expect(filenames(page)).toHaveText(['a.txt', 'b.txt', 'c.txt'])
  await expect(inner(page).locator(':scope > :last-child')).toHaveClass(/\bfile-add\b/)
  await expect(events(page)).toHaveText('3/0')
})

test('FileInput default close button removes exactly that file and emits filesRemoved', async ({ page }) => {
  await open(page, '?multi=true')
  await chooseThroughAdd(page, [textFile('a.txt'), textFile('b.txt'), textFile('c.txt')])
  await expect(filenames(page)).toHaveText(['a.txt', 'b.txt', 'c.txt'])
  await expect(removeButtons(page)).toHaveCount(3)
  await expect(removeButtons(page).first()).toHaveAccessibleName('Odebrat soubor')

  await previews(page).nth(1).locator('.file-preview__header button').click()
  await expect(names(page)).toHaveText('a.txt,c.txt')
  // Index-keyed previews must not keep showing the removed file's name.
  await expect(filenames(page)).toHaveText(['a.txt', 'c.txt'])
  await expect(events(page)).toHaveText('3/1')
  await expect(removed(page)).toHaveText('b.txt')

  await previews(page).nth(0).locator('.file-preview__header button').click()
  await expect(filenames(page)).toHaveText(['c.txt'])
  await expect(removed(page)).toHaveText('b.txt,a.txt')
  await expect(events(page)).toHaveText('3/2')
})

// ---------------------------------------------------------------------------
// Readonly and disabled
// ---------------------------------------------------------------------------

for (const state of ['readonly', 'disabled']) {
  test(`FileInput ${state} (multi): no add or remove buttons, drop is ignored`, async ({ page }) => {
    await open(page, '?multi=true')
    const toggle = page.getByTestId(`release-file-input-${state}`)
    const transfer = await createTransfer(page, 'dropped.txt')
    try {
      await chooseThroughAdd(page, textFile('a.txt'))
      await expect(removeButtons(page)).toHaveCount(1)

      // Control: the same drop is accepted while the input is editable.
      await field(page).dispatchEvent('dragenter', { dataTransfer: transfer })
      await expect(field(page)).toHaveClass(/\bdragged-over\b/)
      await field(page).dispatchEvent('drop', { dataTransfer: transfer })
      await expect(field(page)).not.toHaveClass(/\bdragged-over\b/)
      await expect(names(page)).toHaveText('a.txt,dropped.txt')
      await expect(events(page)).toHaveText('2/0')

      await toggle.check()
      await expect(addButton(page)).toHaveCount(0)
      await expect(previews(page)).toHaveCount(2)
      await expect(removeButtons(page)).toHaveCount(0)

      await field(page).dispatchEvent('dragenter', { dataTransfer: transfer })
      await field(page).dispatchEvent('dragover', { dataTransfer: transfer })
      await expect(field(page)).not.toHaveClass(/\bdragged-over\b/)
      await field(page).dispatchEvent('drop', { dataTransfer: transfer })
      await expect(names(page)).toHaveText('a.txt,dropped.txt')
      await expect(filenames(page)).toHaveText(['a.txt', 'dropped.txt'])
      await expect(events(page)).toHaveText('2/0')

      await toggle.uncheck()
      await expect(addButton(page)).toBeVisible()
      await expect(removeButtons(page)).toHaveCount(2)
    } finally {
      await transfer.dispose()
    }
  })

  test(`FileInput ${state} (single): inner click opens no chooser and drop is ignored`, async ({ page }) => {
    const choosers = []
    page.on('filechooser', chooser => choosers.push(chooser))
    await open(page)
    const toggle = page.getByTestId(`release-file-input-${state}`)
    const transfer = await createTransfer(page, 'dropped.txt')
    try {
      await chooseThroughInner(page, textFile('a.txt'))
      await expect(names(page)).toHaveText('a.txt')
      expect(choosers).toHaveLength(1)

      await toggle.check()
      await expect(removeButtons(page)).toHaveCount(0)
      await expect(inner(page)).not.toHaveClass(/\bis-editable\b/)
      await clickInnerArea(page)

      await field(page).dispatchEvent('dragenter', { dataTransfer: transfer })
      await expect(field(page)).not.toHaveClass(/\bdragged-over\b/)
      await field(page).dispatchEvent('drop', { dataTransfer: transfer })
      await expect(names(page)).toHaveText('a.txt')
      await expect(events(page)).toHaveText('1/0')

      // Re-enabled, the next click opens the second chooser. A chooser opened
      // by the click above would make this the third.
      await toggle.uncheck()
      await expect(removeButtons(page)).toHaveCount(1)
      await chooseThroughInner(page, textFile('b.txt'))
      await expect(names(page)).toHaveText('b.txt')
      expect(choosers).toHaveLength(2)

      // Control: the same drop replaces the file once the input is editable,
      // so the ignored drop above was rejected, not just missed.
      await field(page).dispatchEvent('dragenter', { dataTransfer: transfer })
      await expect(field(page)).toHaveClass(/\bdragged-over\b/)
      await field(page).dispatchEvent('drop', { dataTransfer: transfer })
      await expect(names(page)).toHaveText('dropped.txt')
      await expect(filenames(page)).toHaveText(['dropped.txt'])
      await expect(events(page)).toHaveText(/^3\/\d+$/)
    } finally {
      await transfer.dispose()
    }
  })
}

test('FileInput single mode keeps at most one file when several are dropped', async ({ page }) => {
  await open(page)
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer()
    data.items.add(new File(['one'], 'one.txt', { type: 'text/plain' }))
    data.items.add(new File(['two'], 'two.txt', { type: 'text/plain' }))

    return data
  })
  try {
    await field(page).dispatchEvent('dragenter', { dataTransfer: transfer })
    await field(page).dispatchEvent('dragover', { dataTransfer: transfer })
    await field(page).dispatchEvent('drop', { dataTransfer: transfer })
    await expect(previews(page)).toHaveCount(1)
    await expect(names(page)).not.toContainText(',')
  } finally {
    await transfer.dispose()
  }
})

// ---------------------------------------------------------------------------
// Existing attachments: SSR and hydration
// ---------------------------------------------------------------------------

test('FileInput renders existing attachments in server HTML without JavaScript', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(`${PAGE}?mode=provided&multi=true`)
    await expect(filenames(page)).toHaveText(['Preview image.svg', 'Notes.txt'])
    await expect(field(page).locator('.file-input__empty')).toHaveCount(0)
    await expect(inner(page).locator(':scope > :last-child')).toHaveClass(/\bfile-add\b/)
    await expect(field(page).getByRole('img', { name: 'Preview image.svg', exact: true }))
      .toHaveAttribute('src', /\/api\/files\/+testing\/preview\.svg$/)
    await expect(previews(page).nth(1).locator('img')).toHaveCount(0)
    await expect(field(page).getByRole('button', { name: 'Stáhnout soubor', exact: true })).toHaveCount(2)
    await expect(removeButtons(page)).toHaveCount(2)
    await expect(names(page)).toHaveText('Preview image.svg,Notes.txt')
  } finally {
    await context.close()
  }
})

test('FileInput with existing attachments hydrates and stays interactive', async ({ page }) => {
  await open(page, '?mode=provided&multi=true')
  await expect(filenames(page)).toHaveText(['Preview image.svg', 'Notes.txt'])
  const image = field(page).getByRole('img', { name: 'Preview image.svg', exact: true })
  await expect(image).toBeVisible()
  await expect.poll(() => image.evaluate(element => element.naturalWidth)).toBeGreaterThan(0)
  await expect(field(page).getByRole('button', { name: 'Stáhnout soubor', exact: true })).toHaveCount(2)

  await previews(page).nth(1).locator('.file-preview__header button').click()
  await expect(filenames(page)).toHaveText(['Preview image.svg'])
  await expect(names(page)).toHaveText('Preview image.svg')
  await expect(removed(page)).toHaveText('Notes.txt')
  await expect(events(page)).toHaveText('0/1')

  await chooseThroughAdd(page, [textFile('c.txt'), textFile('d.txt')])
  await expect(filenames(page)).toHaveText(['Preview image.svg', 'c.txt', 'd.txt'])
  await expect(names(page)).toHaveText('Preview image.svg,c.txt,d.txt')
  await expect(events(page)).toHaveText('2/1')
})
