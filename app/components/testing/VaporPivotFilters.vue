<script setup lang="ts" vapor>
import { ComparatorEnum } from '$comparatorEnum'
import { PivotItem } from '#layers/ui/app/components/Pivot/models/pivot-item.model'

const route = useRoute()
// `?bridge=true`: the team field passes its filter options through to the filter menu
const bridge = route.query.bridge === 'true'

const ready = ref(false)
const visible = ref(true)
const data = [{ team: 'Alpha', amount: 10 }, { team: 'Beta', amount: 20 }, { team: 'Gamma', amount: 30 }]
const teamFilterOptions = bridge
  ? {
      comparator: ComparatorEnum.IN,
      comparators: [ComparatorEnum.IN, ComparatorEnum.NOT_IN],
      getDistinctData: () => data.map(row => ({ id: row.team, label: `Team ${row.team}` })),
    }
  : {}
const items = [
  new PivotItem({ field: 'team', label: 'Team', dataType: 'string', usage: { row: { index: 0 } }, ...teamFilterOptions }),
  new PivotItem({ field: 'amount', label: 'Amount', dataType: 'number', usage: { value: [{ index: 0, summaryType: SummaryEnum.SUM }] } }),
]
onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="pivot-filters-example"
    :data-ready="ready"
    flex="~ col gap-4"
  >
    <button
      data-example-control
      type="button"
      @click="visible = !visible"
    >
      Toggle owner
    </button>
    <Pivot
      v-if="visible"
      :data
      :items
      :ui="{ containerStyle: () => ({ height: '360px' }) }"
      data-testid="filters-pivot"
    />
  </section>
</template>
