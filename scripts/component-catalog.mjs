import { runCatalog } from '../packages/Utilities/scripts/catalog.mjs'
import { PLAYGROUND_COMPONENTS } from '../app/constants/playground-registry.constant.ts'

const pages = new Map(PLAYGROUND_COMPONENTS.flatMap(page =>
  [...page.tag.matchAll(/<([A-Z]\w*)/g)].map(([, tag]) => [tag, { ...page, example: `app/pages${page.path}.vue` }]),
))

runCatalog(pages)
