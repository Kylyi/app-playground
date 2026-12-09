<script setup lang="ts" vapor>
import type { ITableFetchPayload } from '#layers/ui/app/components/Table/types/table-fetch-payload.type'
import type { ITableLayout } from '#layers/ui/app/components/Table/types/table-layout.type'
import type { ITableTotal } from '#layers/ui/app/components/Table/types/table-total.type'
import type { TableExpose } from '#layers/ui/app/components/Table/functions/table-get-exposed'
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'

const table = useTemplateRef<TableExpose>('table')
const ready = ref(false)
const fetches = ref(0)

const rows = [
  { id: 1, name: 'Alpha', status: 'Active', amount: 10 },
  { id: 2, name: 'Bravo', status: 'Inactive', amount: 20 },
  { id: 3, name: 'Charlie', status: 'Active', amount: 30 },
  { id: 4, name: 'Delta', status: 'Archived', amount: 40 },
]

const columns = [
  new TableColumn({ field: 'name', label: 'Name', dataType: 'string', width: '160px' }),
  new TableColumn({ field: 'status', label: 'Status', dataType: 'string', width: '160px' }),
  new TableColumn({ field: 'amount', label: 'Amount', dataType: 'number', width: '160px' }),
]

// The default layout shows every column sorted by name descending (not the data order); saved layouts narrow it
const defaultLayout: ITableLayout = { id: 'default', name: 'Default', schema: 'select=name,status,amount&order=(name.desc)' }
const layouts: ITableLayout[] = [
  { id: 1, name: 'Names ascending', schema: 'select=name&order=(name.asc)' },
  { id: 2, name: 'Amounts', schema: 'select=amount,name&order=(amount.asc)' },
  { id: 3, name: 'Active only', schema: 'select=name,status,amount&order=(amount.desc)&filters=[status].[in].[(Active)]' },
]

const { handleLocalFetch } = useTableDataClient()

// The first answer also brings the layouts and the default layout
const loadData = {
  payloadKey: 'data',
  fnc: async (payload: ITableFetchPayload, { initial }: { initial: boolean }) => {
    fetches.value++
    const res = await handleLocalFetch(rows, payload)

    return initial ? { ...res, columns: [], layouts: structuredClone(layouts), defaultLayout } : res
  },
}

// The totals follow the rows the table holds
async function totals(payload: { rows: IItem[] }): Promise<ITableTotal[]> {
  const sum = payload.rows.reduce((agg, row) => agg + row.amount, 0)

  return [{ field: 'amount', label: 'Amount', dataType: 'number', value: sum }]
}

const store = computed(() => table.value?.store())
const visible = computed(() => store.value?.visibleColumns.value
  .filter(col => !col.isHelperCol)
  .map(col => col.field) ?? [])
const names = computed(() => store.value?.rows.value.map(row => row.name) ?? [])
const savedLayouts = computed(() => store.value?.state.value.layouts.map(layout => ({
  name: layout.name,
  schema: layout.schema,
})) ?? [])

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="p-4 flex flex-col gap-3"
    data-testid="release-cross-cutting-table"
    :data-ready="ready"
  >
    <p>Tabulka: rozvržení (výchozí, výběr, uložení), lišta nástrojů, nastavení a součty.</p>

    <output
      data-example-output
      data-testid="release-table-state"
    >{{ JSON.stringify({ visible, names, fetches }) }}</output>
    <output
      data-example-output
      data-testid="release-table-layouts"
    >{{ JSON.stringify(savedLayouts) }}</output>

    <Table
      ref="table"
      :columns
      :load-data
      :totals
      :storage-key="null"
      :features="['layouts', 'autofit', 'columnSelection']"
      :breakpoint="1"
      :split-rows="[]"
      :auto-fit="{ onInit: false }"
      :pagination-config="{ enabled: false }"
      :modifiers="{ useUrl: false, autoSaveSchema: false }"
      :ui="{ base: 'w-[700px] h-[400px]' }"
    />
  </section>
</template>
