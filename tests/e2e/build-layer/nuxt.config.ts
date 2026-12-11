import { fileURLToPath } from 'node:url'

// Layer for the e2e production build (`nuxt build --extends ./tests/e2e/build-layer`).
// It builds into its own directories, so a running `nuxt dev` keeps its `.nuxt`.
const root = fileURLToPath(new URL('../../../', import.meta.url))

export default defineNuxtConfig({
  buildDir: `${root}.nuxt-e2e`,

  nitro: {
    output: { dir: `${root}.output-e2e` },
  },

  vite: {
    define: {
      // Production Vue reports hydration mismatches only with this flag, and the specs assert on them
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true',
    },
  },
})
