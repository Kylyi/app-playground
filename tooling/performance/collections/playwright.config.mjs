import { defineConfig } from '@playwright/test'

const port = 3147
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testMatch: 'collections.spec.mjs',
  workers: 1,
  timeout: 120000,
  use: { baseURL, viewport: { width: 1280, height: 800 } },
  webServer: {
    command: 'node .output/server/index.mjs',
    cwd: import.meta.dirname,
    env: { NITRO_HOST: '127.0.0.1', NITRO_PORT: String(port), NODE_ENV: 'production' },
    url: baseURL,
  },
  outputDir: '../../../test-results/collections',
  reporter: 'list',
})
