<script setup lang="ts">
import { ComparatorEnum } from '$comparatorEnum'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type QueryBuilderInlineState = {
  editable: boolean
  allowNegation: boolean
  maxLevel: number
  noItemOverlay: boolean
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

type InlineFilterPresetId = 'high-value' | 'nested-or' | 'negated-group' | 'customer-chips' | 'clear'

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'query-builder-inline')!

useHead({ title: meta.name })

const sectionLinks = [
  { id: 'live-inline-bar', title: 'Live inline filter toolbar & presets' },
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
      id: 'qbi-root',
      path: '0',
      isGroup: true,
      condition: 'AND',
      children: [
        {
          id: 'qbi-cond-1',
          path: '0.children.0',
          field: 'customer',
          filterField: 'customer',
          comparator: ComparatorEnum.CONTAINS,
          value: 'Acme',
          dataType: 'string',
        },
        {
          id: 'qbi-cond-2',
          path: '0.children.1',
          field: 'total',
          filterField: 'total',
          comparator: ComparatorEnum.GREATER_THAN,
          value: 500,
          dataType: 'currency',
        },
        {
          id: 'qbi-group-1',
          path: '0.children.2',
          isGroup: true,
          condition: 'OR',
          children: [
            {
              id: 'qbi-cond-3',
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

const defaults: QueryBuilderInlineState = {
  editable: true,
  allowNegation: false,
  maxLevel: 3,
  noItemOverlay: false,
  showColumnFilters: true,
}

const presets: PlaygroundPreset<QueryBuilderInlineState>[] = [
  {
    id: 'default',
    label: 'Editable',
    props: {
      editable: true,
      allowNegation: false,
      maxLevel: 3,
      noItemOverlay: false,
    },
  },
  {
    id: 'negation',
    label: 'With negation',
    props: {
      editable: true,
      allowNegation: true,
      maxLevel: 3,
      noItemOverlay: false,
    },
  },
  {
    id: 'no-overlay',
    label: 'No overlay',
    props: {
      editable: true,
      allowNegation: true,
      maxLevel: 3,
      noItemOverlay: true,
    },
  },
  {
    id: 'readonly',
    label: 'Read-only',
    props: {
      editable: false,
      allowNegation: false,
      maxLevel: 3,
      noItemOverlay: false,
    },
  },
]

const controls: PlaygroundControl<QueryBuilderInlineState>[] = [
  { key: 'editable', type: 'boolean' },
  { key: 'allowNegation', type: 'boolean' },
  { key: 'maxLevel', type: 'number', min: 0, max: 5, step: 1 },
  { key: 'noItemOverlay', type: 'boolean' },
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
  tag: 'QueryBuilderInline',
  defaults,
  presets,
  controls,
})

const items = ref<IQueryBuilderRow[]>(createInitialItems())

function handleResetItems() {
  items.value = createInitialItems()
  logEvent('reset:items')
}

// Section 1: Live inline filter toolbar & quick presets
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

function buildInlinePreset(presetId: InlineFilterPresetId): IQueryBuilderRow[] {
  switch (presetId) {
    case 'high-value':
      return [
        {
          id: 'il-root',
          path: '0',
          isGroup: true,
          condition: 'AND',
          children: [
            {
              id: 'il-hv-1',
              path: '0.children.0',
              field: 'total',
              filterField: 'total',
              comparator: ComparatorEnum.GREATER_THAN_OR_EQUAL,
              value: 1200,
              dataType: 'currency',
            },
            {
              id: 'il-hv-2',
              path: '0.children.1',
              field: 'paid',
              filterField: 'paid',
              comparator: ComparatorEnum.IS,
              value: true,
              dataType: 'boolean',
            },
          ],
        },
      ]

    case 'nested-or':
      return [
        {
          id: 'il-root',
          path: '0',
          isGroup: true,
          condition: 'AND',
          children: [
            {
              id: 'il-no-1',
              path: '0.children.0',
              field: 'region',
              filterField: 'region',
              comparator: ComparatorEnum.IN,
              value: ['Europe', 'APAC'],
              dataType: 'string',
            },
            {
              id: 'il-no-group',
              path: '0.children.1',
              isGroup: true,
              condition: 'OR',
              children: [
                {
                  id: 'il-no-2',
                  path: '0.children.1.children.0',
                  field: 'status',
                  filterField: 'status',
                  comparator: ComparatorEnum.EQUAL,
                  value: 'Shipped',
                  dataType: 'string',
                },
                {
                  id: 'il-no-3',
                  path: '0.children.1.children.1',
                  field: 'quantity',
                  filterField: 'quantity',
                  comparator: ComparatorEnum.GREATER_THAN_OR_EQUAL,
                  value: 12,
                  dataType: 'number',
                },
              ],
            },
          ],
        },
      ]

    case 'negated-group':
      return [
        {
          id: 'il-root',
          path: '0',
          isGroup: true,
          condition: 'AND',
          children: [
            {
              id: 'il-ng-group',
              path: '0.children.0',
              isGroup: true,
              condition: 'NOT_OR',
              children: [
                {
                  id: 'il-ng-1',
                  path: '0.children.0.children.0',
                  field: 'status',
                  filterField: 'status',
                  comparator: ComparatorEnum.EQUAL,
                  value: 'Cancelled',
                  dataType: 'string',
                },
                {
                  id: 'il-ng-2',
                  path: '0.children.0.children.1',
                  field: 'paid',
                  filterField: 'paid',
                  comparator: ComparatorEnum.IS,
                  value: false,
                  dataType: 'boolean',
                },
              ],
            },
          ],
        },
      ]

    case 'customer-chips':
      return [
        {
          id: 'il-root',
          path: '0',
          isGroup: true,
          condition: 'AND',
          children: [
            {
              id: 'il-cc-1',
              path: '0.children.0',
              field: 'customer',
              filterField: 'customer',
              comparator: ComparatorEnum.IN,
              value: ['Acme Corp', 'Globex Labs', 'Soylent Tech'],
              dataType: 'string',
            },
          ],
        },
      ]

    case 'clear':
    default:
      return [
        {
          id: 'il-root',
          path: '0',
          isGroup: true,
          condition: 'AND',
          children: [],
        },
      ]
  }
}

const inlinePresetButtons: Array<{ id: InlineFilterPresetId, label: string }> = [
  { id: 'high-value', label: 'High value' },
  { id: 'nested-or', label: 'Nested OR' },
  { id: 'negated-group', label: 'Negated group' },
  { id: 'customer-chips', label: 'Customer IN chips' },
  { id: 'clear', label: 'Clear all' },
]

const activeInlinePreset = ref<InlineFilterPresetId | undefined>('nested-or')
const liveInlineItems = ref<IQueryBuilderRow[]>(buildInlinePreset('nested-or'))

function applyInlinePreset(presetId: InlineFilterPresetId) {
  activeInlinePreset.value = presetId === 'clear' ? undefined : presetId
  liveInlineItems.value = buildInlinePreset(presetId)
}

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
  const activeRoots = liveInlineItems.value.filter(hasActiveRules)

  if (!activeRoots.length) {
    return sampleOrders
  }

  return sampleOrders.filter(order =>
    activeRoots.every(root => evaluateNode(root, order)),
  )
})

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
    @update-prop="setProp($event.key as keyof QueryBuilderInlineState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="qbi-stage">
      <div class="qbi-toolbar">
        <Btn
          size="xs"
          outlined
          no-uppercase
          label="Reset expression"
          @click="handleResetItems"
        />
      </div>

      <div class="qbi-frame">
        <QueryBuilderInline
          v-model:items="items"
          data-testid="demo-query-builder-inline"
          :columns
          :editable="state.editable"
          :allow-negation="state.allowNegation"
          :max-level="state.maxLevel"
          :no-item-overlay="state.noItemOverlay"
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
        id="live-inline-bar"
        title="Live inline filter toolbar & presets"
        description="Switch quick preset expressions or click any inline chip to edit conditions, toggle negation, or add rules and watch the 12 orders filter immediately."
      >
        <div class="live-wrap">
          <div class="preset-bar">
            <div class="preset-buttons">
              <Btn
                v-for="preset in inlinePresetButtons"
                :key="preset.id"
                size="xs"
                :outlined="activeInlinePreset !== preset.id"
                no-uppercase
                :label="preset.label"
                @click="applyInlinePreset(preset.id)"
              />
            </div>
            <span class="match-counter">
              Matching {{ filteredOrders.length }} of {{ sampleOrders.length }} orders
            </span>
          </div>

          <div class="qbi-frame">
            <QueryBuilderInline
              v-model:items="liveInlineItems"
              :columns="liveColumns"
              editable
              allow-negation
              :max-level="3"
              @update:items="activeInlinePreset = undefined"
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
                    No orders match the active filter chips. Try another preset or click "Clear all".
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
.qbi-stage {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.qbi-toolbar {
  display: flex;
  justify-content: flex-end;
}

.qbi-frame {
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

.preset-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.625rem;
}

.preset-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.match-counter {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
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
