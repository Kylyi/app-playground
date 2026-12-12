import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkBudget, entryFiles, measure } from './report.mjs'

test('entry bytes include shared static imports once and omit async chunks', () => {
  const files = entryFiles([
    { file: 'app', entry: true, imports: ['shared', 'vendor'] },
    { file: 'vendor', imports: ['shared'] },
    { file: 'shared', imports: ['vendor'] },
    { file: 'lazy', imports: ['shared'] },
  ])
  assert.deepEqual([...files].sort(), ['app', 'shared', 'vendor'])
})

test('an optional editor anywhere or an eager table breaks the empty app budget', () => {
  const table = 'UI/app/components/Table/TableMeasurement.vue'
  const report = { entryJS: 140000, allJS: 220000, allCSS: 34000, entryModules: [], modules: [table] }
  checkBudget('UI', report)
  assert.throws(() => checkBudget('UI', { ...report, entryModules: [table] }), /TableMeasurement/)
  assert.throws(() => checkBudget('UI', { ...report, modules: ['@tiptap/core/dist/index.js'] }), /@tiptap/)
  assert.throws(() => checkBudget('UI', { ...report, entryJS: 200000 }), /entryJS/)
})

test('incomplete chunk graphs cannot undercount the entry', () => {
  assert.throws(() => entryFiles([{ file: 'app', entry: true, imports: ['vendor'] }]), /Missing static import vendor/)
})

test('client metadata distinguishes tree-shaken modules from missing measurements', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'gentl-report-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  const file = '_nuxt/app.js'
  mkdirSync(join(cwd, '.output/public/_nuxt'), { recursive: true })
  writeFileSync(join(cwd, '.output/public', file), 'app()')
  const runtime = '@vue/runtime-core/dist/runtime-core.esm-bundler.js'
  function report(length) {
    const modules = [[`/node_modules/${runtime}`, length], ['/node_modules/fuse.js/index.js', 0]]
    writeFileSync(join(cwd, 'client-chunks.json'), JSON.stringify([{ file, entry: true, imports: [], modules }]))

    return measure(cwd)
  }
  const measured = report(5)
  assert.deepEqual(measured.modules, [runtime])
  assert.deepEqual(measured.entryModules, [runtime])
  assert.equal(measured.entryJS, measured.allJS)
  assert.throws(() => report(undefined), /Invalid rendered length/)
  assert.throws(() => report(0), /Missing Vue runtime/)
})
