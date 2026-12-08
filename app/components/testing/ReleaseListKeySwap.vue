<script setup lang="ts" vapor>
import type { IListProps } from '#layers/ui/app/components/List/types/list-props.type'

const ready = ref(false)

// Frozen, so a List that wrote its derived keys into the parent's config would
// throw, and the renderer diagnostics fail the page error
const sortingConfig: IListProps['sortingConfig'] = Object.freeze({ enabled: true })
const searchConfig: IListProps['searchConfig'] = { inputProps: { autofocus: false } }
const selectionConfig: IListProps['selectionConfig'] = { enabled: true, emitKey: true }

// Each key and label flips the row order: by label Old, Zzz; by title Alpha, Zulu
const items = [
  { id: 1, code: 2, label: 'Old', title: 'Zulu' },
  { id: 3, code: 4, label: 'Zzz', title: 'Alpha' },
]
const itemKey = ref<string>()
const itemLabel = ref<string>()
const selection = ref<number>()

function swapKeys() {
  itemKey.value = 'code'
  itemLabel.value = 'title'
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-list-keys"
    :data-ready="ready"
    flex="~ col gap-4"
    p="4"
  >
    <h1>List: itemKey and itemLabel swapped at runtime</h1>
    <button
      type="button"
      data-testid="swap-keys"
      @click="swapKeys"
    >
      Swap to code / title
    </button>
    <div
      data-testid="list-keys"
      w="280px"
    >
      <List
        v-model:selection="selection"
        :items
        :item-key
        :item-label
        :search-config
        :sorting-config
        :selection-config
        :ui="{ containerStyle: () => ({ height: '160px' }) }"
      />
    </div>
    <output data-testid="keys-selection">{{ selection === undefined ? 'undefined' : JSON.stringify(selection) }}</output>
  </section>
</template>
