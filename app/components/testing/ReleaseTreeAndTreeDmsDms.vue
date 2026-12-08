<script setup lang="ts" vapor>
import type { ITreeDmsProps } from '#layers/ui/app/components/TreeDms/types/tree-dms-props.type'

type DmsItem = { id: string, name: string, type: string, children?: DmsItem[], label?: string }

// Query variants:
// - `mode=render` (default): files and folders, `noFileIcon=true` hides file icons
// - `mode=header`: search header with the `label` prop (`labelSlot=true` uses the #label slot)
// - `mode=menu`: context menu and selection; `modifiers=true` adds the modifiers and drag and drop
const route = useRoute()
const mode = ['header', 'menu'].includes(route.query.mode as string)
  ? route.query.mode as 'header' | 'menu'
  : 'render'
const withModifiers = mode === 'menu' && route.query.modifiers === 'true'
const labelSlot = route.query.labelSlot === 'true'

const items = ref<DmsItem[]>([
  {
    id: 'docs',
    name: 'Documents',
    type: 'folder',
    children: [
      { id: 'report', name: 'report.txt', type: 'file', children: [] },
      { id: 'summary', name: 'summary.txt', type: 'file', children: [] },
    ],
  },
  { id: 'alpha', name: 'alpha.txt', type: 'file', children: [] },
  { id: 'beta', name: 'beta.txt', type: 'file', children: [] },
  { id: 'gamma', name: 'gamma.txt', type: 'file', children: [] },
])
const ready = ref(false)
const isRejecting = ref(false)
// Held deletes stay pending until released, like a slow server call
const isHoldingDeletes = ref(false)
const heldDeletes: Array<() => void> = []

function releaseHeldDeletes() {
  heldDeletes.splice(0).forEach(resolve => resolve())
}

// The button's click closes an open context menu as an outside click; a test
// releases through this event to keep the menu as the user left it
useEventListener(() => import.meta.client ? window : undefined, 'release-dms-deletes', releaseHeldDeletes)
const log = ref<string[]>([])
let created = 0
const dms = useTemplateRef<{ getStore: () => { nodeSelected: Ref<DmsItem | undefined> } }>('dms')

const selectedName = computed(() => dms.value?.getStore().nodeSelected.value?.name ?? '')
const rootNames = computed(() => items.value.map(item => item.name).join(','))
const folderNames = computed(() => {
  return items.value.find(item => item.type === 'folder')?.children?.map(item => item.name).join(',') ?? ''
})

function record(entry: string) {
  log.value.push(entry)
  if (isRejecting.value) {
    throw new Error(`Rejected ${entry}`)
  }
}

const modifiers: ITreeDmsProps<DmsItem>['modifiers'] = {
  onItemCreate: async ({ item, parent }) => {
    record(`create:${item.name}@${parent?.name ?? 'root'}`)

    return { ...item, id: `created-${++created}` }
  },
  onItemRename: async ({ item }) => {
    record(`rename:${item.name}`)

    return item
  },
  onItemDelete: async ({ item }) => {
    record(`delete:${item.name}`)
    if (isHoldingDeletes.value) {
      await new Promise<void>(resolve => heldDeletes.push(resolve))
    }
  },
  onItemMove: async ({ item, parent }) => {
    record(`move:${item.name}@${parent?.name ?? 'root'}`)

    return item
  },
}

// A file created from the context menu starts with a prefix the caret follows
const contextMenuConfig: ITreeDmsProps<DmsItem>['contextMenuConfig'] = {
  enabled: mode === 'menu',
  newItem: ({ type }) => ({ name: type === 'file' ? 'new-' : '' }),
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-tree-dms"
    :data-ready="ready"
    :data-mode="mode"
  >
    <button
      v-if="withModifiers"
      data-example-control
      @click="isRejecting = !isRejecting"
    >
      Toggle modifier rejection
    </button>
    <button
      v-if="withModifiers"
      data-example-control
      @click="isHoldingDeletes = !isHoldingDeletes"
    >
      Toggle held deletes
    </button>
    <button
      v-if="withModifiers"
      data-example-control
      @click="releaseHeldDeletes"
    >
      Release held deletes
    </button>
    <TreeDms
      ref="dms"
      v-model="items"
      :label="mode === 'header' && !labelSlot ? 'Dokumenty' : undefined"
      :no-node-icon="route.query.noFileIcon === 'true' ? { file: true } : false"
      :context-menu-config
      :modifiers="withModifiers ? modifiers : undefined"
      :tree-props="{
        labelKey: 'name',
        dndConfig: { enabled: withModifiers, dropMode: 'parent' },
        searchConfig: { enabled: mode === 'header' },
        selectionConfig: { enabled: mode === 'menu' },
        sortingConfig: { enabled: false },
        ui: { containerStyle: () => ({ width: '400px', maxWidth: '100%', height: '300px' }) },
      }"
    >
      <template
        v-if="labelSlot"
        #label
      >
        <strong data-testid="release-dms-label-slot">Vlastní hlavička</strong>
      </template>
    </TreeDms>
    <output
      data-example-output
      aria-label="DMS root items"
      data-testid="release-dms-root"
    >{{ rootNames }}</output>
    <output
      data-example-output
      aria-label="DMS folder items"
      data-testid="release-dms-folder"
    >{{ folderNames }}</output>
    <output
      data-example-output
      aria-label="DMS selection"
      data-testid="release-dms-selection"
    >{{ selectedName }}</output>
    <output
      data-example-output
      aria-label="DMS modifier calls"
      data-testid="release-dms-log"
    >{{ log.join(',') }}</output>
    <output
      data-example-output
      aria-label="DMS items"
      data-testid="release-dms-items"
    >{{ JSON.stringify(items) }}</output>
  </section>
</template>
