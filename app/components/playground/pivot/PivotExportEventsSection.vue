<script setup lang="ts">
import type {
  IPivotCellClickPayload,
  IPivotRowClickPayload,
} from '#layers/ui/app/components/Pivot/types/pivot-emits.type'
import type { usePivotStore } from '#layers/ui/app/components/Pivot/stores/pivot.store'

type ExportSaleRow = {
  id: number
  region: string
  city: string
  product: string
  year: number
  amount: number
}

type InspectionEntry = {
  id: number
  type: 'row' | 'cell'
  kind: string
  rowPath: string
  columnLabel: string
  measure: string
  value: string
}

const CITIES: Array<[string, string]> = [
  ['Europe', 'Brno'],
  ['Europe', 'Prague'],
  ['America', 'Austin'],
  ['America', 'Boston'],
]

const sales: ExportSaleRow[] = CITIES.flatMap(([region, city], cityIndex) =>
  ['Bikes', 'Helmets'].flatMap((product, productIndex) =>
    [2023, 2024].map((year, yearIndex) => ({
      id: cityIndex * 4 + productIndex * 2 + yearIndex + 1,
      region,
      city,
      product,
      year,
      amount: (cityIndex + 1) * 1000 + productIndex * 250 + yearIndex * 120,
    })),
  ),
)

const pivotItems = ref<PivotItem<ExportSaleRow>[]>([
  new PivotItem<ExportSaleRow>({
    field: 'region',
    label: 'Region',
    dataType: 'string',
    width: '140px',
    usage: { row: { index: 0 } },
  }),
  new PivotItem<ExportSaleRow>({
    field: 'city',
    label: 'City',
    dataType: 'string',
    width: '130px',
    usage: { row: { index: 1 } },
  }),
  new PivotItem<ExportSaleRow>({
    field: 'product',
    label: 'Product',
    dataType: 'string',
    usage: { column: { index: 0 } },
  }),
  new PivotItem<ExportSaleRow>({
    field: 'year',
    label: 'Year',
    dataType: 'number',
    usage: { column: { index: 1 } },
  }),
  new PivotItem<ExportSaleRow>({
    field: 'amount',
    label: 'Amount',
    dataType: 'currency',
    width: '115px',
    usage: {
      value: [{ id: 'export-amount-sum', index: 0, summaryType: SummaryEnum.SUM }],
    },
  }),
])

type PivotExposed = {
  refetch: () => Promise<void>
  store: () => ReturnType<typeof usePivotStore<ExportSaleRow>>
}

const pivotRef = useTemplateRef<PivotExposed>('pivotRef')
const inspectionLog = ref<InspectionEntry[]>([])
const exportSnapshot = ref<string>('')
let entryCounter = 0

const latestInspection = computed(() => inspectionLog.value[0])

function handleRowClick(payload: IPivotRowClickPayload<ExportSaleRow>) {
  const rowPath = payload.row.groupPath.length
    ? payload.row.groupPath.join(' › ')
    : payload.row.label || 'Grand Total'

  inspectionLog.value = [
    {
      id: ++entryCounter,
      type: 'row',
      kind: payload.row.rowItem.kind ?? 'data',
      rowPath,
      columnLabel: '—',
      measure: payload.row.activeMeasureId ?? 'all',
      value: 'row header',
    },
    ...inspectionLog.value.slice(0, 4),
  ]
}

function handleCellClick(payload: IPivotCellClickPayload<ExportSaleRow>) {
  const rowPath = payload.row.groupPath.length
    ? payload.row.groupPath.join(' › ')
    : payload.row.label || 'Grand Total'
  const columnLabel = payload.cell.columnPath.length
    ? payload.cell.columnPath.join(' › ')
    : payload.column.label
  const valueText = payload.cell.hasValue
    ? payload.cell.aggregated.toLocaleString('en-US')
    : 'empty'

  inspectionLog.value = [
    {
      id: ++entryCounter,
      type: 'cell',
      kind: payload.cell.kind ?? payload.row.rowItem.kind ?? 'data',
      rowPath,
      columnLabel,
      measure: `${String(payload.cell.valueField)} (${payload.cell.measureId})`,
      value: valueText,
    },
    ...inspectionLog.value.slice(0, 4),
  ]
}

function captureCurrentViewSnapshot() {
  const store = pivotRef.value?.store()

  if (!store) {
    return
  }

  const summary = {
    rowHeaders: store.displayRowFields.value.map(field => field._label),
    visibleColumns: store.visibleValueColumns.value.map(col => ({
      label: col.label,
      path: col.columnPath,
      grandTotal: !!col.isGrandTotal,
    })),
    visibleRowCount: store.visibleData.value.length,
    collapsedRowGroups: [...store.state.value.collapsedGroupIds],
    collapsedColumnGroups: [...store.state.value.collapsedColumnGroupIds],
    sampleRows: store.visibleData.value.slice(0, 4).map(row => ({
      kind: row.rowItem.kind ?? 'data',
      path: row.groupPath,
    })),
  }

  exportSnapshot.value = JSON.stringify(summary, null, 2)
}

function clearLog() {
  inspectionLog.value = []
}
</script>

<template>
  <div class="section-stack">
    <div class="section-toolbar">
      <div class="section-controls">
        <Btn
          size="xs"
          no-uppercase
          icon="i-lucide:braces"
          label="Inspect current view export"
          @click="captureCurrentViewSnapshot"
        />
        <Btn
          v-if="exportSnapshot"
          size="xs"
          no-uppercase
          outlined
          label="Hide snapshot"
          @click="exportSnapshot = ''"
        />
        <Btn
          v-if="inspectionLog.length"
          size="xs"
          no-uppercase
          outlined
          label="Clear click log"
          @click="clearLog"
        />
      </div>

      <span class="section-hint">
        Collapse groups, then use the top-right Export menu (XLSX / CSV / JSON) or inspect the visible view below.
      </span>
    </div>

    <div class="pivot-frame">
      <Pivot
        ref="pivotRef"
        v-model:items="pivotItems"
        :data="sales"
        title="Sales Export & Click Inspector"
        :collapse-config="{ expandedLevelOnInit: 1 }"
        row-clickable
        cell-clickable
        @click:row="handleRowClick"
        @click:cell="handleCellClick"
      />
    </div>

    <div class="inspector-grid">
      <div class="inspector-card">
        <div class="inspector-heading">
          Latest click inspection
        </div>

        <dl
          v-if="latestInspection"
          class="inspector-dl"
        >
          <dt>Event</dt>
          <dd>@click:{{ latestInspection.type }} ({{ latestInspection.kind }})</dd>
          <dt>Row path</dt>
          <dd>{{ latestInspection.rowPath }}</dd>
          <dt>Column path</dt>
          <dd>{{ latestInspection.columnLabel }}</dd>
          <dt>Measure</dt>
          <dd>{{ latestInspection.measure }}</dd>
          <dt>Aggregated value</dt>
          <dd>{{ latestInspection.value }}</dd>
        </dl>

        <div
          v-else
          class="inspector-empty"
        >
          Click any row header or value cell in the pivot grid above to inspect its payload.
        </div>
      </div>

      <div class="inspector-card">
        <div class="inspector-heading">
          Recent interactions ({{ inspectionLog.length }})
        </div>

        <ul
          v-if="inspectionLog.length"
          class="inspector-list"
        >
          <li
            v-for="entry in inspectionLog"
            :key="entry.id"
            class="inspector-list-item"
          >
            <span class="inspector-pill">@click:{{ entry.type }}</span>
            <span>{{ entry.rowPath }}</span>
            <span v-if="entry.type === 'cell'">
              × {{ entry.columnLabel }} = {{ entry.value }}
            </span>
          </li>
        </ul>

        <div
          v-else
          class="inspector-empty"
        >
          No row or cell clicks recorded yet.
        </div>
      </div>
    </div>

    <pre
      v-if="exportSnapshot"
      class="snapshot-pre"
    >{{ exportSnapshot }}</pre>
  </div>
</template>

<style scoped lang="scss">
.section-stack {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.section-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.section-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.section-hint {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.pivot-frame {
  display: flex;
  height: 25rem;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.inspector-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.inspector-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.75rem;
}

.inspector-heading {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-subtle);
}

.inspector-dl {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.25rem 0.75rem;
  font-size: 0.75rem;

  dt {
    color: var(--color-subtle);
  }

  dd {
    margin: 0;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    color: var(--color-ink);
  }
}

.inspector-list {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.75rem;
  color: var(--color-ink);
}

.inspector-list-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.inspector-pill {
  border-radius: 0.25rem;
  background-color: var(--color-surface-muted);
  padding: 0.0625rem 0.375rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  color: var(--color-primary-ink);
}

.inspector-empty {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.snapshot-pre {
  margin: 0;
  max-height: 14rem;
  overflow: auto;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: #0b0c0e;
  padding: 0.75rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: #f3f4f6;
}

@media (max-width: 768px) {
  .inspector-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
