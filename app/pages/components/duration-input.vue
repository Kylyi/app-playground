<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type DurationInputState = {
  label: string
  initialDurationUnit: DurationUnit
  allowedUnitPreset: 'standard' | 'short' | 'extended'
  fractionDigits: number
  min?: number
  max?: number
  step: number | 'auto'
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  clearable: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'duration-input')!

useHead({ title: meta.name })

const { formatDurationHuman } = useDuration()
const durationMs = ref<number | undefined>(5400000)

const ALLOWED_UNITS_MAP: Record<DurationInputState['allowedUnitPreset'], DurationUnit[]> = {
  standard: ['minute', 'hour', 'day'],
  short: ['millisecond', 'second', 'minute'],
  extended: ['hour', 'day', 'week', 'month'],
}

const defaults: DurationInputState = {
  label: 'Session timeout',
  initialDurationUnit: 'hour',
  allowedUnitPreset: 'standard',
  fractionDigits: 2,
  min: 0,
  max: undefined,
  step: 'auto',
  size: 'md',
  layout: 'regular',
  clearable: true,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<DurationInputState>[] = [
  {
    id: 'hours',
    label: 'Hours (default)',
    props: {
      label: 'Session timeout',
      initialDurationUnit: 'hour',
      allowedUnitPreset: 'standard',
      fractionDigits: 2,
      step: 'auto',
      clearable: true,
    },
  },
  {
    id: 'minutes',
    label: 'Minutes (step 15)',
    props: {
      label: 'Meeting length',
      initialDurationUnit: 'minute',
      allowedUnitPreset: 'standard',
      fractionDigits: 0,
      min: 0,
      max: 480,
      step: 15,
      clearable: true,
    },
  },
  {
    id: 'sub-second',
    label: 'Sub-second',
    props: {
      label: 'Debounce delay',
      initialDurationUnit: 'millisecond',
      allowedUnitPreset: 'short',
      fractionDigits: 0,
      min: 0,
      step: 50,
      clearable: true,
    },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: {
      label: 'Locked SLA',
      initialDurationUnit: 'day',
      allowedUnitPreset: 'extended',
      disabled: true,
      clearable: false,
    },
  },
]

const controls: PlaygroundControl<DurationInputState>[] = [
  { key: 'label', type: 'text' },
  {
    key: 'initialDurationUnit',
    type: 'select',
    options: [
      { label: 'millisecond', value: 'millisecond' },
      { label: 'second', value: 'second' },
      { label: 'minute', value: 'minute' },
      { label: 'hour', value: 'hour' },
      { label: 'day', value: 'day' },
      { label: 'week', value: 'week' },
    ],
  },
  {
    key: 'allowedUnitPreset',
    type: 'select',
    label: 'allowedUnits',
    options: [
      { label: 'standard (min/hr/day)', value: 'standard' },
      { label: 'short (ms/sec/min)', value: 'short' },
      { label: 'extended (hr/day/wk/mo)', value: 'extended' },
    ],
  },
  { key: 'fractionDigits', type: 'number', min: 0, max: 4 },
  { key: 'min', type: 'number' },
  { key: 'max', type: 'number' },
  {
    key: 'step',
    type: 'select',
    options: [
      { label: 'auto', value: 'auto' },
      { label: '0.5', value: 0.5 },
      { label: '1', value: 1 },
      { label: '15', value: 15 },
      { label: '50', value: 50 },
    ],
  },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'xs', value: 'xs' },
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
  {
    key: 'layout',
    type: 'select',
    options: [
      { label: 'regular', value: 'regular' },
      { label: 'inline', value: 'inline' },
      { label: 'label-inside', value: 'label-inside' },
    ],
  },
  { key: 'clearable', type: 'boolean' },
  { key: 'readonly', type: 'boolean' },
  { key: 'disabled', type: 'boolean' },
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
  tag: 'DurationInput',
  defaults,
  presets,
  controls,
})

const allowedUnits = computed(() => ALLOWED_UNITS_MAP[state.allowedUnitPreset])

function handleUpdate(val: number | null | undefined) {
  durationMs.value = val ?? undefined
  logEvent('update:modelValue', durationMs.value)
}

// Section: Multi-task workday duration budget
type BudgetTask = {
  id: string
  label: string
  unit: DurationUnit
  ms: number | undefined
}

const WORKDAY_BUDGET_MS = 8 * 60 * 60 * 1000 // 8 hours
const INITIAL_TASKS: BudgetTask[] = [
  { id: 'design', label: 'Architecture review', unit: 'minute', ms: 45 * 60 * 1000 },
  { id: 'build', label: 'Implementation', unit: 'hour', ms: 4.5 * 60 * 60 * 1000 },
  { id: 'qa', label: 'QA & verification', unit: 'hour', ms: 1.5 * 60 * 60 * 1000 },
]

const budgetTasks = ref<BudgetTask[]>(INITIAL_TASKS.map(task => ({ ...task })))

const totalTaskMs = computed(() =>
  budgetTasks.value.reduce((sum, task) => sum + (task.ms ?? 0), 0),
)

const budgetUsagePct = computed(() =>
  Math.min(100, Math.round((totalTaskMs.value / WORKDAY_BUDGET_MS) * 100)),
)

const isOverBudget = computed(() => totalTaskMs.value > WORKDAY_BUDGET_MS)

function resetTasks() {
  budgetTasks.value = INITIAL_TASKS.map(task => ({ ...task }))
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
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof DurationInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <DurationInput
        :key="state.initialDurationUnit"
        data-testid="demo-duration-input"
        :model-value="durationMs"
        :label="state.label"
        :initial-duration-unit="state.initialDurationUnit"
        :allowed-units="allowedUnits"
        :fraction-digits="state.fractionDigits"
        :min="state.min"
        :max="state.max"
        :step="state.step"
        :size="state.size"
        :layout="state.layout"
        :clearable="state.clearable"
        :disabled="state.disabled"
        :readonly="state.readonly"
        @update:model-value="handleUpdate"
      />

      <div class="readout-stack">
        <span
          class="model-readout"
          data-testid="model-value"
        >
          v-model (ms): {{ JSON.stringify(durationMs) }}
        </span>
        <span
          class="model-readout"
          data-testid="duration-human"
        >
          readable: {{ durationMs ? formatDurationHuman(durationMs) : '—' }}
        </span>
      </div>
    </div>

    <template #sections>
      <PlaygroundSection
        id="workday-budget"
        title="Multi-task workday duration budget"
        description="Mix minutes and hours across multiple DurationInput fields and sum their normalized millisecond values against an 8-hour cap."
      >
        <div class="budget-wrap">
          <div class="budget-grid">
            <DurationInput
              v-for="task in budgetTasks"
              :key="task.id"
              v-model="task.ms"
              :label="task.label"
              :initial-duration-unit="task.unit"
              :allowed-units="['minute', 'hour']"
              :min="0"
              :autofocus="false"
              clearable
            />
          </div>

          <div class="budget-bar-track">
            <div
              class="budget-bar-fill"
              :class="{ 'is-over': isOverBudget }"
              :style="{ width: `${budgetUsagePct}%` }"
            />
          </div>

          <div class="budget-footer">
            <span
              class="model-readout"
              :class="{ 'is-over-text': isOverBudget }"
            >
              total: {{ totalTaskMs ? formatDurationHuman(totalTaskMs) : '0m' }} ({{ totalTaskMs.toLocaleString() }} ms) / 8h budget
              <template v-if="isOverBudget"> · Over budget!</template>
            </span>

            <Btn
              label="Reset tasks"
              size="xs"
              outlined
              no-uppercase
              @click="resetTasks"
            />
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.input-stage {
  display: flex;
  width: 100%;
  max-width: 24rem;
  flex-direction: column;
  gap: 0.75rem;
}

.budget-wrap {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.875rem;
}

.budget-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 0.75rem;
}

.budget-bar-track {
  height: 0.4375rem;
  width: 100%;
  overflow: hidden;
  border-radius: 999px;
  background-color: var(--color-surface-muted);
}

.budget-bar-fill {
  height: 100%;
  border-radius: 999px;
  background-color: var(--color-primary);
  transition:
    width 0.15s ease,
    background-color 0.15s ease;

  &.is-over {
    background-color: var(--color-negative, #ef4444);
  }
}

.budget-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.readout-stack {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);

  &.is-over-text {
    color: var(--color-negative, #ef4444);
  }
}
</style>
