import { Buffer } from 'node:buffer'
import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

for (const multi of [false, true]) {
  test(`FileInput scoped chooser, removal and drop survive slot changes (multi=${multi})`, async ({ page }) => {
    await page.goto(`/cs-CZ/vapor-file-input${multi ? '?multi=true' : ''}`)
    await expect(page.getByTestId('file-input-example')).toHaveAttribute('data-ready', 'true')
    const field = page.getByTestId('file-input-field')
    await expect(field.locator('.file-input__inner')).toBeVisible()
    await expect(field.locator('.file-input__empty')).toHaveCount(multi ? 0 : 1)
    await page.getByRole('button', { name: 'Toggle slots', exact: true }).click()
    await expect(field.locator('.file-input__inner')).toHaveCount(0)
    await expect(page.getByTestId('file-input-empty-custom')).toBeVisible()
    const firstChooser = page.waitForEvent('filechooser')
    await page.getByTestId('file-input-empty-custom').click()
    const chooser = await firstChooser
    expect(chooser.isMultiple()).toBe(multi)
    expect(await chooser.element().getAttribute('accept')).toBe('text/plain')
    await chooser.setFiles({ name: 'first.txt', mimeType: 'text/plain', buffer: Buffer.from('first') })
    await expect(page.getByTestId('file-input-names')).toHaveText('first.txt')
    await expect(page.getByTestId('file-input-empty-custom')).toHaveCount(0)
    const nextChooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Choose files', exact: true }).click()
    await (await nextChooser).setFiles({ name: 'second.txt', mimeType: 'text/plain', buffer: Buffer.from('second') })
    await expect(page.getByTestId('file-input-names')).toHaveText(multi ? 'first.txt,second.txt' : 'second.txt')
    await page.getByRole('button', { name: 'Remove second.txt', exact: true }).click()
    if (multi) {
      await page.getByRole('button', { name: 'Remove first.txt', exact: true }).click()
    }
    await expect(page.getByTestId('file-input-names')).toHaveText('empty')
    await page.getByRole('button', { name: 'Toggle slots', exact: true }).click()
    await expect(field.locator('.file-input__inner')).toBeVisible()
    await expect(field.locator('.file-input__empty')).toHaveCount(multi ? 0 : 1)
    await page.getByRole('button', { name: 'Toggle slots', exact: true }).click()
    const transfer = await page.evaluateHandle(() => {
      const data = new DataTransfer()
      data.items.add(new File(['drop'], 'dropped.txt', { type: 'text/plain' }))

      return data
    })
    await field.dispatchEvent('dragenter', { dataTransfer: transfer })
    await expect(page.getByTestId('file-input-custom')).toHaveAttribute('data-dragging', 'true')
    await field.dispatchEvent('drop', { dataTransfer: transfer })
    await expect(page.getByTestId('file-input-custom')).toHaveAttribute('data-dragging', 'false')
    await expect(page.getByTestId('file-input-names')).toHaveText('dropped.txt')
    await page.getByRole('button', { name: 'Toggle slots', exact: true }).click()
    await expect(field.locator('.file-input__inner')).toBeVisible()
    await expect(field.locator('.file-preview__filename')).toHaveText('dropped.txt')
    await page.getByRole('button', { name: 'Toggle input owner', exact: true }).click()
    await expect(field).toHaveCount(0)
    await page.getByRole('button', { name: 'Toggle input owner', exact: true }).click()
    await expect(field.locator('.file-preview__filename')).toHaveText('dropped.txt')
    await field.dispatchEvent('dragenter', { dataTransfer: transfer })
    await field.dispatchEvent('drop', { dataTransfer: transfer })
    await expect(page.getByTestId('file-input-names')).toHaveText(multi ? 'dropped.txt,dropped.txt' : 'dropped.txt')
    await expect(page.getByTestId('file-input-events')).toHaveText(multi ? '4/2' : '4/1')
    await transfer.dispose()
  })
}

test('FileInput resets its chooser so the same file can be chosen again, and ignores drops outside the zone', async ({ page }) => {
  await page.goto('/cs-CZ/vapor-file-input')
  await expect(page.getByTestId('file-input-example')).toHaveAttribute('data-ready', 'true')
  await page.getByRole('button', { name: 'Toggle slots', exact: true }).click()
  const file = { name: 'same.txt', mimeType: 'text/plain', buffer: Buffer.from('same') }

  const firstChooser = page.waitForEvent('filechooser')
  await page.getByTestId('file-input-empty-custom').click()
  const first = await firstChooser
  await first.setFiles(file)
  await expect(page.getByTestId('file-input-events')).toHaveText('1/0')
  // The dialog input is emptied after each choice, so choosing the same file changes it again
  expect(await first.element().evaluate(element => element.value)).toBe('')

  const nextChooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose files', exact: true }).click()
  await (await nextChooser).setFiles(file)
  await expect(page.getByTestId('file-input-events')).toHaveText('2/0')
  await expect(page.getByTestId('file-input-names')).toHaveText('same.txt')

  // A drop next to the field does not reach its drop zone
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer()
    data.items.add(new File(['outside'], 'outside.txt', { type: 'text/plain' }))

    return data
  })
  await page.getByTestId('file-input-names').dispatchEvent('drop', { dataTransfer: transfer })
  await page.getByTestId('file-input-example').dispatchEvent('drop', { dataTransfer: transfer })
  await expect(page.getByTestId('file-input-names')).toHaveText('same.txt')
  await expect(page.getByTestId('file-input-events')).toHaveText('2/0')
  await transfer.dispose()
})

test('FileInput renders default empty content and both localized links in SSR', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-file-input')
    const field = page.getByTestId('file-input-field')
    await expect(field.locator('.file-input__inner')).toBeVisible()
    await expect(field.locator('.file-input__empty')).toBeVisible()
    await expect(page.getByRole('link', { name: 'FileInput · sloty a soubory', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-file-input')
    await expect(page.getByRole('link', { name: 'FileInput · více souborů', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-file-input?multi=true')
  } finally {
    await context.close()
  }
})
