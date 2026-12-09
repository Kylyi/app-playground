<script setup lang="ts" vapor>
// Spike: ui-sdk's Combobox opened from our own control (no trigger part), with the search in the popup and
// grouped rows in our (Vapor) VirtualScroller
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList } from '@ui-sdk/vue/combobox'

const props = defineProps<{ testid: string }>()

type Row = { id: string, label: string, group?: undefined } | { id: string, label: string, group: true }

const all = Array.from({ length: 500 }, (_, index) => ({ id: `o-${index}`, label: `Option ${index}`, team: `Team ${Math.floor(index / 50)}` }))
const query = ref('')
const open = ref(false)
// Mounted on the first open: a closed control renders no VDOM
const opened = ref(false)
watch(open, isOpen => {
  if (isOpen) {
    opened.value = true
  }
})
const value = ref<string | null>(null)
const control = useTemplateRef<HTMLElement>('control')
const scroller = useTemplateRef('scroller')

const rows = computed<Row[]>(() => {
  const term = query.value.toLowerCase()
  const out: Row[] = []
  let team = ''

  for (const option of all) {
    if (term && !option.label.toLowerCase().includes(term)) {
      continue
    }

    if (option.team !== team) {
      team = option.team
      out.push({ id: `g-${team}`, label: team, group: true })
    }

    out.push({ id: option.id, label: option.label })
  }

  return out
})

// The combobox's items (no group rows) and each row's index among them
const items = computed(() => rows.value.filter(row => !row.group).map(row => ({ value: row.id, label: row.label })))
const itemIndexes = computed(() => {
  let index = -1

  return rows.value.map(row => row.group ? -1 : ++index)
})

function labelOf(id: string) {
  return all.find(option => option.id === id)?.label ?? ''
}

function onHighlight(_value: unknown, details: { index: number, event?: Event }) {
  if (details.event && !(details.event instanceof KeyboardEvent)) {
    return
  }

  const row = itemIndexes.value.indexOf(details.index)

  if (row >= 0) {
    scroller.value?.scrollTo(row, { align: 'auto' })
  }
}

function onOpenChange(next: boolean, details: { cancel: () => void, reason: string, event?: Event }) {
  const target = details.event?.target

  // The control opens and closes the popup itself
  if (!next && target instanceof Node && control.value?.contains(target)) {
    details.cancel()

    return
  }

  open.value = next
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <div
      ref="control"
      role="combobox"
      tabindex="0"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :data-testid="`${props.testid}-control`"
      class="w-60 cursor-pointer rounded border border-line px-2 py-1"
      @click="open = !open"
      @keydown.enter.prevent="open = !open"
    >
      {{ value ? labelOf(value) : 'Choose…' }}
    </div>
    <output :data-testid="`${props.testid}-value`">{{ value ?? '' }}</output>

    <Combobox
      v-if="opened"
      v-model:value="value"
      v-model:query="query"
      :open
      :items
      :filter="false"
      :item-to-label="labelOf"
      auto-highlight
      loop
      @open-change="onOpenChange"
      @highlight="onHighlight"
    >
      <ComboboxContent
        :anchor="control"
        class="flex w-60 flex-col rounded border border-line bg-surface p-1"
        :data-testid="`${props.testid}-content`"
      >
        <ComboboxInput
          autofocus
          aria-label="Search"
          placeholder="Search…"
          class="mb-1 rounded border border-line px-2 py-1"
        />
        <ComboboxList>
          <VirtualScroller
            ref="scroller"
            :rows
            :row-height="28"
            class="h-48"
          >
            <template #default="{ row, index }">
              <div
                v-if="row.group"
                role="presentation"
                class="px-2 py-1 text-xs font-bold"
              >
                {{ row.label }}
              </div>
              <ComboboxItem
                v-else
                :value="row.id"
                :label="row.label"
                :index="itemIndexes[index]"
                class="w-full px-4 py-1 data-[highlighted]:bg-surface-hover data-[selected]:font-bold"
              >
                {{ row.label }}
              </ComboboxItem>
            </template>
          </VirtualScroller>
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  </div>
</template>
