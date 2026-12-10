<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type DateTimeFullInputState = {
  label: string
  hint: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  autoClose: boolean
  noPickerIcon: boolean
  utc: boolean
  clearable: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'date-time-full-input')!

useHead({ title: meta.name })

const dateTimeValue = ref<Datetime>('2026-06-15T14:30')

function formatDatetimeReadout(val: Datetime): string {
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

const defaults: DateTimeFullInputState = {
  label: 'Appointment',
  hint: '',
  size: 'md',
  layout: 'regular',
  autoClose: false,
  noPickerIcon: false,
  utc: false,
  clearable: true,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<DateTimeFullInputState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      label: 'Appointment',
      autoClose: false,
      noPickerIcon: false,
      utc: false,
      clearable: true,
      disabled: false,
    },
  },
  {
    id: 'auto-close',
    label: 'Auto close',
    props: {
      label: 'Quick pick',
      autoClose: true,
      clearable: true,
    },
  },
  {
    id: 'utc',
    label: 'UTC mode',
    props: {
      label: 'UTC timestamp',
      utc: true,
      hint: 'Emits Temporal.ZonedDateTime in UTC',
      clearable: true,
    },
  },
  {
    id: 'no-icon',
    label: 'No picker icon',
    props: {
      label: 'Inline entry',
      noPickerIcon: true,
      layout: 'label-inside',
      clearable: true,
    },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: {
      label: 'Locked schedule',
      disabled: true,
      clearable: false,
    },
  },
]

const controls: PlaygroundControl<DateTimeFullInputState>[] = [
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
  tag: 'DateTimeFullInput',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: Datetime) {
  dateTimeValue.value = val
  logEvent('update:modelValue', formatDatetimeReadout(val))
}

// Section: Local vs UTC Temporal ISO comparison with deterministic timestamps
const localTimestamp = ref<Datetime>('2026-06-15T14:30:00Z')
const utcTimestamp = ref<Datetime>('2026-06-15T14:30:00Z')

const timestampPresets = [
  { label: 'Morning UTC (09:00Z)', value: '2026-06-15T09:00:00Z' },
  { label: 'Afternoon UTC (14:30Z)', value: '2026-06-15T14:30:00Z' },
  { label: 'Late-night rollover (23:30Z)', value: '2026-12-31T23:30:00Z' },
]

function applyTimestampPreset(iso: string) {
  localTimestamp.value = iso
  utcTimestamp.value = iso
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
    @update-prop="setProp($event.key as keyof DateTimeFullInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <DateTimeFullInput
        data-testid="demo-date-time-full-input"
        :model-value="dateTimeValue"
        :label="state.label"
        :hint="state.hint || undefined"
        :size="state.size"
        :layout="state.layout"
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
        v-model: {{ formatDatetimeReadout(dateTimeValue) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="utc-vs-local"
        title="Local vs UTC Temporal comparison"
        description="Feed the same UTC instant into Local and UTC inputs side by side to observe zone rendering and Temporal ISO output."
      >
        <div class="compare-stack">
          <div class="quick-pick-row">
            <span class="quick-pick-label">Sync instant:</span>
            <Btn
              v-for="preset in timestampPresets"
              :key="preset.value"
              :label="preset.label"
              size="xs"
              outlined
              no-uppercase
              @click="applyTimestampPreset(preset.value)"
            />
          </div>

          <div class="compare-grid">
            <div class="compare-col">
              <DateTimeFullInput
                v-model="localTimestamp"
                label="Local timezone (utc: false)"
                :utc="false"
                :autofocus="false"
                clearable
              />
              <span class="model-readout">
                local: {{ formatDatetimeReadout(localTimestamp) }}
              </span>
            </div>

            <div class="compare-col">
              <DateTimeFullInput
                v-model="utcTimestamp"
                label="UTC mode (utc: true)"
                :utc="true"
                :autofocus="false"
                clearable
              />
              <span class="model-readout">
                utc: {{ formatDatetimeReadout(utcTimestamp) }}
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

.compare-grid {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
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
  word-break: break-word;
}
</style>
