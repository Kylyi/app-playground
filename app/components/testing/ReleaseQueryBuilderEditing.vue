<script setup lang="ts" vapor>
import { ComparatorEnum } from '$comparatorEnum'
import type { IQueryBuilderRow } from '#layers/ui/app/components/QueryBuilder/types/query-builder-row-props.type'

const route = useRoute()
const readonly = route.query.readonly === 'true'
const maxLevel = typeof route.query.maxLevel === 'string' ? Number(route.query.maxLevel) : undefined
const ready = ref(false)
const columns = [
  new TableColumn({ field: 'name', label: 'Name', dataType: 'string' }),
  new TableColumn({ field: 'city', label: 'City', dataType: 'string' }),
  new TableColumn({ field: 'amount', label: 'Amount', dataType: 'number' }),
]

// Each column's defaults, so the spec need not hardcode the configured comparators
const columnDefaults = JSON.stringify(columns.map(column => ({
  field: column.field,
  comparator: column.comparator,
  dataType: column.dataType,
})))

function condition(id: string, value?: string): IQueryBuilderRow {
  return {
    id,
    path: '',
    field: 'name',
    comparator: ComparatorEnum.EQUAL,
    dataType: 'string',
    value: value as string,
  }
}

function group(id: string, rowCondition: 'AND' | 'OR', children: IQueryBuilderRow[]): IQueryBuilderRow {
  return { id, isGroup: true, condition: rowCondition, path: '', children }
}

function assignPaths(rows: IQueryBuilderRow[], prefix = '') {
  rows.forEach((row, index) => {
    row.path = `${prefix}${index}`
    if ('children' in row) {
      assignPaths(row.children, `${row.path}.children.`)
    }
  })

  return rows
}

// Fresh objects on every call, so a replacement never reuses rows the builder edited
function createSeed() {
  return assignPaths([group('root', 'AND', [
    condition('Alpha', 'Alpha'),
    condition('Beta', 'Beta'),
    condition('Gamma', 'Gamma'),
    group('platform', 'AND', [
      condition('Web', 'Web'),
      group('security', 'OR', [condition('Login', 'Login')]),
    ]),
    group('billing', 'OR', [condition('Invoice', 'Invoice'), condition('Payment', 'Payment')]),
  ])])
}

function createReplacement() {
  return assignPaths([group('root', 'AND', [condition('Delta', 'Delta'), condition('Epsilon', 'Epsilon')])])
}

// Generated ids differ between the server and the client
function describeId(id: string | number) {
  return /^[\da-f]{8}-/.test(String(id)) ? 'generated' : id
}

// What a consuming app reads from v-model: the tree without UI-only keys
function describe(rows: IQueryBuilderRow[]): unknown[] {
  return rows.map(row => 'children' in row
    ? { id: describeId(row.id), path: row.path, condition: row.condition, children: describe(row.children) }
    : {
        id: describeId(row.id),
        path: row.path,
        field: row.field,
        comparator: row.comparator,
        dataType: row.dataType ?? null,
        value: row.value ?? null,
      })
}

const items = ref(createSeed())
const emptyItems = ref<IQueryBuilderRow[]>([])
const inlineItems = ref<IQueryBuilderRow[]>([])
const nestedInlineItems = ref(assignPaths([group('root', 'AND', [
  condition('A', 'Alpha'),
  group('G', 'OR', [condition('X', 'Xray'), condition('Y', 'Yankee')]),
  condition('B', 'Bravo'),
])]))

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-querybuilder-editing"
    :data-ready="ready"
  >
    <output data-testid="column-defaults">{{ columnDefaults }}</output>

    <h2>QueryBuilder {{ readonly ? '(read-only)' : '(editable)' }}</h2>
    <button
      data-example-control
      @click="items = createReplacement()"
    >
      Replace items
    </button>
    <button
      data-example-control
      @click="items = createSeed()"
    >
      Reset items
    </button>
    <div data-testid="editing-builder">
      <QueryBuilder
        v-model:items="items"
        :columns
        :editable="!readonly"
        allow-negation
        :max-level
      />
    </div>
    <pre data-testid="editing-structure">{{ JSON.stringify(describe(items)) }}</pre>

    <h2>QueryBuilder without items</h2>
    <div data-testid="empty-builder">
      <QueryBuilder
        v-model:items="emptyItems"
        :columns
        editable
      />
    </div>
    <pre data-testid="empty-structure">{{ JSON.stringify(describe(emptyItems)) }}</pre>

    <h2>QueryBuilderInline without items</h2>
    <div data-testid="inline-first">
      <QueryBuilderInline
        v-model:items="inlineItems"
        :columns
        editable
      />
    </div>
    <pre data-testid="inline-first-structure">{{ JSON.stringify(describe(inlineItems)) }}</pre>

    <h2>QueryBuilderInline with a nested group of two conditions</h2>
    <div data-testid="inline-nested">
      <QueryBuilderInline
        v-model:items="nestedInlineItems"
        :columns
        editable
      />
    </div>
    <pre data-testid="inline-nested-structure">{{ JSON.stringify(describe(nestedInlineItems)) }}</pre>
  </section>
</template>
