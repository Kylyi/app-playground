import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { checkBudget, measure } from '../tooling/bundle/report.mjs'

import { layers } from '../tooling/layers/dependencies.mjs'
import { copyLayers } from './layer-fixtures.mjs'

const targets = ['Nuxt', ...layers]
const requested = process.argv.slice(2)
for (const name of requested) {
  if (!targets.includes(name)) {
    throw new Error(`Unknown layer ${name}. Choose from ${targets.join(', ')}.`)
  }
}

const sizes = {}
const output = resolve('generated/bundles')
mkdirSync(output, { recursive: true })
for (const [index, layer] of targets.entries()) {
  if (requested.length && !requested.includes(layer)) {
    continue
  }
  const cwd = mkdtempSync(join(output, `${layer}-`))
  try {
    console.log(`Building ${layer}`)
    if (index) {
      copyLayers(cwd, layer)
    }
    cpSync('tooling/bundle/nuxt.config.mjs', join(cwd, 'nuxt.config.mjs'))
    writeFileSync(join(cwd, 'package.json'), '{"private":true,"type":"module"}')
    mkdirSync(join(cwd, 'app'))
    writeFileSync(join(cwd, 'app/app.vue'), '<template><main>Bundle probe</main></template>')
    execFileSync(process.execPath, [resolve('node_modules/nuxt/bin/nuxt.mjs'), 'build'], {
      cwd,
      stdio: 'inherit',
      env: {
        ...process.env,
        BUNDLE_LAYER: index ? layer : '',
        NUXT_TELEMETRY_DISABLED: '1',
      },
    })
    const report = measure(cwd)
    writeFileSync(join(output, `${layer}.json`), `${JSON.stringify(report, null, 2)}\n`)
    const { entryJS, allJS, allCSS } = report
    sizes[layer] = { entryJS, allJS, allCSS }
    checkBudget(layer, report)
  } finally {
    rmSync(cwd, { force: true, recursive: true })
  }
}

console.log('Production client sizes in gzip bytes')
console.table(sizes)
