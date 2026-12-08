import { expect } from '@playwright/test'

// Rendered rows sorted by index, with the visible box of the viewport. Rows
// are absolutely positioned, so DOM order says nothing after a real scroll.
function virtualGeometry(scroller) {
  return scroller.evaluate(el => {
    const box = el.getBoundingClientRect()
    const top = box.top + el.clientTop
    const rows = [...el.querySelectorAll(':scope > .virtual-scroll__content > .virtual-scroll__row')]
      .map(row => ({ index: Number(row.dataset.index), ...row.getBoundingClientRect().toJSON() }))
      .sort((a, b) => a.index - b.index)

    return {
      top: top + Number.parseFloat(getComputedStyle(el).paddingTop),
      bottom: top + el.clientHeight,
      rows: rows.map(({ index, top, bottom }) => ({ index, top, bottom })),
    }
  })
}

// Every row between the first and last is rendered, rows touch without
// overlap and together cover the whole viewport (no blank band)
export async function expectContiguousRows(scroller) {
  await expect.poll(async () => {
    const { top, bottom, rows } = await virtualGeometry(scroller)
    const problems = []
    if (!rows.length) {
      return ['no rows']
    }
    if (rows[0].top > top + 0.5) {
      problems.push(`gap above row ${rows[0].index}`)
    }
    if (rows.at(-1).bottom < bottom - 0.5) {
      problems.push(`gap below row ${rows.at(-1).index}`)
    }
    for (let idx = 1; idx < rows.length; idx++) {
      const [previous, current] = [rows[idx - 1], rows[idx]]
      if (current.index !== previous.index + 1) {
        problems.push(`missing rows ${previous.index + 1}..${current.index - 1}`)
      } else if (Math.abs(current.top - previous.bottom) > 0.5) {
        problems.push(`row ${current.index} starts at ${current.top - previous.bottom}px from row ${previous.index}`)
      }
    }

    return problems
  }).toEqual([])
}
