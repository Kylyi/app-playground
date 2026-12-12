import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assess, budgets, trials, warmups } from './budgets.mjs'

const samples = () => Array.from({ length: trials + warmups }, () => ({ ms: 10, rows: 13 }))

test('separates startup and tail latency from a sustained slowdown', () => {
  const data = samples()
  for (const sample of data.slice(0, warmups)) {
    sample.ms = 1000
  }
  data.at(-1).ms = 100
  data.at(-2).ms = 75
  const result = assess('list', 'update', data)
  assert.equal(result.median, 10)
  assert.equal(result.p90, 75)
  assert.deepEqual(result.failures, [])
  for (const sample of data.slice(-6)) {
    sample.ms = budgets.list.update + 1
  }
  assert.match(assess('list', 'update', data).failures[0], /median/)
})

test('rejects empty renders, lost cards and virtual scroller regressions even during warmup', () => {
  const data = samples()
  for (const rows of [0, 10_000]) {
    data[0].rows = rows
    assert.match(assess('tree', 'mount', data).failures[0], /rendered/)
  }
  for (const sample of data) {
    sample.rows = 1000
  }
  data.at(-1).rows--
  assert.match(assess('kanban', 'update', data).failures[0], /rendered/)
})

test('missing samples and invalid timings cannot silently pass', () => {
  const data = samples()
  assert.throws(() => assess('table', 'update', data.slice(1)), /incomplete/)
  data[0].ms = Number.NaN
  assert.throws(() => assess('table', 'update', data), /Invalid/)
})
