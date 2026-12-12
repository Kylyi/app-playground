import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, platform } from 'node:os'
import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { assess, budgets, trials, warmups } from './budgets.mjs'

const output = resolve(import.meta.dirname, '../../../generated/performance')
const actions = ['mount', 'update']

for (const [family, budget] of Object.entries(budgets)) {
  test(family, async ({ page, browser }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`/?family=${family}`)
    await page.waitForFunction(() => !!window.sampleCollection, null, { timeout: 10000 })
    const records = await page.evaluate(family => window.records[family], family)
    expect(records).toBe(budget.records)

    const results = {}
    for (const action of actions) {
      const samples = []
      for (let i = 0; i < warmups + trials; i++) {
        const ms = await page.evaluate(({ action, alternate }) => {
          return window.sampleCollection(action, alternate)
        }, { action, alternate: i % 2 === 0 })
        const rows = await page.locator(budget.selector).count()
        samples.push({ ms, rows })
      }
      const result = assess(family, action, samples)
      results[action] = { ...result, samples }
      const { median, p90, limit, minRows, maxRows } = result
      console.log(`${family} ${action}: median ${median.toFixed(1)} ms (limit ${limit}), p90 ${p90.toFixed(1)} ms, ${minRows}–${maxRows} rows`)
      expect.soft(result.failures, `${family} ${action}`).toEqual([])
    }

    // Save raw trials even when a budget fails, so a noisy host can be diagnosed.
    const report = {
      timestamp: new Date().toISOString(),
      platform: platform(),
      cpu: cpus()[0]?.model,
      chromium: browser.version(),
      family,
      records,
      warmups,
      trials,
      results,
      errors,
    }
    mkdirSync(output, { recursive: true })
    writeFileSync(resolve(output, `${family}.json`), `${JSON.stringify(report, null, 2)}\n`)
    expect(errors).toEqual([])
  })
}
