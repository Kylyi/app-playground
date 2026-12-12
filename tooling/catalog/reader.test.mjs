import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { layers } from '../../packages/Utilities/scripts/catalog/project.mjs'
import { createReader, readComponent } from '../../packages/Utilities/scripts/catalog/reader.mjs'

const dir = mkdtempSync(join(tmpdir(), 'gentl-catalog-reader-'))
after(() => rmSync(dir, { recursive: true, force: true }))

const unresolved = join(dir, 'unresolved.ts')
writeFileSync(unresolved, `
  export const useMystery = missingFactory()
  export type { Label } from './types'
`)
writeFileSync(join(dir, 'types.ts'), 'export type Label = string')
const model = join(dir, 'ModelFirst.vue')
writeFileSync(model, `<script setup lang="ts">
defineModel<string>('value', { required: true })
defineModel<number>('count', { default: 0 })
defineProps<{
  /** The selected value */
  value?: string
}>()
defineEmits<{
  (event: 'apply', value: number): void
  (event: 'apply', value: string): void
}>()
</script>`)
const tuple = join(dir, 'Tuple.vue')
writeFileSync(tuple, `<script setup lang="ts">
defineEmits<{ navigate: [direction: number, unit: 'month' | 'year'] }>()
</script>`)
const template = join(dir, 'TemplateOnly.vue')
writeFileSync(template, '<template><slot /></template>')

const sources = [
  'packages/UI/app/components/List/List.vue',
  'packages/UI/app/components/Menu/Menu.vue',
  'packages/UI/app/components/Table/Table.vue',
  'packages/UI/app/components/Tree/Tree.vue',
  'packages/UI/app/components/Pivot/Pivot.vue',
  'packages/UI/app/components/Inputs/TextInput/SearchInput.vue',
  'packages/UI/app/components/Inputs/FileInput/FileInput.vue',
  'packages/ExtendedUI/app/components/Kanban.vue',
]
const utilities = layers.find(layer => layer.id === 'utilities')
const files = [
  'useTheme',
  'useSharedActiveElement',
  'useLocale',
  'useSharedMouse',
  'useDisplayTimeZone',
].map(name => `packages/Utilities/app/composables/${name}.ts`)
files.push('packages/Utilities/app/models/group-item.model.ts')
const reader = createReader([...sources, ...files, model, tuple, template, unresolved])
const entries = new Map([...sources, model, tuple, template].map(file => {
  const component = readComponent(file, { metadata: {}, defaults: {} }, { pages: new Map(), readProps: reader.readProps })

  return [component.name, component]
}))

test('Nuxt declarations resolve auto-imported composables, inferred Vue returns and constructors', () => {
  const utilitiesByName = new Map(files.flatMap(source => reader.readUtilities(source, utilities, () => true))
    .map(entry => [entry.name, entry]))
  for (const name of ['useTheme', 'useSharedActiveElement', 'useLocale', 'useSharedMouse']) {
    assert.equal(utilitiesByName.get(name)?.autoImport, true, name)
  }
  assert.match(utilitiesByName.get('useDisplayTimeZone').signatures[0], /Ref<string/)
  assert.match(utilitiesByName.get('GroupItem').signatures[0], /^new /)
})

test('Vue event signatures cover imported, tuple, overloaded and model events', () => {
  assert.match(entries.get('SearchInput').eventSignatures.blur[0], /value: FocusEvent/)
  assert.match(entries.get('Tuple').eventSignatures.navigate[0], /direction: number, unit: 'month' \| 'year'/)
  const { eventSignatures } = entries.get('ModelFirst')
  assert.equal(eventSignatures.apply.length, 2)
  assert.match(eventSignatures['update:count'][0], /value: number/)
})

test('models preserve descriptions and type declarations in either macro order', () => {
  const first = entries.get('ModelFirst')
  assert.deepEqual(first.propDetails.value, { type: 'string', required: true, description: 'The selected value' })
  assert.equal(first.propDetails.count.defaultExpression, '0')
  assert.deepEqual(first.unresolved, [])
  assert.equal(entries.get('Kanban').propDetails.items.description, 'The items to show in the Kanban')
  assert.equal(entries.get('SearchInput').propDetails.modelValue.description, 'The input value')
  assert.match(entries.get('FileInput').propDetails.ui.type, /chipStyle/)
})

test('exposure helpers publish their returned API and template-only components retain slots', () => {
  for (const [component, method] of Object.entries({
    List: 'refresh',
    Menu: 'show',
    Table: 'applyQueryParams',
    Tree: 'focusSearch',
    Pivot: 'refetch',
  })) {
    assert.ok(entries.get(component).exposed.includes(method), component)
    assert.ok(!entries.get(component).unresolved.includes('defineExpose'), component)
  }
  assert.deepEqual(entries.get('TemplateOnly').slots, ['default'])
})

test('unresolved auto-imports are reported without mistaking types for helpers', () => {
  const names = new Map([['useMystery', 'useMystery'], ['Label', 'Label']])
  const layer = { dir, id: 'test', imports: new Map([[unresolved, names]]) }
  assert.deepEqual(reader.readUtilities(unresolved, layer, () => true), [])
  assert.deepEqual(reader.unresolvedExports.map(item => item.name), ['useMystery'])
})
