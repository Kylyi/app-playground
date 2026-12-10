<script setup lang="ts">
import type {
  ITableAggregateSummary,
  ITableGroupConfig,
  ITableGroupLevel,
} from '#layers/ui/app/components/Table/types/table-group.type'

type StaffRow = {
  id: number
  name: string
  department: string
  city: string
  salary: number
  started: string
  active: boolean
}

const FIRST_NAMES = ['Amina', 'Jonas', 'Priya', 'Mateo', 'Clara', 'Henrik', 'Sofia', 'Kenji', 'Elena', 'David']
const LAST_NAMES = ['Lindqvist', 'Novak', 'Sharma', 'Silva', 'Weber', 'Solberg', 'Rossi', 'Takahashi']
const DEPARTMENTS = ['Engineering', 'Product', 'Design', 'Operations']
const CITIES = ['Prague', 'Berlin', 'Lisbon', 'Stockholm']

const staffRows: StaffRow[] = Array.from({ length: 44 }, (_, index) => {
  const year = 2022 + (index % 4)
  const month = String((index % 12) + 1).padStart(2, '0')
  const day = String(((index * 5) % 25) + 2).padStart(2, '0')

  return {
    id: index + 1,
    name: `${FIRST_NAMES[index % FIRST_NAMES.length]} ${LAST_NAMES[Math.floor(index / 5) % LAST_NAMES.length]}`,
    department: DEPARTMENTS[index % DEPARTMENTS.length]!,
    city: CITIES[(index * 3) % CITIES.length]!,
    salary: 92000 + ((index * 6950) % 68000),
    started: `${year}-${month}-${day}`,
    active: index % 5 !== 0,
  }
})

type GroupPresetId = 'dept-city' | 'started-ym' | 'salary-band' | 'dept-by-salary' | 'salary-tier'

const GROUP_PRESETS: Record<GroupPresetId, { label: string, levels: ITableGroupLevel[] }> = {
  'dept-city': {
    label: 'Department › City',
    levels: [
      { field: 'department', by: 'value', direction: 'asc' },
      { field: 'city', by: 'value', direction: 'asc' },
    ],
  },
  'started-ym': {
    label: 'Started: Year › Month',
    levels: [
      { field: 'started', by: 'year', direction: 'desc' },
      { field: 'started', by: 'month', direction: 'desc' },
    ],
  },
  'salary-band': {
    label: 'Salary bands (25k)',
    levels: [{ field: 'salary', by: 'band:25000', direction: 'asc' }],
  },
  'dept-by-salary': {
    label: 'Dept ordered by Salary',
    levels: [{ field: 'department', orderBy: { field: 'salary' }, direction: 'desc' }],
  },
  'salary-tier': {
    label: 'Custom salary tier',
    levels: [{ field: 'salary', by: 'tier', direction: 'asc' }],
  },
}

const activePreset = ref<GroupPresetId>('dept-city')
const salarySummary = ref<ITableAggregateSummary>('SUM')
const stickyGroups = ref(true)
const showAggregateLabel = ref(true)
const showCount = ref(true)
const accentGroupRows = ref(false)

const groupBy = ref<ITableGroupLevel[]>([...GROUP_PRESETS['dept-city'].levels])
const collapsedGroups = ref<string[]>([])

const salarySummaryOptions: Array<{ id: ITableAggregateSummary, label: string }> = [
  { id: 'SUM', label: 'Sum' },
  { id: 'AVERAGE', label: 'Average' },
  { id: 'MEDIAN', label: 'Median' },
  { id: 'MIN', label: 'Min' },
  { id: 'MAX', label: 'Max' },
]

const columns = computed<TableColumn<StaffRow>[]>(() => [
  new TableColumn<StaffRow>({
    field: 'name',
    label: 'Name',
    dataType: 'string',
    width: '185px',
    alwaysVisible: true,
  }),
  new TableColumn<StaffRow>({
    field: 'department',
    label: 'Department',
    dataType: 'string',
    width: '145px',
  }),
  new TableColumn<StaffRow>({
    field: 'city',
    label: 'City',
    dataType: 'string',
    width: '125px',
  }),
  new TableColumn<StaffRow>({
    field: 'salary',
    label: 'Salary',
    dataType: 'currency',
    width: '145px',
    aggregate: salarySummary.value,
    groupings: defaults => [
      {
        id: 'tier',
        label: 'Compensation tier',
        key: value => {
          const amount = Number(value)

          if (amount >= 140000) {
            return 'tier-1'
          }

          if (amount >= 115000) {
            return 'tier-2'
          }

          return 'tier-3'
        },
        keyLabel: key => {
          if (key === 'tier-1') {
            return 'Principal ($140k+)'
          }

          if (key === 'tier-2') {
            return 'Senior ($115k–$139k)'
          }

          return 'Core (Under $115k)'
        },
      },
      ...defaults,
    ],
  }),
  new TableColumn<StaffRow>({
    field: 'started',
    label: 'Started',
    dataType: 'date',
    width: '130px',
    aggregate: {
      summary: 'MAX',
      label: 'latest',
    },
  }),
  new TableColumn<StaffRow>({
    field: 'active',
    label: 'Active',
    dataType: 'boolean',
    width: '120px',
    aggregate: {
      summary: rows => rows.filter(row => row.active).length,
      label: 'active',
      format: value => `${String(value)} active`,
    },
  }),
])

const groupConfig = computed<ITableGroupConfig>(() => ({
  sticky: stickyGroups.value,
  showAggregateLabel: showAggregateLabel.value,
  showCount: showCount.value,
  maxLevels: 3,
}))

const tableUi = computed(() => {
  if (!accentGroupRows.value) {
    return undefined
  }

  return {
    groupRow: 'bg-primary/6 border-b border-primary/20',
    groupName: 'font-semibold text-primary-ink',
  }
})

const totals = computed<ITableTotal[]>(() => [
  {
    field: 'salary',
    label: 'Total',
    dataType: 'currency',
    value: staffRows.reduce((sum, row) => sum + row.salary, 0),
  },
  {
    field: 'active',
    label: 'Active',
    dataType: 'number',
    value: staffRows.filter(row => row.active).length,
  },
])

const features: TableFeature[] = ['grouping', 'sorting']

function applyPreset(presetId: GroupPresetId) {
  activePreset.value = presetId
  collapsedGroups.value = []
  groupBy.value = GROUP_PRESETS[presetId].levels.map(level => ({ ...level }))
}

function getDepartmentColor(department: string) {
  if (department === 'Engineering') {
    return 'primary'
  }

  if (department === 'Product') {
    return 'info'
  }

  if (department === 'Design') {
    return 'warning'
  }

  return 'positive'
}
</script>

<template>
  <div class="section-stack">
    <div class="section-toolbar">
      <div class="section-controls">
        <Btn
          v-for="(preset, key) in GROUP_PRESETS"
          :key="key"
          size="xs"
          no-uppercase
          :label="preset.label"
          :outlined="activePreset !== key"
          @click="applyPreset(key)"
        />
      </div>

      <div class="section-controls">
        <div class="summary-picker">
          <Selector
            v-model="salarySummary"
            label="Salary aggregate"
            :options="salarySummaryOptions"
            option-key="id"
            option-label="label"
            emit-key
            no-search
            size="xs"
          />
        </div>
      </div>
    </div>

    <div class="section-toggles">
      <Toggle
        v-model="stickyGroups"
        label="Sticky group rows"
        size="sm"
      />
      <Toggle
        v-model="showAggregateLabel"
        label="Show aggregate labels"
        size="sm"
      />
      <Toggle
        v-model="showCount"
        label="Show row count"
        size="sm"
      />
      <Toggle
        v-model="accentGroupRows"
        label="Accent group row UI"
        size="sm"
      />
    </div>

    <div class="table-frame">
      <Table
        v-model:group-by="groupBy"
        v-model:collapsed-groups="collapsedGroups"
        :rows="staffRows"
        :columns
        :features
        :group-config
        :totals
        :ui="tableUi"
        :modifiers="{ useUrl: false }"
        no-state
        :storage-key="null"
        bordered
      >
        <template #department="{ value }">
          <Badge
            :label="String(value)"
            :color="getDepartmentColor(String(value))"
            size="xs"
          />
        </template>
      </Table>
    </div>

    <div class="section-readout">
      <span>levels: {{ groupBy.map(level => `${level.field}:${level.by ?? 'value'}`).join(' › ') || 'none' }}</span>
      <span>collapsed: {{ collapsedGroups.length }}</span>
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
  gap: 0.375rem;
}

.section-toggles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}

.summary-picker {
  width: 11rem;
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

.section-readout {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
