import { defineNuxtConfig } from 'nuxt/config'
import { writeFileSync } from 'node:fs'
import process from 'node:process'

const layer = process.env.BUNDLE_LAYER

export default defineNuxtConfig({
  extends: layer ? [`./libs/${layer}`] : [],
  devtools: { enabled: false },
  future: { compatibilityVersion: 5 },
  compatibilityDate: '2026-07-06',
  hooks: {
    'vite:extendConfig': function (config, { isClient }) {
      if (!isClient) {
        return
      }
      config.plugins.push({
        name: 'gentl-client-report',
        generateBundle(_, bundle) {
          if (this.environment.name !== 'client') {
            return
          }
          const chunks = Object.values(bundle).filter(file => file.type === 'chunk').map(chunk => ({
            file: chunk.fileName,
            entry: chunk.isEntry,
            imports: chunk.imports,
            modules: Object.entries(chunk.modules).map(([id, mod]) => [id, mod.renderedLength]),
          }))
          writeFileSync('client-chunks.json', JSON.stringify(chunks))
        },
      })
    },
  },
  fonts: { providers: { google: false, googleicons: false, bunny: false, fontshare: false, fontsource: false, adobe: false } },
  icon: { serverBundle: { collections: [] } },
})
