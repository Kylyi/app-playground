<script setup lang="ts">
import type { TableExpose } from '#layers/ui/app/components/Table/functions/table-get-exposed'

type AccountRow = {
  id: number
  account: string
  owner: string
  region: string
  segment: string
  arr: number
  seats: number
  renewal: string
  health: string
}

const OWNERS = ['Amina Lindqvist', 'Jonas Novak', 'Priya Sharma', 'Mateo Silva', 'Clara Weber', 'Sofia Rossi']
const REGIONS = ['EMEA', 'AMER', 'APAC']
const SEGMENTS = ['Enterprise', 'Mid-Market', 'Growth']
const HEALTH = ['Healthy', 'Watch', 'Expansion']

const allAccounts: AccountRow[] = Array.from({ length: 60 }, (_, index) => {
  const month = String((index % 12) + 1).padStart(2, '0')
  const day = String(((index * 4) % 25) + 2).padStart(2, '0')

  return {
    id: index + 1,
    account: `Workspace ${String(index + 1).padStart(2, '0')} Co.`,
    owner: OWNERS[index % OWNERS.length]!,
    region: REGIONS[index % REGIONS.length]!,
    segment: SEGMENTS[Math.floor(index / 3) % SEGMENTS.length]!,
    arr: 24000 + ((index * 9150) % 140000),
    seats: 15 + ((index * 17) % 280),
    renewal: `2026-${month}-${day}`,
    health: HEALTH[index % HEALTH.length]!,
  }
})

const initialLayouts: ITableLayout[] = [
  {
    id: 'compact',
    name: 'Compact Overview',
    schema: 'select=account,region,arr,health&order=(arr.desc)',
  },
  {
    id: 'renewal-focus',
    name: 'Renewal Pipeline',
    schema: 'select=account,owner,segment,renewal,arr&order=(renewal.asc)',
  },
  {
    id: 'full-view',
    name: 'All Columns',
    schema: 'select=account,owner,region,segment,arr,seats,renewal,health',
  },
]

const columns: TableColumn<AccountRow>[] = [
  new TableColumn<AccountRow>({
    field: 'account',
    label: 'Account',
    dataType: 'string',
    width: '190px',
    frozen: true,
    alwaysVisible: true,
    searchable: true,
  }),
  new TableColumn<AccountRow>({
    field: 'owner',
    label: 'Account Owner',
    dataType: 'string',
    width: '175px',
    searchable: true,
  }),
  new TableColumn<AccountRow>({
    field: 'region',
    label: 'Region',
    dataType: 'string',
    width: '110px',
  }),
  new TableColumn<AccountRow>({
    field: 'segment',
    label: 'Segment',
    dataType: 'string',
    width: '130px',
  }),
  new TableColumn<AccountRow>({
    field: 'arr',
    label: 'ARR',
    dataType: 'currency',
    width: '135px',
  }),
  new TableColumn<AccountRow>({
    field: 'seats',
    label: 'Seats',
    dataType: 'number',
    width: '100px',
  }),
  new TableColumn<AccountRow>({
    field: 'renewal',
    label: 'Renewal',
    dataType: 'date',
    width: '130px',
  }),
  new TableColumn<AccountRow>({
    field: 'health',
    label: 'Health',
    dataType: 'string',
    width: '120px',
  }),
]

const features: TableFeature[] = [
  'search',
  'sorting',
  'columnSelection',
  'freeze',
  'layouts',
  'autofit',
  'export',
]

const tableRef = useTemplateRef<TableExpose>('tableRef')
const datasetMode = ref<'live' | 'empty'>('live')
const manualLoading = ref(false)
const cardView = ref(false)
const loadedRowCount = ref(0)
const fetchCount = ref(0)
const activeLayoutId = ref<string>('full-view')
const inspectedAccount = ref('none')

const { handleLocalFetch } = useTableDataClient()

async function loadAccountsData(
  payload: ITableFetchPayload,
  context: { signal: AbortSignal, initial: boolean },
) {
  fetchCount.value += 1

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, context.initial ? 180 : 280)

    context.signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(context.signal.reason)
    })
  })

  if (datasetMode.value === 'empty') {
    loadedRowCount.value = 0

    return {
      data: [],
      count: 0,
      ...(context.initial && { layouts: initialLayouts.map(layout => ({ ...layout })) }),
    }
  }

  const query = payload.tableData.search?.trim().toLowerCase()
  const matched = query
    ? allAccounts.filter(row =>
        [row.account, row.owner, row.region, row.segment].some(val =>
          val.toLowerCase().includes(query),
        ),
      )
    : allAccounts

  const result = await handleLocalFetch(matched, payload)
  const skip = payload.tableData.pagination?.skip ?? 0
  loadedRowCount.value = Math.min(result.count ?? matched.length, skip + result.data.length)

  return {
    ...result,
    ...(context.initial && { layouts: initialLayouts.map(layout => ({ ...layout })) }),
  }
}

function handleApplyLayout(layout: ITableLayout) {
  activeLayoutId.value = String(layout.id)
  tableRef.value?.applyLayout({ layout })
}

function handleSetDatasetMode(mode: 'live' | 'empty') {
  datasetMode.value = mode
  void tableRef.value?.refetch()
}

function handleInspectRow(row: AccountRow) {
  inspectedAccount.value = `${row.account} (${row.segment}, $${row.arr.toLocaleString('en-US')})`
}

function getHealthColor(health: string) {
  if (health === 'Healthy') {
    return 'positive'
  }

  if (health === 'Expansion') {
    return 'info'
  }

  return 'warning'
}
</script>

<template>
  <div class="section-stack">
    <div class="section-toolbar">
      <div class="section-controls">
        <Btn
          v-for="layout in initialLayouts"
          :key="layout.id"
          size="xs"
          no-uppercase
          :label="layout.name"
          :outlined="activeLayoutId !== String(layout.id)"
          @click="handleApplyLayout(layout)"
        />
      </div>

      <div class="section-controls">
        <Btn
          size="xs"
          no-uppercase
          label="Live (60 rows, fetch-more)"
          :outlined="datasetMode !== 'live'"
          @click="handleSetDatasetMode('live')"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Empty state"
          :outlined="datasetMode !== 'empty'"
          @click="handleSetDatasetMode('empty')"
        />
        <Toggle
          v-model="cardView"
          label="Card view"
          size="sm"
        />
        <Toggle
          v-model="manualLoading"
          label="Loading state"
          size="sm"
        />
      </div>
    </div>

    <div class="table-frame">
      <Table
        ref="tableRef"
        v-model:is-loading="manualLoading"
        :columns
        :features
        :load-data="{
          fnc: loadAccountsData,
          immediate: true,
          layoutsKey: 'layouts',
        }"
        :pagination-config="{ enabled: false, pageSize: 15 }"
        :freeze="{ rowActions: true }"
        :breakpoint="cardView ? 4000 : 0"
        :split-rows="cardView ? [{ breakpoint: 0, count: 2 }] : []"
        :modifiers="{ useUrl: false }"
        no-state
        :storage-key="null"
        bordered
      >
        <TableLoading v-if="manualLoading" />
        <template #health="{ value }">
          <Badge
            :label="String(value)"
            :color="getHealthColor(String(value))"
            size="xs"
          />
        </template>

        <template #row-actions="{ row }">
          <Btn
            size="xs"
            outlined
            no-uppercase
            icon="i-lucide:eye"
            aria-label="Inspect account"
            @click="handleInspectRow(row as AccountRow)"
          />
        </template>

        <template #empty>
          <div class="empty-state">
            <div class="i-lucide:database-zap empty-icon" />
            <div class="empty-title">
              No accounts loaded
            </div>
            <div class="empty-sub">
              Switch back to the 60-row dataset to test infinite scroll fetch-more and column pinning.
            </div>
            <Btn
              size="xs"
              no-uppercase
              label="Restore 60 accounts"
              @click="handleSetDatasetMode('live')"
            />
          </div>
        </template>
      </Table>
    </div>

    <div class="section-readout">
      <span>loaded: {{ loadedRowCount }} / {{ datasetMode === 'live' ? allAccounts.length : 0 }}</span>
      <span>fetches: {{ fetchCount }}</span>
      <span>inspected: {{ inspectedAccount }}</span>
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
  gap: 0.5rem;
}

.table-frame {
  display: flex;
  height: 28rem;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.empty-state {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 2rem;
  text-align: center;
}

.empty-icon {
  height: 1.75rem;
  width: 1.75rem;
  color: var(--color-subtle);
}

.empty-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.empty-sub {
  max-width: 24rem;
  font-size: 0.75rem;
  color: var(--color-subtle);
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
