<script setup lang="ts" vapor>
import { PivotItem } from '#layers/ui/app/components/Pivot/models/pivot-item.model'
import type { IPivotRowClickPayload } from '#layers/ui/app/components/Pivot/types/pivot-emits.type'

// Query variants:
// - default: `name` rows, `group` columns and a `value` SUM; `id` stays unused
// - `grouped=true`: `group` > `name` row hierarchy, collapsed on init
// - `narrow=true`: a left panel narrower than its row fields, so it scrolls sideways
// - `warning=true`: every transform, the first one included, asks for confirmation
// - `dates=true`: `day` columns of instants at noon UTC, which fall on the next day east of UTC+12
const route = useRoute()
const grouped = route.query.grouped === 'true'
const narrow = route.query.narrow === 'true'
const warning = route.query.warning === 'true'
const dates = route.query.dates === 'true'

const GROUP_COUNT = 8
const DAYS = ['2026-01-01T12:00:00.000Z', '2026-01-02T12:00:00.000Z']

const rows = Array.from({ length: 100 }, (_, id) => ({
  id,
  name: `Item ${id}`,
  group: `Group ${id % GROUP_COUNT}`,
  value: id + 1,
  ...(dates && { day: DAYS[id % DAYS.length] }),
}))

const ready = ref(false)
const rowClicks = ref(0)
const cellClicks = ref(0)
const lastRow = ref('')
const itemUpdates = ref(0)

const items = ref(grouped
  ? [
      new PivotItem({ field: 'id', label: 'id', dataType: 'number' }),
      new PivotItem({ field: 'group', label: 'group', width: '200px', usage: { row: { index: 0 } } }),
      new PivotItem({ field: 'name', label: 'name', width: '200px', usage: { row: { index: 1 } } }),
      new PivotItem({
        field: 'value',
        label: 'value',
        dataType: 'number',
        usage: { value: [{ index: 0, summaryType: SummaryEnum.SUM }] },
      }),
    ]
  : [
      new PivotItem({ field: 'id', label: 'id', dataType: 'number' }),
      new PivotItem({ field: 'name', label: 'name', width: '200px', usage: { row: { index: 0 } } }),
      dates
        ? new PivotItem({ field: 'day', label: 'day', dataType: 'date', usage: { column: { index: 0 } } })
        : new PivotItem({ field: 'group', label: 'group', usage: { column: { index: 0 } } }),
      new PivotItem({
        field: 'value',
        label: 'value',
        dataType: 'number',
        usage: { value: [{ index: 0, summaryType: SummaryEnum.SUM }] },
      }),
    ]) as Ref<PivotItem[]>

// The layout the consuming app receives through `update:items`
const itemsSummary = computed(() => {
  return ['row', 'column', 'value'].map(role => {
    const fields = items.value
      .filter(item => {
        const usage = item.usage?.[role as 'row' | 'column' | 'value']

        return Array.isArray(usage) ? usage.length : !!usage
      })
      .map(item => String(item.field))

    return `${role}:${fields.join(',')}`
  }).join(' ')
})

function handleItemsUpdate(value?: PivotItem[]) {
  itemUpdates.value++
  items.value = value ?? []
}

function handleRowClick(payload: IPivotRowClickPayload) {
  rowClicks.value++
  lastRow.value = payload.row.label
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-pivot-interactions"
    :data-ready="ready"
    flex="~ col gap-3"
  >
    <Pivot
      :items
      :data="rows"
      :config="narrow ? { leftPanelWidth: '120px' } : undefined"
      :performance="warning ? { sourceRowWarningThreshold: 1 } : undefined"
      :ui="{ containerStyle: () => ({ width: '600px', height: '360px' }) }"
      row-clickable
      cell-clickable
      data-testid="release-pivot"
      @update:items="handleItemsUpdate"
      @click:row="handleRowClick"
      @click:cell="cellClicks++"
    />

    <output
      data-example-output
      data-testid="pivot-items"
    >{{ itemsSummary }}</output>
    <output
      data-example-output
      data-testid="pivot-item-updates"
    >{{ itemUpdates }}</output>
    <output
      data-example-output
      data-testid="pivot-clicks"
    >{{ rowClicks }}:{{ cellClicks }}</output>
    <output
      data-example-output
      data-testid="pivot-last-row"
    >{{ lastRow }}</output>
  </section>
</template>
