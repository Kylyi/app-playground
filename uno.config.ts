import { mergeConfigs } from '@unocss/core'
import { presetAttributify } from 'unocss'
import config from './.nuxt/uno.config.mjs'

export default mergeConfigs([config, {
  theme: {
    font: {
      sans: 'Poppins',
    },
  },
  // (the app's own attributify: the UI layer drops it once its components are migrated, the app's templates still use
  // it until the app moves to Tailwind 4)
  presets: [presetAttributify({ ignoreAttributes: ['size'] })],
}])
