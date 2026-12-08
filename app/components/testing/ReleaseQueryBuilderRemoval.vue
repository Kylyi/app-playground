<script setup lang="ts" vapor>
import { ComparatorEnum } from '$comparatorEnum'
import type { IQueryBuilderRow } from '#layers/ui/app/components/QueryBuilder/types/query-builder-row-props.type'

const ready = ref(false)
const columns = [new TableColumn({ field: 'name', label: 'Name', dataType: 'string' })]

function condition(id: string, value?: string): IQueryBuilderRow {
  return {
    id,
    path: '',
    field: 'name',
    comparator: ComparatorEnum.EQUAL,
    value: value as string,
  }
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

// root [A, G(OR)[X], B]: X is the only condition of a nested group with a later sibling
function createNestedItems(options: { emptyX?: boolean } = {}): IQueryBuilderRow[] {
  return assignPaths([{
    id: 'root',
    isGroup: true,
    condition: 'AND',
    path: '',
    children: [
      condition('A', 'Alpha'),
      {
        id: 'G',
        isGroup: true,
        condition: 'OR',
        path: '',
        children: [condition('X', options.emptyX ? undefined : 'Xray')],
      },
      condition('B', 'Bravo'),
    ],
  }])
}

// Compact model summary: id@path, groups list their children in brackets
function summarize(rows: IQueryBuilderRow[]): string {
  return rows.map(row => 'children' in row
    ? `${row.id}@${row.path}[${summarize(row.children)}]`
    : `${row.id}@${row.path}`).join(',')
}

const removeItems = ref(createNestedItems())
const closeItems = ref(createNestedItems({ emptyX: true }))
const readonlyItems = ref(createNestedItems())
const editableItems = ref(createNestedItems())

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-querybuilder"
    :data-ready="ready"
  >
    <h2>Inline: remove the only condition of a nested group</h2>
    <div data-testid="inline-remove">
      <QueryBuilderInline
        v-model:items="removeItems"
        :columns
        editable
      />
    </div>
    <output data-testid="inline-remove-structure">{{ summarize(removeItems) }}</output>

    <h2>Inline: close the editor of an empty nested condition</h2>
    <div data-testid="inline-close">
      <QueryBuilderInline
        v-model:items="closeItems"
        :columns
        editable
      />
    </div>
    <output data-testid="inline-close-structure">{{ summarize(closeItems) }}</output>

    <h2>Read-only QueryBuilder with negation</h2>
    <div data-testid="readonly-builder">
      <QueryBuilder
        v-model:items="readonlyItems"
        :columns
        allow-negation
      />
    </div>
    <output data-testid="readonly-conditions">{{ readonlyItems[0] && 'condition' in readonlyItems[0] ? readonlyItems[0].condition : '' }}</output>

    <h2>Editable QueryBuilder</h2>
    <div data-testid="editable-builder">
      <QueryBuilder
        v-model:items="editableItems"
        :columns
        editable
      />
    </div>
    <output data-testid="editable-structure">{{ summarize(editableItems) }}</output>
  </section>
</template>
