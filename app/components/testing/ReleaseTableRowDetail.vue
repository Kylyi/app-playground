<script setup lang="ts" vapor>
import type { TableExpose } from '#layers/ui/app/components/Table/functions/table-get-exposed'
import type { ITableRowDetailConfig } from '#layers/ui/app/components/Table/types/table-row-detail.type'
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'

// Query flags: cards, editable, load, fail, single, row (trigger), keep, select, refuse (veto row 3), only-odd
const route = useRoute()
const flag = (name: string) => route.query[name] !== undefined

const table = useTemplateRef<TableExpose>('table')
const ready = ref(false)
const expandedKeys = ref<Array<string | number>>(flag('open') ? [2] : [])
const loads = ref<number[]>([])
const toggles = ref<string[]>([])

// Held loads: the page releases them on demand, so the loading state can be seen
const pending: Array<() => void> = []

const rows = ref(Array.from({ length: 30 }, (_, idx) => ({
  id: idx + 1,
  name: `Person ${idx + 1}`,
  team: idx % 2 ? 'Blue' : 'Red',
  score: (idx + 1) * 10,
})))

const columns = [
  new TableColumn({ field: 'name', label: 'Name', dataType: 'string', width: '160px' }),
  new TableColumn({ field: 'team', label: 'Team', dataType: 'string', width: '120px' }),
  new TableColumn({ field: 'score', label: 'Score', dataType: 'number', width: '120px' }),
]

let failNext = flag('fail')

const rowDetailConfig: ITableRowDetailConfig<IItem, { note: string }> = {
  multi: !flag('single'),
  trigger: flag('row') ? 'row' : 'toggle',
  keepMounted: flag('keep'),
  expandable: flag('only-odd') ? row => row.id % 2 === 1 : undefined,
  onToggle: ({ key, open }) => {
    toggles.value.push(`${key}:${open}`)

    return flag('refuse') && key === 3 ? false : undefined
  },
  load: flag('load')
    ? row => new Promise((resolve, reject) => {
      loads.value.push(row.id)
      pending.push(() => {
        if (failNext) {
          failNext = false
          reject(new Error('No details'))
        } else {
          resolve({ note: `Loaded note for ${row.name}` })
        }
      })
    })
    : undefined,
}

function releaseLoads() {
  pending.splice(0).forEach(release => release())
}

function replaceRow() {
  rows.value = rows.value.map(row => row.id === 2 ? { ...row, score: row.score + 1 } : row)
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-table-row-detail"
    :data-ready="ready"
    class="flex flex-col gap-3 p-4"
  >
    <p>Tabulka: detail řádku (přepínač, načítání, karty, klávesnice).</p>

    <output data-testid="expanded-keys">{{ JSON.stringify(expandedKeys) }}</output>
    <output data-testid="loads">{{ JSON.stringify(loads) }}</output>
    <output data-testid="toggles">{{ JSON.stringify(toggles) }}</output>

    <div class="flex gap-2">
      <button
        type="button"
        @click="releaseLoads"
      >
        Release loads
      </button>
      <button
        type="button"
        @click="table?.expandRow(5)"
      >
        Open row 5
      </button>
      <button
        type="button"
        @click="table?.reloadRowDetail(2)"
      >
        Reload row 2
      </button>
      <button
        type="button"
        @click="replaceRow"
      >
        Replace row 2
      </button>
      <button
        type="button"
        @click="table?.collapseAllRows()"
      >
        Collapse all
      </button>
    </div>

    <Table
      ref="table"
      v-model:rows="rows"
      v-model:expanded-keys="expandedKeys"
      :columns
      :row-detail-config
      :editable="flag('editable') || undefined"
      :selection-config="flag('select') ? { enabled: true, multi: true } : undefined"
      :storage-key="null"
      :breakpoint="flag('cards') ? 10000 : 1"
      :split-rows="[]"
      :auto-fit="{ onInit: false }"
      :pagination-config="{ enabled: false }"
      :modifiers="{ useUrl: false, autoSaveSchema: false }"
      :ui="{ base: 'w-[700px] h-[500px]' }"
    >
      <template #row-detail="{ row, data, close, reload }">
        <div data-testid="detail-content">
          <p>{{ (data as { note?: string } | undefined)?.note ?? `Detail of ${row.name}` }}</p>
          <input
            :aria-label="`Note for ${row.name}`"
            data-testid="detail-input"
          >
          <button
            type="button"
            @click="reload"
          >
            Reload
          </button>
          <button
            type="button"
            @click="close"
          >
            Close
          </button>
        </div>
      </template>
    </Table>
  </section>
</template>
