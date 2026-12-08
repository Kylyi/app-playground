import { expect, test } from '@playwright/test'
import {
  allowDiagnostic,
  assertRendererDiagnostics,
  collectDiagnosticRecords,
  observeContextDiagnostics,
  observeRendererDiagnostics,
} from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

// A green suite cannot tell a clean application from a detector that stopped
// working, so this test triggers each failure class and inspects the records.
// It uses a plain context: the diagnostics it provokes must not fail the test.
test('shared diagnostics detect each failure class and honour allowances', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL })
  try {
    await observeContextDiagnostics(context, { baseURL })
    const page = await context.newPage()
    const problems = observeRendererDiagnostics(page)
    await page.goto('/cs-CZ/vapor-button')
    await expect(page.locator('.playground-page-title')).toBeVisible()
    await expect.poll(() => page.evaluate(() => {
      return document.getElementById('__nuxt')?.__vue_app__?.$nuxt?.isHydrating
    })).toBe(false)

    allowDiagnostic(/\[probe\] allowed/, 'the detector self-test emits it on purpose')
    await page.evaluate(() => {
      console.info('[probe] info is not a diagnostic')
      console.debug('[Vue warn]: probe at debug level')
      console.warn('[probe] warning with', document.querySelector('.playground-page-title'))
      console.warn('[probe] allowed warning')
      console.assert(false, '[probe] failed assertion')
      window.dispatchEvent(new ErrorEvent('error', { message: '[probe] error without an Error object' }))
      setTimeout(() => {
        throw new Error('[probe] uncaught error')
      })
    })
    const missing = new URL('/_nuxt/__renderer-diagnostics-probe.json', baseURL).href
    const allowedMissing = new URL('/_nuxt/__renderer-diagnostics-allowed.json', baseURL).href
    // One URL pattern covers the response and Chromium's matching console error.
    allowDiagnostic(/__renderer-diagnostics-allowed\.json$/, 'the detector self-test requests it on purpose')
    const cancelled = page.waitForEvent('requestfailed')
    await page.evaluate(async urls => {
      await Promise.all(urls.map(url => fetch(url)))
      const controller = new AbortController()
      fetch('/api/playground/markdown?id=0&slow=true', { signal: controller.signal }).catch(() => {})
      setTimeout(() => controller.abort(), 100)
    }, [missing, allowedMissing])
    await cancelled

    const popupEvent = page.waitForEvent('popup')
    await page.evaluate(() => window.open('/cs-CZ/vapor-button', '_blank'))
    const popup = await popupEvent
    await expect(popup.locator('.playground-page-title')).toBeVisible()
    await popup.evaluate(() => console.warn('[probe] popup warning'))

    await expect.poll(() => problems).toEqual(expect.arrayContaining([
      '[Vue warn]: probe at debug level',
      expect.stringMatching(/^\[probe\] warning with /),
      expect.stringMatching(/\[probe\] failed assertion/),
      '[window error] [probe] error without an Error object',
      '[probe] uncaught error',
      `404 GET ${missing}`,
    ]))
    expect(problems.join('\n')).not.toMatch(/\[probe\] (?:info|allowed)|ERR_ABORTED|NS_BINDING_ABORTED|cancelled/)
    await expect.poll(() => observeRendererDiagnostics(popup)).toContain('[probe] popup warning')

    const records = await collectDiagnosticRecords(page)
    expect(records.find(record => record.text.startsWith('[probe] warning with')).formatted)
      .toMatch(/^\[probe\] warning with <h1 class="playground-page-title"/)
    expect(records.find(record => record.text === '[probe] allowed warning').allowed)
      .toBe('the detector self-test emits it on purpose')
    expect(records.find(record => record.kind === 'requestfailed')?.allowed).toMatch(/cancelled the request itself/)
    // The response and, in Chromium, its console error; both must be allowed.
    const allowedRecords = records.filter(record => record.url === allowedMissing)
    expect(allowedRecords.map(record => record.kind)).toContain('response')
    expect(allowedRecords.every(record => record.allowed === 'the detector self-test requests it on purpose')).toBe(true)
  } finally {
    await context.close()
  }
})

// The shared afterEach must reject a stringified missing value as a name. If
// the check stops working, this test passes and Playwright reports that.
test('an aria-label that reads "undefined" fails the test', async ({ page }) => {
  test.fail(true, 'the shared afterEach rejects aria-label="undefined"')
  await page.goto('/cs-CZ/vapor-button')
  await expect.poll(() => page.evaluate(() => {
    return document.getElementById('__nuxt')?.__vue_app__?.$nuxt?.isHydrating
  })).toBe(false)
  await page.evaluate(() => {
    const button = document.createElement('button')
    button.setAttribute('aria-label', 'undefined')
    document.body.append(button)
  })
})
