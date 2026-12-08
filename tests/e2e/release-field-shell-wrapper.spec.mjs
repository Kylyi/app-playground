import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-field-shell-wrapper'
const LAYOUTS = ['regular', 'inline', 'label-inside']
const SHELL_CLASS = {
  'regular': 'input-wrapper__regular',
  'inline': 'input-wrapper__inline',
  'label-inside': 'input-wrapper__inside',
}
const ERROR_TEXTS = ['Too long', '<b>bold</b>', '<img src=x onerror=window.__xss=1>']

function classPattern(name) {
  return new RegExp(`(?:^|\\s)${name}(?:\\s|$)`)
}

function shellQuery(options = {}) {
  const query = new URLSearchParams()
  if (options.mode && options.mode !== 'regular') {
    query.set('mode', options.mode)
  }
  if (options.errors) {
    query.set('errors', '1')
  }
  if (options.hintSlot) {
    query.set('hintSlot', '1')
  }
  const search = query.toString()

  return search ? `${PAGE}?${search}` : PAGE
}

async function open(page, options) {
  await page.goto(shellQuery(options))
  await expect(page.getByTestId('field-shell-wrapper-example')).toHaveAttribute('data-ready', 'true')
}

async function setLayout(page, layout) {
  await page.getByLabel('Shell layout', { exact: true }).selectOption(layout)
}

async function box(locator) {
  const rect = await locator.boundingBox()
  expect(rect, 'the element has a layout box').not.toBeNull()

  return { ...rect, right: rect.x + rect.width, bottom: rect.y + rect.height }
}

/** The shell class: only the requested layout's root renders, the other two are absent */
async function expectShell(field, layout) {
  const body = field.locator('.wrapper__body')
  await expect(body).toHaveCount(1)
  await expect(body).toHaveClass(classPattern(SHELL_CLASS[layout]))
  for (const other of LAYOUTS.filter(mode => mode !== layout)) {
    await expect(body).not.toHaveClass(classPattern(SHELL_CLASS[other]))
  }
}

/** Geometry per layout; the label animates while it floats, so every check polls */
async function expectGeometry(page, field, layout) {
  const label = field.locator('label.label')
  const border = field.locator('.input-wrapper-border')
  const viewport = page.viewportSize()

  if (layout === 'inline') {
    const input = field.locator('.input-wrapper__inline-input')
    if (viewport.width >= 768) {
      // Beside the input at md and wider, with the default labelInlineWidth
      await expect.poll(async () => (await box(label)).right <= (await box(input)).x).toBe(true)
      await expect.poll(async () => Math.round((await box(label)).width)).toBe(200)
    } else {
      await expect.poll(async () => (await box(label)).bottom <= (await box(input)).y + 0.5).toBe(true)
      await expect.poll(async () => (await box(label)).width > 200).toBe(true)
    }

    return
  }

  if (layout === 'label-inside') {
    await expect.poll(async () => {
      const [labelBox, borderBox] = [await box(label), await box(border)]

      return labelBox.y >= borderBox.y && labelBox.bottom <= borderBox.bottom
    }).toBe(true)

    return
  }

  // Regular, stacked: the label sits above the border
  await expect.poll(async () => (await box(label)).bottom <= (await box(border)).y + 2).toBe(true)
}

async function describedByIds(input) {
  const value = await input.getAttribute('aria-describedby')

  return value ? value.split(/\s+/).filter(Boolean) : []
}

/** Every aria-describedby id names exactly one element of the page */
async function expectDescribedByResolves(page, input) {
  for (const id of await describedByIds(input)) {
    await expect(page.locator(`[id="${id}"]`), `aria-describedby target ${id}`).toHaveCount(1)
  }
}

async function expectErrors(page, field, on) {
  const input = field.locator('input')
  const body = field.locator('.wrapper__body')
  const id = await input.getAttribute('id')
  expect(id).toBeTruthy()

  if (on) {
    const container = page.locator(`[id="${id}-error"]`)
    await expect(container).toBeVisible()
    // The parent's strings are escaped: the markup shows as text and creates no element
    for (const text of ERROR_TEXTS) {
      await expect(container).toContainText(text)
    }
    await expect(container.locator('b, img')).toHaveCount(0)
    await expect(field.locator('b, img')).toHaveCount(0)
    await expect(body).toHaveClass(classPattern('has-error'))
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(await describedByIds(input)).toEqual([`${id}-error`, `${id}-hint`])
  } else {
    await expect(field).not.toContainText('Too long')
    await expect(page.locator(`[id="${id}-error"]`)).toHaveCount(0)
    await expect(body).not.toHaveClass(classPattern('has-error'))
    await expect(input).not.toHaveAttribute('aria-invalid', /.*/)
    expect(await describedByIds(input)).toEqual([`${id}-hint`])
  }
  await expect(field.locator(`[id="${id}-hint"]`)).toHaveText('Shell hint')
  await expectDescribedByResolves(page, input)
}

/** The border shows the negative token with errors; the pointer and focus stay off the field */
async function expectErrorBorder(page, field, on) {
  const negative = await page.getByTestId('shell-negative-reference')
    .evaluate(element => getComputedStyle(element).borderTopColor)
  const border = field.locator('.input-wrapper-border')
  if (on) {
    await expect(border).toHaveCSS('border-top-color', negative)
  } else {
    await expect(border).not.toHaveCSS('border-top-color', negative)
  }
}

async function parkPointer(page) {
  await page.mouse.move(1, 1)
  await page.getByTestId('field-shell-wrapper-state').click()
}

/** The label targets the input it renders with; ids are generated, so read them */
async function expectLabelAssociation(field) {
  const label = field.locator('label.label')
  const input = field.locator('input')
  const forId = await label.getAttribute('for')
  const inputId = await input.getAttribute('id')
  expect(forId).toBeTruthy()
  expect(forId).toBe(inputId)

  return inputId
}

// ---------------------------------------------------------------------------
// Layout shells
// ---------------------------------------------------------------------------

// A page loaded with each layout: the server HTML test below and the
// hydration test of the label association, both at both widths
for (const width of [1280, 390]) {
  test(`each layout renders its shell and geometry after a runtime switch (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const field = page.getByTestId('shell-field')

    // One page, every transition between the shells
    await open(page)
    await expectShell(field, 'regular')
    await expectGeometry(page, field, 'regular')
    for (const layout of ['inline', 'label-inside', 'regular', 'label-inside', 'inline', 'regular']) {
      await setLayout(page, layout)
      await expect(page.getByTestId('field-shell-wrapper-state')).toHaveText(`${layout} / false / false`)
      await expectShell(field, layout)
      await expectGeometry(page, field, layout)
      await expectLabelAssociation(field)
    }
  })
}

test('server HTML renders the requested shell and geometry for every layout at both widths', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    for (const [width, layout] of [1280, 390].flatMap(size => LAYOUTS.map(mode => [size, mode]))) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(shellQuery({ mode: layout }))
      const field = page.getByTestId('shell-field')
      await expectShell(field, layout)
      await expect(field.locator('label.label')).toHaveText('Shell label')
      await expect(field.locator('label.label')).toHaveClass(classPattern({
        'regular': 'is-regular',
        'inline': 'is-inline',
        'label-inside': 'is-inside',
      }[layout]))
      await expectGeometry(page, field, layout)
    }
  } finally {
    await context.close()
  }
})

// ---------------------------------------------------------------------------
// Label association
// ---------------------------------------------------------------------------

test('the label targets the auto-generated input id in server HTML and after hydration, which keeps the shell and geometry', async ({ browser, baseURL, page }) => {
  const serverIds = {}
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const noJs = await context.newPage()
    for (const layout of LAYOUTS) {
      await noJs.goto(shellQuery({ mode: layout }))
      serverIds[layout] = await expectLabelAssociation(noJs.getByTestId('shell-field'))
      // Without errors the server input is valid and described by its hint only
      await expectErrors(noJs, noJs.getByTestId('shell-field'), false)
    }
  } finally {
    await context.close()
  }

  for (const layout of LAYOUTS) {
    await page.setViewportSize({ width: 1280, height: 900 })
    await open(page, { mode: layout })
    const field = page.getByTestId('shell-field')
    // The hydrated page keeps the requested shell and its geometry at both widths
    await expectShell(field, layout)
    await expectGeometry(page, field, layout)
    await page.setViewportSize({ width: 390, height: 900 })
    await expectGeometry(page, field, layout)
    // Hydration keeps the server id, so the server label already pointed at this input
    expect(await expectLabelAssociation(field)).toBe(serverIds[layout])
    const labelled = page.getByLabel('Shell label', { exact: true })
    await expect(labelled).toHaveCount(1)
    expect(await labelled.evaluate(element => element.tagName)).toBe('INPUT')
    expect(await labelled.evaluate((element, input) => element === input, await field.locator('input').elementHandle()))
      .toBe(true)
    await expect(field.locator('input')).toHaveAccessibleName('Shell label')
  }
})

test('with the default ui, a click on a regular or label-inside label focuses the input', async ({ page }) => {
  // The default ui (focusInputOnLabelClick unset); the inline label is pointer-events: none then.
  // The regular label takes the press and focuses through label[for]; the label-inside label lets the press
  // through to the input under it (InputWrapperInside: pointer-events none over the value's rows)
  const hitTarget = { 'regular': 'label.label', 'label-inside': 'input' }
  for (const layout of ['regular', 'label-inside']) {
    await open(page, { mode: layout })
    const field = page.getByTestId('shell-field')
    const input = field.locator('input')
    await expect(input).not.toBeFocused()
    const labelBox = await box(field.locator('label.label'))
    const point = { x: labelBox.x + 8, y: labelBox.y + labelBox.height / 2 }
    const hit = await page.evaluate(
      ({ x, y, selector }) => !!document.elementFromPoint(x, y)?.closest(selector),
      { ...point, selector: hitTarget[layout] },
    )
    expect(hit, `the press on the ${layout} label reaches ${hitTarget[layout]}`).toBe(true)
    // A real press on the label's visible text, not a forced dispatch
    await page.mouse.click(point.x, point.y)
    await expect(input).toBeFocused()
  }

  await open(page, { mode: 'inline' })
  await expect(page.getByTestId('shell-field').locator('label.label')).toHaveCSS('pointer-events', 'none')
})

// ---------------------------------------------------------------------------
// Errors from the parent
// ---------------------------------------------------------------------------

test('parent errors show under the field, set has-error and the negative border, and clear', async ({ page }) => {
  await open(page)
  const field = page.getByTestId('shell-field')
  const toggle = page.getByRole('button', { name: 'Toggle errors', exact: true })

  for (const layout of LAYOUTS) {
    await setLayout(page, layout)
    await parkPointer(page)
    await expectErrors(page, field, false)
    await expectErrorBorder(page, field, false)

    await toggle.click()
    await parkPointer(page)
    await expectErrors(page, field, true)
    await expectErrorBorder(page, field, true)
    // The error container sits under the input
    const input = await box(field.locator('input'))
    const id = await field.locator('input').getAttribute('id')
    await expect.poll(async () => (await box(page.locator(`[id="${id}-error"]`))).y >= input.bottom - 1).toBe(true)

    await toggle.click()
    await parkPointer(page)
    await expectErrors(page, field, false)
    await expectErrorBorder(page, field, false)
  }

  // A remounted owner starts from the current errors, not stale ones
  await toggle.click()
  const owner = page.getByRole('button', { name: 'Toggle owner', exact: true })
  await owner.click()
  await expect(field).toHaveCount(0)
  await toggle.click()
  await owner.click()
  await parkPointer(page)
  await expectErrors(page, field, false)
  await toggle.click()
  await expectErrors(page, field, true)
})

test('parent error markup is escaped in server HTML and after hydration', async ({ browser, baseURL, page }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const noJs = await context.newPage()
    for (const layout of LAYOUTS) {
      await noJs.goto(shellQuery({ mode: layout, errors: true }))
      await expectErrors(noJs, noJs.getByTestId('shell-field'), true)
    }
  } finally {
    await context.close()
  }

  for (const layout of LAYOUTS) {
    await open(page, { mode: layout, errors: true })
    await expectErrors(page, page.getByTestId('shell-field'), true)
    expect(await page.evaluate(() => window.__xss)).toBeUndefined()
  }
})

// ---------------------------------------------------------------------------
// aria-invalid and aria-describedby
// ---------------------------------------------------------------------------

test('aria-describedby ids resolve with and without a custom #hint slot, in SSR and at runtime', async ({ browser, baseURL, page }) => {
  const slotField = name => name.getByTestId('shell-slot-hint-field')

  /** The custom slot replaces the built-in hint; aria-describedby names the built-in one only while it renders */
  async function expectSlotHint(target, hintSlot) {
    const field = slotField(target)
    const input = field.locator('input')
    const id = await input.getAttribute('id')
    expect(id).toBeTruthy()
    if (hintSlot) {
      await expect(field.getByTestId('shell-custom-hint')).toHaveText('Custom slot hint')
      await expect(target.locator(`[id="${id}-hint"]`)).toHaveCount(0)
      await expect(input).not.toHaveAttribute('aria-describedby', new RegExp(`(?:^|\\s)${id}-hint(?:\\s|$)`))
    } else {
      await expect(field.getByTestId('shell-custom-hint')).toHaveCount(0)
      await expect(target.locator(`[id="${id}-hint"]`)).toHaveText('Slot hint')
      await expect(input).toHaveAttribute('aria-describedby', `${id}-hint`)
    }
    await expectDescribedByResolves(target, input)
  }

  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const noJs = await context.newPage()
    for (const hintSlot of [false, true]) {
      await noJs.goto(shellQuery({ hintSlot }))
      await expectSlotHint(noJs, hintSlot)
    }
  } finally {
    await context.close()
  }

  await open(page, { hintSlot: true })
  await expectSlotHint(page, true)

  const toggle = page.getByRole('button', { name: 'Toggle hint slot', exact: true })
  for (const hintSlot of [false, true, false]) {
    await toggle.click()
    await expect(page.getByTestId('field-shell-wrapper-state')).toHaveText(`regular / false / ${hintSlot}`)
    await expectSlotHint(page, hintSlot)
  }

  // With a custom #hint slot the input is described by nothing, and by its
  // error container alone while the parent passes errors
  await toggle.click()
  await expect(page.getByTestId('field-shell-wrapper-state')).toHaveText('regular / false / true')
  const slotInput = slotField(page).locator('input')
  const slotId = await slotInput.getAttribute('id')
  await expect(slotInput).not.toHaveAttribute('aria-describedby', /.*/)
  const errors = page.getByRole('button', { name: 'Toggle errors', exact: true })
  await errors.click()
  await expect(slotInput).toHaveAttribute('aria-invalid', 'true')
  await expect(slotInput).toHaveAttribute('aria-describedby', `${slotId}-error`)
  await expectDescribedByResolves(page, slotInput)
  await errors.click()
  await expect(slotInput).not.toHaveAttribute('aria-invalid', /.*/)
  await expect(slotInput).not.toHaveAttribute('aria-describedby', /.*/)
})
