<script setup lang="ts">
import { ComparatorEnum } from '$comparatorEnum'

type DirectoryRow = {
  id: number
  name: string
  department: string
  city: string
  role: string
  salary: number
  started: string
  active: boolean
}

const FIRST_NAMES = ['Amina', 'Jonas', 'Priya', 'Mateo', 'Clara', 'Henrik', 'Sofia', 'Kenji', 'Elena', 'David', 'Maja', 'Lucas']
const LAST_NAMES = ['Lindqvist', 'Novak', 'Sharma', 'Silva', 'Weber', 'Solberg', 'Rossi', 'Takahashi']
const DEPARTMENTS = ['Engineering', 'Product', 'Design', 'Operations', 'Finance']
const CITIES = ['Prague', 'Berlin', 'Lisbon', 'Stockholm', 'Tokyo', 'Zurich']
const ROLES: Record<string, string[]> = {
  Engineering: ['Staff Engineer', 'Frontend Lead', 'Systems Architect', 'Backend Engineer'],
  Product: ['Product Manager', 'Analytics Lead', 'Technical PM', 'Growth PM'],
  Design: ['Design Systems Lead', 'Product Designer', 'UX Researcher', 'Brand Designer'],
  Operations: ['Platform Ops', 'Release Manager', 'QA Lead', 'Site Reliability'],
  Finance: ['Controller', 'FP&A Lead', 'Payroll Specialist', 'Revenue Ops'],
}

const directoryRows: DirectoryRow[] = Array.from({ length: 48 }, (_, index) => {
  const department = DEPARTMENTS[index % DEPARTMENTS.length]!
  const roleList = ROLES[department]!
  const month = String((index % 12) + 1).padStart(2, '0')
  const day = String(((index * 3) % 26) + 2).padStart(2, '0')
  const year = 2021 + (index % 5)

  return {
    id: index + 1,
    name: `${FIRST_NAMES[index % FIRST_NAMES.length]} ${LAST_NAMES[Math.floor(index / 6) % LAST_NAMES.length]}`,
    department,
    city: CITIES[(index * 5) % CITIES.length]!,
    role: roleList[index % roleList.length]!,
    salary: 94000 + ((index * 7350) % 72000),
    started: `${year}-${month}-${day}`,
    active: index % 4 !== 0,
  }
})

const columns: TableColumn<DirectoryRow>[] = [
  new TableColumn<DirectoryRow>({
    field: 'name',
    label: 'Name',
    dataType: 'string',
    width: '185px',
    searchable: true,
    alwaysVisible: true,
  }),
  new TableColumn<DirectoryRow>({
    field: 'department',
    label: 'Department',
    dataType: 'string',
    width: '145px',
    searchable: true,
    comparator: ComparatorEnum.IN,
    getDistinctData: () => DEPARTMENTS.map(dep => ({ id: dep, label: dep })),
  }),
  new TableColumn<DirectoryRow>({
    field: 'city',
    label: 'City',
    dataType: 'string',
    width: '125px',
    searchable: true,
    comparator: ComparatorEnum.IN,
    getDistinctData: () => CITIES.map(city => ({ id: city, label: city })),
  }),
  new TableColumn<DirectoryRow>({
    field: 'role',
    label: 'Role',
    dataType: 'string',
    width: '175px',
    searchable: true,
  }),
  new TableColumn<DirectoryRow>({
    field: 'salary',
    label: 'Salary',
    dataType: 'currency',
    width: '130px',
  }),
  new TableColumn<DirectoryRow>({
    field: 'started',
    label: 'Started',
    dataType: 'date',
    width: '125px',
  }),
  new TableColumn<DirectoryRow>({
    field: 'active',
    label: 'Active',
    dataType: 'boolean',
    width: '95px',
  }),
]

const features: TableFeature[] = [
  'search',
  'queryBuilder',
  'queryBuilderDialog',
  'filterChips',
  'sorting',
]

const search = ref('')
const queryBuilder = ref<IQueryBuilderRow[]>([
  {
    id: 'filter-root',
    path: '0',
    isGroup: true,
    condition: 'AND',
    children: [
      {
        id: 'filter-active',
        path: '0.children.0',
        field: 'active',
        filterField: 'active',
        comparator: ComparatorEnum.IS,
        value: true,
        dataType: 'boolean',
      },
      {
        id: 'filter-salary',
        path: '0.children.1',
        field: 'salary',
        filterField: 'salary',
        comparator: ComparatorEnum.GREATER_THAN_OR_EQUAL,
        value: 115000,
        dataType: 'currency',
      },
    ],
  },
])

const matchedCount = ref(directoryRows.length)
const activePreset = ref<'high-active' | 'eng-design' | 'recent-non-ops' | 'all'>('high-active')

const { handleLocalFetch } = useTableDataClient()
const { handleFilter } = useFiltering()

function isQueryGroup(row: IQueryBuilderRow): row is IQueryBuilderGroup {
  return 'isGroup' in row && row.isGroup === true
}

function isConditionComplete(item: IQueryBuilderItem) {
  if (!item.field || !item.comparator) {
    return false
  }

  if (
    item.comparator === ComparatorEnum.IS_EMPTY
    || item.comparator === ComparatorEnum.NOT_IS_EMPTY
  ) {
    return true
  }

  if (Array.isArray(item.value)) {
    return item.value.length > 0
  }

  return !isNil(item.value) && item.value !== ''
}

function matchesQueryRow(row: DirectoryRow, node: IQueryBuilderRow): boolean {
  if (isQueryGroup(node)) {
    const validChildren = node.children.filter(child =>
      isQueryGroup(child) ? child.children.length > 0 : isConditionComplete(child),
    )

    if (!validChildren.length) {
      return true
    }

    const isOr = node.condition === 'OR' || node.condition === 'NOT_OR'
    const isNegated = node.condition === 'NOT_AND' || node.condition === 'NOT_OR'
    const matched = isOr
      ? validChildren.some(child => matchesQueryRow(row, child))
      : validChildren.every(child => matchesQueryRow(row, child))

    return isNegated ? !matched : matched
  }

  if (!isConditionComplete(node)) {
    return true
  }

  const fieldName = String(node.filterField || node.field)
  const rowValue = get(row, fieldName)

  return handleFilter(node.comparator, rowValue, node.value, node.dataType)
}

function matchesQueryBuilder(row: DirectoryRow, nodes: IQueryBuilderRow[]) {
  if (!nodes.length) {
    return true
  }

  return nodes.every(node => matchesQueryRow(row, node))
}

async function loadFilteredData(payload: ITableFetchPayload) {
  const query = payload.tableData.search?.trim().toLowerCase()
  const qbNodes = payload.tableData.queryBuilder ?? []

  const narrowed = directoryRows.filter(row => {
    const matchesSearch = !query || [row.name, row.department, row.city, row.role]
      .some(value => value.toLowerCase().includes(query))

    return matchesSearch && matchesQueryBuilder(row, qbNodes)
  })

  const result = await handleLocalFetch(narrowed, payload)
  matchedCount.value = result.count ?? result.data.length

  return result
}

function applyQuickFilter(preset: 'high-active' | 'eng-design' | 'recent-non-ops' | 'all') {
  activePreset.value = preset
  search.value = ''

  if (preset === 'all') {
    queryBuilder.value = [
      {
        id: 'filter-root-all',
        path: '0',
        isGroup: true,
        condition: 'AND',
        children: [],
      },
    ]

    return
  }

  if (preset === 'high-active') {
    queryBuilder.value = [
      {
        id: 'filter-root-high',
        path: '0',
        isGroup: true,
        condition: 'AND',
        children: [
          {
            id: 'filter-high-active',
            path: '0.children.0',
            field: 'active',
            filterField: 'active',
            comparator: ComparatorEnum.IS,
            value: true,
            dataType: 'boolean',
          },
          {
            id: 'filter-high-salary',
            path: '0.children.1',
            field: 'salary',
            filterField: 'salary',
            comparator: ComparatorEnum.GREATER_THAN_OR_EQUAL,
            value: 115000,
            dataType: 'currency',
          },
        ],
      },
    ]

    return
  }

  if (preset === 'eng-design') {
    queryBuilder.value = [
      {
        id: 'filter-root-ed',
        path: '0',
        isGroup: true,
        condition: 'OR',
        children: [
          {
            id: 'filter-ed-eng',
            path: '0.children.0',
            field: 'department',
            filterField: 'department',
            comparator: ComparatorEnum.EQUAL,
            value: 'Engineering',
            dataType: 'string',
          },
          {
            id: 'filter-ed-des',
            path: '0.children.1',
            field: 'department',
            filterField: 'department',
            comparator: ComparatorEnum.EQUAL,
            value: 'Design',
            dataType: 'string',
          },
        ],
      },
    ]

    return
  }

  queryBuilder.value = [
    {
      id: 'filter-root-recent',
      path: '0',
      isGroup: true,
      condition: 'AND',
      children: [
        {
          id: 'filter-recent-date',
          path: '0.children.0',
          field: 'started',
          filterField: 'started',
          comparator: ComparatorEnum.GREATER_THAN_OR_EQUAL,
          value: '2024-01-01',
          dataType: 'date',
        },
        {
          id: 'filter-recent-not-ops',
          path: '0.children.1',
          field: 'department',
          filterField: 'department',
          comparator: ComparatorEnum.NOT_EQUAL,
          value: 'Operations',
          dataType: 'string',
        },
      ],
    },
  ]
}
</script>

<template>
  <div class="section-stack">
    <div class="section-toolbar">
      <div class="section-controls">
        <Btn
          size="xs"
          no-uppercase
          label="Active & Salary ≥ 115k"
          :outlined="activePreset !== 'high-active'"
          @click="applyQuickFilter('high-active')"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Engineering OR Design"
          :outlined="activePreset !== 'eng-design'"
          @click="applyQuickFilter('eng-design')"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Joined ≥ 2024 & Not Ops"
          :outlined="activePreset !== 'recent-non-ops'"
          @click="applyQuickFilter('recent-non-ops')"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Clear presets"
          :outlined="activePreset !== 'all'"
          @click="applyQuickFilter('all')"
        />
      </div>

      <span class="section-meta">
        Showing {{ matchedCount }} of {{ directoryRows.length }} rows
      </span>
    </div>

    <div class="table-frame">
      <Table
        v-model:search="search"
        v-model:query-builder="queryBuilder"
        :columns
        :features
        :load-data="{ fnc: loadFilteredData, immediate: true }"
        :modifiers="{ useUrl: false }"
        :query-builder-props="{ allowNegation: true }"
        :pagination-config="{ enabled: true, pageSize: 12, options: [12, 24, 48] }"
        no-state
        :storage-key="null"
        bordered
      />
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
  gap: 0.5rem;
}

.section-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.section-meta {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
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
</style>
