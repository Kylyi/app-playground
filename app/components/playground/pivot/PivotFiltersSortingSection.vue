<script setup lang="ts">
import { ComparatorEnum } from '$comparatorEnum'

type DealRow = {
  id: number
  region: string
  city: string
  product: string
  year: number
  tier: number
  fulfilled: boolean
  amount: number
}

const CITIES: Array<[string, string]> = [
  ['EMEA', 'Brno'],
  ['EMEA', 'Prague'],
  ['AMER', 'Austin'],
  ['AMER', 'Boston'],
  ['APAC', 'Osaka'],
  ['APAC', 'Tokyo'],
]

const PRODUCTS = ['Bikes', 'Helmets', 'Lights']
const YEARS = [2023, 2024, 2025]

const dealRows: DealRow[] = CITIES.flatMap(([region, city], cityIndex) =>
  PRODUCTS.flatMap((product, productIndex) =>
    YEARS.map((year, yearIndex) => ({
      id: cityIndex * 9 + productIndex * 3 + yearIndex + 1,
      region,
      city,
      product,
      year,
      tier: ((cityIndex + productIndex) % 3) + 1,
      fulfilled: (cityIndex + productIndex + yearIndex) % 4 !== 0,
      amount: 12500 + (cityIndex + 1) * 4200 + (productIndex + 1) * 3100 + yearIndex * 2800,
    })),
  ),
)

type FilterPreset = 'none' | 'year-2025' | 'emea-amer-fulfilled' | 'high-value'

const activePreset = ref<FilterPreset>('emea-amer-fulfilled')
const compactCurrency = ref(true)
const groupByNumericTier = ref(false)

function formatCompactAmount(_row: DealRow, value?: unknown) {
  const numeric = Number(value)

  if (!Number.isFinite(numeric)) {
    return ''
  }

  return `$${(numeric / 1000).toFixed(1)}k`
}

function createFilterItems(): PivotItem<DealRow>[] {
  const isYear2025 = activePreset.value === 'year-2025'
  const isEmeaAmerFulfilled = activePreset.value === 'emea-amer-fulfilled'
  const isHighValue = activePreset.value === 'high-value'

  return [
    new PivotItem<DealRow>({
      field: 'region',
      label: 'Region',
      dataType: 'string',
      width: '130px',
      comparator: ComparatorEnum.IN,
      getDistinctData: () => ['EMEA', 'AMER', 'APAC'].map(region => ({ id: region, label: region })),
      usage: {
        row: { index: 0 },
        ...(isEmeaAmerFulfilled && {
          filter: [
            {
              index: 0,
              comparator: ComparatorEnum.IN,
              filterValue: ['EMEA', 'AMER'],
            },
          ],
        }),
      },
    }),
    new PivotItem<DealRow>({
      field: 'city',
      label: 'City',
      dataType: 'string',
      width: '135px',
      comparator: ComparatorEnum.IN,
      getDistinctData: () => CITIES.map(([, city]) => ({ id: city, label: city })),
      usage: {
        ...(!groupByNumericTier.value && { row: { index: 1 } }),
      },
    }),
    new PivotItem<DealRow>({
      field: 'tier',
      label: 'Tier (numeric order)',
      dataType: 'number',
      width: '145px',
      format: (_row, value) => `Tier ${String(value)}`,
      usage: {
        ...(groupByNumericTier.value && { row: { index: 1 } }),
      },
    }),
    new PivotItem<DealRow>({
      field: 'product',
      label: 'Product',
      dataType: 'string',
      width: '120px',
      usage: {
        column: { index: 0 },
      },
    }),
    new PivotItem<DealRow>({
      field: 'year',
      label: 'Year',
      dataType: 'number',
      width: '105px',
      usage: {
        column: { index: 1 },
        filter: isYear2025
          ? [{ index: 0, comparator: ComparatorEnum.EQUAL, filterValue: 2025 }]
          : [],
      },
    }),
    new PivotItem<DealRow>({
      field: 'fulfilled',
      label: 'Fulfilled',
      dataType: 'boolean',
      usage: {
        filter: isEmeaAmerFulfilled
          ? [{ index: 1, comparator: ComparatorEnum.IS, filterValue: true }]
          : [],
      },
    }),
    new PivotItem<DealRow>({
      field: 'amount',
      label: compactCurrency.value ? 'Amount ($k)' : 'Amount',
      dataType: 'currency',
      width: '120px',
      format: compactCurrency.value ? formatCompactAmount : undefined,
      usage: {
        value: [{ id: 'deal-amount', index: 0, summaryType: SummaryEnum.SUM }],
        ...(isHighValue && {
          filter: [
            {
              index: 0,
              comparator: ComparatorEnum.GREATER_THAN_OR_EQUAL,
              filterValue: 30000,
            },
          ],
        }),
      },
    }),
  ]
}

const pivotItems = ref<PivotItem<DealRow>[]>(createFilterItems())

watch(
  [activePreset, compactCurrency, groupByNumericTier],
  () => {
    pivotItems.value = createFilterItems()
  },
)

const activeFiltersReadout = computed(() => {
  const parts = pivotItems.value
    .filter(item => (item.usage.filter?.length ?? 0) > 0)
    .map(item => {
      const clauses = item.usage.filter!.map(slot => {
        const value = slot.filterValue === undefined ? '' : ` ${JSON.stringify(slot.filterValue)}`

        return `${slot.comparator}${value}`
      })

      return `${String(item.field)}: ${clauses.join(', ')}`
    })

  return parts.length ? parts.join(' | ') : 'none'
})
</script>

<template>
  <div class="section-stack">
    <div class="section-toolbar">
      <div class="section-controls">
        <Btn
          size="xs"
          no-uppercase
          label="EMEA/AMER & Fulfilled"
          :outlined="activePreset !== 'emea-amer-fulfilled'"
          @click="activePreset = 'emea-amer-fulfilled'"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Year = 2025"
          :outlined="activePreset !== 'year-2025'"
          @click="activePreset = 'year-2025'"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Amount ≥ $30k"
          :outlined="activePreset !== 'high-value'"
          @click="activePreset = 'high-value'"
        />
        <Btn
          size="xs"
          no-uppercase
          label="All deals"
          :outlined="activePreset !== 'none'"
          @click="activePreset = 'none'"
        />
      </div>

      <div class="section-toggles">
        <Toggle
          v-model="compactCurrency"
          label="Custom $k value format"
          size="sm"
        />
        <Toggle
          v-model="groupByNumericTier"
          label="Group by numeric Tier"
          size="sm"
        />
      </div>
    </div>

    <div class="pivot-frame">
      <Pivot
        v-model:items="pivotItems"
        :data="dealRows"
        title="Filtered & Formatted Deals"
        :collapse-config="{ expandedLevelOnInit: 1 }"
      />
    </div>

    <div class="section-readout">
      <span>active filters: {{ activeFiltersReadout }}</span>
    </div>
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

.section-toggles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}

.pivot-frame {
  display: flex;
  height: 26rem;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.section-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
