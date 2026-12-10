<script setup lang="ts">
import { ComparatorEnum } from '$comparatorEnum'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type QueryBuilderState = {
  editable: boolean
  allowNegation: boolean
  maxLevel: number
  breakpoint: number
  showColumnFilters: boolean
}

type OrderRow = {
  customer: string
  status: string
  total: number
  paid: boolean
  createdAt: string
}

type LiveOrderRow = {
  id: string
  customer: string
  region: 'Europe' | 'North America' | 'APAC' | 'LATAM'
  status: 'New' | 'Processing' | 'Shipped' | 'Cancelled'
  total: number
  quantity: number
  paid: boolean
  createdAt: string
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'query-builder')!

useHead({ title: meta.name })

const sectionLinks = [
  { id: 'live-filter-preview', title: 'Live client-side filter preview' },
]

const columns: TableColumn<OrderRow>[] = [
  new TableColumn<OrderRow>({
    field: 'customer',
    label: 'Customer',
    dataType: 'string',
  }),
  new TableColumn<OrderRow>({
    field: 'status',
    label: 'Status',
    dataType: 'string',
  }),
  new TableColumn<OrderRow>({
    field: 'total',
    label: 'Order Total',
    dataType: 'currency',
  }),
  new TableColumn<OrderRow>({
    field: 'paid',
    label: 'Paid',
    dataType: 'boolean',
  }),
  new TableColumn<OrderRow>({
    field: 'createdAt',
    label: 'Created At',
    dataType: 'date',
  }),
]

function createInitialItems(): IQueryBuilderRow[] {
  return [
    {
      id: 'qb-root',
      path: '0',
      isGroup: true,
      condition: 'AND',
      children: [
        {
          id: 'qb-cond-1',
          path: '0.children.0',
          field: 'customer',
          filterField: 'customer',
          comparator: ComparatorEnum.CONTAINS,
          value: 'Acme',
          dataType: 'string',
        },
        {
          id: 'qb-cond-2',
          path: '0.children.1',
          field: 'total',
          filterField: 'total',
          comparator: ComparatorEnum.GREATER_THAN,
          value: 500,
          dataType: 'currency',
        },
        {
          id: 'qb-group-1',
          path: '0.children.2',
          isGroup: true,
          condition: 'OR',
          children: [
            {
              id: 'qb-cond-3',
              path: '0.children.2.children.0',
              field: 'paid',
              filterField: 'paid',
              comparator: ComparatorEnum.IS,
              value: true,
              dataType: 'boolean',
            },
          ],
        },
      ],
    },
  ]
}

const defaults: QueryBuilderState = {
  editable: true,
  allowNegation: false,
  maxLevel: 3,
  breakpoint: 480,
  showColumnFilters: true,
}

const presets: PlaygroundPreset<QueryBuilderState>[] = [
  {
    id: 'default',
    label: 'Editable',
    props: {
      editable: true,
      allowNegation: false,
      maxLevel: 3,
      breakpoint: 480,
    },
  },
  {
    id: 'negation',
    label: 'With negation',
    props: {
      editable: true,
      allowNegation: true,
      maxLevel: 3,
      breakpoint: 480,
    },
  },
  {
    id: 'compact',
    label: 'Compact stacked',
    props: {
      editable: true,
      allowNegation: true,
      maxLevel: 2,
      breakpoint: 2000,
    },
  },
  {
    id: 'readonly',
    label: 'Read-only',
    props: {
      editable: false,
      allowNegation: false,
      maxLevel: 3,
      breakpoint: 480,
    },
  },
]

const controls: PlaygroundControl<QueryBuilderState>[] = [
  { key: 'editable', type: 'boolean' },
  { key: 'allowNegation', type: 'boolean' },
  { key: 'maxLevel', type: 'number', min: 0, max: 5, step: 1 },
  { key: 'breakpoint', type: 'number', min: 0, max: 2400, step: 40 },
  { key: 'showColumnFilters', type: 'boolean' },
]

const {
  state,
  activePresetId,
  isIsolated,
  events,
  codeSnippet,
  syncedUrl,
  applyPreset,
  setProp,
  reset,
  toggleIsolated,
  logEvent,
  clearEvents,
} = usePlaygroundState({
  tag: 'QueryBuilder',
  defaults,
  presets,
  controls,
})

const items = ref<IQueryBuilderRow[]>(createInitialItems())

function handleResetItems() {
  items.value = createInitialItems()
  logEvent('reset:items')
}

// Section 1: Live client-side filter preview
const { handleFilter } = useFiltering()
const nonValueComparators = getNonValueComparators()

const sampleOrders: LiveOrderRow[] = [
  { id: 'ORD-1001', customer: 'Acme Corp', region: 'Europe', status: 'Shipped', total: 2450, quantity: 14, paid: true, createdAt: '2026-01-12' },
  { id: 'ORD-1002', customer: 'Globex Labs', region: 'North America', status: 'Processing', total: 1380, quantity: 8, paid: true, createdAt: '2026-01-19' },
  { id: 'ORD-1003', customer: 'Northwind Co', region: 'Europe', status: 'New', total: 420, quantity: 3, paid: false, createdAt: '2026-02-02' },
  { id: 'ORD-1004', customer: 'Soylent Tech', region: 'APAC', status: 'Shipped', total: 3120, quantity: 22, paid: true, createdAt: '2026-02-11' },
  { id: 'ORD-1005', customer: 'Initech Systems', region: 'North America', status: 'Cancelled', total: 890, quantity: 5, paid: false, createdAt: '2026-02-18' },
  { id: 'ORD-1006', customer: 'Umbrella Bio', region: 'Europe', status: 'Processing', total: 1960, quantity: 12, paid: true, createdAt: '2026-03-04' },
  { id: 'ORD-1007', customer: 'Acme Corp', region: 'North America', status: 'New', total: 640, quantity: 4, paid: false, createdAt: '2026-03-15' },
  { id: 'ORD-1008', customer: 'Stark Supply', region: 'LATAM', status: 'Shipped', total: 1750, quantity: 11, paid: true, createdAt: '2026-03-27' },
  { id: 'ORD-1009', customer: 'Globex Labs', region: 'APAC', status: 'Shipped', total: 510, quantity: 2, paid: true, createdAt: '2026-04-06' },
  { id: 'ORD-1010', customer: 'Northwind Co', region: 'Europe', status: 'Shipped', total: 2890, quantity: 19, paid: true, createdAt: '2026-04-14' },
  { id: 'ORD-1011', customer: 'Wayne Logistics', region: 'North America', status: 'Processing', total: 1120, quantity: 7, paid: false, createdAt: '2026-05-03' },
  { id: 'ORD-1012', customer: 'Umbrella Bio', region: 'LATAM', status: 'Cancelled', total: 340, quantity: 1, paid: false, createdAt: '2026-05-19' },
]

const regionOptions = [
  { id: 'Europe', label: 'Europe' },
  { id: 'North America', label: 'North America' },
  { id: 'APAC', label: 'APAC' },
  { id: 'LATAM', label: 'LATAM' },
]

const statusOptions = [
  { id: 'New', label: 'New' },
  { id: 'Processing', label: 'Processing' },
  { id: 'Shipped', label: 'Shipped' },
  { id: 'Cancelled', label: 'Cancelled' },
]

const liveColumns: TableColumn<LiveOrderRow>[] = [
  new TableColumn<LiveOrderRow>({
    field: 'customer',
    label: 'Customer',
    dataType: 'string',
  }),
  new TableColumn<LiveOrderRow>({
    field: 'region',
    label: 'Region',
    dataType: 'string',
    getDistinctData: () => regionOptions,
  }),
  new TableColumn<LiveOrderRow>({
    field: 'status',
    label: 'Status',
    dataType: 'string',
    getDistinctData: () => statusOptions,
  }),
  new TableColumn<LiveOrderRow>({
    field: 'total',
    label: 'Total',
    dataType: 'currency',
  }),
  new TableColumn<LiveOrderRow>({
    field: 'quantity',
    label: 'Quantity',
    dataType: 'number',
  }),
  new TableColumn<LiveOrderRow>({
    field: 'paid',
    label: 'Paid',
    dataType: 'boolean',
  }),
  new TableColumn<LiveOrderRow>({
    field: 'createdAt',
    label: 'Created At',
    dataType: 'date',
  }),
]

function createLiveQuery(): IQueryBuilderRow[] {
  return [
    {
      id: 'live-root',
      path: '0',
      isGroup: true,
      condition: 'AND',
      children: [
        {
          id: 'live-customer-in',
          path: '0.children.0',
          field: 'customer',
          filterField: 'customer',
          comparator: ComparatorEnum.IN,
          value: ['Acme Corp', 'Globex Labs', 'Northwind Co', 'Umbrella Bio'],
          dataType: 'string',
        },
        {
          id: 'live-status-in',
          path: '0.children.1',
          field: 'status',
          filterField: 'status',
          comparator: ComparatorEnum.IN,
          value: ['New', 'Processing', 'Shipped'],
          dataType: 'string',
        },
        {
          id: 'live-or-group',
          path: '0.children.2',
          isGroup: true,
          condition: 'OR',
          children: [
            {
              id: 'live-region-eu',
              path: '0.children.2.children.0',
              field: 'region',
              filterField: 'region',
              comparator: ComparatorEnum.EQUAL,
              value: 'Europe',
              dataType: 'string',
            },
            {
              id: 'live-total-high',
              path: '0.children.2.children.1',
              field: 'total',
              filterField: 'total',
              comparator: ComparatorEnum.GREATER_THAN_OR_EQUAL,
              value: 1200,
              dataType: 'currency',
            },
          ],
        },
        {
          id: 'live-not-group',
          path: '0.children.3',
          isGroup: true,
          condition: 'NOT_AND',
          children: [
            {
              id: 'live-unpaid',
              path: '0.children.3.children.0',
              field: 'paid',
              filterField: 'paid',
              comparator: ComparatorEnum.IS,
              value: false,
              dataType: 'boolean',
            },
            {
              id: 'live-small',
              path: '0.children.3.children.1',
              field: 'total',
              filterField: 'total',
              comparator: ComparatorEnum.LESS_THAN,
              value: 500,
              dataType: 'currency',
            },
          ],
        },
      ],
    },
  ]
}

const liveQueryItems = ref<IQueryBuilderRow[]>(createLiveQuery())

function isActiveCondition(item: IQueryBuilderItem): boolean {
  if (!item.field || !item.comparator) {
    return false
  }

  if (nonValueComparators.includes(item.comparator)) {
    return true
  }

  if (Array.isArray(item.value)) {
    return item.value.length > 0
  }

  return !isNil(item.value) && item.value !== ''
}

function hasActiveRules(node: IQueryBuilderRow): boolean {
  if ('isGroup' in node) {
    return node.children.some(hasActiveRules)
  }

  return isActiveCondition(node)
}

function evaluateNode(node: IQueryBuilderRow, record: LiveOrderRow): boolean {
  if ('isGroup' in node) {
    const activeChildren = node.children.filter(hasActiveRules)

    if (!activeChildren.length) {
      return true
    }

    const isOr = node.condition === 'OR' || node.condition === 'NOT_OR'
    const isNegated = node.condition === 'NOT_AND' || node.condition === 'NOT_OR'
    const matched = isOr
      ? activeChildren.some(child => evaluateNode(child, record))
      : activeChildren.every(child => evaluateNode(child, record))

    return isNegated ? !matched : matched
  }

  if (!isActiveCondition(node)) {
    return true
  }

  const rowVal = get(record, String(node.filterField ?? node.field))

  return handleFilter(node.comparator, rowVal, node.value, node.dataType)
}

const filteredOrders = computed(() => {
  const activeRoots = liveQueryItems.value.filter(hasActiveRules)

  if (!activeRoots.length) {
    return sampleOrders
  }

  return sampleOrders.filter(order =>
    activeRoots.every(root => evaluateNode(root, order)),
  )
})

function resetLiveQuery() {
  liveQueryItems.value = createLiveQuery()
}

function clearLiveQuery() {
  liveQueryItems.value = [
    {
      id: 'live-root',
      path: '0',
      isGroup: true,
      condition: 'AND',
      children: [],
    },
  ]
}

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`
}
</script>

<template>
  <ComponentPlayground
    :meta
    :state
    :controls="controls as any"
    :presets="presets as any"
    :active-preset-id
    :is-isolated
    :code-snippet
    :synced-url
    :events
    :sections="sectionLinks"
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof QueryBuilderState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="qb-stage">
      <div class="qb-toolbar">
        <Btn
          size="xs"
          outlined
          no-uppercase
          label="Reset expression"
          @click="handleResetItems"
        />
      </div>

      <div class="qb-frame">
        <QueryBuilder
          v-model:items="items"
          data-testid="demo-query-builder"
          :columns
          :editable="state.editable"
          :allow-negation="state.allowNegation"
          :max-level="state.maxLevel"
          :breakpoint="state.breakpoint"
          :show-column-filters="state.showColumnFilters"
          @update:items="logEvent('update:items')"
        />
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        items: {{ JSON.stringify(items) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="live-filter-preview"
        title="Live client-side filter preview"
        description="Edit nested AND / OR / NOT groups across ChipInput (IN), distinct Selector, currency, number, boolean, and date columns to filter 12 orders live via useFiltering()."
      >
        <div class="live-wrap">
          <div class="live-bar">
            <span class="match-counter">
              Matching {{ filteredOrders.length }} of {{ sampleOrders.length }} orders
            </span>
            <div class="live-actions">
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Reset query"
                @click="resetLiveQuery"
              />
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Clear all"
                @click="clearLiveQuery"
              />
            </div>
          </div>

          <div class="qb-frame">
            <QueryBuilder
              v-model:items="liveQueryItems"
              :columns="liveColumns"
              editable
              allow-negation
              :max-level="3"
              :breakpoint="560"
            />
          </div>

          <div class="results-wrap">
            <table class="results-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Region</th>
                  <th>Status</th>
                  <th class="num-col">
                    Total
                  </th>
                  <th class="num-col">
                    Qty
                  </th>
                  <th>Paid</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody v-if="filteredOrders.length">
                <tr
                  v-for="order in filteredOrders"
                  :key="order.id"
                >
                  <td class="mono-cell">
                    {{ order.id }}
                  </td>
                  <td class="customer-cell">
                    {{ order.customer }}
                  </td>
                  <td>{{ order.region }}</td>
                  <td>
                    <span
                      class="status-pill"
                      :class="`status-pill--${order.status.toLowerCase()}`"
                    >
                      {{ order.status }}
                    </span>
                  </td>
                  <td class="num-col mono-cell">
                    {{ formatUsd(order.total) }}
                  </td>
                  <td class="num-col mono-cell">
                    {{ order.quantity }}
                  </td>
                  <td>
                    <span
                      class="paid-pill"
                      :class="order.paid ? 'paid-pill--yes' : 'paid-pill--no'"
                    >
                      {{ order.paid ? 'Paid' : 'Unpaid' }}
                    </span>
                  </td>
                  <td class="mono-cell">
                    {{ order.createdAt }}
                  </td>
                </tr>
              </tbody>
              <tbody v-else>
                <tr>
                  <td
                    colspan="8"
                    class="empty-cell"
                  >
                    No orders match the current query tree. Adjust a condition or click "Clear all".
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.qb-stage {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.qb-toolbar {
  display: flex;
  justify-content: flex-end;
}

.qb-frame {
  width: 100%;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.75rem;
}

.live-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.live-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.match-counter {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.live-actions {
  display: flex;
  gap: 0.375rem;
}

.results-wrap {
  width: 100%;
  overflow-x: auto;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.results-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8125rem;
  text-align: left;

  th,
  td {
    border-bottom: 1px solid var(--color-line-soft);
    padding: 0.5rem 0.75rem;
    white-space: nowrap;
  }

  th {
    background-color: var(--color-surface-muted);
    font-size: 0.6875rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color-subtle);
  }

  tbody tr:last-child td {
    border-bottom: 0;
  }
}

.num-col {
  text-align: right;
}

.mono-cell {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.customer-cell {
  font-weight: 500;
  color: var(--color-ink);
}

.status-pill {
  display: inline-flex;
  border-radius: 9999px;
  padding: 0.125rem 0.5rem;
  font-size: 0.6875rem;
  font-weight: 600;
}

.status-pill--shipped {
  background-color: color-mix(in oklab, var(--color-positive) 15%, transparent);
  color: var(--color-positive);
}

.status-pill--processing {
  background-color: color-mix(in oklab, var(--color-primary) 15%, transparent);
  color: var(--color-primary-ink);
}

.status-pill--new {
  background-color: color-mix(in oklab, var(--color-warning) 18%, transparent);
  color: var(--color-warning);
}

.status-pill--cancelled {
  background-color: color-mix(in oklab, var(--color-danger) 15%, transparent);
  color: var(--color-danger);
}

.paid-pill {
  font-size: 0.75rem;
  font-weight: 500;
}

.paid-pill--yes {
  color: var(--color-positive);
}

.paid-pill--no {
  color: var(--color-subtle);
}

.empty-cell {
  padding: 1.5rem 0.75rem;
  text-align: center;
  color: var(--color-subtle);
}

.model-readout {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
