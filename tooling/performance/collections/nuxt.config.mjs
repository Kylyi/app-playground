import { defineNuxtConfig } from 'nuxt/config'

export default defineNuxtConfig({
  extends: ['../../../packages/ExtendedUI'],
  ssr: false,
  pages: false,
  devtools: { enabled: false },
  future: { compatibilityVersion: 5 },
  compatibilityDate: '2026-07-06',
  fonts: { providers: { google: false, googleicons: false, bunny: false, fontshare: false, fontsource: false, adobe: false } },
  i18n: { defaultLocale: 'en-US', detectBrowserLanguage: false },
  icon: { serverBundle: { collections: ['lucide'] } },
})
