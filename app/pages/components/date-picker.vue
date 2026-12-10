<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type DatePickerState = {
  multi: boolean
  noControls: boolean
  shortcuts: boolean
  utc: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'date-picker')!

useHead({ title: meta.name })

const sampleEvents: DayEvent[] = [
  { date: '2026-06-12', color: 'text-primary' },
  { date: '2026-06-15', color: 'text-emerald-500' },
  { date: '2026-06-15', color: 'text-amber-500' },
  { date: '2026-06-24', color: 'text-rose-500' },
]

const shortcutDates = [
  { label: 'Jun 1', value: '2026-06-01' },
  { label: 'Jun 15', value: '2026-06-15' },
  { label: 'Jun 30', value: '2026-06-30' },
]

const excludedWeekends = [DayEnum.SATURDAY, DayEnum.SUNDAY]
const weekdayPickerDate = ref<Datetime>('2026-06-15')

const defaults: DatePickerState = {
  multi: false,
  noControls: false,
  shortcuts: false,
  utc: false,
}

const presets: PlaygroundPreset<DatePickerState>[] = [
  {
    id: 'single',
    label: 'Single date',
    props: { multi: false, noControls: false, shortcuts: false, utc: false },
  },
  {
    id: 'multi',
    label: 'Multi-select',
    props: { multi: true, noControls: false, shortcuts: false, utc: false },
  },
  {
    id: 'shortcuts',
    label: 'With shortcuts',
    props: { multi: false, noControls: false, shortcuts: true, utc: false },
  },
  {
    id: 'no-controls',
    label: 'No controls',
    props: { multi: false, noControls: true, shortcuts: false, utc: false },
  },
  {
    id: 'utc',
    label: 'UTC',
    props: { multi: false, noControls: false, shortcuts: false, utc: true },
  },
]

const controls: PlaygroundControl<DatePickerState>[] = [
  { key: 'multi', type: 'boolean' },
  { key: 'noControls', type: 'boolean' },
  { key: 'shortcuts', type: 'boolean' },
  { key: 'utc', type: 'boolean' },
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
  tag: 'DatePicker',
  defaults,
  presets,
  controls,
})

const selectedDate = ref<Datetime | Datetime[]>(
  state.multi ? ['2026-06-10', '2026-06-15', '2026-06-22'] : '2026-06-15',
)

watch(() => state.multi, isMulti => {
  if (isMulti && !Array.isArray(selectedDate.value)) {
    selectedDate.value = selectedDate.value
      ? [selectedDate.value, '2026-06-18']
      : ['2026-06-10', '2026-06-15', '2026-06-22']
  } else if (!isMulti && Array.isArray(selectedDate.value)) {
    selectedDate.value = selectedDate.value[0] ?? '2026-06-15'
  }
})

function formatPickerReadout(val: Datetime | Datetime[]): string {
  if (Array.isArray(val)) {
    return `[${val.map(item => (isTemporalDate(item) ? item.toString() : String(item))).join(', ')}]`
  }

  if (val === undefined) {
    return 'undefined'
  }

  if (val === null) {
    return 'null'
  }

  if (isTemporalDate(val)) {
    return val.toString()
  }

  return String(val)
}

let hasInitialPeriod = false

function handleUpdate(val: Datetime | Datetime[]) {
  selectedDate.value = val
  logEvent('update:modelValue', formatPickerReadout(val))
}

function handlePeriodUpdate(payload: { period: Period, extendedPeriod: Period }) {
  if (!hasInitialPeriod) {
    hasInitialPeriod = true

    return
  }

  logEvent(
    'update:period',
    `${payload.period.periodStart.toString()}..${payload.period.periodEnd.toString()}`,
  )
}

function pickShortcut(date: string) {
  selectedDate.value = state.multi ? [date] : date
  logEvent('shortcut', date)
}

const sectionLinks = [
  { id: 'excluded-days', title: 'Excluded weekdays' },
  { id: 'events-and-shortcuts', title: 'Events, multi-select & shortcuts' },
]

// Section 2: Events + multi-date selection + custom #shortcuts slot
type ScheduleEntry = {
  date: string
  title: string
  category: string
  color: string
  dotClass: string
}

const SCHEDULE_ENTRIES: ScheduleEntry[] = [
  { date: '2026-06-08', title: 'Sprint 14 kickoff', category: 'Milestone', color: 'text-primary', dotClass: 'bg-primary' },
  { date: '2026-06-12', title: 'Design review', category: 'Review', color: 'text-amber-500', dotClass: 'bg-amber-500' },
  { date: '2026-06-15', title: 'Release candidate cut', category: 'Release', color: 'text-emerald-500', dotClass: 'bg-emerald-500' },
  { date: '2026-06-15', title: 'Security sign-off', category: 'Audit', color: 'text-rose-500', dotClass: 'bg-rose-500' },
  { date: '2026-06-19', title: 'GA deployment', category: 'Release', color: 'text-emerald-500', dotClass: 'bg-emerald-500' },
  { date: '2026-06-24', title: 'Quarterly audit', category: 'Audit', color: 'text-rose-500', dotClass: 'bg-rose-500' },
]

const scheduleEvents: DayEvent[] = SCHEDULE_ENTRIES.map(entry => ({
  date: entry.date,
  color: entry.color,
}))

const plannerDates = ref<Datetime[]>(['2026-06-15', '2026-06-19'])

const normalizedPlannerDates = computed(() =>
  plannerDates.value
    .map(item => (isTemporalDate(item) ? item.toString().slice(0, 10) : String(item ?? '').slice(0, 10)))
    .filter(Boolean)
    .sort(),
)

const matchedScheduleEntries = computed(() => {
  const selectedSet = new Set(normalizedPlannerDates.value)

  return SCHEDULE_ENTRIES.filter(entry => selectedSet.has(entry.date))
})

function applyPlannerPreset(dates: string[]) {
  plannerDates.value = [...dates]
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
    @update-prop="setProp($event.key as keyof DatePickerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="picker-stage">
      <div class="picker-card">
        <DatePicker
          data-testid="demo-date-picker"
          :model-value="selectedDate"
          :multi="state.multi"
          :no-controls="state.noControls"
          :shortcuts="state.shortcuts"
          :utc="state.utc"
          :events="sampleEvents"
          @update:model-value="handleUpdate"
          @update:period="handlePeriodUpdate"
        >
          <template
            v-if="state.shortcuts"
            #shortcuts
          >
            <div class="shortcuts-bar">
              <Btn
                v-for="item in shortcutDates"
                :key="item.value"
                :label="item.label"
                size="xs"
                outlined
                no-uppercase
                @click="pickShortcut(item.value)"
              />
            </div>
          </template>
        </DatePicker>
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ formatPickerReadout(selectedDate) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="excluded-days"
        title="Excluded weekdays"
        description="Hide Saturday and Sunday columns with excludedDays."
      >
        <div class="picker-card">
          <DatePicker
            v-model="weekdayPickerDate"
            :excluded-days="excludedWeekends"
            :events="sampleEvents"
          />
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="events-and-shortcuts"
        title="Events, multi-date selection & custom #shortcuts"
        description="Combine calendar event dots, multi-select mode, and custom #shortcuts presets to inspect scheduled items."
      >
        <div class="planner-layout">
          <div class="picker-card">
            <DatePicker
              v-model="plannerDates"
              multi
              shortcuts
              :events="scheduleEvents"
            >
              <template #shortcuts>
                <div class="shortcuts-bar">
                  <Btn
                    label="Release days"
                    size="xs"
                    outlined
                    no-uppercase
                    @click="applyPlannerPreset(['2026-06-15', '2026-06-19'])"
                  />
                  <Btn
                    label="All event days"
                    size="xs"
                    outlined
                    no-uppercase
                    @click="applyPlannerPreset(['2026-06-08', '2026-06-12', '2026-06-15', '2026-06-19', '2026-06-24'])"
                  />
                  <Btn
                    label="Clear"
                    size="xs"
                    outlined
                    no-uppercase
                    @click="applyPlannerPreset([])"
                  />
                </div>
              </template>
            </DatePicker>
          </div>

          <div class="planner-panel">
            <div class="planner-heading">
              Selected dates ({{ normalizedPlannerDates.length }})
            </div>
            <span class="model-readout">
              {{ normalizedPlannerDates.length ? normalizedPlannerDates.join(', ') : 'None selected' }}
            </span>

            <div class="planner-heading">
              Matching calendar events ({{ matchedScheduleEntries.length }})
            </div>
            <ul
              v-if="matchedScheduleEntries.length"
              class="event-list"
            >
              <li
                v-for="entry in matchedScheduleEntries"
                :key="`${entry.date}-${entry.title}`"
                class="event-row"
              >
                <span
                  class="event-dot"
                  :class="entry.dotClass"
                />
                <span class="event-date">{{ entry.date }}</span>
                <span class="event-title">{{ entry.title }}</span>
                <span class="event-tag">{{ entry.category }}</span>
              </li>
            </ul>
            <p
              v-else
              class="planner-empty"
            >
              Select any dotted day on the calendar to inspect its scheduled events.
            </p>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.picker-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.picker-card {
  width: fit-content;
  max-width: 100%;
  border: 1px solid var(--color-line-soft);
  border-radius: var(--radius-custom, 0.5rem);
  overflow: hidden;
}

.shortcuts-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  padding: 0.5rem 0.5rem 0;
}

.planner-layout {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 1.25rem;
}

.planner-panel {
  display: flex;
  min-width: 16rem;
  flex: 1;
  flex-direction: column;
  gap: 0.625rem;
}

.planner-heading {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.event-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.event-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.5rem 0.75rem;
  font-size: 0.8125rem;
}

.event-dot {
  width: 0.5rem;
  height: 0.5rem;
  flex-shrink: 0;
  border-radius: 999px;
}

.event-date {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.event-title {
  flex: 1;
  font-weight: 500;
  color: var(--color-ink);
}

.event-tag {
  border-radius: 0.25rem;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.375rem;
  font-size: 0.6875rem;
  color: var(--color-muted);
}

.planner-empty {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
