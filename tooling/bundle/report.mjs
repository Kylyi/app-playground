import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

/** Only static imports are guaranteed by the client entry. Runtime imports depend on the route and browser. */
export function entryFiles(chunks) {
  const files = new Set()
  const byName = new Map(chunks.map(chunk => [chunk.file, chunk]))
  function visit(chunk) {
    if (files.has(chunk.file)) {
      return
    }

    files.add(chunk.file)
    for (const name of chunk.imports) {
      const dependency = byName.get(name)
      if (!dependency) {
        throw new Error(`Missing static import ${name} from ${chunk.file}`)
      }
      visit(dependency)
    }
  }
  chunks.filter(chunk => chunk.entry).forEach(visit)

  return files
}

export function measure(cwd) {
  const chunks = JSON.parse(readFileSync(join(cwd, 'client-chunks.json'), 'utf8'))
  const initial = entryFiles(chunks)
  if (!initial.size) {
    throw new Error('No Vite client entry found')
  }

  const dir = join(cwd, '.output/public')
  const files = readdirSync(join(dir, '_nuxt'), { recursive: true }).map(name => `_nuxt/${name}`)
  function compressed(names) {
    return names.reduce((total, file) => total + gzipSync(readFileSync(join(dir, file))).length, 0)
  }

  const modules = new Set()
  const eager = new Set()
  for (const chunk of chunks) {
    for (const [id, length] of chunk.modules) {
      if (!Number.isInteger(length) || length < 0) {
        throw new Error(`Invalid rendered length for ${id} in ${chunk.file}`)
      }
      if (length === 0) {
        continue
      }
      const name = id.replace(cwd, '.').replaceAll('\\', '/').split('?')[0].replace(/^.*\/(?:node_modules|libs)\//, '')
      modules.add(name)
      if (initial.has(chunk.file)) {
        eager.add(name)
      }
    }
  }

  // Every Nuxt probe hydrates Vue. Empty or renamed module metadata would disable the budget checks.
  if (![...eager].some(name => name.startsWith('@vue/runtime-core/'))) {
    throw new Error('Missing Vue runtime in client entry metadata')
  }

  return {
    entryJS: compressed([...initial]),
    allJS: compressed(files.filter(name => name.endsWith('.js'))),
    allCSS: compressed(files.filter(name => name.endsWith('.css'))),
    entryModules: [...eager].sort(),
    modules: [...modules].sort(),
  }
}

// Gzipped bytes per empty host, with room for small compiler and dependency changes.
const budgets = {
  Nuxt: { entryJS: 45000, allJS: 60000, allCSS: 2000 },
  Utilities: { entryJS: 90000, allJS: 114000, allCSS: 2000 },
  UI: { entryJS: 148000, allJS: 231000, allCSS: 36500 },
  ExtendedUI: { entryJS: 149000, allJS: 232000, allCSS: 38500 },
}

export function checkBudget(layer, report) {
  const issues = []
  for (const [metric, limit] of Object.entries(budgets[layer])) {
    if (report[metric] > limit) {
      issues.push(`${metric} is ${report[metric]} gzip bytes (limit ${limit})`)
    }
  }

  for (const name of report.modules) {
    if (/^(?:monaco-editor|monaco-yaml|@tiptap|shiki|@shikijs|sortablejs|swiper|fuse\.js)\//.test(name)) {
      issues.push(`unexpected client dependency ${name}`)
    }
  }

  for (const name of report.entryModules) {
    if (/\/(?:TableMeasurement|NotificationRow|Btn|Checkbox)\.vue$/.test(name)) {
      issues.push(`unexpected eager component ${name}`)
    }
  }

  if (issues.length) {
    throw new Error(`${layer} bundle regression\n${issues.join('\n')}`)
  }
}
