<script setup lang="ts" vapor>
import type { ITreeProps } from '#layers/ui/app/components/Tree/types/tree-props.type'

type Node = { id?: string, key?: string, label: string, children?: Node[] }

// Query variants: `select=multi`, `emitKey=false` (object selection) and
// `idKey=key` (items identified by `key` instead of `id`)
const route = useRoute()
const multi = route.query.select === 'multi'
const emitKey = route.query.emitKey !== 'false'
const idKey = route.query.idKey === 'key' ? 'key' : 'id'

function item(id: string, label: string, children?: Node[]): Node {
  return { [idKey]: id, label, ...(children ? { children } : {}) }
}

const nodes = ref<Node[]>([
  item('node-1', 'Parent', [item('node-2', 'Child')]),
  item('node-3', 'Sibling'),
])
const selection = ref<Node | Node[] | string | number | null | undefined>(multi ? [] : undefined)
const clearable = ref(route.query.clearable === 'true')
const events = ref<string[]>([])
const ready = ref(false)
const selectionConfig = computed<ITreeProps<Node>['selectionConfig']>(() => ({
  enabled: true,
  multi,
  emitKey,
  clearable: clearable.value,
}))

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-tree-selection"
    :data-ready="ready"
  >
    <button
      data-example-control
      @click="clearable = !clearable"
    >
      Toggle clearable
    </button>
    <output
      data-example-output
      aria-label="Tree clearable"
      data-testid="release-tree-clearable"
    >{{ clearable }}</output>
    <Tree
      v-model="nodes"
      v-model:selection="selection"
      :id-key
      :dnd-config="{ enabled: false }"
      :sorting-config="{ enabled: false }"
      :search-config="{ enabled: false }"
      :selection-config
      :scroller-config="{ rowHeight: 36 }"
      :ui="{
        containerStyle: () => ({ width: '400px', maxWidth: '100%', height: '200px' }),
        contentStyle: () => ({ height: '180px' }),
      }"
      @select:node="({ node }) => events.push(`select:${node.id}`)"
      @unselect:node="({ node }) => events.push(`unselect:${node.id}`)"
    />
    <output
      data-example-output
      aria-label="Tree selection"
      data-testid="release-tree-selection-value"
    >{{ JSON.stringify(selection ?? null) }}</output>
    <output
      data-example-output
      aria-label="Tree selection events"
      data-testid="release-tree-selection-events"
    >{{ events.join(',') }}</output>
  </section>
</template>
