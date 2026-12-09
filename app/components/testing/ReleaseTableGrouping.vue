<script setup lang="ts" vapor>
import type { ITableGroupLevel, ITableGroupPathItem, ITableGroupResult } from '#layers/ui/app/components/Table/types/table-group.type'
import type { ITableFetchPayload } from '#layers/ui/app/components/Table/types/table-fetch-payload.type'
import type { ITableLayout } from '#layers/ui/app/components/Table/types/table-layout.type'
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'
import { tableParseGroupBy, tableSerializeGroupBy } from '#layers/ui/app/components/Table/functions/table-group-codec'
import { tableGroupLines } from '#layers/ui/app/components/Table/functions/table-group-model'

// Query flags: stored (a storage key: the levels are saved with the table's state), url (rows through `loadData`, layouts; the Table reads and writes `group=` itself), group=<levels as in the URL codec>, select, editable, detail, cards, collapsed (defaultExpanded false), level1
// (defaultExpanded 1), labels (showAggregateLabel), server (groupConfig.mode 'server': groups from loadGroups, a group's
// rows through loadData two at a time; the requests are listed), fail (server: the first load under Sales fails),
// paged (pagination on)
const route = useRoute()
const flag = (name: string) => route.query[name] !== undefined

const ready = ref(false)
const groupBy = ref<ITableGroupLevel[]>(flag('url') ? [] : tableParseGroupBy(String(route.query.group ?? '')))
const collapsedGroups = ref<string[]>([])

const DEPARTMENTS = ['Sales', 'IT', 'Support', null]

const source = (Array.from({ length: 24 }, (_, idx) => ({
  id: idx + 1,
  name: `Person ${idx + 1}`,
  department: DEPARTMENTS[idx % 4],
  started: `${2022 + (idx % 3)}-${String((idx % 12) + 1).padStart(2, '0')}-15T10:00:00Z`,
  salary: 1000 * (idx + 1),
  active: idx % 3 !== 0,
})))

// `url`: the rows come through `loadData`, the table starts empty on both server and client
const rows = ref(flag('url') || flag('server') ? [] : structuredClone(source))

const columns = [
  new TableColumn({ field: 'name', label: 'Name', dataType: 'string', width: '150px' }),
  new TableColumn({ field: 'department', label: 'Department', dataType: 'string', width: '130px' }),
  new TableColumn({ field: 'started', label: 'Started', dataType: 'datetime', width: '170px' }),
  new TableColumn({ field: 'salary', label: 'Salary', dataType: 'number', width: '120px', aggregate: 'SUM' }),
  new TableColumn({ field: 'active', label: 'Active', dataType: 'boolean', width: '90px' }),
]

// `url`: the rows come through `loadData`; the last request's order is shown
const fetchOrder = ref('')
const layouts: ITableLayout[] = [
  { id: 1, name: 'By department', schema: 'group=(department.asc)' },
  { id: 2, name: 'Plain', schema: 'order=(name.asc)' },
]
const { handleLocalFetch } = useTableDataClient()
const loadData = {
  payloadKey: 'data',
  fnc: async (payload: ITableFetchPayload, { initial }: { initial: boolean }) => {
    fetchOrder.value = (payload.tableData.orderBy ?? []).map(item => `${item.field}.${item.direction}`).join(',')
    const res = await handleLocalFetch(source, payload)

    return initial ? { ...res, columns: [], layouts: structuredClone(layouts) } : res
  },
}

// `server`: what the Table asked, in order
const requests = ref<string[]>([])
const pathText = (path: { key: unknown }[]) => path.map(item => String(item.key)).join('/') || '-'
let failed = false

/** The source rows the payload's search and filters find (the group's filters are among the column filters) */
async function findRows(payload: ITableFetchPayload) {
  const search = String(payload.tableData.search ?? '').toLowerCase()
  const searched = search ? source.filter(row => row.name.toLowerCase().includes(search)) : source
  const { data } = await handleLocalFetch(searched, {
    tableData: { ...payload.tableData, pagination: { skip: 0, take: source.length } },
  })

  return data as typeof source
}

function failOnce(path: ITableGroupPathItem[]) {
  if (flag('fail') && !failed && path[0]?.key === 'Sales') {
    failed = true
    throw new Error('Sales failed')
  }
}

const serverLoadData = {
  payloadKey: 'data',
  fnc: async (payload: ITableFetchPayload & { group?: { path: ITableGroupPathItem[] } }) => {
    const path = payload.group?.path

    if (path) {
      const { skip, take } = payload.tableData.pagination
      requests.value.push(`rows ${pathText(path)} ${skip}+${take}`)
      failOnce(path)
      const found = await findRows(payload)

      return { data: found.slice(skip, skip + take), count: found.length }
    }

    const { skip, take } = payload.tableData.pagination
    requests.value.push(skip ? `rows ${skip}+${take}` : 'rows')
    const found = await findRows(payload)

    return { data: found.slice(skip, skip + take), count: found.length }
  },
}

async function loadGroups(payload: ITableFetchPayload, { path }: { path: ITableGroupPathItem[] }): Promise<ITableGroupResult[]> {
  requests.value.push(`groups ${pathText(path)}`)
  failOnce(path)

  const levels = groupBy.value.slice(0, path.length + 1)
  const result = tableGroupLines(await findRows(payload), levels, { columns, timeZone: 'UTC', emptyLabel: '' })

  return result.groups
    .filter(group => group.level === path.length + 1)
    .map(group => ({
      path: group.path.map(item => item.key),
      count: group.count,
      aggregates: [{ field: 'salary', value: group.rows.reduce((sum, row) => sum + row.salary, 0) }],
    }))
}

const groupConfig = flag('server')
  ? { mode: 'server' as const, loadGroups, groupPageSize: 2 }
  : {
      defaultExpanded: flag('collapsed') ? false : flag('level1') ? 1 : true,
      showAggregateLabel: flag('labels'),
    }

function setGroupBy(value: string) {
  groupBy.value = tableParseGroupBy(value)
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-table-grouping"
    :data-ready="ready"
    class="flex flex-col gap-3 p-4"
  >
    <p>Tabulka: seskupování řádků.</p>

    <output data-testid="group-by">{{ tableSerializeGroupBy(groupBy) }}</output>
    <output data-testid="fetch-order">{{ fetchOrder }}</output>
    <output data-testid="collapsed-groups">{{ JSON.stringify(collapsedGroups) }}</output>
    <output data-testid="requests">{{ JSON.stringify(requests) }}</output>

    <div class="flex gap-2">
      <button
        type="button"
        @click="setGroupBy('(department.asc)')"
      >
        By department
      </button>
      <button
        type="button"
        @click="setGroupBy('(started:year.desc,started:month.asc)')"
      >
        By year and month
      </button>
      <button
        type="button"
        @click="setGroupBy('(department.asc@count)')"
      >
        By department size
      </button>
      <button
        type="button"
        @click="setGroupBy('')"
      >
        No groups
      </button>
    </div>

    <Table
      v-model:rows="rows"
      v-model:group-by="groupBy"
      v-model:collapsed-groups="collapsedGroups"
      :load-data="flag('server') ? serverLoadData : flag('url') ? loadData : undefined"
      :features="flag('server') ? ['search', 'grouping'] : flag('url') ? ['layouts', 'grouping'] : ['grouping']"
      :columns
      :group-config
      :editable="flag('editable') || undefined"
      :selection-config="flag('select') ? { enabled: true, multi: true } : undefined"
      :storage-key="flag('stored') ? 'release-table-grouping' : null"
      :breakpoint="flag('cards') ? 10000 : 1"
      :split-rows="flag('cards') ? [{ breakpoint: 0, count: 2 }] : []"
      :auto-fit="{ onInit: false }"
      :pagination-config="{ enabled: flag('paged') }"
      :modifiers="{ useUrl: flag('url'), autoSaveSchema: flag('stored') }"
      :ui="{ base: 'w-[760px] h-[560px]' }"
    >
      <template
        v-if="flag('detail')"
        #row-detail="{ row }"
      >
        <p data-testid="detail-content">
          Detail of {{ row.name }}
        </p>
      </template>
    </Table>
  </section>
</template>
