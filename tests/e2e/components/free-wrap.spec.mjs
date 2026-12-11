import { expect, test } from '@playwright/test'
import { buildSync } from 'esbuild'

// Run the actual extensions in a small editor with deterministic box sizes.
const script = buildSync({
  stdin: {
    resolveDir: import.meta.dirname,
    contents: `
      import { Editor, Node } from '@tiptap/core'
      import StarterKit from '@tiptap/starter-kit'
      import { freeWrap } from '../../../packages/ExtendedUI/app/extensions/free-wrap'
      import { liveDrag } from '../../../packages/ExtendedUI/app/extensions/live-drag'

      window.isNil = value => value == null
      const image = Node.create({
        name: 'wysiwygImage', inline: true, group: 'inline', atom: true,
        addAttributes: () => ({ float: { default: 'free' }, freeX: { default: 0 }, height: { default: 80 } }),
        renderHTML: () => ['span', { class: 'photo' }, ['img']],
      })
      const photo = { type: 'wysiwygImage' }
      const text = { type: 'text', text: 'one two three four five six seven eight '.repeat(5) }
      window.editor = new Editor({
        element: document.body,
        extensions: [StarterKit, image, freeWrap(), liveDrag({ selector: '.photo', types: ['wysiwygImage'] })],
        content: { type: 'doc', content: Array.from({ length: 6 }, (_, index) => ({
          type: 'paragraph', content: [0, 4].includes(index) ? [photo, text] : [text],
        })) },
      })
    `,
  },
  bundle: true,
  write: false,
}).outputFiles[0].text

test.beforeEach(async ({ page }) => {
  await page.setContent(`<style>
    body { margin: 0; width: 1800px; min-height: 1600px }
    .tiptap { margin-left: 100px; width: 600px; font: 16px/20px monospace }
    p { position: relative; margin: 0; min-height: 100px }
    .photo { position: absolute; left: var(--free-left); top: var(--free-top) }
    .photo, img { display: block; width: 200px; height: 80px }
    .is-lifted { display: none }
    .wysiwyg-free-gap { display: inline-block; height: 1px; pointer-events: none }
    .wysiwyg-drag-ghost { position: fixed; top: 0; left: 0; pointer-events: none }
  </style>`)
  await page.addScriptTag({ content: script })
  await expect(page.locator('p').nth(4).locator('.wysiwyg-free-gap').first()).toBeAttached()
})

async function grabPhoto(page) {
  const box = await page.locator('.photo').last().boundingBox()
  // Playwright sends integer mouse coordinates in Firefox, while text lines
  // (and thus the image) can start on a half pixel.
  const y = Math.floor(box.y) + 10
  await page.mouse.move(box.x + 10, y)
  await page.mouse.down()

  return y - box.y
}

async function drag(page) {
  await grabPhoto(page)
  await page.mouse.move(350, 220)

  return page.locator('.wysiwyg-drag-ghost')
}

test('wraps a later paragraph while another free image remains above', async ({ page }) => {
  const ghost = await drag(page)
  const gaps = page.locator('p').nth(2).locator('.wysiwyg-free-gap')

  await expect(gaps.first()).toBeAttached()
  await page.locator('.tiptap').evaluate(el => {
    el.style.width = '380px'
  })
  await expect.poll(async () => (await ghost.boundingBox()).x).toBe(280)
  await page.evaluate(() => window.scrollTo(60, 0))
  await expect.poll(async () => (await ghost.boundingBox()).x).toBe(220)
  await page.mouse.up()
  await expect(ghost).toHaveCount(0)
  await expect.poll(async () => (await page.locator('.photo').last().boundingBox()).x).toBe(220)
})

test('moves the grabbed point continuously between text lines', async ({ page }) => {
  const grabY = await grabPhoto(page)
  const ghost = page.locator('.wysiwyg-drag-ghost')

  for (const delta of [0, 1, 4, 9, 14, 21, 3]) {
    await page.mouse.move(350 + delta, 220 + delta)
    await expect.poll(() => ghost.boundingBox()).toMatchObject({
      x: 340 + delta,
      y: 220 + delta - grabY,
    })
  }

  await page.mouse.up()
})

test('moving down past an earlier image keeps the gap under the pointer', async ({ page }) => {
  await page.evaluate(() => {
    const { view } = window.editor
    view.dispatch(view.state.tr.insertText('one two three four five '.repeat(24), 2))
  })
  const photo = page.locator('.photo').last()
  const grabY = await grabPhoto(page)

  const ghost = page.locator('.wysiwyg-drag-ghost')
  const gaps = page.locator('.wysiwyg-free-gap')
  for (const top of [62, 102, 162, 222, 282]) {
    await page.mouse.move(350, top + 10)
    await expect.poll(async () => (await ghost.boundingBox()).y).toBe(top + 10 - grabY)

    // The first image sits on the left. Only the moving image needs gaps
    // spanning the middle of the column.
    const rows = await gaps.evaluateAll(els => els.map(el => el.getBoundingClientRect())
      .filter(rect => rect.left < 440 && rect.right > 440)
      .map(rect => rect.top))
    expect(rows.length).toBeGreaterThan(0)
    expect(rows[0]).toBeGreaterThanOrEqual(top - 10)
    expect(rows[0]).toBeLessThan(top + 20)
  }

  await page.mouse.up()
  await expect(photo).toBeVisible()
  expect(Math.abs((await photo.boundingBox()).y - 282)).toBeLessThan(10)
})

test('keeps wrapped lines in place on drop in a centered editor', async ({ page }) => {
  await page.addStyleTag({ content: `
    .tiptap { position: absolute; top: 50%; transform: translateY(-50%) }
    p { min-height: 0 }
  ` })
  const photo = page.locator('.photo').last()
  const box = await photo.boundingBox()
  const paragraph = page.locator('p').nth(2)
  const target = await paragraph.boundingBox()

  await page.mouse.move(box.x + 10, box.y + 10)
  await page.mouse.down()
  await page.mouse.move(350, target.y + 37)

  const gaps = paragraph.locator('.wysiwyg-free-gap')
  await expect(gaps.first()).toBeAttached()
  const lines = () => gaps.evaluateAll(els => els.map(el => el.getBoundingClientRect().top))
  const before = await lines()
  // Let any resizing caused by the preview feed back into the editor.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  expect(await lines()).toEqual(before)

  await page.mouse.up()
  await expect(photo).toBeVisible()
  expect(await lines()).toEqual(before)
})

for (const cancel of ['Escape', 'pointercancel']) {
  test(`${cancel} restores the document and removes drag gaps`, async ({ page }) => {
    const before = await page.evaluate(() => window.editor.getJSON())
    const ghost = await drag(page)
    await expect(ghost).toBeVisible()

    if (cancel === 'Escape') {
      await page.keyboard.press(cancel)
    } else {
      await page.evaluate(() => document.dispatchEvent(new PointerEvent('pointercancel')))
    }

    await expect(ghost).toHaveCount(0)
    await expect(page.locator('p').nth(2).locator('.wysiwyg-free-gap')).toHaveCount(0)
    expect(await page.evaluate(() => window.editor.getJSON())).toEqual(before)
  })
}

test('scrolling moves the wrapping to the paragraph under the ghost', async ({ page }) => {
  const ghost = await drag(page)
  const gaps = page.locator('p').nth(2).locator('.wysiwyg-free-gap')
  await expect(gaps.first()).toBeAttached()
  const top = (await ghost.boundingBox()).y
  await page.evaluate(() => window.scrollTo(0, 100))
  await expect(gaps).toHaveCount(0)
  await expect(page.locator('p').nth(3).locator('.wysiwyg-free-gap').first()).toBeAttached()
  await expect.poll(async () => (await ghost.boundingBox()).y).toBe(top)
  await page.mouse.up()
})

for (const side of ['left', 'right']) {
  test(`reserves the entire ${side} side below 120px of usable space`, async ({ page }) => {
    for (const width of [119, 120]) {
      const remaining = await page.evaluate(({ side, width }) => {
        const { view } = window.editor
        const offset = (width + 8) / 400
        const freeX = side === 'left' ? offset : 1 - offset
        view.dispatch(view.state.tr.setNodeMarkup(1, undefined, { float: 'free', freeX }))

        return new Promise(resolve => requestAnimationFrame(() => {
          const p = document.querySelector('p')
          const gap = p.querySelector('.wysiwyg-free-gap').getBoundingClientRect()
          resolve(Math.abs(gap[side] - p.getBoundingClientRect()[side]))
        }))
      }, { side, width })

      if (width < 120) {
        // The right gap rounds down and leaves one pixel to keep it on this line.
        expect(remaining).toBeLessThan(2)
      } else {
        expect(remaining).toBeGreaterThan(side === 'left' ? 50 : 118)
      }
    }
  })
}
