#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { stripVTControlCharacters } from 'node:util'

const baseUrl = process.env.E2E_BASE_URL || 'http://127.0.0.1:3001'
const workers = process.env.EVAL_WORKERS || '5'

const result = spawnSync(
  'bunx',
  [
    '--no-install',
    'playwright',
    'test',
    '--project=chromium',
    `--workers=${workers}`,
    '--reporter=json',
    'tests/e2e/device-interactions.spec.mjs',
  ],
  {
    env: { ...process.env, E2E_BASE_URL: baseUrl },
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  },
)

let report
try {
  report = JSON.parse(result.stdout)
} catch (err) {
  console.error('Failed to parse Playwright JSON report:', err?.message)
  console.error(result.stderr || result.stdout?.slice(0, 2000))
  process.exit(2)
}

const byDevice = {}
const failures = []
let passed = 0
let total = 0

function walkSuite(suite, deviceId) {
  const match = suite.title?.match(/^\[([^\]]+)\]/)
  const currentDevice = match ? match[1] : deviceId

  for (const spec of suite.specs ?? []) {
    total += 1
    const ok = spec.ok === true
    if (ok) {
      passed += 1
    }

    const dev = currentDevice || 'unknown'
    byDevice[dev] ??= { passed: 0, total: 0 }
    byDevice[dev].total += 1
    if (ok) {
      byDevice[dev].passed += 1
    } else {
      const testRun = spec.tests?.[0]?.results?.[0]
      const rawError = testRun?.error?.message || testRun?.errors?.[0]?.message || 'Unknown failure'
      const firstLine = stripVTControlCharacters(rawError).split('\n').slice(0, 3).join(' | ')
      failures.push({
        device: dev,
        check: spec.title,
        error: firstLine,
      })
    }
  }

  for (const child of suite.suites ?? []) {
    walkSuite(child, currentDevice)
  }
}

for (const rootSuite of report.suites ?? []) {
  walkSuite(rootSuite, null)
}

const pct = total > 0 ? ((passed / total) * 100).toFixed(1) : '0.0'
const summary = {
  timestamp: new Date().toISOString(),
  baseUrl,
  passed,
  total,
  scorePct: Number(pct),
  byDevice,
  failures,
}

mkdirSync(resolve(process.cwd(), '.eval'), { recursive: true })
writeFileSync(
  resolve(process.cwd(), '.eval/device-interactions-latest.json'),
  `${JSON.stringify(summary, null, 2)}\n`,
)

console.log(`\n=== DEVICE INTERACTIONS EVAL: ${passed}/${total} (${pct}%) ===\n`)
console.log('| Device | Passed | Total | Score |')
console.log('| --- | ---: | ---: | ---: |')
for (const [device, stats] of Object.entries(byDevice)) {
  const devPct = ((stats.passed / stats.total) * 100).toFixed(1)
  console.log(`| ${device} | ${stats.passed} | ${stats.total} | ${devPct}% |`)
}

if (failures.length > 0) {
  console.log(`\nFailing checks (${failures.length}):`)
  for (const f of failures) {
    console.log(`- [${f.device}] ${f.check}: ${f.error}`)
  }
}

process.exit(passed === total ? 0 : 1)
