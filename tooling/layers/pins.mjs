import childProcess from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const consumers = {
  Utilities: ['packages/UI/nuxt.config.ts'],
  UI: ['packages/ExtendedUI/nuxt.config.ts', 'nuxt.config.ts'],
}

function pinFiles(root, layer) {
  const variable = layer === 'UI' ? 'uiRevision' : 'utilitiesRevision'

  return consumers[layer].map(config => {
    const path = join(root, config)
    const source = readFileSync(path, 'utf8')
    const match = source.match(new RegExp(`^const ${variable} = '([a-f0-9]{40})'$`, 'm'))
    if (!match) {
      throw new Error(`Expected a full Git commit in ${path} (${variable}).`)
    }

    return { path, source, declaration: match[0], revision: match[1] }
  })
}

export function readPins(root) {
  const [utilities] = pinFiles(root, 'Utilities')
  const [extended, host] = pinFiles(root, 'UI')
  if (host.revision !== extended.revision) {
    throw new Error(`UI revision mismatch. ExtendedUI pins ${extended.revision}, playground pins ${host.revision}.`)
  }

  return { Utilities: utilities.revision, UI: extended.revision }
}

// Explicit release step. Never infer a publishable revision from a dirty working tree.
export function pinPublishedLayer(root, layer) {
  if (!Object.hasOwn(consumers, layer)) {
    throw new Error('Choose Utilities or UI to pin.')
  }
  const cwd = join(root, 'packages', layer)
  const git = (...args) => childProcess.execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  if (git('status', '--porcelain')) {
    throw new Error(`${layer} has local changes. Publish the release first.`)
  }
  const head = git('rev-parse', 'HEAD')
  const [published] = git('ls-remote', '--exit-code', 'origin', 'refs/heads/3.0').split(/\s+/)
  if (head !== published) {
    throw new Error(`${layer} HEAD ${head} differs from the published 3.0 tip ${published}.`)
  }
  for (const { path, source, declaration, revision } of pinFiles(root, layer)) {
    if (revision !== head) {
      writeFileSync(path, source.replace(declaration, declaration.replace(revision, head)))
    }
  }

  return head
}
