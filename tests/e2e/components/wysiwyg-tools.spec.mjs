import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

async function openEditor(page, query = '') {
  await gotoHydrated(page, `/components/wysiwyg?isolated=true${query}`)
  const editor = page.locator('.tiptap[contenteditable=true]')
  await expect(editor).toBeVisible()

  return editor
}

async function startFresh(page, editor) {
  await editor.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Backspace')
}

test('slash commands filter and act on the current line without submitting', async ({ page }) => {
  const editor = await openEditor(page, '&preset=comment')
  await startFresh(page, editor)
  await page.keyboard.type('/h')
  const insert = page.getByRole('listbox', { name: 'Commands' })
  await expect(insert).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Next steps')
  await expect(editor.locator('h2')).toHaveText('Next steps')
  await page.keyboard.press('Shift+Enter')
  await page.keyboard.type('/task')
  await insert.getByRole('option', { name: /Task list/ }).click()
  await page.keyboard.type('Review')
  await expect(editor.locator('[data-type=taskList] p')).toHaveText('Review')
  await expect(editor).not.toContainText('/task')
})

test('Escape preserves a literal slash, code and paths stay ordinary text', async ({ page }) => {
  const editor = await openEditor(page)
  await startFresh(page, editor)
  await page.keyboard.type('/')
  await expect(page.getByRole('listbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toBeHidden()
  await expect(editor).toHaveText('/')
  await page.keyboard.type('usr')
  await expect(page.getByRole('listbox')).toBeHidden()
  await page.keyboard.type('/local')
  await expect(page.getByRole('listbox')).toBeHidden()
  await page.keyboard.press('Enter')
  await page.keyboard.type('/code')
  await page.keyboard.press('Enter')
  await page.keyboard.type('/task')
  await expect(editor.locator('pre')).toContainText('/task')
  await expect(page.getByRole('listbox')).toBeHidden()
})

test('selection formatting preserves text and the outline moves the caret', async ({ page }) => {
  const editor = await openEditor(page)
  await editor.locator('h2').first().dblclick()
  const selection = page.getByRole('toolbar', { name: 'Format selection' })
  await selection.getByRole('button', { name: 'Bold', exact: true }).click()
  await expect(editor.locator('h2 strong')).toHaveText('notes')
  await page.keyboard.press('ControlOrMeta+/')
  await page.getByRole('button', { name: 'Outline', exact: true }).click()
  await page.getByRole('combobox').fill('changed')
  await page.keyboard.press('Enter')
  await expect(editor).toBeFocused()
  await page.keyboard.type('New ')
  await expect(editor.locator('h3')).toHaveText('New What changed')
})

test('find, step, match case and undo a replacement batch', async ({ page }) => {
  const editor = await openEditor(page, '&emitOnBlur=true')
  await startFresh(page, editor)
  await page.keyboard.type('River river river')
  await page.keyboard.press('ControlOrMeta+f')
  const find = page.getByRole('search', { name: 'Find and replace' })
  const input = find.getByRole('textbox', { name: 'Find and replace' })
  await input.fill('river')
  await expect(find.getByRole('status')).toHaveText('1 / 3')
  await input.press('Shift+Enter')
  await expect(find.getByRole('status')).toHaveText('3 / 3')
  await find.getByRole('button', { name: 'Match case' }).click()
  await expect(editor.locator('.wysiwyg-match')).toHaveCount(2)
  await find.getByRole('button', { name: 'Replace', exact: true }).click()
  await find.getByRole('textbox', { name: 'Replace with' }).fill('stream')
  await find.getByRole('button', { name: 'Replace all' }).click()
  await expect(editor).toHaveText('River stream stream')
  await page.keyboard.press('Escape')
  await expect(editor).toBeFocused()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(editor).toHaveText('River river river')
  await expect(editor.locator('.wysiwyg-match')).toHaveCount(0)
})

test('read-only pages have no editing controls', async ({ page }) => {
  await gotoHydrated(page, '/components/wysiwyg?isolated=true&preset=readonly')
  await expect(page.locator('.tiptap[contenteditable=false]')).toBeVisible()
  await expect(page.locator('.wysiwyg-sink')).toHaveCount(0)
})

test('an unmatched slash command cannot submit a comment', async ({ page }) => {
  await gotoHydrated(page, '/components/wysiwyg?preset=comment')
  const editor = page.locator('.tiptap[contenteditable=true]')
  await startFresh(page, editor)
  await page.keyboard.type('/zzzzz')
  const insert = page.getByRole('listbox', { name: 'Commands' })
  await expect(insert).toHaveText('No matches')
  await page.keyboard.press('Enter')
  await expect(insert).toBeVisible()
  await expect(editor).toHaveText('/zzzzz')
  const events = page.getByTestId('playground-events')
  await expect(events).not.toContainText('@submit')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Enter')
  await expect(events).toContainText('@submit: /zzzzz')
})

test('Replace starts at the selected occurrence', async ({ page }) => {
  const editor = await openEditor(page)
  await startFresh(page, editor)
  await page.keyboard.type('first river second river')
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Shift+ArrowLeft')
  }

  await page.keyboard.press('ControlOrMeta+f')
  const find = page.getByRole('search', { name: 'Find and replace' })
  await expect(find.getByRole('status')).toHaveText('2 / 2')
  await find.getByRole('button', { name: 'Replace', exact: true }).click()
  const replacement = find.getByRole('textbox', { name: 'Replace with' })
  await replacement.fill('stream')
  await replacement.press('Enter')
  await expect(editor).toHaveText('first river second stream')
})

test('Find reveals a collapsed match only while it is active', async ({ page }) => {
  const editor = await openEditor(page)
  const details = editor.locator('[data-type=detailsContent]')
  await expect(details).toBeHidden()
  await editor.focus()
  await page.keyboard.press('ControlOrMeta+f')
  const find = page.getByRole('search', { name: 'Find and replace' })
  const input = find.getByRole('textbox', { name: 'Find and replace' })
  await input.fill('codemod')
  await expect(details.locator('.wysiwyg-match.is-current')).toBeInViewport()
  await input.fill('release')
  await expect(details).toBeHidden()
  await input.fill('codemod')
  await expect(details).toBeVisible()
  await input.press('Escape')
  await expect(details).toBeHidden()
})

test('typing immediately after a replacement has its own undo step', async ({ page }) => {
  const editor = await openEditor(page)
  await startFresh(page, editor)
  await page.keyboard.type('Foo')
  await page.keyboard.press('ControlOrMeta+f')
  const find = page.getByRole('search', { name: 'Find and replace' })
  await find.getByRole('textbox', { name: 'Find and replace' }).fill('Foo')
  await find.getByRole('button', { name: 'Replace', exact: true }).click()
  const replacement = find.getByRole('textbox', { name: 'Replace with' })
  await replacement.fill('Beta')
  await replacement.press('Enter')
  await replacement.press('Escape')
  await expect(editor).toBeFocused()
  await page.keyboard.type('!')
  await expect(editor).toHaveText('Beta!')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(editor).toHaveText('Beta')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(editor).toHaveText('Foo')
})

test('a centered article keeps the drop close to the pointer after wrapping', async ({ page }) => {
  await page.setViewportSize({ width: 1050, height: 1040 })

  async function drop(offset) {
    const editor = await openEditor(page, '&preset=text-around-images')
    const image = editor.getByAltText('Release dashboard')
    await expect(editor.locator('.wysiwyg-free-gap').first()).toBeAttached()
    const box = await image.boundingBox()
    const paragraph = await editor.locator('p').nth(1).boundingBox()
    const grabX = Math.floor(box.x) + 50
    await page.mouse.move(grabX, Math.floor(box.y) + 40)
    await page.mouse.down()
    await page.mouse.move(450, Math.round(paragraph.y + 52 + offset))
    const ghost = page.locator('.wysiwyg-drag-ghost')
    await expect(ghost).toBeVisible()
    await expect.poll(async () => (await ghost.boundingBox()).x).toBeCloseTo(450 - grabX + box.x, 1)
    const preview = await ghost.boundingBox()
    await page.mouse.up()
    await expect(image).toBeVisible()
    const dropped = await image.boundingBox()
    const lineHeight = await editor.evaluate(el => Number.parseFloat(getComputedStyle(el).lineHeight))
    expect(Math.abs(dropped.x - preview.x)).toBeLessThan(1)

    return { y: dropped.y, target: preview.y, lineHeight }
  }

  const { y, target, lineHeight } = await drop(0)
  const distance = Math.abs(y - target)
  expect(distance).toBeLessThan(lineHeight)

  // In a centered editor, moving the image by one line can change the
  // article height and move both lines away from the pointer. If the
  // half-line bound is impossible, verify the closest reachable drop.
  if (distance >= lineHeight / 2) {
    const above = await drop(-lineHeight / 2)
    const below = await drop(lineHeight / 2)
    expect(above.y).toBeLessThan(target)
    expect(below.y).toBeGreaterThan(target)
    expect(distance).toBeLessThanOrEqual(Math.min(target - above.y, below.y - target))
  }
})

test('returning to a dismissed slash command keeps it literal', async ({ page }) => {
  const editor = await openEditor(page)
  await startFresh(page, editor)
  await page.keyboard.type('/h2')
  const menu = page.getByRole('listbox', { name: 'Commands' })
  await expect(menu).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Enter')
  await page.keyboard.type('line two')
  await page.keyboard.press('ArrowUp')
  await expect(menu).toBeHidden()
  await page.keyboard.press('Enter')
  await expect(editor.locator('p').first()).toHaveText('/h2')
  await expect(editor.locator('h2')).toHaveCount(0)
  await page.keyboard.type('/')
  await expect(menu).toBeVisible()
})

async function openReplace(page, text) {
  await page.keyboard.press('ControlOrMeta+f')
  const find = page.getByRole('search', { name: 'Find and replace' })
  if (text) {
    await find.getByRole('textbox', { name: 'Find and replace' }).fill(text)
  }
  await find.getByRole('button', { name: 'Replace', exact: true }).click()

  return find.getByRole('textbox', { name: 'Replace with' })
}

test('Replace all follows each match’s formatting even with bold queued at the caret', async ({ page }) => {
  const editor = await openEditor(page)
  await startFresh(page, editor)
  await page.keyboard.press('ControlOrMeta+i')
  await page.keyboard.type('foo')
  await page.keyboard.press('ControlOrMeta+i')
  await page.keyboard.type(' foo foo')
  await page.keyboard.press('ControlOrMeta+b')
  const replacement = await openReplace(page, 'foo')
  await replacement.fill('bar')
  await page.getByRole('button', { name: 'Replace all' }).click()
  await expect(editor).toHaveText('bar bar bar')
  await expect(editor.locator('em')).toHaveText('bar')
  await expect(editor.locator('strong')).toHaveCount(0)
})

test('Enter confirms IME text before it can replace the match', async ({ page }) => {
  const editor = await openEditor(page)
  await startFresh(page, editor)
  await page.keyboard.type('Hello Alice')
  const replacement = await openReplace(page, 'Alice')
  await replacement.focus()
  await replacement.dispatchEvent('compositionstart')
  await replacement.evaluate(el => {
    el.value = '王'
    el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, data: el.value }))
  })
  await replacement.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true })
  await expect(editor).toHaveText('Hello Alice')
  await replacement.dispatchEvent('compositionend', { data: '王' })
  await replacement.press('Enter')
  await expect(editor).toHaveText('Hello 王')
})

test('Replace honors an overlapping selection and Replace all consumes each character once', async ({ page }) => {
  const editor = await openEditor(page)
  await startFresh(page, editor)
  await page.keyboard.type('banana')
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Shift+ArrowLeft')
  }
  const replacement = await openReplace(page)
  await expect(page.getByRole('search').getByRole('status')).toHaveText('2 / 2')
  await replacement.fill('XYZ')
  await replacement.press('Enter')
  await expect(editor).toHaveText('banXYZ')
  await replacement.press('Escape')
  await expect(editor).toBeFocused()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(editor).toHaveText('banana')
  const all = await openReplace(page, 'ana')
  await all.fill('X')
  await page.getByRole('button', { name: 'Replace all' }).click()
  await expect(editor).toHaveText('bXna')
})

test('releasing before the next animation frame uses the same line as a settled drag', async ({ page }) => {
  await page.setViewportSize({ width: 1050, height: 1040 })
  const editor = await openEditor(page, '&preset=text-around-images')
  const image = editor.getByAltText('Release dashboard')
  await expect(editor.locator('.wysiwyg-free-gap').first()).toBeAttached()
  const box = await image.boundingBox()
  const paragraph = await editor.locator('p').nth(1).boundingBox()
  const ghost = page.locator('.wysiwyg-drag-ghost')

  async function drop(y, fast) {
    await page.mouse.move(Math.floor(box.x) + 50, Math.floor(box.y) + 40)
    await page.mouse.down()
    if (fast) {
      // Dispatch both in one turn so no browser can paint the preview first.
      await page.evaluate(clientY => {
        for (const type of ['pointermove', 'pointerup']) {
          document.dispatchEvent(new PointerEvent(type, {
            clientX: 450,
            clientY,
            button: 0,
            buttons: type === 'pointermove' ? 1 : 0,
            pointerType: 'mouse',
            bubbles: true,
          }))
        }
      }, y)
    } else {
      await page.mouse.move(450, y)
      await expect(ghost).toBeVisible()
      await expect.poll(async () => Math.floor((await ghost.boundingBox()).x)).toBe(400)
    }

    await page.mouse.up()
    await expect(ghost).toHaveCount(0)
    await expect(image).toBeVisible()
    const position = await image.boundingBox()
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(() => image.boundingBox()).toEqual(box)

    return position
  }

  for (const offset of [150, 210]) {
    const y = Math.round(paragraph.y + offset)
    const settled = await drop(y, false)
    expect(await drop(y, true)).toEqual(settled)
  }
})

test('replacing a complete link label preserves its destination and undo', async ({ page }) => {
  const editor = await openEditor(page)
  const link = editor.locator('a[href="https://example.com/breaking-changes"]')
  await editor.focus()
  const replacement = await openReplace(page, 'breaking-changes guide')
  await replacement.fill('migration guide')
  await replacement.press('Enter')
  await expect(link).toHaveText('migration guide')
  await replacement.press('Escape')
  await expect(editor).toBeFocused()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(link).toHaveText('breaking-changes guide')
})

test('Replace all keeps mixed formatting and skips unchanged matches', async ({ page }) => {
  const editor = await openEditor(page)
  await startFresh(page, editor)
  await page.keyboard.press('ControlOrMeta+b')
  await page.keyboard.type('foo')
  await page.keyboard.press('ControlOrMeta+b')
  await page.keyboard.type('bar')
  const replacement = await openReplace(page, 'foobar')
  await replacement.fill('foobar')
  const all = page.getByRole('button', { name: 'Replace all' })
  await all.click()
  await expect(editor.locator('strong')).toHaveText('foo')
  await replacement.fill('FOOBAR')
  await all.click()
  await expect(editor).toHaveText('FOOBAR')
  await expect(editor.locator('strong')).toHaveText('FOO')
})

test('Code Block protects embedded images and files throughout the paragraph', async ({ page }) => {
  const editor = await openEditor(page)
  await editor.locator('p').nth(1).click({ position: { x: 12, y: 12 } })
  await page.keyboard.press('ControlOrMeta+/')
  await page.getByRole('combobox').fill('code block')
  await expect(page.getByRole('option', { name: /Code block/i })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(editor).toBeFocused()
  await expect(page.getByRole('button', { name: 'Code block', exact: true })).toBeDisabled()
  await page.keyboard.press('ControlOrMeta+Alt+c')
  await expect(editor.getByAltText('Release dashboard')).toBeVisible()
  await expect(editor.locator('.wysiwyg-file')).toBeVisible()
})

test('opening Find mid-drag leaves the image visible after drop', async ({ page }) => {
  const editor = await openEditor(page, '&preset=text-around-images')
  await expect(editor.locator('.wysiwyg-free-gap').first()).toBeAttached()
  await editor.focus()
  const image = editor.getByAltText('Release dashboard')
  const box = await image.boundingBox()
  await page.mouse.move(box.x + 80, box.y + 80)
  await page.mouse.down()
  await page.mouse.move(box.x + 170, box.y + 100)
  const ghost = page.locator('.wysiwyg-drag-ghost')
  await expect(ghost).toBeVisible()
  await page.keyboard.press('ControlOrMeta+f')
  await expect(page.getByRole('search')).toBeVisible()
  await expect(ghost).toBeVisible()
  await page.mouse.up()
  await expect(ghost).toHaveCount(0)
  await expect(image).toBeVisible()
  await expect(editor).not.toHaveClass(/is-live-dragging/)
  await expect.poll(async () => (await image.boundingBox()).x).toBeGreaterThan(box.x + 70)
})

test('Outline opens collapsed details before placing the caret in a heading', async ({ page }) => {
  const editor = await openEditor(page)
  const toggle = editor.locator('[data-type=details] > button')
  const content = editor.locator('[data-type=detailsContent]')
  await toggle.click()
  await content.locator('p').first().click()
  await page.keyboard.press('ControlOrMeta+/')
  await page.getByRole('combobox').fill('heading 2')
  await page.keyboard.press('Enter')
  await expect(content.locator('h2')).toBeVisible()
  await toggle.click()
  await expect(content).toBeHidden()
  await editor.locator('h2').first().click()
  await page.keyboard.press('ControlOrMeta+/')
  await page.getByRole('button', { name: 'Outline', exact: true }).click()
  await page.getByRole('combobox').fill('Native Temporal')
  await page.keyboard.press('Enter')
  await expect(content.locator('h2')).toBeVisible()
  await expect(editor).toBeFocused()
  await page.keyboard.type('New ')
  await expect(content.locator('h2')).toHaveText(/^New Native Temporal/)
  await expect(editor.locator('summary')).toHaveText('Migration notes')
})

test('striking an entire task changes the saved marker and undo restores it', async ({ page }) => {
  await gotoHydrated(page, '/components/wysiwyg?preset=full')
  const editor = page.locator('.tiptap[contenteditable=true]')
  const task = editor.locator('[data-type=taskList] > li').nth(2)
  const title = task.locator('p')
  const model = page.getByTestId('demo-wysiwyg-value')
  await title.click()
  await title.selectText()
  await expect(page.getByRole('toolbar', { name: 'Format selection' })).toBeVisible()
  await page.keyboard.press('ControlOrMeta+Shift+s')
  await expect(title.locator('s')).toHaveText('ImageZoomPreview drawing tools')
  await expect(model).toContainText('- [-] ImageZoomPreview drawing tools')
  await expect(task.getByRole('checkbox')).not.toBeChecked()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(model).toContainText('- [ ] ImageZoomPreview drawing tools')
  await expect(title.locator('s')).toHaveCount(0)
})

test('typing a cancelled marker strikes just this task', async ({ page }) => {
  const editor = await openEditor(page)
  for (const prefix of ['[-] ', '- [-] ', '1. [-] ']) {
    await startFresh(page, editor)
    await page.keyboard.type(`${prefix}Skip`)
    await page.keyboard.press('Enter')
    await page.keyboard.type('Keep')
    const tasks = editor.locator('[data-type=taskList] > li p')
    await expect(tasks).toHaveText(['Skip', 'Keep'])
    await expect(tasks.locator('s')).toHaveText('Skip')
  }
})

test('a cancelled prefix applies to existing text and stays on its own comment task', async ({ page }) => {
  const editor = await openEditor(page, '&preset=comment')
  await startFresh(page, editor)
  await page.keyboard.type('Skip')
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('ArrowLeft')
  }
  await page.keyboard.type('[-] ')
  const tasks = editor.locator('[data-type=taskList] > li p')
  await expect(tasks.locator('s')).toHaveText('Skip')
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('ArrowRight')
  }
  await page.keyboard.press('Shift+Enter')
  await page.keyboard.type('Keep')
  await expect(tasks).toHaveText(['Skip', 'Keep'])
  await expect(tasks.locator('s')).toHaveText('Skip')
})
