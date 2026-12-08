import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-table-core-filters'

async function open(page, query) {
  await page.goto(`${PAGE}?${query}`)
  const fixture = page.getByTestId('table-core-filters')
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expect(fixture.getByTestId('requests')).not.toHaveText('[]')

  return fixture
}

async function lastRequest(fixture) {
  return JSON.parse(await fixture.getByTestId('requests').textContent()).at(-1)
}

test('Table client filtering compares `in` lists by whole values', async ({ page }) => {
  // `Inactive` contains `active`, but is not one of the listed values
  let fixture = await open(page, 'filters=[status].[in].[(Active)]')
  await expect(fixture.getByTestId('names')).toHaveText('["Alpha"]')

  // A row is kept only when it equals none of the listed values
  fixture = await open(page, 'filters=[status].[not.in].[(Active,x)]')
  await expect(fixture.getByTestId('names')).toHaveText('["Beta","Delta"]')
})

test('Table restores a negated query builder group from the URL', async ({ page }) => {
  const fixture = await open(page, 'qb=and([name].[not.eq].[Alpha],[status].[not.eq].[x])')
  const condition = fixture.locator('.condition-btn[data-root]')
  await expect(condition).toBeVisible()
  await expect(condition).not.toHaveAttribute('data-negated')

  await condition.click()
  await page.locator('.menu').getByText('Negováno').click()
  await expect(condition).toHaveAttribute('data-negated')
  // The table writes the negated group into the URL after the fetch
  await expect(page).toHaveURL(/[?&]qb=not_and\(/)

  await page.reload()
  await expect(fixture).toHaveAttribute('data-ready', 'true')
  await expect(fixture.locator('.condition-btn[data-root]')).toHaveAttribute('data-negated')
  await expect.poll(() => lastRequest(fixture)).toMatchObject({
    condition: 'NOT_AND',
    qb: 'not_and([name].[not.eq].[Alpha],[status].[not.eq].[x])',
  })
})

test('Table survives malformed filters in the URL on the server and the client', async ({ page }) => {
  const cases = [
    // A bare keyword is not a group (it used to block the server's event loop)
    { query: 'qb=or', request: { condition: 'AND', qb: null } },
    // An unclosed group takes the rest of the string as its content
    { query: 'qb=not_and([name].[eq].[Alpha]', request: { condition: 'NOT_AND', qb: 'not_and([name].[eq].[Alpha])' } },
    // An unknown comparator skips the segment instead of throwing
    {
      query: 'qb=and([name].[bogus].[Alpha],[status].[eq].[x])',
      request: { condition: 'AND', qb: 'and([status].[eq].[x])' },
    },
    { query: 'filters=[status].[bogus].[x]', request: { filters: null } },
  ]

  for (const { query, request } of cases) {
    // A hang (the old parser looped forever) never responds; a cold dev route can take a while
    const response = await page.request.get(`${PAGE}?${query}`, { timeout: 30_000 })
    expect(response.status(), query).toBe(200)

    const fixture = await open(page, query)
    await expect(fixture.getByTestId('names'), query).toHaveText('["Alpha","Beta","Gamma","Delta"]')
    expect(await lastRequest(fixture), query).toMatchObject(request)
  }
})

test('Table removes all filters from the top bar and refetches without them', async ({ page }) => {
  const fixture = await open(page, 'filters=[status].[in].[(Active)]&qb=and([name].[not.eq].[Beta])')
  await expect(fixture.getByTestId('names')).toHaveText('["Alpha"]')
  await fixture.locator('.table-top__remove-filters').click()
  await page.locator('[data-cy="remove-all-filters"]').click()
  await expect(fixture.getByTestId('names')).toHaveText('["Alpha","Beta","Gamma","Delta"]')
  await expect.poll(() => lastRequest(fixture)).toMatchObject({ filters: null, qb: null })
  // Nothing is left to remove
  await expect(fixture.locator('.table-top__remove-filters')).toHaveCount(0)
  await expect(page).not.toHaveURL(/[?&](?:filters|qb)=/)
})
