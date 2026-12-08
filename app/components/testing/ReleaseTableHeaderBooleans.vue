<script setup lang="ts" vapor>
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'
import type { ITableRowEdit } from '#layers/ui/app/components/Table/types/table-row-edit.type'

// Boolean cells whose values come from an API as 0/1 or text. The check, the
// "Ano"/"Ne" text, the in-place toggle and the row editor must agree on them.
const route = useRoute()
const rowMode = route.query.mode === 'row'
const ready = ref(false)
const rows = ref<IItem[]>([
  { id: 1, active: 1, flag: true, enabled: 1 },
  { id: 2, active: '1', flag: false, enabled: 'true' },
  { id: 3, active: 'true', flag: 1, enabled: 0 },
  { id: 4, active: 0, flag: '0', enabled: false },
  { id: 5, active: true, flag: 'TRUE', enabled: true },
  // Neither true nor false: an indeterminate box beside the empty text, as in the editor
  { id: 6, active: null, flag: true, enabled: true },
  // A missing or empty value is unchecked, as in the editor, not indeterminate
  { id: 7, flag: true, enabled: true },
  { id: 8, active: '', flag: true, enabled: true },
])
const columns = [
  new TableColumn({ field: 'id', label: 'ID', width: '100px', dataType: 'number', noEdit: true }),
  new TableColumn({ field: 'active', label: 'boolean', width: '160px', dataType: 'boolean' }),
  new TableColumn({ field: 'flag', label: 'booleanSimple', width: '160px', dataType: 'booleanSimple' }),
  new TableColumn({ field: 'enabled', label: 'bool', width: '160px', dataType: 'bool' }),
]
const rowEdit: ITableRowEdit = {
  onSave: async ({ row }) => row,
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-table-booleans"
    :data-ready="ready"
    flex="~ col gap-4"
  >
    <p>
      Boolean columns typed boolean, booleanSimple and bool, with values 1, '1', 'true', 0, '0', 'TRUE' and null.
      A checked box must sit beside "Ano", an empty box beside "Ne", and one click must flip both.
      A null value shows an indeterminate box, in the cell and in the row editor.
      A missing or empty value shows an empty box in both.
    </p>
    <Table
      v-model:rows="rows"
      :columns
      :editable="rowMode ? { mode: 'row' } : true"
      :row-edit="rowMode ? rowEdit : undefined"
      :storage-key="null"
      :features="[]"
      :breakpoint="1"
      :split-rows="[]"
      :auto-fit="{ onInit: false }"
      :modifiers="{ useUrl: false, autoSaveSchema: false }"
      :ui="{ containerClass: ({ defaults }) => [defaults.all, 'w-full max-w-1000px h-360px'] }"
    >
      <template
        v-if="rowMode"
        #row-actions="actions"
      >
        <button
          v-if="!actions.isEditing"
          data-example-control
          :data-row-edit="actions.row.id"
          :disabled="actions.disabled"
          @click="actions.edit()"
        >
          Edit row {{ actions.row.id }}
        </button>
        <button
          v-else
          data-example-control
          @click="actions.cancel()"
        >
          Cancel row
        </button>
      </template>
    </Table>
    <pre data-testid="release-table-booleans-rows">{{ JSON.stringify(rows) }}</pre>
  </section>
</template>
