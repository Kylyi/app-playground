<script setup lang="ts" vapor>
import { ComparatorEnum } from '$comparatorEnum'
import { PivotItem } from '#layers/ui/app/components/Pivot/models/pivot-item.model'

// Enough rows for a row + column + value pivot to pick the transform worker.
// SSR and hydration always aggregate on the main thread, so the Pivot mounts
// on the client only and its first filtered transform already runs in the worker.
const ROW_COUNT = 2000
const TEAMS = ['Alpha', 'Beta', 'Gamma', 'Delta']
const DAYS = ['2026-01-01T09:30:00', '2026-01-02T18:45:00', '2026-01-03T00:15:00']

const ready = ref(false)
const visible = ref(false)
const revision = ref(0)

function createRows(amount: number) {
  return Array.from({ length: ROW_COUNT }, (_, id) => ({
    id,
    team: TEAMS[id % TEAMS.length],
    day: DAYS[id % DAYS.length],
    amount,
  }))
}

const rows = shallowRef(createRows(1))
const items = [
  new PivotItem({
    field: 'team',
    label: 'Team',
    dataType: 'string',
    usage: {
      row: { index: 0 },
      filter: [{ index: 0, comparator: ComparatorEnum.NOT_EQUAL, filterValue: 'Delta' }],
    },
  }),
  new PivotItem({ field: 'day', label: 'Day', dataType: 'date', usage: { column: { index: 0 } } }),
  new PivotItem({
    field: 'amount',
    label: 'Amount',
    dataType: 'number',
    usage: { value: [{ index: 0, summaryType: SummaryEnum.SUM }] },
  }),
]

function replaceData() {
  revision.value++
  rows.value = createRows(revision.value + 1)
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-pivot-worker"
    :data-ready="ready"
    :data-revision="revision"
    flex="~ col gap-3"
  >
    <button
      data-example-control
      type="button"
      @click="visible = true"
    >
      Show release Pivot
    </button>
    <button
      data-example-control
      type="button"
      @click="replaceData"
    >
      Replace release Pivot data
    </button>
    <Pivot
      v-if="visible"
      :data="rows"
      :items
      :ui="{ containerStyle: () => ({ width: '720px', height: '320px' }) }"
      data-testid="release-worker-pivot"
    />
  </section>
</template>
