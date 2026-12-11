// Leaving a page cancels its requests still loading (lazy chunks, runtime icons, editor workers). Firefox and WebKit
// report those cancellations as page errors, which the runtime guards then blame on the page under test. So a
// navigation first waits until the current page's network has been quiet for a moment: some pages start loading
// again shortly after hydrating (the Monaco editor), so "nothing in flight right now" is not enough.

const QUIET_MS = 300
const trackers = new WeakMap()

function trackRequests(page) {
  if (trackers.has(page)) {
    return trackers.get(page)
  }

  const tracker = { open: new Set(), lastActivity: 0 }
  const touch = () => tracker.lastActivity = Date.now()

  page.on('request', request => {
    tracker.open.add(request)
    touch()
  })

  for (const event of ['requestfinished', 'requestfailed']) {
    page.on(event, request => {
      tracker.open.delete(request)
      touch()
    })
  }

  trackers.set(page, tracker)

  return tracker
}

/** Waits until no request is in flight and none started or ended for a moment, for at most `timeout` ms. */
export async function settleRequests(page, timeout = 5000) {
  const tracker = trackRequests(page)
  const deadline = Date.now() + timeout

  while (Date.now() < deadline && !page.isClosed()) {
    const quietFor = Date.now() - tracker.lastActivity

    if (!tracker.open.size && quietFor >= QUIET_MS) {
      return
    }

    await new Promise(resolve => setTimeout(resolve, tracker.open.size ? 50 : QUIET_MS - quietFor))
  }
}

/** Opens `path` and waits until the playground layout has hydrated. */
export async function gotoHydrated(page, path, { timeout } = {}) {
  await settleRequests(page)
  await page.goto(path)
  await page.locator('[data-hydrated="true"]').waitFor({ timeout })
}
