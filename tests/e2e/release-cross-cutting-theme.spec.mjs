import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PATH = '/cs-CZ/release-cross-cutting-theme'
const DARK_BORDER = 'rgb(1, 2, 3)'
const LIGHT_BORDER = 'rgb(250, 251, 252)'

async function openPage(page) {
  await page.goto(PATH)
  await expect(page.getByTestId('release-cross-cutting-theme')).toHaveAttribute('data-ready', 'true')
}

function borderOf(page) {
  return page.getByTestId('release-theme-input')
    .evaluate(element => getComputedStyle(
      element.closest('[data-slot="input-wrapper"]').querySelector('[data-slot="border"]'),
    ).borderTopColor)
}

async function themeCookie(context) {
  return (await context.cookies()).find(cookie => cookie.name === 'theme')?.value
}

test.describe('dark mode', () => {
  test('an OS dark preference without a cookie hydrates, then applies and keeps the dark theme', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, colorScheme: 'dark' })
    try {
      // The precondition: only the OS preference decides
      expect(await themeCookie(context)).toBeUndefined()
      const page = await context.newPage()
      await openPage(page)

      await expect(page.getByTestId('release-theme-state')).toHaveText('dark')
      await expect(page.locator('html')).toHaveClass(/(?:^|\s)dark(?:\s|$)/)
      await expect.poll(() => borderOf(page)).toBe(DARK_BORDER)
      // The first visit stores the OS preference, not the server's light fallback
      await expect.poll(() => themeCookie(context)).toBe('dark')

      // A menu reads the theme when it lifts its transparent reference
      const trigger = page.getByTestId('release-theme-menu-trigger')
      await page.getByRole('button', { name: 'Toggle dark menu', exact: true }).click()
      await expect(page.getByTestId('release-theme-menu')).toBeVisible()
      await expect(trigger).toHaveCSS('background-color', 'rgb(0, 0, 0)')
    } finally {
      await context.close()
    }
  })

  test('an OS light preference stores light and lifts menus on white', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, colorScheme: 'light' })
    try {
      expect(await themeCookie(context)).toBeUndefined()
      const page = await context.newPage()
      await openPage(page)

      await expect(page.getByTestId('release-theme-state')).toHaveText('light')
      await expect(page.locator('html')).toHaveClass(/(?:^|\s)light(?:\s|$)/)
      await expect.poll(() => borderOf(page)).toBe(LIGHT_BORDER)
      await expect.poll(() => themeCookie(context)).toBe('light')

      await page.getByRole('button', { name: 'Toggle dark menu', exact: true }).click()
      await expect(page.getByTestId('release-theme-menu')).toBeVisible()
      await expect(page.getByTestId('release-theme-menu-trigger')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    } finally {
      await context.close()
    }
  })

  test('a dark theme cookie renders the dark theme in the server HTML', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false, colorScheme: 'light' })
    try {
      await context.addCookies([{ name: 'theme', value: 'dark', url: baseURL }])
      const page = await context.newPage()
      await page.goto(PATH)

      await expect(page.getByTestId('release-theme-state')).toHaveText('pending')
      expect(await borderOf(page)).toBe(DARK_BORDER)
      // Without the class the page paints light until hydration: a light flash
      await expect(page.locator('html')).toHaveClass(/(?:^|\s)dark(?:\s|$)/)
    } finally {
      await context.close()
    }
  })

  test('a dark theme cookie against an OS light preference hydrates dark', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, colorScheme: 'light' })
    try {
      await context.addCookies([{ name: 'theme', value: 'dark', url: baseURL }])
      const page = await context.newPage()
      await openPage(page)

      await expect(page.getByTestId('release-theme-state')).toHaveText('dark')
      await expect(page.locator('html')).toHaveClass(/(?:^|\s)dark(?:\s|$)/)
      expect(await borderOf(page)).toBe(DARK_BORDER)
      expect(await themeCookie(context)).toBe('dark')

      // A client-side navigation keeps the theme the server wrote
      await page.getByRole('link', { name: 'Go to escape page', exact: true }).click()
      await expect(page.getByTestId('release-cross-cutting-escape')).toHaveAttribute('data-ready', 'true')
      await expect(page).toHaveURL(/\/cs-CZ\/release-cross-cutting-escape$/)
      await expect(page.locator('html')).toHaveClass(/(?:^|\s)dark(?:\s|$)/)
      await expect(page.locator('html')).not.toHaveClass(/(?:^|\s)light(?:\s|$)/)
    } finally {
      await context.close()
    }
  })

  test('toggling the theme in one tab updates the other tabs', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, colorScheme: 'light' })
    try {
      const first = await context.newPage()
      const second = await context.newPage()
      await openPage(first)
      await openPage(second)
      await expect(second.getByTestId('release-theme-state')).toHaveText('light')

      await first.getByRole('button', { name: 'Toggle theme', exact: true }).click()

      await expect(first.getByTestId('release-theme-state')).toHaveText('dark')
      await expect(second.getByTestId('release-theme-state')).toHaveText('dark')
      await expect(second.locator('html')).toHaveClass(/(?:^|\s)dark(?:\s|$)/)
      await expect.poll(() => borderOf(second)).toBe(DARK_BORDER)

      // And back, from the other tab
      await second.getByRole('button', { name: 'Toggle theme', exact: true }).click()
      await expect(first.getByTestId('release-theme-state')).toHaveText('light')
      await expect(first.locator('html')).not.toHaveClass(/(?:^|\s)dark(?:\s|$)/)
      await expect.poll(() => borderOf(first)).toBe(LIGHT_BORDER)
      expect(await themeCookie(context)).toBe('light')
    } finally {
      await context.close()
    }
  })
})

test.describe('theme scope', () => {
  function themeOf(locator) {
    return locator.evaluate(element => ({
      primary: element.style.getPropertyValue('--color-primary-rgb'),
      radius: element.style.getPropertyValue('--radius-custom'),
      outer: element.classList.contains('release-scope-outer'),
      inner: element.classList.contains('release-scope-inner'),
      // (a Dialog's root is its native `<dialog>` layer, teleported to the body)
      teleported: (element.closest('dialog') ?? element).parentElement === document.body,
    }))
  }

  const OUTER = { primary: '10 20 30', radius: '7px', outer: true, inner: false, teleported: true }

  test('Menus, a Dialog and a Tooltip opened in a scope carry the scope on their teleported roots', async ({ page }) => {
    await openPage(page)

    await page.getByTestId('release-scope-outer-menu-trigger').click()
    const outerMenu = page.getByTestId('release-scope-outer-menu')
    await expect(outerMenu).toBeVisible()
    expect(await themeOf(outerMenu)).toEqual(OUTER)
    // The variable reaches the menu's own CSS
    expect(await outerMenu.evaluate(element => getComputedStyle(element).getPropertyValue('--color-primary-rgb').trim()))
      .toBe('10 20 30')
    await page.keyboard.press('Escape')
    await expect(outerMenu).toHaveCount(0)

    // A nested scope overrides only its own keys
    await page.getByTestId('release-scope-inner-menu-trigger').click()
    const innerMenu = page.getByTestId('release-scope-inner-menu')
    await expect(innerMenu).toBeVisible()
    expect(await themeOf(innerMenu)).toEqual({ primary: '200 100 50', radius: '7px', outer: true, inner: true, teleported: true })
    await page.keyboard.press('Escape')
    await expect(innerMenu).toHaveCount(0)

    await page.getByRole('button', { name: 'Open scoped dialog', exact: true }).click()
    const wrapper = page.locator('.dialog__wrapper', { has: page.getByRole('button', { name: 'Close scoped dialog' }) })
    await expect(wrapper).toBeVisible()
    expect(await themeOf(wrapper)).toEqual(OUTER)
    await page.getByRole('button', { name: 'Close scoped dialog', exact: true }).click()
    await expect(wrapper).toHaveCount(0)

    await page.getByRole('button', { name: 'Toggle scoped tooltip', exact: true }).click()
    const bubble = page.locator('[data-slot="tooltip"]', { hasText: 'Scoped tooltip' })
    await expect(bubble).toBeVisible()
    // The shared host owns the bubble, so the variables sit on its root
    const theme = await bubble.evaluate(element => {
      const root = element.closest('[style*="--color-primary-rgb"]') ?? element

      return {
        primary: root.style.getPropertyValue('--color-primary-rgb'),
        radius: root.style.getPropertyValue('--radius-custom'),
        outer: !!element.closest('.release-scope-outer'),
        inScopeElement: !!element.closest('[data-testid="release-theme-outer-scope"]'),
      }
    })
    expect(theme).toEqual({ primary: '10 20 30', radius: '7px', outer: true, inScopeElement: false })
  })

  test('scoped subtrees render their variables on the server', async ({ browser, baseURL }) => {
    const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(PATH)
      const scope = page.getByTestId('release-theme-outer-scope')
      await expect(scope).toHaveClass(/release-scope-outer/)
      expect(await scope.evaluate(element => element.style.getPropertyValue('--radius-custom'))).toBe('7px')
      await expect(page.locator('.menu')).toHaveCount(0)
      await expect(page.locator('.dialog__wrapper')).toHaveCount(0)
    } finally {
      await context.close()
    }
  })
})
