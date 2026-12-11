import { existsSync } from 'node:fs'
import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

// By default the suite runs against a production build: pages load several times faster than on a
// `nuxt dev` server that compiles each route on first visit. E2E_DEV=1 runs against `nuxt dev`,
// which also surfaces dev-only `[Vue warn]` messages.
const dev = process.env.E2E_DEV === '1'
const port = Number(process.env.E2E_PORT ?? (dev ? 3020 : 3021))
const externalURL = process.env.E2E_BASE_URL
const baseURL = externalURL ?? `http://127.0.0.1:${port}`

// The production build goes to its own directories (see tests/e2e/build-layer), so it does not
// replace the `.nuxt` of a running dev server. E2E_REUSE_BUILD=1 skips the build when one exists:
// only use it when nothing has changed since that build.
const buildDir = '.output-e2e'
const reuseBuild = process.env.E2E_REUSE_BUILD === '1' && existsSync(`${buildDir}/server/index.mjs`)
const buildCommand = 'bunx --no-install nuxt build --extends ./tests/e2e/build-layer'
const serveCommand = `node ${buildDir}/server/index.mjs`

// Traces and videos are recorded for every test when enabled, which slows each test down
const artifacts = process.env.E2E_ARTIFACTS === '1'

// Chromium alone by default. E2E_BROWSERS=all (or a list like firefox,webkit) adds the others, and so does
// naming a project on the command line (`--project=webkit`).
const allProjects = [
  { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } },
]
const browsers = process.env.E2E_BROWSERS ?? 'chromium'
const cliPicksProject = process.argv.some(arg => arg === '--project' || arg.startsWith('--project='))
const projects = browsers === 'all' || cliPicksProject
  ? allProjects
  : allProjects.filter(project => browsers.split(',').map(name => name.trim()).includes(project.name))

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  // A count (8) or a share of the CPU cores (75%)
  workers: /^\d+$/.test(process.env.E2E_WORKERS ?? '') ? Number(process.env.E2E_WORKERS) : (process.env.E2E_WORKERS ?? '60%'),
  maxFailures: Number(process.env.E2E_MAX_FAILURES ?? 0),
  forbidOnly: !!process.env.CI,
  retries: 0,
  // A cold dev route compiles its lazy client graph after navigation completes,
  // so dev runs get much larger budgets.
  timeout: dev ? 90000 : 30000,
  expect: { timeout: dev ? 30000 : 10000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: artifacts ? 'retain-on-failure' : 'off',
    video: artifacts ? 'retain-on-failure' : 'off',
    screenshot: 'only-on-failure',
  },
  projects,
  webServer: externalURL
    ? undefined
    : {
        command: dev
          ? `bunx --no-install nuxt dev --host 127.0.0.1 --port ${port}`
          : reuseBuild ? serveCommand : `${buildCommand} && ${serveCommand}`,
        env: { PORT: String(port), HOST: '127.0.0.1' },
        url: baseURL,
        reuseExistingServer: false,
        timeout: 180000,
        stdout: 'pipe',
      },
})
