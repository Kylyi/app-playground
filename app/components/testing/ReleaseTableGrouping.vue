<script setup lang="ts" vapor>
import type { ITableGroupLevel } from '#layers/ui/app/components/Table/types/table-group.type'
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'
import { tableParseGroupBy, tableSerializeGroupBy } from '#layers/ui/app/components/Table/functions/table-group-codec'

// Query flags: group=<levels as in the URL codec>, select, editable, detail, cards, collapsed (defaultExpanded false), level1
// (defaultExpanded 1), labels (showAggregateLabel)
const route = useRoute()
const flag = (name: string) => route.query[name] !== undefined

const ready = ref(false)
const groupBy = ref<ITableGroupLevel[]>(tableParseGroupBy(String(route.query.group ?? '')))
const collapsedGroups = ref<string[]>([])

const DEPARTMENTS = ['Sales', 'IT', 'Support', null]

const rows = ref(Array.from({ length: 24 }, (_, idx) => ({
  id: idx + 1,
  name: `Person ${idx + 1}`,
  department: DEPARTMENTS[idx % 4],
  started: `${2022 + (idx % 3)}-${String((idx % 12) + 1).padStart(2, '0')}-15T10:00:00Z`,
  salary: 1000 * (idx + 1),
  active: idx % 3 !== 0,
})))

const columns = [
  new TableColumn({ field: 'name', label: 'Name', dataType: 'string', width: '150px' }),
  new TableColumn({ field: 'department', label: 'Department', dataType: 'string', width: '130px' }),
  new TableColumn({ field: 'started', label: 'Started', dataType: 'datetime', width: '170px' }),
  new TableColumn({ field: 'salary', label: 'Salary', dataType: 'number', width: '120px', aggregate: 'SUM' }),
  new TableColumn({ field: 'active', label: 'Active', dataType: 'boolean', width: '90px' }),
]

const groupConfig = {
  defaultExpanded: flag('collapsed') ? false : flag('level1') ? 1 : true,
  showAggregateLabel: flag('labels'),
}

function setGroupBy(value: string) {
  groupBy.value = tableParseGroupBy(value)
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-table-grouping"
    :data-ready="ready"
    class="flex flex-col gap-3 p-4"
  >
    <p>Tabulka: seskupování řádků.</p>

    <output data-testid="group-by">{{ tableSerializeGroupBy(groupBy) }}</output>
    <output data-testid="collapsed-groups">{{ JSON.stringify(collapsedGroups) }}</output>

    <div class="flex gap-2">
      <button
        type="button"
        @click="setGroupBy('(department.asc)')"
      >
        By department
      </button>
      <button
        type="button"
        @click="setGroupBy('(started:year.desc,started:month.asc)')"
      >
        By year and month
      </button>
      <button
        type="button"
        @click="setGroupBy('(department.asc@count)')"
      >
        By department size
      </button>
      <button
        type="button"
        @click="setGroupBy('')"
      >
        No groups
      </button>
    </div>

    <Table
      v-model:rows="rows"
      v-model:group-by="groupBy"
      v-model:collapsed-groups="collapsedGroups"
      :columns
      :group-config
      :editable="flag('editable') || undefined"
      :selection-config="flag('select') ? { enabled: true, multi: true } : undefined"
      :storage-key="null"
      :breakpoint="flag('cards') ? 10000 : 1"
      :split-rows="flag('cards') ? [{ breakpoint: 0, count: 2 }] : []"
      :auto-fit="{ onInit: false }"
      :pagination-config="{ enabled: false }"
      :modifiers="{ useUrl: false, autoSaveSchema: false }"
      :ui="{ base: 'w-760px h-560px' }"
    >
      <template
        v-if="flag('detail')"
        #row-detail="{ row }"
      >
        <p data-testid="detail-content">
          Detail of {{ row.name }}
        </p>
      </template>
    </Table>
  </section>
</template>
