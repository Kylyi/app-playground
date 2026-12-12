import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const layers = ['Utilities', 'UI', 'ExtendedUI']

// Nuxt downloads a parent's sources without installing its package.json.
// The first production declaration owns the version for the rest of the chain.
function planDependencies(root) {
  const versions = new Map()
  const changes = []
  let parent
  for (const layer of [...layers, 'playground']) {
    const host = layer === 'playground'
    const path = host ? 'package.json' : `packages/${layer}/package.json`
    const manifest = JSON.parse(readFileSync(join(root, path), 'utf8'))
    const { dependencies = {}, devDependencies = {} } = manifest
    if (!host) {
      const metadata = manifest.gentl?.nuxtLayer
      const expected = parent ? [parent] : []
      if (!metadata?.name || JSON.stringify(metadata.extends) !== JSON.stringify(expected)) {
        throw new Error(`Unexpected layer order in ${path}. Expected extends ${JSON.stringify(expected)}.`)
      }
      parent = metadata.name
    }

    for (const id of Object.keys(devDependencies)) {
      if (Object.hasOwn(dependencies, id)) {
        throw new Error(`Duplicate dependency ${id} in ${path}. Keep it in one section.`)
      }
    }

    const updates = []
    for (const [id, { version, owner }] of versions) {
      const dev = Object.hasOwn(devDependencies, id)
      // Hosts may install build tools as dev dependencies. Layers must ship them.
      const target = host && dev ? devDependencies : dependencies
      if (target[id] === version) {
        continue
      }
      const previous = dependencies[id] ?? devDependencies[id]
      if (!host && dev) {
        delete devDependencies[id]
      }
      target[id] = version
      updates.push(`${id} ${previous ?? '(missing)'} → ${version} (from ${owner})`)
    }

    if (updates.length) {
      manifest.dependencies = Object.fromEntries(Object.keys(dependencies).sort().map(key => [key, dependencies[key]]))
      changes.push({ path, manifest, updates })
    }

    for (const [id, version] of Object.entries(dependencies)) {
      if (!versions.has(id)) {
        versions.set(id, { version, owner: layer })
      }
    }
  }

  return changes
}

export function syncDependencies(root, { write = false } = {}) {
  const changes = planDependencies(root)
  const report = changes.map(({ path, updates }) => [path, ...updates.map(item => `  ${item}`)].join('\n')).join('\n')
  if (changes.length && !write) {
    throw new Error(`Inherited dependencies differ. Run bun run deps:sync.\n${report}`)
  }
  for (const { path, manifest } of changes) {
    writeFileSync(join(root, path), `${JSON.stringify(manifest, null, 2)}\n`)
  }

  return report
}
