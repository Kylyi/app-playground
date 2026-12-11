import { expect, test } from '@playwright/test'

const article = '/components/wysiwyg?preset=text-around-images&isolated=true'

async function geometry(editor) {
  return editor.evaluate(el => {
    const bounds = el.getBoundingClientRect()
    const position = selector => {
      const box = el.querySelector(selector).getBoundingClientRect()

      return [box.x - bounds.x, box.y - bounds.y, box.width, box.height]
    }

    return {
      dashboard: position('img[alt="Release dashboard"]'),
      board: position('img[alt="Sprint board"]'),
      code: position('pre'),
      width: bounds.width,
    }
  })
}

test('server HTML keeps free images at their saved positions without scripts', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false })
  try {
    await page.goto(article)
    const { dashboard, board, code, width } = await geometry(page.locator('.tiptap.is-static'))

    expect(dashboard[0] + dashboard[2] / 2).toBeCloseTo(width / 2)
    expect(board[0]).toBeGreaterThan(width * 0.1)
    expect(code[0]).toBeLessThan(board[0])
    expect(code[1]).toBeGreaterThan(board[1] + board[3])
  } finally {
    await page.close()
  }
})

for (const width of [940, 430]) {
  test(`free image positions survive hydration at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1200 })
    // Pause the application bundle while the inline prehydration pass runs.
    let resume
    const ready = new Promise(resolve => {
      resume = resolve
    })
    await page.route('**/*', async route => {
      if (route.request().resourceType() === 'script') {
        await ready
      }

      await route.continue()
    })

    await page.goto(article, { waitUntil: 'commit' })
    const initial = page.locator('.tiptap.is-static')
    await expect(initial.locator('img')).toHaveCount(2)
    if (width > 900) {
      await expect(initial.locator('.wysiwyg-free-gap').first()).toBeAttached()
    } else {
      await expect(initial.locator('.wysiwyg-static-image').first()).toHaveCSS('float', 'none')
    }

    const before = await geometry(initial)
    resume()
    const live = page.locator('.tiptap[contenteditable=true]')
    await expect(live.locator('.wysiwyg-free-gap').first()).toBeAttached()
    const after = await geometry(live)

    for (const key of ['dashboard', 'board']) {
      before[key].forEach((value, i) => {
        expect(Math.abs(after[key][i] - value)).toBeLessThan(1)
      })
    }

    expect(before.code[2]).toBe(after.code[2])
  })
}
