import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PATH = '/cs-CZ/release-navigation-shell-stepper'

async function open(page, query = '') {
  await page.goto(`${PATH}${query}`)
  await expect(page.getByTestId('release-navigation-shell-stepper')).toHaveAttribute('data-ready', 'true')
}

function trigger(page, label) {
  return page.getByTestId('release-shell-stepper').locator('[data-slot="trigger"]', { hasText: `Label ${label}` })
}

function state(page) {
  return page.getByTestId('release-shell-stepper-state')
}

async function expectActive(page, name, label) {
  await expect(state(page)).toContainText(`"step":"${name}"`)
  await expect(trigger(page, label)).toHaveAttribute('aria-current', 'step')
  await expect(page.getByTestId(`release-shell-step-${name}`)).toBeVisible()
  await expect(page.getByTestId('release-shell-stepper').locator('[data-slot="step"][data-state="active"]')).toHaveCount(1)
}

test('a non-linear stepper picks any enabled step but never a disabled one', async ({ page }) => {
  await open(page)
  await expectActive(page, 'one', 'One')

  // Any enabled step, also one further ahead
  await trigger(page, 'Four').click()
  await expectActive(page, 'four', 'Four')
  await expect(page.getByTestId('release-shell-step-one')).toHaveCount(0)

  await trigger(page, 'One').click()
  await expectActive(page, 'one', 'One')

  // A disabled step stays disabled and is skipped
  await expect(trigger(page, 'Two')).toBeDisabled()
  await expect(trigger(page, 'Two')).toHaveAttribute('data-disabled')
  await trigger(page, 'Two').click({ force: true })
  await expectActive(page, 'one', 'One')
})

test('next and prev skip disabled steps and hasNext/hasPrev follow the ends', async ({ page }) => {
  await open(page)
  const next = page.getByRole('button', { name: 'Next step', exact: true })
  const prev = page.getByRole('button', { name: 'Previous step', exact: true })

  await expect(state(page)).toHaveText(JSON.stringify({ step: 'one', hasNext: true, hasPrev: false }))

  await next.click()
  await expect(state(page)).toHaveText(JSON.stringify({ step: 'three', hasNext: true, hasPrev: true }))
  await next.click()
  await expect(state(page)).toHaveText(JSON.stringify({ step: 'four', hasNext: false, hasPrev: true }))

  // At the end, next does nothing
  await next.click()
  await expect(state(page)).toHaveText(JSON.stringify({ step: 'four', hasNext: false, hasPrev: true }))

  await prev.click()
  await prev.click()
  await expect(state(page)).toHaveText(JSON.stringify({ step: 'one', hasNext: true, hasPrev: false }))
  await prev.click()
  await expectActive(page, 'one', 'One')
})

test('the indicator, label and description slots get each step and its status', async ({ page }) => {
  await open(page)
  const indicators = page.getByTestId('release-shell-step-indicator')
  const labels = page.getByTestId('release-shell-step-label')
  const descriptions = page.getByTestId('release-shell-step-description')

  await expect(labels).toHaveText(['Label One', 'Label Two', 'Label Three', 'Label Four'])
  await expect(indicators).toHaveText(['1:active', '2:upcoming', '3:upcoming', '4:upcoming'])
  await expect(descriptions.first()).toHaveText('First step (active)')

  await trigger(page, 'Three').click()
  await expect(indicators).toHaveText(['1:completed', '2:completed', '3:active', '4:upcoming'])
  await expect(descriptions).toHaveText([
    'First step (completed)',
    'Disabled step (completed)',
    'Third step (active)',
    'Last step (upcoming)',
  ])
  await expect(page.getByTestId('release-shell-stepper').locator('[data-slot="separator"][data-state="completed"]')).toHaveCount(2)
})

test('the vertical stepper renders its navigation beside the active panel, on the server too', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const serverPage = await context.newPage()
    await serverPage.goto(`${PATH}?mode=vertical`)
    await expect(serverPage.getByTestId('release-shell-stepper')).toHaveAttribute('data-layout', 'vertical')
    await expect(trigger(serverPage, 'One')).toHaveAttribute('aria-current', 'step')
    await expect(trigger(serverPage, 'Two')).toBeDisabled()
    await expect(serverPage.getByTestId('release-shell-step-one')).toBeVisible()
    await expect(serverPage.getByTestId('release-shell-step-three')).toHaveCount(0)
  } finally {
    await context.close()
  }

  await open(page, '?mode=vertical')
  const stepper = page.getByTestId('release-shell-stepper')
  await expect(stepper).toHaveAttribute('data-layout', 'vertical')
  const navigation = await stepper.locator('ol').boundingBox()
  const panels = await stepper.locator('[data-slot="panels"]').boundingBox()
  expect(panels.x).toBeGreaterThanOrEqual(navigation.x + navigation.width - 1)

  await trigger(page, 'Four').click()
  await expectActive(page, 'four', 'Four')
})
