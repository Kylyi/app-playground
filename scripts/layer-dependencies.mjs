import { execFileSync } from 'node:child_process'
import process from 'node:process'
import { syncDependencies } from '../tooling/layers/dependencies.mjs'
import { pinPublishedLayer, readPins } from '../tooling/layers/pins.mjs'

const args = process.argv.slice(2)
try {
  if (args.length === 2 && args[0] === '--pin') {
    syncDependencies('.')
    const revision = pinPublishedLayer('.', args[1])
    console.log(`Pinned ${args[1]} to ${revision}.`)
  } else {
    if (args.length && (args.length !== 1 || args[0] !== '--write')) {
      throw new Error('Expected no arguments, --write or --pin <Utilities|UI>.')
    }
    readPins('.')
    const report = syncDependencies('.', { write: args[0] === '--write' })
    console.log(report || 'Inherited dependencies are in sync.')
    if (report) {
      execFileSync('bun', ['install', '--lockfile-only', '--ignore-scripts'], { stdio: 'inherit' })
    }
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
