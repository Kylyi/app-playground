import { expect, test } from '@playwright/test'
import { assertRendererDiagnostics, createObservedContext } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-querybuilder-editing'

async function open(page, query = '') {
  await page.goto(`${PAGE}${query}`)
  await expect(page.getByTestId('release-querybuilder-editing')).toHaveAttribute('data-ready', 'true')

  return page.getByTestId('editing-builder')
}

async function structure(page, testId = 'editing-structure') {
  return JSON.parse(await page.getByTestId(testId).textContent())
}

// Compact `id@path` summary of a described tree; groups list their children in brackets
function summarize(rows) {
  return rows.map(row => row.children
    ? `${row.id}@${row.path}[${summarize(row.children)}]`
    : `${row.id}@${row.path}`).join(',')
}

async function expectSummary(page, expected, testId = 'editing-structure') {
  await expect.poll(async () => summarize(await structure(page, testId))).toBe(expected)
}

function groupRow(builder, path) {
  return builder.locator(`.qb-group[data-path="${path}"] > .qb-group-row`)
}

function itemRow(builder, path) {
  return builder.locator(`li.qb-item[data-path="${path}"]`)
}

async function closeMenus(page) {
  await expect(async () => {
    await page.keyboard.press('Escape')
    await expect(page.locator('.menu:visible')).toHaveCount(0, { timeout: 500 })
  }).toPass()
}

const SEEDED = 'root@0[Alpha@0.children.0,Beta@0.children.1,Gamma@0.children.2,'
  + 'platform@0.children.3[Web@0.children.3.children.0,security@0.children.3.children.1[Login@0.children.3.children.1.children.0]],'
  + 'billing@0.children.4[Invoice@0.children.4.children.0,Payment@0.children.4.children.1]]'

// ---------------------------------------------------------------------------
// SSR and hydration
// ---------------------------------------------------------------------------

test('QueryBuilder server HTML renders nested groups, their condition and the inline add button; hydration wires them', async ({ browser, baseURL, page }) => {
  const path = '/cs-CZ/vapor-query-builder-dom'
  const security = '.qb-group[data-path="0.children.12.children.4"] > .qb-group-row'
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const server = await context.newPage()
    await server.goto(path)
    const builder = server.locator('.query-builder')
    await expect(builder.locator('.qb-item')).toHaveCount(24)
    await expect(builder.locator('.qb-group')).toHaveCount(4)
    await expect(builder.locator(`${security} .qb-group-condition__option[aria-pressed="true"]`)).toHaveText('Nebo')
    // Every group header has its controls in the server HTML
    await expect(builder.getByRole('button', { name: 'Přidat podmínku', exact: true })).toHaveCount(4)
    await expect(server.getByTestId('inline-builder').locator('.add-first-condition')).toHaveText('Přidat první podmínku')
    await expect(server.locator('body > .qb-item, [data-query-builder-drop-indicator]')).toHaveCount(0)
    // The small variant renders its three conditions in order, without a drag clone
    await server.goto(`${path}?small=true`)
    await expect(server.locator('.qb-item')).toHaveCount(3)
    await expect(server.getByTestId('query-order')).toHaveText('Alpha,Beta,Gamma')
    await expect(server.locator('body > .qb-item')).toHaveCount(0)
  } finally {
    await context.close()
  }

  await page.goto(path)
  await expect(page.getByTestId('query-builder-dom')).toHaveAttribute('data-ready', 'true')
  const builder = page.locator('.query-builder')
  await expect(builder.locator('.qb-item')).toHaveCount(24)
  await expect(builder.locator('.qb-group')).toHaveCount(4)
  // A hydrated listener flips the server-rendered OR group to AND
  const options = builder.locator(`${security} .qb-group-condition__option`)
  await options.filter({ hasText: /^A$/ }).click()
  await expect(options.filter({ hasText: /^A$/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(options.filter({ hasText: 'Nebo' })).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(async () => JSON.parse(await page.getByTestId('query-structure').textContent())[0]
    .children[12]
    .children[4]).toMatchObject({ id: 'security', condition: 'AND' })
})

test('QueryBuilder server HTML renders the seeded model of the editing fixture', async ({ browser, baseURL }) => {
  const context = await createObservedContext(browser, { baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(PAGE)
    const builder = page.getByTestId('editing-builder')
    await expect(builder.locator('.qb-item')).toHaveCount(7)
    await expect(builder.locator('.qb-group')).toHaveCount(4)
    await expect(itemRow(builder, '0.children.4.children.1').locator('.qb-item__content-value input')).toHaveValue('Payment')
    await expect(groupRow(builder, '0.children.4').locator('.qb-group-condition__option[aria-pressed="true"]')).toHaveText('Nebo')
    await expectSummary(page, SEEDED)
    // The inline builder renders its chips and its root condition (three root rows)
    const inline = page.getByTestId('inline-nested')
    await expect(inline.locator('li.qb-item')).toHaveText([/Alpha/, /Xray/, /Yankee/, /Bravo/])
    await expect(inline.locator('.condition-btn[data-root]')).toHaveText('A')
    // A QueryBuilder without items renders its root group
    await expect(page.getByTestId('empty-builder').locator('.qb-group[data-path="0"]')).toHaveCount(1)
    await expect(page.getByTestId('empty-builder')).toContainText('Zatím žádné podmínky')
  } finally {
    await context.close()
  }
})

test('QueryBuilder and QueryBuilderInline without items write their root group back to v-model', async ({ page }) => {
  await open(page)
  for (const testId of ['empty', 'inline-first']) {
    await expect.poll(() => structure(page, `${testId}-structure`))
      .toEqual([{ id: 'generated', path: '0', condition: 'AND', children: [] }])
  }
  await expect(page.getByTestId('empty-builder').locator('.qb-group[data-path="0"]')).toContainText('Zatím žádné podmínky')
  await expect(page.getByTestId('inline-first').getByRole('button', { name: 'Přidat první podmínku', exact: true })).toBeVisible()
})

// ---------------------------------------------------------------------------
// v-model
// ---------------------------------------------------------------------------

test('QueryBuilder re-renders a replaced v-model and writes edits back to the parent', async ({ page }) => {
  const builder = await open(page)
  await page.getByRole('button', { name: 'Replace items', exact: true }).click()
  await expect(builder.locator('.qb-item')).toHaveCount(2)
  await expect(builder.locator('.qb-group')).toHaveCount(1)
  await expectSummary(page, 'root@0[Delta@0.children.0,Epsilon@0.children.1]')

  const deltaValue = itemRow(builder, '0.children.0').locator('.qb-item__content-value input')
  await expect(deltaValue).toHaveValue('Delta')
  await deltaValue.fill('Zeta')
  await expect.poll(async () => (await structure(page))[0].children[0].value).toBe('Zeta')

  // A second replacement shows the new model, not the builder's edited copy
  await page.getByRole('button', { name: 'Replace items', exact: true }).click()
  await expect(deltaValue).toHaveValue('Delta')
  await expect.poll(async () => (await structure(page))[0].children[0].value).toBe('Delta')

  await page.getByRole('button', { name: 'Reset items', exact: true }).click()
  await expect(builder.locator('.qb-item')).toHaveCount(7)
  await expectSummary(page, SEEDED)
})

// ---------------------------------------------------------------------------
// Group controls
// ---------------------------------------------------------------------------

test('QueryBuilder add condition appends a row prefilled with the first column and focuses its field', async ({ page }) => {
  const builder = await open(page)
  const [nameDefaults] = JSON.parse(await page.getByTestId('column-defaults').textContent())
  await groupRow(builder, '0').getByRole('button', { name: 'Přidat podmínku', exact: true }).click()
  await expect(builder.locator('.qb-item')).toHaveCount(8)

  const added = itemRow(builder, '0.children.5')
  // The field selector takes focus, which opens its option menu
  await expect(added.locator('.qb-item__content-field')).toHaveAttribute('data-state', 'open')
  await expect(page.locator('.selector-menu:visible')).toHaveCount(1)
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('.selector-menu'))).toBe(true)
  await expect(builder.locator('.qb-item__content-field[data-state="open"]')).toHaveCount(1)
  await expect.poll(async () => (await structure(page))[0].children[5]).toEqual({
    id: 'generated',
    path: '0.children.5',
    field: 'name',
    comparator: nameDefaults.comparator,
    dataType: nameDefaults.dataType,
    value: null,
  })

  await closeMenus(page)
  await added.locator('.qb-item__content-value input').fill('Omega')
  await expect.poll(async () => (await structure(page))[0].children[5].value).toBe('Omega')

  // In a nested group the row takes that group's next path
  await groupRow(builder, '0.children.4').getByRole('button', { name: 'Přidat podmínku', exact: true }).click()
  await expect(itemRow(builder, '0.children.4.children.2')).toHaveCount(1)
  await expect.poll(async () => (await structure(page))[0].children[4].children.map(row => row.path))
    .toEqual(['0.children.4.children.0', '0.children.4.children.1', '0.children.4.children.2'])
})

test('QueryBuilder add group appends an empty AND group that accepts conditions', async ({ page }) => {
  const builder = await open(page)
  await groupRow(builder, '0').getByRole('button', { name: 'Přidat skupinu', exact: true }).click()
  await expect(builder.locator('.qb-group')).toHaveCount(5)

  const added = builder.locator('.qb-group[data-path="0.children.5"]')
  await expect(added.locator('.qb-group-empty')).toHaveText('Zatím žádné podmínky')
  await expect(groupRow(builder, '0.children.5').locator('.qb-group-condition__option[aria-pressed="true"]')).toHaveText('A')
  await expect.poll(async () => (await structure(page))[0].children[5])
    .toEqual({ id: 'generated', path: '0.children.5', condition: 'AND', children: [] })

  await groupRow(builder, '0.children.5').getByRole('button', { name: 'Přidat podmínku', exact: true }).click()
  await expect(itemRow(builder, '0.children.5.children.0')).toHaveCount(1)
  await expect(added.locator('.qb-group-empty')).toHaveCount(0)
})

test('QueryBuilder maxLevel hides add group below the limit', async ({ page }) => {
  // Without a limit every group, nested ones included, can add a group
  const unlimited = await open(page)
  await expect(unlimited.getByRole('button', { name: 'Přidat skupinu', exact: true })).toHaveCount(4)
  await expect(groupRow(unlimited, '0.children.3').getByRole('button', { name: 'Přidat skupinu', exact: true }))
    .toHaveCount(1)

  const builder = await open(page, '?maxLevel=1')
  await expect(groupRow(builder, '0').getByRole('button', { name: 'Přidat skupinu', exact: true })).toHaveCount(1)
  for (const path of ['0.children.3', '0.children.4']) {
    await expect(groupRow(builder, path).getByRole('button', { name: 'Přidat podmínku', exact: true })).toHaveCount(1)
    await expect(groupRow(builder, path).getByRole('button', { name: 'Přidat skupinu', exact: true })).toHaveCount(0)
  }
  await expect(builder.getByRole('button', { name: 'Přidat skupinu', exact: true })).toHaveCount(1)
})

test('QueryBuilder remove group deletes its subtree and renumbers the later rows', async ({ page }) => {
  const builder = await open(page)
  await expect(groupRow(builder, '0').getByRole('button', { name: 'Odebrat skupinu', exact: true })).toBeDisabled()

  const platform = groupRow(builder, '0.children.3')
  await platform.hover()
  await platform.getByRole('button', { name: 'Odebrat skupinu', exact: true }).click()
  await expect(builder.locator('.qb-item')).toHaveCount(5)
  await expect(builder.locator('.qb-group')).toHaveCount(2)
  await expectSummary(page, 'root@0[Alpha@0.children.0,Beta@0.children.1,Gamma@0.children.2,'
  + 'billing@0.children.3[Invoice@0.children.3.children.0,Payment@0.children.3.children.1]]')
  await expect(builder.locator('.qb-group[data-path="0.children.3"]')).toContainText('Nebo')

  // The renumbered paths remove the intended row
  await itemRow(builder, '0.children.3.children.0').getByRole('button', { name: 'Odebrat podmínku Name', exact: true }).click()
  await expectSummary(page, 'root@0[Alpha@0.children.0,Beta@0.children.1,Gamma@0.children.2,'
  + 'billing@0.children.3[Payment@0.children.3.children.0]]')
  await expect(groupRow(builder, '0').getByRole('button', { name: 'Odebrat skupinu', exact: true })).toBeDisabled()
})

test('QueryBuilder AND/OR toggles the group condition and keeps its negation', async ({ page }) => {
  const builder = await open(page)
  const root = groupRow(builder, '0')
  const and = root.locator('.qb-group-condition__option').filter({ hasText: /^A$/ })
  const or = root.locator('.qb-group-condition__option').filter({ hasText: 'Nebo' })

  await or.click()
  await expect(or).toHaveAttribute('aria-pressed', 'true')
  await expect(and).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(async () => (await structure(page))[0].condition).toBe('OR')
  await and.click()
  await expect(and).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await structure(page))[0].condition).toBe('AND')

  // The security group starts as OR
  const security = groupRow(builder, '0.children.3.children.1').locator('.qb-group-condition__option')
  await security.filter({ hasText: /^A$/ }).click()
  await expect.poll(async () => (await structure(page))[0].children[3].children[1].condition).toBe('AND')
  await expect.poll(async () => (await structure(page))[0].condition).toBe('AND')

  const negation = root.locator('.qb-group-negation')
  await negation.click()
  await expect(negation).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await structure(page))[0].condition).toBe('NOT_AND')
  await or.click()
  await expect.poll(async () => (await structure(page))[0].condition).toBe('NOT_OR')
  await expect(or).toHaveAttribute('aria-pressed', 'true')
  await expect(negation).toHaveAttribute('aria-pressed', 'true')
  await negation.click()
  await expect.poll(async () => (await structure(page))[0].condition).toBe('OR')
})

test('QueryBuilder without editable is read-only but still collapses', async ({ page }) => {
  const builder = await open(page, '?readonly=true')
  await expect(builder.locator('.qb-item')).toHaveCount(7)
  await expect(builder.locator('.query-builder-move-handler')).toHaveCount(0)
  await expect(builder.locator('[data-slot="controls"]')).toHaveCount(0)
  await expect(builder.getByRole('button', { name: /^Přidat/ })).toHaveCount(0)
  await expect(builder.locator('.qb-item__remove, .qb-group-actions__remove')).toHaveCount(0)
  const options = builder.locator('.qb-group-condition__option')
  await expect(options).toHaveCount(8)
  for (const option of await options.all()) {
    await expect(option).toBeDisabled()
  }
  const negation = builder.locator('.qb-group-negation').first()
  await expect(negation).toBeDisabled()
  await negation.click({ force: true })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  expect((await structure(page))[0].condition).toBe('AND')
  await expect(negation).toHaveAttribute('aria-pressed', 'false')

  const alpha = itemRow(builder, '0.children.0')
  await alpha.locator('.qb-item__content-field').click()
  await expect(page.locator('.selector-menu:visible')).toHaveCount(0)
  await expect(alpha.locator('.qb-item__content-value input')).not.toBeEditable()
  // (WebKit goes back in history on a Backspace that edits nothing: stop only that default, after the page's handlers)
  await page.evaluate(() => window.addEventListener('keydown', event => {
    if (event.key === 'Backspace') {
      event.preventDefault()
    }
  }, { once: true }))
  await alpha.locator('.qb-item__content-value input').press('Backspace')
  await expect.poll(async () => summarize(await structure(page))).toBe(SEEDED)
  expect((await structure(page))[0].children[0].value).toBe('Alpha')

  // Collapse is not an edit
  const billing = groupRow(builder, '0.children.4')
  await billing.getByRole('button', { name: 'Sbalit', exact: true }).click()
  await expect(builder.locator('.qb-item')).toHaveCount(5)
  await billing.getByRole('button', { name: 'Rozbalit', exact: true }).click()
  await expect(builder.locator('.qb-item')).toHaveCount(7)
})

// ---------------------------------------------------------------------------
// Conditions
// ---------------------------------------------------------------------------

test('QueryBuilder field change resets comparator and data type and clears a value of another type', async ({ page }) => {
  const builder = await open(page)
  const defaults = Object.fromEntries(JSON.parse(await page.getByTestId('column-defaults').textContent())
    .map(column => [column.field, column]))
  const alpha = itemRow(builder, '0.children.0')

  async function pickField(label) {
    await alpha.locator('.qb-item__content-field').click()
    const menu = page.locator('.selector-menu:visible')
    await expect(menu).toHaveCount(1)
    await menu.getByText(label, { exact: true }).click()
    await closeMenus(page)
  }

  async function alphaModel() {
    return (await structure(page))[0].children[0]
  }

  // string → string keeps the value
  await pickField('City')
  await expect.poll(alphaModel).toMatchObject({
    field: 'city',
    comparator: defaults.city.comparator,
    dataType: 'string',
    value: 'Alpha',
  })
  await expect(alpha.locator('.qb-item__content-value input')).toHaveValue('Alpha')

  // string → number clears it and swaps the input
  await pickField('Amount')
  await expect.poll(alphaModel).toEqual({
    id: 'Alpha',
    path: '0.children.0',
    field: 'amount',
    comparator: defaults.amount.comparator,
    dataType: 'number',
    value: null,
  })
  await expect(alpha.locator('.qb-item__content-value input')).toHaveValue('')
  await alpha.locator('.qb-item__content-value input').fill('42')
  await expect.poll(async () => (await alphaModel()).value).toBe(42)

  await pickField('Name')
  await expect.poll(alphaModel).toMatchObject({
    field: 'name',
    comparator: defaults.name.comparator,
    dataType: 'string',
    value: null,
  })
})

test('QueryBuilder remove condition deletes the row and renumbers its siblings', async ({ page }) => {
  const builder = await open(page)
  await itemRow(builder, '0.children.1').getByRole('button', { name: 'Odebrat podmínku Name', exact: true }).click()
  await expect(builder.locator('.qb-item')).toHaveCount(6)
  await expectSummary(page, 'root@0[Alpha@0.children.0,Gamma@0.children.1,'
  + 'platform@0.children.2[Web@0.children.2.children.0,security@0.children.2.children.1[Login@0.children.2.children.1.children.0]],'
  + 'billing@0.children.3[Invoice@0.children.3.children.0,Payment@0.children.3.children.1]]')
  await expect(itemRow(builder, '0.children.1').locator('.qb-item__content-value input')).toHaveValue('Gamma')

  // Later removals by the renumbered paths hit the intended rows. The remove
  // button takes part in the tab order and works from the keyboard
  const gammaRemove = itemRow(builder, '0.children.1').getByRole('button', { name: 'Odebrat podmínku Name', exact: true })
  await expect(gammaRemove).not.toHaveAttribute('tabindex', '-1')
  await gammaRemove.focus()
  await page.keyboard.press('Enter')
  await expect(builder.locator('.qb-item')).toHaveCount(5)
  await itemRow(builder, '0.children.1.children.0').getByRole('button', { name: 'Odebrat podmínku Name', exact: true }).click()
  await expectSummary(page, 'root@0[Alpha@0.children.0,'
  + 'platform@0.children.1[security@0.children.1.children.0[Login@0.children.1.children.0.children.0]],'
  + 'billing@0.children.2[Invoice@0.children.2.children.0,Payment@0.children.2.children.1]]')
  await expect(builder.locator('.qb-item')).toHaveCount(4)
})

// ---------------------------------------------------------------------------
// QueryBuilderInline
// ---------------------------------------------------------------------------

function inlineEditor(page) {
  return page.locator('.menu:visible').filter({ has: page.locator('.qb-item-editor') })
}

test('QueryBuilderInline add first condition adds a prefilled condition and opens its editor on the field', async ({ page }) => {
  await open(page)
  const [nameDefaults] = JSON.parse(await page.getByTestId('column-defaults').textContent())
  const inline = page.getByTestId('inline-first')
  await inline.getByRole('button', { name: 'Přidat první podmínku', exact: true }).click()
  await expect(inline.locator('.add-first-condition')).toHaveCount(0)
  await expect(inline.locator('li.qb-item')).toHaveCount(1)
  await expect(inlineEditor(page)).toHaveCount(1)
  // An empty condition focuses its field selector
  await expect(inlineEditor(page).locator('.qb-item__content-field')).toHaveAttribute('data-state', 'open')
  await expect.poll(async () => (await structure(page, 'inline-first-structure'))[0].children).toEqual([{
    id: 'generated',
    path: '0.children.0',
    field: 'name',
    comparator: nameDefaults.comparator,
    dataType: nameDefaults.dataType,
    value: null,
  }])
})

test('QueryBuilderInline editor applies on Enter, validates an empty value and removes it on close', async ({ page }) => {
  await open(page)
  const inline = page.getByTestId('inline-first')
  await inline.getByRole('button', { name: 'Přidat první podmínku', exact: true }).click()
  const editor = inlineEditor(page)
  await expect(editor).toHaveCount(1)
  // Its focused field opens the option menu; the first Escape closes only that
  await expect(page.locator('.selector-menu:visible')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.locator('.selector-menu:visible')).toHaveCount(0)
  await expect(editor).toHaveCount(1)
  const value = editor.locator('.qb-item__content-value input')
  await value.fill('Alpha')
  await value.press('Enter')
  await expect(page.locator('.menu:visible')).toHaveCount(0)
  const chip = inline.locator('li.qb-item').first()
  await expect(chip).toContainText('Name')
  await expect(chip.locator('.qb-item__value')).toHaveText('Alpha')
  await expect.poll(async () => (await structure(page, 'inline-first-structure'))[0].children[0].value).toBe('Alpha')

  // The editor works on a copy until it closes; closing it commits (there is no cancel)
  await chip.click()
  await expect(editor).toHaveCount(1)
  await expect(value).toHaveValue('Alpha')
  await value.fill('Beta')
  // Let any write-through render before checking that the model and chip kept the old value
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  expect((await structure(page, 'inline-first-structure'))[0].children[0].value).toBe('Alpha')
  await expect(chip.locator('.qb-item__value')).toHaveText('Alpha')
  await closeMenus(page)
  await expect(chip.locator('.qb-item__value')).toHaveText('Beta')
  await expect.poll(async () => (await structure(page, 'inline-first-structure'))[0].children[0].value).toBe('Beta')

  // A new empty condition: Enter keeps the editor open with the required message
  await inline.locator('.close-bracket').last().click()
  await expect(inline.locator('li.qb-item')).toHaveCount(2)
  await expect(editor).toHaveCount(1)
  await expect(editor.locator('.qb-item-editor__item')).toHaveAttribute('data-path', '0.children.1')
  // Its focused field opens the option menu; the first Escape closes only that
  await expect(page.locator('.selector-menu:visible')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.locator('.selector-menu:visible')).toHaveCount(0)
  await expect(editor).toHaveCount(1)
  await value.press('Enter')
  await expect(editor).toHaveCount(1)
  await expect(editor).toContainText('Povinné')

  // Closing it with no value removes the condition
  await closeMenus(page)
  await expect(inline.locator('li.qb-item')).toHaveCount(1)
  await expect.poll(async () => summarize(await structure(page, 'inline-first-structure')))
    .toBe('generated@0[generated@0.children.0]')
  expect((await structure(page, 'inline-first-structure'))[0].children[0].value).toBe('Beta')
})

test('QueryBuilderInline remove keeps a group with other conditions and shows the root condition only for several rows', async ({ page }) => {
  await open(page)
  const inline = page.getByTestId('inline-nested')
  const testId = 'inline-nested-structure'
  const chip = text => inline.locator('li.qb-item').filter({ hasText: text })
  await expect(inline.locator('.condition-btn[data-root]')).toHaveCount(1)

  await chip('Xray').getByRole('button', { name: 'Odebrat podmínku Name', exact: true }).click()
  await expectSummary(page, 'root@0[A@0.children.0,G@0.children.1[Y@0.children.1.children.0],B@0.children.2]', testId)
  await expect(page.locator('.menu:visible')).toHaveCount(0)
  await expect(chip('Yankee')).toHaveAttribute('data-path', '0.children.1.children.0')

  await chip('Yankee').getByRole('button', { name: 'Odebrat podmínku Name', exact: true }).click()
  await expectSummary(page, 'root@0[A@0.children.0,B@0.children.1]', testId)
  await expect(inline.locator('.condition-btn[data-root]')).toHaveCount(1)
  // The emptied group went; the rendered Bravo chip follows its renumbered model path
  await expect(inline.locator('li.qb-item')).toHaveText([/Alpha/, /Bravo/])
  await expect(chip('Bravo')).toHaveAttribute('data-path', '0.children.1')

  await chip('Alpha').getByRole('button', { name: 'Odebrat podmínku Name', exact: true }).click()
  await expectSummary(page, 'root@0[B@0.children.0]', testId)
  await expect(inline.locator('.condition-btn[data-root]')).toHaveCount(0)
  await expect(page.locator('.menu:visible')).toHaveCount(0)
})
