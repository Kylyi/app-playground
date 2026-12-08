<script setup lang="ts" vapor>
import { ComparatorEnum } from '$comparatorEnum'
import { FilterItem } from '#layers/utilities/app/models/filter-item.model'
import type { ITableFetchPayload } from '#layers/ui/app/components/Table/types/table-fetch-payload.type'
import type { TableExpose } from '#layers/ui/app/components/Table/functions/table-get-exposed'
import type { TableFeature } from '#layers/ui/app/components/Table/types/table-feature.type'
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'

const route = useRoute()
const feature: TableFeature = route.query.feature === 'queryBuilder' ? 'queryBuilder' : 'queryBuilderDialog'

// `FilterItem` falls back to `Date.now()` ids, so filters created together share one
const autoIds = route.query.autoIds === 'true'
const table = useTemplateRef<TableExpose>('table')
const ready = ref(false)
const requests = ref<{ qb: string | null, filters: string | null }[]>([])
const rows = Array.from({ length: 30 }, (_, id) => ({ id, name: `Item ${id}`, group: `Group ${id % 8}` }))

// Two column filters: the inline builder shows its root condition only for more than one
const columns = [
  new TableColumn({
    field: 'name',
    label: 'Name',
    dataType: 'string',
    width: '200px',
    filters: [new FilterItem({
      ...(!autoIds && { id: 'name-filter' }),
      field: 'name',
      comparator: ComparatorEnum.EQUAL,
      value: 'Item 4',
    })],
  }),
  new TableColumn({
    field: 'group',
    label: 'Group',
    dataType: 'string',
    width: '200px',
    filters: [new FilterItem({
      ...(!autoIds && { id: 'group-filter' }),
      field: 'group',
      comparator: ComparatorEnum.EQUAL,
      value: 'Group 4',
    })],
  }),
]
const { handleLocalFetch } = useTableDataClient()
const store = computed(() => table.value?.store())
const names = computed(() => store.value?.rows.value.map(row => row.name) ?? [])
const requestedQueries = computed(() => [
  ...new Set(requests.value.map(request => request.qb).filter(qb => !isNil(qb))),
])
const loadData = {
  payloadKey: 'data',
  fnc: (payload: ITableFetchPayload) => {
    requests.value.push({
      qb: payload.queryParams?.get('qb') ?? null,
      filters: payload.queryParams?.get('filters') ?? null,
    })

    // Column filters filter the rows locally; the query builder reaches the request only
    return handleLocalFetch(rows, payload)
  },
}
onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-querybuilder-table"
    :data-ready="ready"
  >
    <output
      data-example-output
      aria-label="Rows"
      data-testid="names"
    >{{ JSON.stringify(names) }}</output>
    <output
      data-example-output
      aria-label="Last request"
      data-testid="last-request"
    >{{ JSON.stringify(requests.at(-1) ?? null) }}</output>
    <!-- Every query builder value the table requested, so a spec can prove one was never sent -->
    <output
      data-example-output
      aria-label="Requested queries"
      data-testid="requested-queries"
    >{{ JSON.stringify(requestedQueries) }}</output>
    <Table
      ref="table"
      :columns
      :load-data
      :storage-key="null"
      :features="[feature]"
      :breakpoint="1"
      :split-rows="[]"
      :auto-fit="{ onInit: false }"
      :pagination-config="{ enabled: false }"
      :modifiers="{ useUrl: false, autoSaveSchema: false }"
      :ui="{ containerClass: ({ defaults }) => [defaults.all, 'w-600px h-300px'] }"
    />
  </section>
</template>
