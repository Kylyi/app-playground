<script setup lang="ts" vapor>
import type { IListFetchFnc } from '#layers/ui/app/components/List/types/list-fetch.type'
import type { IListProps } from '#layers/ui/app/components/List/types/list-props.type'

const ready = ref(false)

const searchConfig: IListProps['searchConfig'] = { inputProps: { autofocus: false } }
const noSearch: IListProps['searchConfig'] = { enabled: false }
const sortingConfig: IListProps['sortingConfig'] = { enabled: false }
const singleSelection: IListProps['selectionConfig'] = { enabled: true, emitKey: true }
const checkboxSelection: IListProps['selectionConfig'] = {
  enabled: true,
  emitKey: true,
  multi: true,
  useCheckbox: true,
}

const items = [
  { id: 1, label: 'One item' },
  { id: 2, label: 'Two item' },
  { id: 3, label: 'Three item' },
]

// Single selection with its emits counted
const singleValue = ref<number>()
const counts = ref({ select: 0, unselect: 0, click: 0, update: 0 })

function count(name: keyof typeof counts.value) {
  counts.value = { ...counts.value, [name]: counts.value[name] + 1 }
}

// A preselected single List, for the server render and the selected row style
const presetValue = ref(2)

// Multi selection with checkboxes
const checkboxValue = ref<number[]>([])

// Keyboard
const manyItems = Array.from({ length: 40 }, (_, index) => ({ id: index + 1, label: `Item ${index + 1}` }))
const groupedItems = [
  { id: 'a1', label: 'Anna', team: 'Team A' },
  { id: 'a2', label: 'Adam', team: 'Team A' },
  { id: 'b1', label: 'Bara', team: 'Team B' },
  { id: 'b2', label: 'Boris', team: 'Team B' },
]
const groupBy: IListProps['groupBy'] = [{ field: 'team', name: 'team' }]

// Paged loading: 120 rows in pages of 50, the first page waits for a button
const allRows = Array.from({ length: 120 }, (_, index) => ({ id: index + 1, label: `Row ${index + 1}` }))
const loadedItems = ref<Array<{ id: number, label: string }>>([])
const calls = ref<Array<{ search: string, offset: number }>>([])
const fetches = ref(0)
let releaseFirstPage: (() => void) | undefined

const loadData: IListProps['loadData'] = {
  onSearch: true,
  fnc: (({ search, options }) => {
    const term = search ?? ''
    const offset = options?.fetchMore ? options.items?.length ?? 0 : 0
    calls.value = [...calls.value, { search: term, offset }]
    const matching = allRows.filter(row => row.label.includes(term))
    const page = { data: matching.slice(offset, offset + 50), count: matching.length }

    if (calls.value.length > 1) {
      return Promise.resolve(page)
    }

    return new Promise(resolve => releaseFirstPage = () => resolve(page))
  }) satisfies IListFetchFnc,
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-6 p-4"
    data-testid="release-list"
    :data-ready="ready"
  >
    <h1>List: selection, keyboard, groups and paged loading</h1>

    <div
      class="w-[280px]"
      data-testid="list-single"
    >
      <p>Single selection with emitKey; a second click unselects (clearable by default).</p>
      <List
        v-model:selection="singleValue"
        :items
        :search-config
        :sorting-config
        :selection-config="singleSelection"
        :style="{ height: '160px' }"
        @select:item="count('select')"
        @unselect:item="count('unselect')"
        @click:item="count('click')"
        @update:selection="count('update')"
      />
      <output data-testid="single-value">{{ singleValue === undefined ? 'undefined' : JSON.stringify(singleValue) }}</output>
      <output data-testid="single-counts">{{ JSON.stringify(counts) }}</output>
    </div>

    <div
      class="w-[280px]"
      data-testid="list-preset"
    >
      <p>Single List with Two item preselected.</p>
      <List
        v-model:selection="presetValue"
        :items
        :search-config="noSearch"
        :sorting-config
        :selection-config="singleSelection"
        :style="{ height: '120px' }"
      />
      <output data-testid="preset-value">{{ JSON.stringify(presetValue) }}</output>
    </div>

    <div
      class="w-[280px]"
      data-testid="list-checkbox"
    >
      <p>Multi selection with checkboxes: the checkbox shows the selection instead of a row highlight.</p>
      <List
        v-model:selection="checkboxValue"
        :items
        :search-config="noSearch"
        :sorting-config
        :selection-config="checkboxSelection"
        :style="{ height: '120px' }"
      />
      <output data-testid="checkbox-value">{{ JSON.stringify(checkboxValue) }}</output>
    </div>

    <div
      class="w-[280px]"
      data-testid="list-keyboard"
    >
      <p>Forty rows: the arrow and page keys wrap around and the focused row scrolls into view.</p>
      <List
        :items="manyItems"
        :search-config
        :sorting-config
        :style="{ height: '220px' }"
      />
    </div>

    <div
      class="w-[280px]"
      data-testid="list-groups"
    >
      <p>Grouped rows: the keyboard passes over the group headers.</p>
      <List
        :items="groupedItems"
        :group-by
        :search-config
        :sorting-config
        :style="{ height: '240px' }"
      />
    </div>

    <div
      class="w-[280px]"
      data-testid="list-load"
    >
      <p>loadData: 120 rows in pages of 50, fetched on scroll and on search. The first page waits for the button.</p>
      <button
        type="button"
        data-testid="release-first-page"
        @click="releaseFirstPage?.()"
      >
        Release the first page
      </button>
      <!-- Mounted on the client only: the List fetches in setup, which would also run on the server -->
      <List
        v-if="ready"
        v-model:items="loadedItems"
        :load-data
        :search-config
        :sorting-config
        :style="{ height: '240px' }"
        @fetch:data="fetches++"
      />
      <output data-testid="load-count">{{ loadedItems.length }}</output>
      <output data-testid="load-fetches">{{ fetches }}</output>
      <output data-testid="load-calls">{{ JSON.stringify(calls) }}</output>
    </div>
  </section>
</template>
