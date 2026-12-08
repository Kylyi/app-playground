<script setup lang="ts" vapor>
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'
import type { ITableFetchPayload } from '#layers/ui/app/components/Table/types/table-fetch-payload.type'
import type { TableFeature } from '#layers/ui/app/components/Table/types/table-feature.type'

type IRecordedPayload = {
  search: string
  orderBy: { field: string, direction: string, sortOrder?: number }[]
  columnFilters: { field: string, comparator: string, value: unknown }[]
}

// Header sorting and filtering, row selection, URL and saved state, and the
// card layout of the default configuration. The outputs show what a consuming
// app receives: the loadData payload and the v-model:selection value.
const route = useRoute()
const selectionMode = route.query.selection
const emitKey = route.query.emitKey === 'true'
const useUrl = route.query.url === 'true'
const cards = route.query.cards === 'default'
const controls = route.query.controls === 'true'
const freeze = route.query.freeze === 'true'
const ready = ref(false)
const payloads = ref<IRecordedPayload[]>([])
const selection = ref<ISelection>()
const cardWidth = ref(1100)
const rows = [
  { id: 1, name: 'Alpha', city: 'Praha', qty: 4 },
  { id: 2, name: 'Bravo', city: 'Brno', qty: 9 },
  { id: 3, name: 'Charlie', city: 'Plzeň', qty: 2 },
  { id: 4, name: 'Delta', city: 'Praha', qty: 7 },
  { id: 5, name: 'Echo', city: 'Ostrava', qty: 5 },
  { id: 6, name: 'Foxtrot', city: 'Brno', qty: 1 },
]
const columns = [
  new TableColumn({ field: 'id', label: 'ID', width: '100px', dataType: 'number' }),
  new TableColumn({ field: 'name', label: 'Name', width: '200px', dataType: 'string' }),
  new TableColumn({ field: 'city', label: 'City', width: '200px', dataType: 'string' }),
  new TableColumn({ field: 'qty', label: 'Qty', width: '140px', dataType: 'number' }),
]
const features: TableFeature[] = useUrl
  ? ['columnSelection']
  : controls ? ['search', 'filterChips'] : freeze ? ['freeze'] : []
const selectionConfig = typeof selectionMode === 'string'
  ? { enabled: true, multi: selectionMode === 'multi', emitKey }
  : undefined
const lastPayload = computed(() => payloads.value.at(-1) ?? null)
const { handleLocalFetch } = useTableDataClient()
const loadData = {
  payloadKey: 'data',
  fnc: (payload: ITableFetchPayload) => {
    const { orderBy = [], columnFilters, search } = payload.tableData

    payloads.value.push({
      search,
      orderBy: orderBy.map(({ field, direction, sortOrder }) => ({ field, direction, sortOrder })),
      columnFilters: columnFilters.map(({ field, comparator, value }) => ({ field, comparator, value })),
    })

    return handleLocalFetch(rows, payload)
  },
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-table-interactions"
    :data-ready="ready"
    flex="~ col gap-4"
  >
    <p>
      Column menus sort and filter through loadData; row checkboxes drive v-model:selection.
      With url=true the sort, filters and visible columns live in the URL and in saved state.
      With controls=true the top bar has search and filter chips, and a custom empty slot.
      With cards=default the table uses the default breakpoint (600 px) and split rows (600/800/1000 px).
    </p>
    <div
      v-if="cards"
      flex="~ gap-2"
    >
      <button
        v-for="width in [1100, 900, 700, 400]"
        :key="width"
        data-example-control
        @click="cardWidth = width"
      >
        Width {{ width }}
      </button>
    </div>
    <output
      data-example-output
      aria-label="Last payload"
      data-testid="last-payload"
    >{{ JSON.stringify(lastPayload) }}</output>
    <output
      data-example-output
      aria-label="Fetches"
      data-testid="fetch-count"
    >{{ payloads.length }}</output>
    <output
      data-example-output
      aria-label="Selection"
      data-testid="selection"
    >{{ JSON.stringify(selection ?? null) }}</output>
    <div
      data-testid="table"
      :style="cards ? { width: `${cardWidth}px` } : undefined"
    >
      <Table
        v-if="cards"
        :columns
        :load-data
        :storage-key="null"
        :features="[]"
        :pagination-config="{ enabled: false }"
        :auto-fit="{ onInit: false }"
        :modifiers="{ useUrl: false, autoSaveSchema: false }"
        :ui="{ containerClass: ({ defaults }) => [defaults.all, 'w-full h-420px'] }"
      />
      <Table
        v-else
        v-model:selection="selection"
        :columns
        :load-data
        :storage-key="useUrl ? 'ReleaseTableHeaderInteractions' : null"
        :features
        :selection-config
        :pagination-config="{ enabled: false }"
        :breakpoint="1"
        :split-rows="[]"
        :auto-fit="{ onInit: false }"
        :modifiers="{ useUrl, autoSaveSchema: useUrl }"
        :ui="{ containerClass: ({ defaults }) => [defaults.all, 'w-800px h-360px'] }"
      >
        <template
          v-if="controls"
          #empty
        >
          <p data-testid="custom-empty">
            No rows match the filters
          </p>
        </template>
      </Table>
    </div>
  </section>
</template>
