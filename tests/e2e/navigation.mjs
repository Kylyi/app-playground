// Leaving a page cancels its requests still loading (lazy chunks, runtime icons). Firefox and WebKit report those
// cancellations as page errors, which the runtime guards then blame on the page under test. So a navigation first
// waits for the current page's requests to finish.

const trackers = new WeakMap()

function trackRequests(page) {
  if (trackers.has(page)) {
    return trackers.get(page)
  }

  const open = new Set()
  let waiters = []
  const done = request => {
    open.delete(request)

    if (!open.size) {
      waiters.forEach(resolve => resolve())
      waiters = []
    }
  }

  page.on('request', request => open.add(request))
  page.on('requestfinished', done)
  page.on('requestfailed', done)

  const tracker = {
    idle: () => open.size ? new Promise(resolve => waiters.push(resolve)) : Promise.resolve(),
  }
  trackers.set(page, tracker)

  return tracker
}

/** Waits until the page has no request in flight, for at most `timeout` ms. */
export async function settleRequests(page, timeout = 5000) {
  const tracker = trackRequests(page)
  let timer
  await Promise.race([
    tracker.idle(),
    new Promise(resolve => timer = setTimeout(resolve, timeout)),
  ])
  clearTimeout(timer)
}

/** Opens `path` and waits until the playground layout has hydrated. */
export async function gotoHydrated(page, path, { timeout } = {}) {
  await settleRequests(page)
  await page.goto(path)
  await page.locator('[data-hydrated="true"]').waitFor({ timeout })
}
