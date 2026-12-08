<script setup lang="ts" vapor>
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'

// Column selection keeps "Code" visible: its List row is disabled
const ready = ref(false)
const rows = ref([{ id: 1, code: 'C-1', name: 'One', town: 'Brno' }])
const columns = [
  new TableColumn({ field: 'code', label: 'Code', width: '120px', alwaysVisible: true }),
  new TableColumn({ field: 'name', label: 'Name', width: '120px' }),
  new TableColumn({ field: 'town', label: 'Town', width: '120px' }),
]
const visible = ref('')

function handleColumns(payload: { columns: TableColumn[] }) {
  visible.value = payload.columns.map(column => column.field).join(',')
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-list-and-selector-table"
    :data-ready="ready"
    flex="~ col gap-4"
    p="4"
  >
    <p>Table column selection: "Code" is always visible, so neither a click nor the keyboard can turn it off.</p>
    <Table
      v-model:rows="rows"
      :columns
      :storage-key="null"
      :features="['columnSelection']"
      :breakpoint="1"
      :split-rows="[]"
      :auto-fit="{ onInit: false }"
      :modifiers="{ useUrl: false, autoSaveSchema: false }"
      :ui="{ containerClass: ({ defaults }) => [defaults.all, 'w-full max-w-600px h-240px'] }"
      @select:columns="handleColumns"
    />
    <output data-testid="table-columns-visible">{{ visible || 'none' }}</output>
  </section>
</template>
