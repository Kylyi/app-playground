import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PATH = '/cs-CZ/release-navigation-shell-breadcrumbs'

async function open(page, query = '') {
  await page.goto(`${PATH}${query}`)
  await expect(page.getByTestId('release-navigation-shell-breadcrumbs')).toHaveAttribute('data-ready', 'true')
}

async function headEntries(page) {
  await page.getByRole('button', { name: 'Count head entries', exact: true }).click()
  const output = page.getByTestId('release-shell-head-entries')
  await expect(output).not.toHaveText('')

  return Number(await output.textContent())
}

function serverTitle(html) {
  return html.match(/<title>([^<]*)<\/title>/)?.[1]
}

// The title of a page without breadcrumbs, from its server HTML. The later
// toHaveTitle() checks confirm the client shows the same title.
async function defaultTitle(request, locale = 'cs-CZ') {
  return serverTitle(await (await request.get(`/${locale}/release-navigation-shell-page`)).text())
}

test('the server renders the last crumb, an explicit title, or the default title when opted out', async ({ request }) => {
  expect(serverTitle(await (await request.get(PATH)).text())).toBe('cs-CZ crumb 1')
  expect(serverTitle(await (await request.get(`${PATH}?mode=custom`)).text())).toBe('Explicit title 1')
  expect(serverTitle(await (await request.get(`${PATH}?mode=vdom`)).text())).toBe('Explicit title 1')
  expect(serverTitle(await (await request.get(`${PATH}?mode=empty`)).text())).toBe(await defaultTitle(request))
})

// The crumbs a page gives useBreadcrumbs, as its PageWrapper's own Breadcrumbs shows them
async function expectPageCrumbs(page, current) {
  const crumbs = page.getByTestId('release-shell-crumbs-page').locator('.breadcrumbs')
  await expect(crumbs.getByRole('link', { name: 'Navigation shell', exact: true }))
    .toHaveAttribute('href', '/release-navigation-shell-page')
  await expect(crumbs.locator('.breadcrumb-item.is-last')).toHaveCount(1)
  await expect(crumbs.locator('.breadcrumb-item.is-last')).toHaveAccessibleName(current)
}

test('PageWrapper shows the page crumbs in the server HTML and keeps them through hydration', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const serverPage = await context.newPage()
    await serverPage.goto(PATH)
    await expect(serverPage).toHaveTitle('cs-CZ crumb 1')
    await expectPageCrumbs(serverPage, 'cs-CZ crumb 1')
  } finally {
    await context.close()
  }

  await open(page)
  await page.waitForFunction(() => document.querySelector('#__nuxt')?.__vue_app__?.$nuxt?.isHydrating === false)
  await expect(page).toHaveTitle('cs-CZ crumb 1')
  await expectPageCrumbs(page, 'cs-CZ crumb 1')

  // A trigger change refreshes the crumbs the page wrapper shows
  await page.getByRole('button', { name: 'Next revision', exact: true }).click()
  await expectPageCrumbs(page, 'cs-CZ crumb 2')
})

for (const mode of ['custom', 'vdom']) {
  test(`an explicit title from a ${mode === 'vdom' ? 'VDOM' : 'Vapor'} owner is not overridden by Breadcrumbs`, async ({ page }) => {
    await open(page, `?mode=${mode}`)
    await expect(page.getByTestId('release-shell-crumbs-owner'))
      .toHaveAttribute('data-renderer', mode === 'vdom' ? 'vdom' : 'vapor')
    await expect(page).toHaveTitle('Explicit title 1')
    await expect(page.getByTestId('release-shell-page-title')).toHaveText('Explicit title 1')
    await page.getByRole('button', { name: 'Next revision', exact: true }).click()
    await expect(page.getByTestId('release-shell-crumbs-page')).toContainText('cs-CZ crumb 2')
    await expect(page).toHaveTitle('Explicit title 2')
    await expect(page.getByTestId('release-shell-page-title')).toHaveText('Explicit title 2')
  })
}

test('opting out of the last crumb title is not overridden by Breadcrumbs', async ({ page, request }) => {
  const baselineTitle = await defaultTitle(request)

  await open(page, '?mode=empty')
  await expect(page.getByTestId('release-shell-crumbs-page')).toContainText('cs-CZ crumb 1')
  await expect(page).toHaveTitle(baselineTitle)
})

test('trigger changes and refreshes update the title without adding head entries', async ({ page, request }) => {
  const baselineTitle = await defaultTitle(request)
  await open(page)
  const toggle = page.getByRole('button', { name: 'Toggle crumbs owner', exact: true })

  await expect(page).toHaveTitle('cs-CZ crumb 1')
  const entries = await headEntries(page)

  for (let revision = 2; revision <= 4; revision++) {
    await page.getByRole('button', { name: 'Next revision', exact: true }).click()
    await expect(page).toHaveTitle(`cs-CZ crumb ${revision}`)
    await expect(page.getByTestId('release-shell-page-title')).toHaveText(`cs-CZ crumb ${revision}`)
  }

  await page.getByRole('button', { name: 'Refresh crumbs', exact: true }).click()
  await page.getByRole('button', { name: 'Refresh crumbs', exact: true }).click()
  await expect(page.getByTestId('release-shell-crumbs-page')).toContainText('cs-CZ crumb 4')
  expect(await headEntries(page)).toBe(entries)

  // The owner's entry leaves with it: no stale crumb title survives the unmount
  await toggle.click()
  await expect(page.getByTestId('release-shell-crumbs-owner')).toHaveCount(0)
  await expect(page).toHaveTitle(baselineTitle)
})

test('an unchanged owner restores the default title when it unmounts', async ({ page, request }) => {
  const baselineTitle = await defaultTitle(request)
  await open(page)

  await expect(page).toHaveTitle('cs-CZ crumb 1')
  await page.getByRole('button', { name: 'Toggle crumbs owner', exact: true }).click()
  await expect(page).toHaveTitle(baselineTitle)
})

test('a read-only parent sharing the breadcrumbs does not keep a left owner\'s title', async ({ page, request }) => {
  const baselineTitle = await defaultTitle(request)
  await open(page, '?mode=parent')
  const toggle = page.getByRole('button', { name: 'Toggle crumbs owner', exact: true })

  await expect(page).toHaveTitle('cs-CZ crumb 1')
  await page.getByRole('button', { name: 'Next revision', exact: true }).click()
  await expect(page).toHaveTitle('cs-CZ crumb 2')
  await toggle.click()
  await expect(page.getByTestId('release-shell-crumbs-owner')).toHaveCount(0)
  await expect(page).toHaveTitle(baselineTitle)

  await toggle.click()
  await expect(page).toHaveTitle('cs-CZ crumb 2')
})

test('a locale switch translates the title and leaves nothing behind for the next page', async ({ page, request }) => {
  const baselineTitle = await defaultTitle(request, 'en-US')

  await open(page)
  await expect(page).toHaveTitle('cs-CZ crumb 1')
  await page.getByTestId('release-shell-locale-link').click()
  await expect(page).not.toHaveURL(/\/cs-CZ\//)
  await expect(page).toHaveURL(/^[^?]+\/release-navigation-shell-breadcrumbs$/)
  await expect(page).toHaveTitle('en-US crumb 1')
  await expect(page.getByTestId('release-shell-crumbs-page')).toContainText('en-US crumb 1')

  await page.getByTestId('release-shell-leave-link').click()
  await expect(page).not.toHaveURL(/\/cs-CZ\//)
  await expect(page).toHaveURL(/^[^?]+\/release-navigation-shell-page$/)
  await expect(page.getByTestId('release-navigation-shell-page')).toHaveAttribute('data-ready', 'true')
  await expect(page).toHaveTitle(baselineTitle)
})

test('Breadcrumbs honours home-path and marks the last given crumb', async ({ page }) => {
  await open(page)
  const breadcrumbs = page.getByTestId('release-shell-static-breadcrumbs')
  const items = breadcrumbs.locator('a.breadcrumb-item, button.breadcrumb-item')

  await expect(items.first()).toHaveAttribute('href', '/release-navigation-shell-page')
  // The icon-only home crumb is named, not an empty link
  await expect(items.first()).toHaveAccessibleName('Domů')
  await expect(breadcrumbs.locator('.breadcrumb-item.is-last')).toHaveCount(1)
  await expect(breadcrumbs.locator('.breadcrumb-item.is-last')).toContainText('Static current')
  await expect(breadcrumbs.getByRole('link', { name: 'Static parent', exact: true })).not.toHaveClass(/is-last/)
})
