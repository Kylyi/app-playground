import { cpSync } from 'node:fs'
import { basename, join } from 'node:path'

import { layers } from '../tooling/layers/dependencies.mjs'

// Copy the actual source tree, including uncommitted changes. Each fixture supplies its own tools.
export function copyLayers(cwd, layer, { topOnly = false } = {}) {
  for (const name of topOnly ? [layer] : layers.slice(0, layers.indexOf(layer) + 1)) {
    cpSync(`packages/${name}`, join(cwd, 'libs', name), {
      recursive: true,
      filter: file => !basename(file).startsWith('.')
        && !['node_modules', 'test', 'docs'].includes(basename(file))
        && !/\.(?:spec|test|bench)\.[cm]?[jt]s$/.test(file),
    })
  }
}
