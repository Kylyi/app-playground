// @vitest-environment node
import { readFileSync } from 'node:fs'
import { glob } from 'tinyglobby'
import { expect, it } from 'vitest'
import { createIconCssGenerator, extractIconNames } from '../../packages/UI/modules/icon-assets/generator'

// This is a repository convention. Consumers can supply their own collections.
const collections = ['lucide', 'material-symbols', 'vscode-icons', 'emojione']

it.each(['.', 'packages/UI', 'packages/ExtendedUI', 'packages/Utilities'])(
  '%s uses only the supported static icon collections',
  async root => {
    const { dependencies, devDependencies } = JSON.parse(readFileSync(`${root}/package.json`, 'utf8'))
    const installed = root === '.' ? { ...dependencies, ...devDependencies } : dependencies
    for (const id of Object.keys({ ...dependencies, ...devDependencies })) {
      if (id.startsWith('@iconify-json/')) {
        expect(collections).toContain(id.slice('@iconify-json/'.length))
      }
      expect(id).not.toBe('@iconify/json')
    }

    const files = await glob([`${root}/app/**/*.{vue,ts,tsx,js,jsx,mjs,cjs,md,mdx,html}`, `${root}/nuxt.config.ts`], {
      ignore: ['**/*.{spec,test}.*', '**/*.d.ts'],
    })
    const names = new Set<string>()
    for (const file of files) {
      for (const name of extractIconNames(readFileSync(file, 'utf8'))) {
        if (!name.startsWith('i-custom:')) {
          names.add(name)
        }
      }
    }

    const generator = createIconCssGenerator({
      processor(_, { collection }) {
        expect(collections).toContain(collection)
        // Utilities provides locale metadata. UI supplies the artwork for those flags.
        if (root !== 'packages/Utilities') {
          expect(installed).toHaveProperty(`@iconify-json/${collection}`)
        }
      },
    })
    expect(names.size).toBeGreaterThan(0)
    await Promise.all([...names].map(async name => {
      expect(await generator.add([name]), `Unresolved icon ${name} in ${root}`).toBe(true)
    }))
  },
)
