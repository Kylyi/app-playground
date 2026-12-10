<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type DateInputState = {
  label: string
  hint: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  format?: string
  autoClose: boolean
  noPickerIcon: boolean
  utc: boolean
  clearable: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'date-input')!

useHead({ title: meta.name })

const dateValue = ref<Datetime>('2026-06-15')
const weekdayOnlyDate = ref<Datetime>('2026-06-15')
const windowDate = ref<Datetime>('2026-06-15')

const allowedWindow: Array<NonNullable<Datetime>> = [
  '2026-06-10',
  '2026-06-11',
  '2026-06-12',
  '2026-06-15',
  '2026-06-16',
  '2026-06-17',
  '2026-06-18',
  '2026-06-19',
]

function isWeekend(date: Temporal.PlainDate): boolean {
  return date.dayOfWeek >= 6
}

function formatDateReadout(val: Datetime): string {
  if (val === undefined) {
    return 'undefined'
  }

  if (val === null) {
    return 'null'
  }

  if (isTemporalDate(val)) {
    return val.toString()
  }

  if (val instanceof Date) {
    return val.toISOString()
  }

  return JSON.stringify(val)
}

const defaults: DateInputState = {
  label: 'Start date',
  hint: '',
  size: 'md',
  layout: 'regular',
  format: undefined,
  autoClose: true,
  noPickerIcon: false,
  utc: false,
  clearable: true,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<DateInputState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      label: 'Start date',
      format: undefined,
      autoClose: true,
      noPickerIcon: false,
      utc: false,
      clearable: true,
      disabled: false,
    },
  },
  {
    id: 'iso-string',
    label: 'ISO string format',
    props: {
      label: 'Formatted (YYYY-MM-DD)',
      format: 'YYYY-MM-DD',
      autoClose: true,
      clearable: true,
    },
  },
  {
    id: 'utc',
    label: 'UTC & stay open',
    props: {
      label: 'UTC date',
      utc: true,
      autoClose: false,
      clearable: true,
    },
  },
  {
    id: 'no-icon',
    label: 'No picker icon',
    props: {
      label: 'Manual entry',
      noPickerIcon: true,
      layout: 'label-inside',
      clearable: true,
    },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: {
      label: 'Locked date',
      disabled: true,
      clearable: false,
    },
  },
]

const controls: PlaygroundControl<DateInputState>[] = [
  { key: 'label', type: 'text' },
  { key: 'hint', type: 'text' },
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
  {
    key: 'format',
    type: 'select',
    options: [
      { label: 'Temporal.PlainDate (default)', value: undefined },
      { label: 'YYYY-MM-DD', value: 'YYYY-MM-DD' },
      { label: 'DD.MM.YYYY', value: 'DD.MM.YYYY' },
    ],
  },
  { key: 'autoClose', type: 'boolean' },
  { key: 'noPickerIcon', type: 'boolean' },
  { key: 'utc', type: 'boolean' },
  { key: 'clearable', type: 'boolean' },
  { key: 'disabled', type: 'boolean' },
  { key: 'readonly', type: 'boolean' },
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
  tag: 'DateInput',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: Datetime) {
  dateValue.value = val
  logEvent('update:modelValue', formatDateReadout(val))
}

const sectionLinks = [
  { id: 'constraints', title: 'Day constraints' },
  { id: 'utc-vs-local', title: 'Local vs UTC' },
]

// Section 2: Local vs UTC side-by-side comparison with deterministic quick-picks
const localCompareDate = ref<Datetime>('2026-06-15')
const utcCompareDate = ref<Datetime>('2026-06-15')

const quickDatePresets = [
  { label: 'Jun 15, 2026', value: '2026-06-15' },
  { label: 'Q3 Start (Jul 1)', value: '2026-07-01' },
  { label: 'Year End (Dec 31)', value: '2026-12-31' },
]

function applyCompareDate(isoDate: string) {
  localCompareDate.value = isoDate
  utcCompareDate.value = isoDate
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
    @update-prop="setProp($event.key as keyof DateInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <DateInput
        data-testid="demo-date-input"
        :model-value="dateValue"
        :label="state.label"
        :hint="state.hint || undefined"
        :size="state.size"
        :layout="state.layout"
        :format="state.format"
        :auto-close="state.autoClose"
        :no-picker-icon="state.noPickerIcon"
        :utc="state.utc"
        :clearable="state.clearable"
        :disabled="state.disabled"
        :readonly="state.readonly"
        @update:model-value="handleUpdate"
        @clear="logEvent('clear')"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ formatDateReadout(dateValue) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="constraints"
        title="Day constraints"
        description="Restrict selectable dates with a disabledDays predicate or an explicit allowedDays list."
      >
        <div class="constraints-grid">
          <DateInput
            v-model="weekdayOnlyDate"
            label="Weekdays only (disabledDays)"
            :disabled-days="isWeekend"
            :autofocus="false"
            clearable
          />
          <DateInput
            v-model="windowDate"
            label="Fixed window (allowedDays)"
            :allowed-days="allowedWindow"
            :autofocus="false"
            clearable
          />
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="utc-vs-local"
        title="Local vs UTC comparison"
        description="Compare local-zone and UTC DateInput outputs side by side using deterministic quick-pick buttons."
      >
        <div class="compare-stack">
          <div class="quick-pick-row">
            <span class="quick-pick-label">Sync both:</span>
            <Btn
              v-for="preset in quickDatePresets"
              :key="preset.value"
              :label="preset.label"
              size="xs"
              outlined
              no-uppercase
              @click="applyCompareDate(preset.value)"
            />
          </div>

          <div class="constraints-grid">
            <div class="compare-col">
              <DateInput
                v-model="localCompareDate"
                label="Local date (utc: false)"
                :utc="false"
                :autofocus="false"
                clearable
              />
              <span class="model-readout">
                local: {{ formatDateReadout(localCompareDate) }}
              </span>
            </div>

            <div class="compare-col">
              <DateInput
                v-model="utcCompareDate"
                label="UTC date (utc: true)"
                :utc="true"
                :autofocus="false"
                clearable
              />
              <span class="model-readout">
                utc: {{ formatDateReadout(utcCompareDate) }}
              </span>
            </div>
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

.compare-stack {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.875rem;
}

.quick-pick-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.quick-pick-label {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-subtle);
}

.constraints-grid {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: 1rem;
}

.compare-col {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
