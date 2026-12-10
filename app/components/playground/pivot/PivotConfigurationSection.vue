<script setup lang="ts">
type RevenueRecord = {
  id: number
  region: string
  city: string
  channel: string
  product: string
  quarter: string
  revenue: number
  cost: number
  units: number
}

const LOCATIONS: Array<[string, string]> = [
  ['EMEA', 'Prague'],
  ['EMEA', 'Berlin'],
  ['AMER', 'Austin'],
  ['AMER', 'Toronto'],
  ['APAC', 'Tokyo'],
  ['APAC', 'Sydney'],
]

const CHANNELS = ['Direct', 'Partner']
const PRODUCTS = ['Cloud', 'Analytics', 'Support']
const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4']

const records: RevenueRecord[] = LOCATIONS.flatMap(([region, city], locIndex) =>
  PRODUCTS.flatMap((product, prodIndex) =>
    QUARTERS.map((quarter, qIndex) => {
      const revenue = 22000 + (locIndex + 1) * 4800 + (prodIndex + 1) * 6500 + (qIndex + 1) * 3200
      const cost = Math.round(revenue * (0.48 + prodIndex * 0.06))
      const units = 12 + locIndex * 3 + prodIndex * 5 + qIndex * 2

      return {
        id: locIndex * 12 + prodIndex * 4 + qIndex + 1,
        region,
        city,
        channel: CHANNELS[(locIndex + qIndex) % CHANNELS.length]!,
        product,
        quarter,
        revenue,
        cost,
        units,
      }
    }),
  ),
)

type LayoutPreset = 'region-city-product' | 'product-region-quarter' | 'channel-product-region'

const layoutPreset = ref<LayoutPreset>('region-city-product')
const revenueSummary = ref<SummaryEnum>(SummaryEnum.SUM)
const includeMarginMeasure = ref(true)
const valuesOnRows = ref(false)
const useEmptyRow = ref(false)
const expandedLevel = ref(1)

const summaryOptions: Array<{ id: SummaryEnum, label: string }> = [
  { id: SummaryEnum.SUM, label: 'SUM' },
  { id: SummaryEnum.AVERAGE, label: 'AVERAGE' },
  { id: SummaryEnum.MEDIAN, label: 'MEDIAN' },
  { id: SummaryEnum.COUNT, label: 'COUNT' },
]

function buildItems(): PivotItem<RevenueRecord>[] {
  const isRegionCity = layoutPreset.value === 'region-city-product'
  const isProductRegion = layoutPreset.value === 'product-region-quarter'
  const isChannelProduct = layoutPreset.value === 'channel-product-region'

  const revenueValues = [
    {
      id: `rev-${revenueSummary.value.toLowerCase()}`,
      index: 0,
      summaryType: revenueSummary.value,
    },
    ...(includeMarginMeasure.value
      ? [
          {
            id: 'rev-net-margin',
            index: 1,
            summaryType: revenueSummary.value,
            summaryFormat: (row: RevenueRecord) => row.revenue - row.cost,
          },
        ]
      : []),
  ]

  return [
    new PivotItem<RevenueRecord>({
      field: 'region',
      label: 'Region',
      dataType: 'string',
      width: '130px',
      usage: {
        ...(isRegionCity && { row: { index: 0 } }),
        ...(isProductRegion && { row: { index: 1 } }),
        ...(isChannelProduct && { column: { index: 0 } }),
      },
    }),
    new PivotItem<RevenueRecord>({
      field: 'city',
      label: 'City',
      dataType: 'string',
      width: '130px',
      usage: {
        ...(isRegionCity && { row: { index: 1 } }),
      },
    }),
    new PivotItem<RevenueRecord>({
      field: 'channel',
      label: 'Channel',
      dataType: 'string',
      width: '125px',
      usage: {
        ...(isChannelProduct && { row: { index: 0 } }),
      },
    }),
    new PivotItem<RevenueRecord>({
      field: 'product',
      label: 'Product',
      dataType: 'string',
      width: '130px',
      usage: {
        ...(isRegionCity && { column: { index: 0 } }),
        ...(isProductRegion && { row: { index: 0 } }),
        ...(isChannelProduct && { row: { index: 1 } }),
      },
    }),
    new PivotItem<RevenueRecord>({
      field: 'quarter',
      label: 'Quarter',
      dataType: 'string',
      width: '110px',
      usage: {
        ...(isProductRegion && { column: { index: 0 } }),
      },
    }),
    new PivotItem<RevenueRecord>({
      field: 'revenue',
      label: includeMarginMeasure.value ? 'Revenue / Net Margin' : 'Revenue',
      dataType: revenueSummary.value === SummaryEnum.COUNT ? 'number' : 'currency',
      width: '130px',
      usage: {
        value: revenueValues,
      },
    }),
    new PivotItem<RevenueRecord>({
      field: 'units',
      label: 'Units',
      dataType: 'number',
      width: '105px',
      usage: {
        value: [
          {
            id: 'units-measure',
            index: includeMarginMeasure.value ? 2 : 1,
            summaryType: SummaryEnum.SUM,
          },
        ],
      },
    }),
  ]
}

const pivotItems = ref<PivotItem<RevenueRecord>[]>(buildItems())

const pivotConfig = ref<IPivotProps<RevenueRecord>['config']>({
  valuesOnRows: valuesOnRows.value,
  useEmptyRow: useEmptyRow.value,
})

watch(
  [layoutPreset, revenueSummary, includeMarginMeasure],
  () => {
    pivotItems.value = buildItems()
  },
)

watch(
  [valuesOnRows, useEmptyRow],
  ([nextValuesOnRows, nextUseEmptyRow]) => {
    pivotConfig.value = {
      ...pivotConfig.value,
      valuesOnRows: nextValuesOnRows,
      useEmptyRow: nextUseEmptyRow,
    }
  },
)

const activeLayoutSummary = computed(() => {
  const rowNames = pivotItems.value
    .filter(item => !isNil(item.usage.row))
    .toSorted((a, b) => (a.usage.row?.index ?? 0) - (b.usage.row?.index ?? 0))
    .map(item => item._label)
  const colNames = pivotItems.value
    .filter(item => !isNil(item.usage.column))
    .toSorted((a, b) => (a.usage.column?.index ?? 0) - (b.usage.column?.index ?? 0))
    .map(item => item._label)
  const valueCount = pivotItems.value.reduce(
    (sum, item) => sum + (item.usage.value?.length ?? 0),
    0,
  )

  return `rows: [${rowNames.join(' › ')}] · cols: [${colNames.join(' › ')}] · measures: ${valueCount}`
})
</script>

<template>
  <div class="section-stack">
    <div class="section-toolbar">
      <div class="section-controls">
        <Btn
          size="xs"
          no-uppercase
          label="Region › City × Product"
          :outlined="layoutPreset !== 'region-city-product'"
          @click="layoutPreset = 'region-city-product'"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Product › Region × Quarter"
          :outlined="layoutPreset !== 'product-region-quarter'"
          @click="layoutPreset = 'product-region-quarter'"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Channel › Product × Region"
          :outlined="layoutPreset !== 'channel-product-region'"
          @click="layoutPreset = 'channel-product-region'"
        />
      </div>

      <div class="section-controls">
        <div class="picker-sm">
          <Selector
            v-model="revenueSummary"
            label="Revenue aggregator"
            :options="summaryOptions"
            option-key="id"
            option-label="label"
            emit-key
            no-search
            size="xs"
          />
        </div>
        <div class="picker-xs">
          <NumberInput
            v-model="expandedLevel"
            label="Init expand"
            :min="0"
            :max="2"
            :step="1"
            size="xs"
          />
        </div>
      </div>
    </div>

    <div class="section-toggles">
      <Toggle
        v-model="includeMarginMeasure"
        label="Add derived Net Margin (summaryFormat)"
        size="sm"
      />
      <Toggle
        v-model="valuesOnRows"
        label="Values on rows"
        size="sm"
      />
      <Toggle
        v-model="useEmptyRow"
        label="Spacer rows after subtotals"
        size="sm"
      />
    </div>

    <div class="pivot-frame">
      <Pivot
        :key="`cfg-${expandedLevel}`"
        v-model:items="pivotItems"
        v-model:config="pivotConfig"
        :data="records"
        title="Revenue Matrix (open ⚙ to drag fields)"
        :collapse-config="{ expandedLevelOnInit: expandedLevel }"
      />
    </div>

    <div class="section-readout">
      <span>{{ activeLayoutSummary }}</span>
      <span>aggregator: {{ revenueSummary }}</span>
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
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem;
}

.section-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.section-toggles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}

.picker-sm {
  width: 10.5rem;
}

.picker-xs {
  width: 6.5rem;
}

.pivot-frame {
  display: flex;
  height: 27rem;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.section-readout {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
