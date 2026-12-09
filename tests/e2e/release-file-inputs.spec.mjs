import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const fixture = page => page.getByTestId('release-file-preview-fixture')
const explicit = page => page.getByTestId('release-preview-explicit')
const generated = page => page.getByTestId('release-preview-generated')

test('FilePreview2 noDownloadButton hides the download link in server HTML', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()

    // Control: without the opt-out the explicit link is part of the server HTML.
    await page.goto('/cs-CZ/release-file-inputs')
    await expect(explicit(page).locator('.file-preview__meta a'))
      .toHaveAttribute('href', '/link-test.txt')
    await expect(explicit(page).locator('.file-preview__meta [data-slot="separator"]')).toHaveCount(1)

    await page.goto('/cs-CZ/release-file-inputs?mode=opt-out')
    await expect(explicit(page).locator('.file-preview__filename')).toHaveText('Explicit link.txt')
    await expect(fixture(page).locator('.file-preview__meta a')).toHaveCount(0)
    await expect(fixture(page).locator('.file-preview__meta [data-slot="separator"]')).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('FilePreview2 noDownloadButton toggles the download link after hydration', async ({ page }) => {
  await page.goto('/cs-CZ/release-file-inputs?mode=opt-out')
  await expect(fixture(page)).toHaveAttribute('data-ready', 'true')
  const toggle = page.getByTestId('release-no-download-toggle')
  await expect(toggle).toBeChecked()
  await expect(fixture(page).locator('.file-preview__meta a')).toHaveCount(0)
  await expect(fixture(page).locator('.file-preview__meta [data-slot="separator"]')).toHaveCount(0)

  await toggle.uncheck()
  await expect(explicit(page).locator('.file-preview__meta a')).toHaveAttribute('href', '/link-test.txt')
  await expect(generated(page).locator('.file-preview__meta a'))
    .toHaveAttribute('href', '/api/files/docs/generated.txt')
  await expect(fixture(page).locator('.file-preview__meta [data-slot="separator"]')).toHaveCount(2)

  await toggle.check()
  await expect(fixture(page).locator('.file-preview__meta a')).toHaveCount(0)
  await expect(fixture(page).locator('.file-preview__meta [data-slot="separator"]')).toHaveCount(0)
})

/** Returns `[label, iconClass, hasIconImage]` for each icon element. */
function readIcons(icons, labelAttribute) {
  return icons.evaluateAll((elements, attribute) => elements.map(element => {
    const style = getComputedStyle(element)
    const image = [style.maskImage, style.webkitMaskImage, style.backgroundImage].join(' ')

    return [
      element.closest(`[${attribute}]`)?.getAttribute(attribute),
      element.className,
      /url\(/.test(image),
    ]
  }), labelAttribute)
}

/** Returns the icons whose element has no generated icon image yet. */
async function readUnrenderedIcons(icons, labelAttribute) {
  return (await readIcons(icons, labelAttribute)).filter(([, , rendered]) => !rendered)
}

test('every mapped file type and extension icon renders generated icon CSS', async ({ page }) => {
  await page.goto('/cs-CZ/release-file-inputs')
  await expect(fixture(page)).toHaveAttribute('data-ready', 'true')

  const byType = page.getByTestId('release-file-icons-by-type').locator('.file-preview__image > div')
  await expect(byType).toHaveCount(11)
  // Icon CSS can arrive after hydration on a cold development route.
  await expect.poll(() => readUnrenderedIcons(byType, 'data-file-type')).toEqual([])
  const typeIcons = await readIcons(byType, 'data-file-type')
  expect(typeIcons.find(([type]) => type === 'text/plain')?.[1]).toContain('i-hugeicons:txt-01')
  expectMappedIcons(typeIcons, 'i-solar:file-linear')

  const byExtension = page.getByTestId('release-file-icons-by-extension').locator('.file-preview--image > div')
  await expect(byExtension).toHaveCount(11)
  await expect.poll(() => readUnrenderedIcons(byExtension, 'data-file-name')).toEqual([])
  const extensionIcons = await readIcons(byExtension, 'data-file-name')
  expect(extensionIcons.find(([name]) => name === 'Notes.txt')?.[1]).toContain('i-hugeicons:txt-01')
  expectMappedIcons(extensionIcons, 'i-bi:file-image')
})

/**
 * Every fixture file maps to its own icon. A lookup that falls back to the
 * generic icon still renders CSS, so the fallback and repeated icons fail here.
 */
function expectMappedIcons(icons, fallbackIcon) {
  const iconClasses = icons.map(([, className]) => className.split(/\s+/).find(name => name.startsWith('i-')))
  expect(iconClasses.filter(name => !name || name === fallbackIcon)).toEqual([])
  expect(new Set(iconClasses).size).toBe(icons.length)
}
