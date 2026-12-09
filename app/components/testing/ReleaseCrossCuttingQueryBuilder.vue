<script setup lang="ts" vapor>
import type { ComparatorEnum } from '$comparatorEnum'
import QueryBuilderTimeAgoInput from '#layers/ui/app/components/QueryBuilder/QueryBuilderTimeAgoInput.vue'
import QueryBuilderBooleanInput from '#layers/ui/app/components/QueryBuilder/QueryBuilderBooleanInput.vue'
import QueryBuilderItemDataTypeShortcut from '#layers/ui/app/components/QueryBuilder/QueryBuilderItemDataTypeShortcut.vue'

const ready = ref(false)

// The time-ago editor writes the item's value itself and emits it
const agoItem = reactive({ value: '3m' as string | undefined, comparator: 'ago' as string as ComparatorEnum })
const agoEmits = ref<string[]>([])

const boolean = ref<boolean | string | undefined>('true')
const booleanRemoved = ref(0)
const readonlyBoolean = ref<boolean | string | undefined>(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="p-4 flex flex-col gap-4"
    data-testid="release-cross-cutting-query-builder"
    :data-ready="ready"
  >
    <p>Dílčí editory QueryBuilderu: relativní datum, ano/ne a ikona datového typu.</p>

    <div
      class="w-120"
      data-testid="release-qb-ago"
    >
      <QueryBuilderTimeAgoInput
        :item="agoItem"
        @update:model-value="agoEmits.push($event)"
      />
    </div>
    <output
      data-example-output
      data-testid="release-qb-ago-state"
    >{{ JSON.stringify({ value: agoItem.value, emits: agoEmits }) }}</output>

    <div data-testid="release-qb-boolean">
      <QueryBuilderBooleanInput
        v-model="boolean"
        @remove:item="booleanRemoved++"
      />
    </div>
    <div data-testid="release-qb-boolean-readonly">
      <QueryBuilderBooleanInput
        v-model="readonlyBoolean"
        readonly
        no-delete
      />
    </div>
    <output
      data-example-output
      data-testid="release-qb-boolean-state"
    >{{ JSON.stringify({ value: boolean, readonly: readonlyBoolean, removed: booleanRemoved }) }}</output>

    <div
      class="flex gap-3"
      data-testid="release-qb-shortcuts"
    >
      <span data-testid="release-qb-shortcut-string"><QueryBuilderItemDataTypeShortcut data-type="string" /></span>
      <span data-testid="release-qb-shortcut-number"><QueryBuilderItemDataTypeShortcut data-type="number" /></span>
      <span data-testid="release-qb-shortcut-custom"><QueryBuilderItemDataTypeShortcut
        data-type="string"
        custom
      /></span>
    </div>
  </section>
</template>
