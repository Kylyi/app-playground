import process from 'node:process'
import { setTimeout as delay } from 'node:timers/promises'
import { expect, test } from '@playwright/test'
import { captureState } from '../visual/capture-state.mjs'

// ---------------------------------------------------------------------------
// Policy
// ---------------------------------------------------------------------------

/**
 * Every console error, warning or failed assertion, every page error or crash,
 * every failed same-origin response or request, an unfinished hydration and
 * an aria-label that reads "undefined" or "null" at the end of the test fails
 * the test. These entries are the only shared exceptions. Each one names
 * a precise message and why it is not an application defect. A spec allows
 * its own intentional diagnostics with `allowDiagnostic()`.
 */
const ALLOWED_DIAGNOSTICS = [
  {
    reason: 'WebKit\'s inspector injects its bootstrap script into sandboxed preview iframes. This is harness '
      + 'output; the application never runs this script. Chromium reports the same text from about:blank or '
      + 'the Nuxt dev error overlay only when that overlay shows a real compile error, so that is not allowed.',
    match: {
      kind: 'console',
      url: /^web-inspector:\/\/bootstrap\.js$/,
      text: /^Blocked script execution in 'about:blank' because the document's frame is sandboxed and the 'allow-scripts' permission is not set\.$/,
    },
  },
  {
    reason: 'The browser cancelled the request itself: a navigation, a closed page, a download or an '
      + 'AbortController. A server failure still fails as a status code or another network error.',
    // Chromium, Firefox and WebKit spellings, the same ones Playwright treats as cancellation.
    match: { kind: 'requestfailed', failure: /^(?:net::ERR_ABORTED|NS_BINDING_ABORTED)$|cancelled/ },
  },
]

/** Console levels that fail regardless of their text. */
const FAILING_CONSOLE_TYPES = new Set(['error', 'warning', 'assert'])

/**
 * Framework and renderer diagnostics fail at every console level. Prefixes are
 * anchored (after optional printf tokens) so file names or URLs that contain
 * these words do not match; Vue's info-level experimental Suspense notice does
 * not match either.
 */
const FRAMEWORK_MESSAGE = /^(?:%\w\s*)*\[(?:Vue warn|Vapor warn|Vue Router warn|intlify|nuxt|NUXT_\w+|VUE_\w+)\]/i
const RENDERER_MESSAGE = /Hydration [^\n]*(?:mismatch|completed|failed|aborted)|no active component|no.*Suspense.*boundary|outside of the render function/i

/** Cold development routes compile after navigation; a test has usually waited for readiness long before this. */
const HYDRATION_TIMEOUT = 15000
/** Caps the post-hydration frame wait: a paused page clock stops animation frames. */
const SETTLE_TIMEOUT = 250
const ATTACHMENT_NAME = 'renderer-diagnostics'

// ---------------------------------------------------------------------------
// Observation
// ---------------------------------------------------------------------------

/** @type {WeakMap<import('@playwright/test').Page, Observer>} */
const observers = new WeakMap()
/** Observed pages per browser context. */
const contextPages = new WeakMap()
/** Every observer created while a test runs, for its JSON attachment. */
const observersByTest = new WeakMap()
/** Diagnostics a test allowed with `allowDiagnostic()`. */
const allowancesByTest = new WeakMap()
/** Observed secondary contexts a test has not closed yet. */
const openContextsByTest = new WeakMap()

/**
 * @typedef {object} Observer
 * @property {import('@playwright/test').Page} page The observed page.
 * @property {string[]} problems Raw text of every diagnostic that is not allowed.
 * @property {object[]} records Every diagnostic, allowed or not, with readable details.
 * @property {Set<Promise<void>>} pending Argument formatting still in progress.
 * @property {string | undefined} origin The application origin, when known.
 */

/**
 * Observes one page and returns the raw text of each diagnostic that is not
 * allowed. The array is filled synchronously while the page runs, so callers
 * may assert, slice or reset it; it works without the Playwright test runner.
 * Observing a page twice returns the same array.
 */
export function observeRendererDiagnostics(page, options = {}) {
  const existing = observers.get(page)
  if (existing) {
    return existing.problems
  }

  /** @type {Observer} */
  const observer = { page, problems: [], records: [], pending: new Set(), origin: originOf(options.baseURL) }
  observers.set(page, observer)
  const testInfo = currentTestInfo()
  if (testInfo) {
    observersByTest.set(testInfo, [...(observersByTest.get(testInfo) ?? []), observer])
  }

  page.on('pageerror', error => addRecord(observer, { kind: 'pageerror', text: error.message, stack: error.stack }))
  page.on('crash', () => addRecord(observer, { kind: 'crash', text: 'The page crashed.' }))
  page.on('console', message => observeConsoleMessage(observer, message))
  page.on('response', response => {
    const status = response.status()
    if (status >= 400 && isApplicationRequest(observer, response.request())) {
      const url = response.url()
      const method = response.request().method()
      addRecord(observer, { kind: 'response', text: `${status} ${method} ${url}`, status, method, url })
    }
  })
  page.on('requestfailed', request => {
    if (isApplicationRequest(observer, request)) {
      const failure = request.failure()?.errorText ?? 'unknown error'
      // With JavaScript disabled, Chromium still sees the production build's
      // <link rel="modulepreload"> tags and cancels each one with "csp". The
      // page cannot run scripts at all, so this is the context, not the app.
      if (options.javaScriptEnabled === false && failure === 'csp' && request.resourceType() === 'script') {
        return
      }
      const url = request.url()
      addRecord(observer, { kind: 'requestfailed', text: `${failure} ${request.method()} ${url}`, failure, url })
    }
  })

  return observer.problems
}

/**
 * Allows an intentional diagnostic in the current test. Call it before the
 * action that emits the diagnostic. A string matches literally; a pattern is
 * tested against the diagnostic text. Response and request texts contain the
 * URL; the browser's "Failed to load resource" console error is also tested
 * against its resource URL, so one URL pattern covers both.
 */
export function allowDiagnostic(pattern, reason) {
  if (!reason) {
    throw new Error('allowDiagnostic() needs a reason that explains why the diagnostic is expected.')
  }
  const testInfo = test.info()
  const source = pattern instanceof RegExp ? pattern : new RegExp(String(pattern).replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'))
  // Global and sticky flags would make repeated test() calls stateful.
  const rule = { pattern: new RegExp(source.source, source.flags.replace(/[gy]/g, '')), reason }
  allowancesByTest.set(testInfo, [...(allowancesByTest.get(testInfo) ?? []), rule])
  testInfo.annotations.push({ type: 'allowed diagnostic', description: `${rule.pattern} (${reason})` })
}

/** Registers the shared diagnostics checks for every test in a spec file. */
export function assertRendererDiagnostics(test) {
  test.beforeEach(async ({ context, baseURL, javaScriptEnabled }) => {
    // Covers the page fixture and every later page, such as popups.
    await observeContextDiagnostics(context, { baseURL, javaScriptEnabled })
  })
  test.afterEach(async ({ context, javaScriptEnabled }, testInfo) => {
    for (const forgotten of openContextsByTest.get(testInfo) ?? []) {
      await forgotten.close()
    }
    const pages = [...contextPages.get(context) ?? []]
    const records = await inspectPages(pages, { javaScriptEnabled })
    const unexpected = records.filter(record => !record.allowed)
    await attachDiagnostics(testInfo, unexpected.length > 0)
    // The first page of the default context is the page fixture.
    if (process.env.E2E_CAPTURE === '1' && testInfo.status === 'passed' && !unexpected.length && pages[0]) {
      await captureFinalState(pages[0], { testInfo, state: 'functional-final' })
    }
    expect(unexpected.length, describeFailure(unexpected)).toBe(0)
  })
}

/**
 * Secondary browser contexts enforce the same diagnostics as the page fixture.
 * Closing the context asserts them softly, so an error the test body is already
 * throwing stays the reported cause and the diagnostics are added to it.
 */
export async function createObservedContext(browser, options) {
  const testInfo = test.info()
  const { metadata, use } = testInfo.project
  const context = await browser.newContext(options)
  if (metadata.theme) {
    await context.addCookies([{ name: 'theme', value: metadata.theme, url: options?.baseURL ?? use.baseURL }])
  }
  const pages = await observeContextDiagnostics(context, {
    baseURL: options?.baseURL ?? use.baseURL,
    javaScriptEnabled: options?.javaScriptEnabled,
  })
  const openContexts = openContextsByTest.get(testInfo) ?? new Set()
  openContextsByTest.set(testInfo, openContexts.add(context))

  const close = context.close.bind(context)
  let inspected = false
  context.close = async (...args) => {
    openContexts.delete(context)
    try {
      if (!inspected) {
        inspected = true
        const javaScriptEnabled = options?.javaScriptEnabled !== false
        const records = await inspectPages(pages, { javaScriptEnabled })
        const unexpected = records.filter(record => !record.allowed)
        if (process.env.E2E_CAPTURE === '1' && javaScriptEnabled && !unexpected.length) {
          let index = 0
          for (const page of pages) {
            if (await captureFinalState(page, { testInfo, state: `secondary-final-${index + 1}` })) {
              index++
            }
          }
        }
        expect.soft(unexpected.length, describeFailure(unexpected)).toBe(0)
      }
    } finally {
      await close(...args)
    }
  }

  return context
}

/**
 * Observes every current and future page of a context, popups included, and
 * reports window errors that never reach Playwright's page error event.
 * Returns the live set of observed pages.
 */
export async function observeContextDiagnostics(context, options) {
  const known = contextPages.get(context)
  if (known) {
    return known
  }
  const pages = new Set()
  contextPages.set(context, pages)
  const observe = page => {
    pages.add(page)
    observeRendererDiagnostics(page, options)
  }
  context.pages().forEach(observe)
  context.on('page', observe)
  await context.addInitScript(reportWindowErrors)

  return pages
}

/**
 * Chromium and Firefox dispatch errors without an Error object, such as
 * ResizeObserver loop errors, only to window, so Playwright reports no page
 * error for them. Bubble phase only: resource load failures do not bubble to
 * window, and the network listeners already report them.
 */
function reportWindowErrors() {
  window.addEventListener('error', event => {
    if (!event.error) {
      console.error(`[window error] ${event.message}`)
    }
  })
}

function observeConsoleMessage(observer, message) {
  const text = message.text()
  if (!FAILING_CONSOLE_TYPES.has(message.type()) && !FRAMEWORK_MESSAGE.test(text) && !RENDERER_MESSAGE.test(text)) {
    return
  }
  const location = message.location()
  // Playwright's Firefox driver logs its own warnings (with `isMobile`, a forced
  // layout on every page): they come from browser code, not the page
  if (/^chrome:\/\//.test(location.url ?? '')) {
    return
  }
  const record = addRecord(observer, {
    kind: 'console',
    type: message.type(),
    text,
    url: location.url,
    location: location.url ? `${location.url}:${location.lineNumber}:${location.columnNumber}` : undefined,
  })
  // text() prints elements and objects as JSHandle@…, and printf tokens stay
  // unformatted. Resolve the arguments now: their handles die with the document.
  if (!/JSHandle@|%[sdifoOc]/.test(text)) {
    return
  }
  const [first, ...rest] = message.args()
  const formatting = Promise.resolve(first?.evaluate(formatConsoleArguments, rest))
    .then(formatted => {
      if (formatted && formatted !== text) {
        record.formatted = formatted
      }
    })
    .catch(() => {})
    .finally(() => observer.pending.delete(formatting))
  observer.pending.add(formatting)
}

/** Runs in the page. Applies printf tokens like the console and clips element markup to 200 characters. */
function formatConsoleArguments(first, rest) {
  const clip = (value, length = 200) => value.length > length ? `${value.slice(0, length)}…` : value
  const describe = value => {
    if (typeof value === 'string') {
      return value
    }
    if (value instanceof Element) {
      return clip(value.outerHTML)
    }
    if (value instanceof Node) {
      return clip(`${value.nodeName} ${JSON.stringify(value.textContent)}`)
    }
    if (value instanceof Error) {
      return clip(value.stack ?? `${value.name}: ${value.message}`, 2000)
    }
    if (typeof value === 'function') {
      return `[function ${value.name || 'anonymous'}]`
    }
    try {
      return clip(JSON.stringify(value) ?? String(value))
    } catch {
      return clip(String(value))
    }
  }
  const values = [...rest]
  const head = typeof first === 'string'
    ? first.replace(/%([sdifoOc%])/g, (token, type) => {
        if (type === '%') {
          return '%'
        }
        if (!values.length) {
          return token
        }
        const value = values.shift()

        return type === 'c' ? '' : describe(value)
      })
    : describe(first)

  return [head, ...values.map(describe)].join(' ')
}

function addRecord(observer, record) {
  record.pageUrl = observer.page.url()
  record.allowed = allowanceFor(record)
  observer.records.push(record)
  if (!record.allowed) {
    observer.problems.push(record.text)
  }

  return record
}

function allowanceFor(record) {
  const shared = ALLOWED_DIAGNOSTICS.find(({ match }) => Object.entries(match).every(([key, expected]) => {
    return expected instanceof RegExp ? expected.test(record[key] ?? '') : record[key] === expected
  }))
  if (shared) {
    return shared.reason
  }
  // Other console records carry their call site as URL (in development always
  // Vite's console wrapper), which must not match a resource pattern.
  const isResourceError = record.kind === 'console' && /^Failed to load resource\b/.test(record.text)
  const local = allowancesByTest.get(currentTestInfo())
    ?.find(({ pattern }) => pattern.test(record.text) || (isResourceError && pattern.test(record.url ?? '')))

  return local?.reason
}

/** Main-frame navigations always count; other requests count on the application origin. */
function isApplicationRequest(observer, request) {
  if (request.isNavigationRequest() && frameOf(request) === observer.page.mainFrame()) {
    return true
  }

  return originOf(request.url()) === (observer.origin ?? originOf(observer.page.url()))
}

function frameOf(request) {
  try {
    return request.frame()
  } catch {
    // Service worker requests have no frame.
    return undefined
  }
}

function originOf(url) {
  try {
    return url ? new URL(url).origin : undefined
  } catch {
    return undefined
  }
}

function currentTestInfo() {
  try {
    return test.info()
  } catch {
    // Performance tooling observes pages outside the test runner.
    return undefined
  }
}

// ---------------------------------------------------------------------------
// Assertion and reporting
// ---------------------------------------------------------------------------

/**
 * Returns every diagnostic of an observed page, allowed ones included, once
 * their console arguments are formatted. Records describe what failed; the
 * shared hooks assert them.
 */
export async function collectDiagnosticRecords(page) {
  const observer = observers.get(page)
  await Promise.all([...observer?.pending ?? []])

  return observer?.records ?? []
}

/** Waits for hydration and pending argument formatting, then returns every record of the pages. */
async function inspectPages(pages, { javaScriptEnabled }) {
  const pageObservers = [...pages].map(page => observers.get(page)).filter(Boolean)
  if (javaScriptEnabled !== false) {
    for (const observer of pageObservers) {
      await settle(observer)
    }
  }
  await Promise.all(pageObservers.flatMap(observer => [...observer.pending]))
  for (const observer of pageObservers) {
    await inspectAccessibleNames(observer)
  }

  return pageObservers.flatMap(observer => observer.records)
}

/**
 * A stringified missing value (`String(undefined)`) is announced literally by
 * screen readers, so any such aria-label left on the page fails the test.
 */
async function inspectAccessibleNames(observer) {
  const { page } = observer
  if (page.isClosed() || page.url() === 'about:blank') {
    return
  }
  const elements = await page.locator('[aria-label="undefined" i], [aria-label="null" i]')
    .evaluateAll(nodes => nodes.map(node => {
      const html = node.outerHTML

      return html.length > 200 ? `${html.slice(0, 200)}…` : html
    }))
    .catch(() => []) // A navigation replaced the document.
  for (const html of elements) {
    addRecord(observer, { kind: 'accessibility', text: `aria-label holds a missing value: ${html}` })
  }
}

/**
 * Nuxt hydrates after the first paint, and a test can finish before that.
 * Wait from Node, which keeps working under a paused page clock, until the
 * Nuxt app stops hydrating, then give its follow-up work two frames.
 */
async function settle(observer) {
  const { page } = observer
  if (page.isClosed() || page.url() === 'about:blank') {
    return
  }
  const deadline = Date.now() + HYDRATION_TIMEOUT
  let state = await hydrationState(page)
  while (state === 'pending' && Date.now() < deadline && !page.isClosed()) {
    await delay(100)
    state = await hydrationState(page)
  }
  if (page.isClosed()) {
    return
  }
  if (state === 'pending') {
    addRecord(observer, { kind: 'hydration', text: `Nuxt did not finish hydrating within ${HYDRATION_TIMEOUT} ms.` })

    return
  }
  const frames = page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await Promise.race([frames.catch(() => {}), delay(SETTLE_TIMEOUT)])
}

/**
 * Waits until Nuxt has hydrated the page and its start-up requests have settled.
 * Nuxt 4.7 no longer fetches the app manifest at start-up in production, so a
 * test that must not race start-up work waits for this instead of that request.
 */
export async function waitForAppReady(page) {
  await expect.poll(() => hydrationState(page), { timeout: HYDRATION_TIMEOUT }).not.toBe('pending')
  await page.waitForLoadState('networkidle')
}

function hydrationState(page) {
  return page.evaluate(() => {
    // Documents without the Nuxt root (static files, error pages of the browser) never hydrate.
    const root = document.getElementById('__nuxt')
    if (!root) {
      return 'none'
    }

    return root.__vue_app__?.$nuxt?.isHydrating === false ? 'hydrated' : 'pending'
  }).catch(() => 'pending') // A navigation replaced the document; poll the new one.
}

/** Attaches every diagnostic of the test, allowed ones included, when the test or its diagnostics fail. */
async function attachDiagnostics(testInfo, failed) {
  const records = (observersByTest.get(testInfo) ?? []).flatMap(observer => observer.records)
  if (records.length && (failed || testInfo.errors.length || testInfo.status !== testInfo.expectedStatus)) {
    await testInfo.attach(ATTACHMENT_NAME, { body: JSON.stringify(records, null, 2), contentType: 'application/json' })
  }
}

function describeFailure(records) {
  const entries = records.map(record => {
    const kind = record.kind === 'console' ? `console.${record.type}` : record.kind
    // Indent continuation lines of multi-line messages, such as Vue's mismatch details.
    const lines = [`[${kind}] ${(record.formatted ?? record.text).replaceAll('\n', '\n      ')}`]
    if (record.kind === 'console' && record.location) {
      lines.push(`at ${record.location}`)
    }
    lines.push(`on ${record.pageUrl}`)

    return lines.join('\n    ')
  })

  return [
    `${records.length} unexpected browser diagnostic(s):`,
    ...entries.map(entry => `  - ${entry}`),
    `Fix the cause, or call allowDiagnostic(pattern, reason) before an intentional one. The ${ATTACHMENT_NAME} attachment lists every diagnostic.`,
  ].join('\n')
}

/** Returns whether the page was captured; closed and blank pages are skipped. */
async function captureFinalState(page, { testInfo, state }) {
  if (page.isClosed() || page.url() === 'about:blank') {
    return false
  }
  const content = page.locator('.playground-content')
  await captureState({
    page,
    testInfo,
    target: await content.count() ? content : page.locator('body'),
    state,
    families: [],
  })

  return true
}
