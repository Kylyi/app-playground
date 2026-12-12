<script setup lang="ts">
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'

const family = new URLSearchParams(location.search).get('family')
const visible = ref(false)
const surface = useTemplateRef('surface')
const scroller = { threshold: 10, rowHeight: 32, overscan: { top: 64, bottom: 64 } }

// Build fixtures outside the measured interval. Both filters have 100 matches.
const rows = Array.from({ length: 10_000 }, (_, id) => ({
  id: `row-${id}`,
  label: `Ticket ${id} Queue${String(id % 100).padStart(2, '0')}`,
  team: `Team ${id % 20}`,
  amount: (id * 17) % 5000,
}))
const query = ref('')
const tree = Array.from({ length: 100 }, (_, index) => ({
  id: `group-${index}`,
  label: `Region ${index}`,
  children: rows.slice(index * 100, index * 100 + 100),
}))
const columns = [
  new TableColumn({ field: 'label', label: 'Ticket', width: '240px' }),
  new TableColumn({ field: 'team', label: 'Team', width: '180px' }),
  new TableColumn({ field: 'amount', label: 'Amount', width: '160px', dataType: 'number' }),
]
const refreshed = rows.map(row => ({ ...row, label: `Updated ${row.id}`, amount: row.amount + 1 }))
const tableRows = shallowRef(rows)
const lanes = Array.from({ length: 8 }, (_, id) => ({ id: `lane-${id}`, name: `Stage ${id}` }))
const cards = rows.slice(0, 1000).map((row, index) => ({
  ...row,
  columnId: lanes[index % lanes.length]!.id,
  position: (index + 1) * 1000,
}))
const moved = [{ ...cards[0]!, columnId: 'lane-1' }, ...cards.slice(1)]
const board = shallowRef(cards)

function update(alternate: boolean) {
  if (family === 'table') {
    tableRows.value = alternate ? refreshed : rows
  } else if (family === 'kanban') {
    board.value = alternate ? moved : cards
  } else {
    query.value = alternate ? 'Queue17' : 'Queue83'
  }
}

function published(element: HTMLElement) {
  if (family === 'kanban') {
    const target = board.value === moved ? 1 : 0

    return element.querySelectorAll('.kanban__column-content')[target]?.querySelector('[data-id="row-0"]')
  }
  if (family === 'table') {
    const expected = tableRows.value[0]!.label

    return element.querySelector('.tr')?.textContent?.includes(expected)
  }
  // List sorts labels lexicographically, so the first match can be Ticket 1083 before Ticket 83.
  const expected = query.value || 'Queue00'
  if (family === 'list') {
    return element.querySelector('.list-row-item')?.textContent?.includes(expected)
  }

  const text = element.textContent ?? ''

  return text.includes(expected) && text.includes('Region 0')
}

const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))

async function sample(action: 'mount' | 'update', alternate: boolean) {
  const element = surface.value!
  if (action === 'mount') {
    visible.value = false
    await nextTick()
  }
  await frame()
  const start = performance.now()
  if (action === 'mount') {
    visible.value = true
  } else {
    update(alternate)
  }
  await nextTick()
  while (!published(element)) {
    if (performance.now() - start > 5000) {
      throw new Error(`${family} ${action} did not publish the expected content: ${element.textContent?.slice(0, 180)}`)
    }
    await frame()
  }
  // Include layout, then let ResizeObserver and virtual scrolling settle outside the timer.
  element.getBoundingClientRect()
  const duration = performance.now() - start
  await frame()
  await frame()
  if (!published(element)) {
    throw new Error(`${family} ${action} lost its result after layout`)
  }

  return duration
}

onMounted(() => {
  const records = {
    list: rows.length,
    tree: tree.reduce((count, region) => count + region.children.length, tree.length),
    table: tableRows.value.length,
    kanban: board.value.length,
  }
  Object.assign(window, { sampleCollection: sample, records })
})
</script>

<template>
  <main ref="surface">
    <template v-if="visible">
      <List
        v-if="family === 'list'"
        :items="rows"
        :search="query"
        :search-config="{ enabled: true, hidden: true }"
        :scroller-config="scroller"
      />
      <Tree
        v-else-if="family === 'tree'"
        :model-value="tree"
        :collapse-config="{ expandedLevelOnInit: 1 }"
        :search="query"
        :search-config="{ enabled: true, keepParents: true }"
        :sorting-config="{ enabled: false }"
        :selection-config="{ enabled: false }"
        :scroller-config="scroller"
        :ui="{ content: 'h-[320px]' }"
      />
      <Table
        v-else-if="family === 'table'"
        :rows="tableRows"
        :columns
        :features="[]"
        :storage-key="null"
        :breakpoint="1"
        :split-rows="[]"
        :auto-fit="{ onInit: false }"
        :modifiers="{ useUrl: false, autoSaveSchema: false }"
        :scroller-config="scroller"
      />
      <Kanban
        v-else-if="family === 'kanban'"
        :columns="lanes"
        :items="board"
      >
        <template #item="{ item }">
          {{ item.label }}
        </template>
      </Kanban>
    </template>
  </main>
</template>

<style>
main {
  width: 900px;
  height: 400px;
}
main > *,
.list-content {
  height: 360px;
}
</style>
