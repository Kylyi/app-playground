<script setup lang="ts" vapor>
import type { ITableFetchPayload } from '#layers/ui/app/components/Table/types/table-fetch-payload.type'
import type { TableExpose } from '#layers/ui/app/components/Table/functions/table-get-exposed'
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'

const table = useTemplateRef<TableExpose>('table')
const ready = ref(false)
const requests = ref<{ qb: string | null, filters: string | null, condition: string | null }[]>([])
const rows = [
  { id: 1, name: 'Alpha', status: 'Active' },
  { id: 2, name: 'Beta', status: 'Inactive' },
  { id: 3, name: 'Gamma', status: 'x' },
  { id: 4, name: 'Delta', status: 'Archived' },
]
const columns = [
  new TableColumn({ field: 'name', label: 'Name', dataType: 'string', width: '200px' }),
  new TableColumn({ field: 'status', label: 'Status', dataType: 'string', width: '200px' }),
]
const { handleLocalFetch } = useTableDataClient()
const store = computed(() => table.value?.store())
const names = computed(() => store.value?.rows.value.map(row => row.name) ?? [])
const loadData = {
  payloadKey: 'data',
  fnc: (payload: ITableFetchPayload) => {
    const [root] = payload.tableData.queryBuilder

    requests.value.push({
      qb: payload.queryParams?.get('qb') ?? null,
      filters: payload.queryParams?.get('filters') ?? null,
      condition: root && 'condition' in root ? root.condition : null,
    })

    return handleLocalFetch(rows, payload)
  },
}
onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="table-core-filters"
    :data-ready="ready"
  >
    <output
      data-example-output
      aria-label="Rows"
      data-testid="names"
    >{{ JSON.stringify(names) }}</output>
    <output
      data-example-output
      aria-label="Requests"
      data-testid="requests"
    >{{ JSON.stringify(requests) }}</output>
    <Table
      ref="table"
      :columns
      :load-data
      :storage-key="null"
      :features="['queryBuilder']"
      :query-builder-props="{ allowNegation: true }"
      :breakpoint="1"
      :split-rows="[]"
      :auto-fit="{ onInit: false }"
      :pagination-config="{ enabled: false }"
      :modifiers="{ useUrl: true, autoSaveSchema: false }"
      :ui="{ containerClass: ({ defaults }) => [defaults.all, 'w-600px h-300px'] }"
    />
  </section>
</template>
