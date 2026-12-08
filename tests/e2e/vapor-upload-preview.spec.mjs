import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

test('FilePreview owns image URLs and preserves upload and download states', async ({ page }) => {
  await page.addInitScript(() => {
    window.uploadUrls = { created: [], revoked: [] }
    const create = URL.createObjectURL.bind(URL)
    const revoke = URL.revokeObjectURL.bind(URL)
    URL.createObjectURL = blob => {
      const url = create(blob)
      window.uploadUrls.created.push(url)

      return url
    }
    URL.revokeObjectURL = url => {
      window.uploadUrls.revoked.push(url)
      revoke(url)
    }
  })
  await page.goto('/cs-CZ/vapor-upload-preview')
  await expect(page.getByTestId('upload-preview-example')).toHaveAttribute('data-ready', 'true')
  const preview = page.getByTestId('upload-preview')
  const img = preview.locator('img')
  const download = preview.getByRole('button', { name: 'Download file', exact: true })
  await expect(download).toHaveCount(0)
  await expect.poll(() => img.evaluate(el => el.naturalWidth)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Toggle download', exact: true }).click()
  const downloading = page.waitForEvent('download')
  await download.click()
  expect(await (await downloading).failure()).toBeNull()
  await page.getByRole('button', { name: 'Toggle download', exact: true }).click()
  await expect(download).toHaveCount(0)
  await page.getByRole('button', { name: 'Local image', exact: true }).click()
  await expect(img).toHaveAttribute('src', /^blob:/)
  await expect.poll(() => img.evaluate(el => el.naturalWidth)).toBeGreaterThan(0)
  const first = await img.getAttribute('src')
  await page.getByRole('button', { name: 'Local image', exact: true }).click()
  await expect(img).not.toHaveAttribute('src', first)
  await expect.poll(() => page.evaluate(() => window.uploadUrls.revoked)).toContain(first)
  const second = await img.getAttribute('src')
  await page.getByRole('button', { name: 'Toggle image', exact: true }).click()
  await expect(img).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => window.uploadUrls.revoked)).toContain(second)
  await page.getByRole('button', { name: 'Toggle image', exact: true }).click()
  await expect(img).toHaveAttribute('src', /^blob:/)
  const status = preview.locator('.file-preview__download')
  // To be uploaded: only the local file size (the 114-byte fixture SVG), no action.
  await expect(status).toHaveText(/^\s*114 B\s*$/)
  await expect(status.getByRole('button')).toHaveCount(0)
  await page.getByRole('button', { name: 'Uploading', exact: true }).click()
  await expect(status).toContainText('Nahrávání souboru... (50%)')
  await expect(status.getByRole('button')).toHaveCount(0)
  await page.getByRole('button', { name: 'Failed', exact: true }).click()
  await expect(status.getByRole('button')).toHaveCount(1)
  await expect(status.getByRole('button')).toHaveText('Nahrání souboru se nezdařilo')
  await page.getByRole('button', { name: 'Uploaded', exact: true }).click()
  await expect(download).toHaveCount(0)
  await expect(status.getByRole('button')).toHaveCount(1)
  await expect(status.getByRole('button')).toHaveText('Soubor úspěšně nahrán')
  await page.getByRole('button', { name: 'Toggle download', exact: true }).click()
  await expect(download).toBeVisible()
  await preview.locator('.file-preview__header button').click()
  await expect(preview).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => window.uploadUrls.revoked.length)).toBe(3)
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
  await expect(img).toHaveAttribute('src', /^blob:/)
  await page.getByRole('button', { name: 'Toggle owner', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.uploadUrls.revoked.length)).toBe(4)
})

test('FilePreview SSR renders the remote image and respects noDownloadButton', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('/cs-CZ/vapor-upload-preview')
    const preview = page.getByTestId('upload-preview')
    await expect(preview.locator('img')).toHaveAttribute('alt', 'Remote image')
    await expect(preview.locator('.file-preview__download')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'FilePreview · upload a životnost URL', exact: true }))
      .toHaveAttribute('href', '/cs-CZ/vapor-upload-preview')
  } finally {
    await context.close()
  }
})
