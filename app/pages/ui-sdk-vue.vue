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
