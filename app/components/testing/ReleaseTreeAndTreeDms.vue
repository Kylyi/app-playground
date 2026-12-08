<script setup lang="ts" vapor>
type Node = { id: string, label: string }

const route = useRoute()
const mode = route.query.mode === 'loading' ? 'loading' : 'keyboard'
const nodes = ref<Node[]>(Array.from({ length: 30 }, (_, index) => ({
  id: `node-${index + 1}`,
  label: `Node ${index + 1}`,
})))
const selection = ref<string | undefined>()
const loading = ref(route.query.loading === 'true')
const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-tree"
    :data-ready="ready"
    :data-mode="mode"
  >
    <button
      data-example-control
      data-testid="release-tree-before"
    >
      Before tree
    </button>
    <button
      v-if="mode === 'loading'"
      data-example-control
      @click="loading = !loading"
    >
      Toggle loading
    </button>
    <!-- The loading slot deliberately ignores its scoped `loading` prop:
    the Tree must decide when the outlet is rendered. -->
    <Tree
      v-model="nodes"
      v-model:selection="selection"
      :loading
      :dnd-config="{ enabled: false }"
      :sorting-config="{ enabled: false }"
      :search-config="{ enabled: true }"
      :selection-config="{ enabled: true, emitKey: true }"
      :scroller-config="{ rowHeight: 36 }"
      :ui="{
        containerStyle: () => ({ width: '400px', maxWidth: '100%', height: '240px' }),
        contentStyle: () => ({ height: '180px' }),
      }"
    >
      <template
        v-if="mode === 'loading'"
        #loading
      >
        <p
          data-testid="release-tree-loading-slot"
          role="status"
        >
          Custom loading
        </p>
      </template>
    </Tree>
    <button
      data-example-control
      data-testid="release-tree-after"
    >
      After tree
    </button>
    <output
      data-example-output
      aria-label="Tree selection"
      data-testid="release-tree-selection"
    >{{ selection ?? '' }}</output>
  </section>
</template>
