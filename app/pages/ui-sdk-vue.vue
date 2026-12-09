<script setup lang="ts" vapor>
// @ui-sdk/vue (VDOM) components rendered by a Vapor page through vaporInteropPlugin
import { Listbox, ListboxItem, ListboxItemIndicator } from '@ui-sdk/vue/listbox'
import { Select, SelectContent, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@ui-sdk/vue/select'

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
  { value: 'date', label: 'Date' },
]
const listValue = ref<string[]>(['banana'])

// A long list: ui-sdk's Listbox around our (Vapor) VirtualScroller, which renders only the visible options
const many = Array.from({ length: 1000 }, (_, index) => ({ id: index, value: `item-${index}`, label: `Item ${index}` }))
const manyValue = ref<string | null>(null)
const manyItems = Array.from({ length: 500 }, (_, index) => ({ id: `o-${index}`, label: `Option ${index}` }))
const manyScroller = useTemplateRef('manyScroller')

function scrollToHighlighted(_value: unknown, details: { index: number }) {
  manyScroller.value?.scrollTo(details.index, { align: 'auto' })
}
const selectValue = ref<string | null>(null)
const ready = ref(false)
onMounted(() => ready.value = true)
</script>

<template>
  <main
    :data-ready="ready"
    data-testid="ui-sdk-vue-page"
    class="flex flex-col gap-4 p-4"
  >
    <Listbox
      v-model:value="listValue"
      multiple
      aria-label="Fruits"
      data-testid="sdk-listbox"
      class="flex w-60 flex-col rounded border border-line p-1"
    >
      <ListboxItem
        v-for="fruit in fruits"
        :key="fruit.value"
        :value="fruit.value"
        class="flex justify-between rounded px-2 py-1 data-[highlighted]:bg-surface-hover"
      >
        {{ fruit.label }}
        <ListboxItemIndicator>✓</ListboxItemIndicator>
      </ListboxItem>
    </Listbox>
    <output data-testid="sdk-listbox-value">{{ listValue.join(',') }}</output>

    <Listbox
      v-model:value="manyValue"
      aria-label="Many items"
      :items="many"
      virtual-focus
      :keep-in-view="false"
      data-testid="sdk-virtual-listbox"
      class="w-60 rounded border border-line"
      @highlight="scrollToHighlighted"
    >
      <VirtualScroller
        ref="manyScroller"
        :rows="many"
        :row-height="28"
        class="h-48"
      >
        <template #default="{ row, index }">
          <ListboxItem
            :value="row.value"
            :label="row.label"
            :index
            class="w-full px-2 py-1 data-[highlighted]:bg-surface-hover data-[selected]:font-bold"
          >
            {{ row.label }}
          </ListboxItem>
        </template>
      </VirtualScroller>
    </Listbox>
    <output data-testid="sdk-virtual-value">{{ manyValue ?? '' }}</output>

    <SdkComboboxSpike testid="spike" />
    <button
      data-testid="spike-dialog-trigger"
      class="w-60 rounded border border-line px-2 py-1"
    >
      Open dialog with a combobox
      <Dialog
        no-transition
        data-testid="spike-dialog"
      >
        <SdkComboboxSpike testid="spike-in-dialog" />
      </Dialog>
    </button>

    <!-- Our List with the same 500 rows, for comparing scroll cost with the spike's ui-sdk rows -->
    <List
      :items="manyItems"
      class="h-60 w-60"
      data-testid="perf-list"
    />

    <Menu>
      <template #trigger="{ props: triggerProps }">
        <Btn
          v-bind="triggerProps"
          label="Menu with a combobox"
          data-testid="spike-menu-trigger"
        />
      </template>
      <div
        class="p-2"
        data-testid="spike-menu"
      >
        <SdkComboboxSpike testid="spike-in-menu" />
      </div>
    </Menu>

    <Select
      v-model:value="selectValue"
      :item-to-label="(value: string) => fruits.find(fruit => fruit.value === value)?.label ?? ''"
    >
      <SelectLabel>Fruit</SelectLabel>
      <SelectTrigger
        data-testid="sdk-select-trigger"
        class="w-60 rounded border border-line px-2 py-1 text-left"
      >
        <SelectValue placeholder="Choose" />
      </SelectTrigger>
      <SelectContent class="rounded border border-line bg-surface p-1">
        <SelectItem
          v-for="fruit in fruits"
          :key="fruit.value"
          :value="fruit.value"
          class="rounded px-2 py-1 data-[highlighted]:bg-surface-hover"
        >
          {{ fruit.label }}
        </SelectItem>
      </SelectContent>
    </Select>
    <output data-testid="sdk-select-value">{{ selectValue ?? '' }}</output>
  </main>
</template>
