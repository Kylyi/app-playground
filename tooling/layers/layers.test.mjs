import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkDownloads } from '../../scripts/consumer-downloads.mjs'
import { syncDependencies } from './dependencies.mjs'
import { pinPublishedLayer, readPins } from './pins.mjs'

const oldRevision = 'a'.repeat(40)
const newRevision = 'b'.repeat(40)

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'gentl-layers-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const write = (file, value) => writeFileSync(join(root, file), value)
  const read = path => JSON.parse(readFileSync(join(root, path, 'package.json'), 'utf8'))
  const layer = (dir, metadata, manifest) => {
    mkdirSync(join(root, 'packages', dir), { recursive: true })
    write(`packages/${dir}/package.json`, JSON.stringify({ gentl: { nuxtLayer: metadata }, ...manifest }))
  }

  layer('Utilities', { name: 'utilities', extends: [] }, {
    dependencies: { shared: '2' },
    devDependencies: { lint: '1' },
  })
  layer('UI', { name: 'ui', extends: ['utilities'] }, {
    dependencies: { ui: '1' },
    devDependencies: { shared: '1' },
    peerDependencies: { vue: '^3' },
  })
  layer('ExtendedUI', { name: 'extended-ui', extends: ['ui'] }, {
    dependencies: { editor: '1', shared: '1' },
  })
  write('package.json', JSON.stringify({
    dependencies: { host: '1' },
    devDependencies: { ui: '0', typescript: 'npm:bridge' },
  }))
  write('packages/UI/nuxt.config.ts', `const utilitiesRevision = '${oldRevision}'\n`)
  write('packages/ExtendedUI/nuxt.config.ts', `const uiRevision = '${oldRevision}'\n`)
  write('nuxt.config.ts', `const uiRevision = '${oldRevision}'\n`)

  return { root, read, write }
}

test('dependency checks are read-only and sync propagates changes in one pass', t => {
  const { root, read } = fixture(t)
  const original = read('packages/UI')
  assert.throws(() => syncDependencies(root), /shared 1 → 2 \(from Utilities\)/)
  assert.deepEqual(read('packages/UI'), original)

  syncDependencies(root, { write: true })
  assert.deepEqual(read('packages/UI'), {
    ...original,
    dependencies: { ui: '1', shared: '2' },
    devDependencies: {},
  })
  assert.deepEqual(read('packages/ExtendedUI').dependencies, { editor: '1', ui: '1', shared: '2' })
  assert.deepEqual(read('.'), {
    dependencies: { host: '1', editor: '1', shared: '2' },
    devDependencies: { ui: '1', typescript: 'npm:bridge' },
  })
  assert.equal(syncDependencies(root, { write: true }), '')
})

test('a broken parent chain or duplicate declaration blocks all writes', t => {
  const { root, read, write } = fixture(t)
  const original = read('packages/UI')
  const child = read('packages/ExtendedUI')
  write('packages/ExtendedUI/package.json', JSON.stringify({ ...child, devDependencies: { shared: '1' } }))
  assert.throws(() => syncDependencies(root, { write: true }), /Duplicate dependency shared/)
  child.gentl.nuxtLayer.extends = ['utilities']
  write('packages/ExtendedUI/package.json', JSON.stringify(child))
  assert.throws(() => syncDependencies(root, { write: true }), /Unexpected layer order/)
  assert.deepEqual(read('packages/UI'), original)
})

test('checks reject mismatched and abbreviated Git pins', t => {
  const { root, write } = fixture(t)
  write('nuxt.config.ts', `const uiRevision = '${newRevision}'\n`)
  assert.throws(() => readPins(root), /UI revision mismatch/)
  write('nuxt.config.ts', "const uiRevision = '123abcd'\n")
  assert.throws(() => readPins(root), /full Git commit/)
})

test('download checks catch a stale transitive pin even when Nuxt prepares successfully', t => {
  const { root, write } = fixture(t)
  const ui = `libs/ExtendedUI/.cache/gentl/ui-${newRevision}`
  const utilities = `${ui}/.cache/gentl/utilities-${oldRevision}`
  mkdirSync(join(root, utilities, 'scripts'), { recursive: true })
  mkdirSync(join(root, '.nuxt'))
  write('.nuxt/tsconfig.app.json', JSON.stringify({
    compilerOptions: { paths: { '#layers/ui': [`../${ui}`], '#layers/utilities': [`../${utilities}`] } },
  }))
  write(`${ui}/package.json`, JSON.stringify({ gentl: { nuxtLayer: { name: 'ui' } }, dependencies: {} }))
  write(`${utilities}/package.json`, JSON.stringify({
    gentl: { nuxtLayer: { name: 'utilities' } },
    dependencies: { host: '1' },
  }))
  write(`${utilities}/scripts/catalog.mjs`, '')
  const pins = { UI: newRevision, Utilities: oldRevision }
  const check = () => checkDownloads(root, { layer: 'ExtendedUI', pins })
  assert.equal(check(), join(root, utilities, 'scripts/catalog.mjs'))
  pins.Utilities = newRevision
  assert.throws(check, /Expected Utilities at/)
  write('package.json', JSON.stringify({ dependencies: {} }))
  assert.throws(check, /Downloaded Utilities requires host@1/)
})

test('only clean published revisions can update the dependent configs', t => {
  const { root } = fixture(t)
  let dirty = true
  let published = oldRevision
  t.mock.method(childProcess, 'execFileSync', (command, args) => {
    assert.equal(command, 'git')
    if (args[0] === 'status') {
      return dirty ? ' M package.json' : ''
    }
    if (args[0] === 'rev-parse') {
      return newRevision
    }
    assert.deepEqual(args, ['ls-remote', '--exit-code', 'origin', 'refs/heads/3.0'])

    return `${published}\trefs/heads/3.0\n`
  })
  assert.throws(() => pinPublishedLayer(root, 'UI'), /local changes/)
  dirty = false
  assert.throws(() => pinPublishedLayer(root, 'UI'), /published 3.0 tip/)
  assert.deepEqual(readPins(root), { Utilities: oldRevision, UI: oldRevision })

  published = newRevision
  pinPublishedLayer(root, 'Utilities')
  assert.deepEqual(readPins(root), { Utilities: newRevision, UI: oldRevision })
  pinPublishedLayer(root, 'UI')
  assert.deepEqual(readPins(root), { Utilities: newRevision, UI: newRevision })
})
