<script setup lang="ts">
import type { ExtendedDataType } from '$dataType'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type SupportedDataType
  = | 'string'
    | 'number'
    | 'currency'
    | 'duration'
    | 'date'
    | 'datetime'
    | 'time'
    | 'boolean'

type ValueFormatterState = {
  dataType: SupportedDataType
  rawValue: string
  emptyValueString: string
  showPrevious: boolean
  useCustomFormat: boolean
}

type FormatSample = {
  label: string
  dataType: ExtendedDataType
  value: unknown
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'value-formatter')!

useHead({ title: meta.name })

const defaults: ValueFormatterState = {
  dataType: 'currency',
  rawValue: '12450.5',
  emptyValueString: '-',
  showPrevious: false,
  useCustomFormat: false,
}

const presets: PlaygroundPreset<ValueFormatterState>[] = [
  {
    id: 'currency',
    label: 'Currency + Previous',
    props: {
      dataType: 'currency',
      rawValue: '12450.5',
      emptyValueString: '-',
      showPrevious: true,
      useCustomFormat: false,
    },
  },
  {
    id: 'date',
    label: 'Date',
    props: {
      dataType: 'date',
      rawValue: '2026-06-15',
      showPrevious: false,
      useCustomFormat: false,
    },
  },
  {
    id: 'datetime',
    label: 'DateTime (UTC)',
    props: {
      dataType: 'datetime',
      rawValue: '2026-06-15T14:30:00Z',
      showPrevious: false,
      useCustomFormat: false,
    },
  },
  {
    id: 'duration',
    label: 'Duration',
    props: {
      dataType: 'duration',
      rawValue: '5400000',
      showPrevious: false,
      useCustomFormat: false,
    },
  },
  {
    id: 'empty',
    label: 'Empty fallback',
    props: {
      dataType: 'string',
      rawValue: '',
      emptyValueString: 'N/A',
      showPrevious: false,
      useCustomFormat: false,
    },
  },
]

const controls: PlaygroundControl<ValueFormatterState>[] = [
  {
    key: 'dataType',
    type: 'select',
    options: [
      { label: 'string', value: 'string' },
      { label: 'number', value: 'number' },
      { label: 'currency', value: 'currency' },
      { label: 'duration', value: 'duration' },
      { label: 'date', value: 'date' },
      { label: 'datetime', value: 'datetime' },
      { label: 'time', value: 'time' },
      { label: 'boolean', value: 'boolean' },
    ],
  },
  { key: 'rawValue', label: 'value', type: 'text', placeholder: 'Raw value' },
  { key: 'emptyValueString', type: 'text', placeholder: 'Empty placeholder' },
  { key: 'showPrevious', type: 'boolean' },
  { key: 'useCustomFormat', type: 'boolean' },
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
  clearEvents,
} = usePlaygroundState({
  tag: 'ValueFormatter',
  defaults,
  presets,
  controls,
})

const previousByType: Record<SupportedDataType, unknown> = {
  currency: 9800,
  number: 9800,
  duration: 3600000,
  date: '2026-06-01',
  datetime: '2026-06-01T09:00:00Z',
  time: '09:15',
  boolean: false,
  string: 'Draft',
}

const formattedInput = computed<unknown>(() => {
  const raw = state.rawValue
  if (isNil(raw) || raw === '') {
    return undefined
  }

  if (
    state.dataType === 'number'
    || state.dataType === 'currency'
    || state.dataType === 'duration'
  ) {
    const num = Number(raw)

    return Number.isNaN(num) ? raw : num
  }

  if (state.dataType === 'boolean') {
    if (raw === 'true') {
      return true
    }
    if (raw === 'false') {
      return false
    }
  }

  return raw
})

const previousInput = computed<unknown>(() =>
  state.showPrevious ? previousByType[state.dataType] : undefined,
)

const customFormatter = computed(() =>
  state.useCustomFormat
    ? (_row: unknown, val: unknown) => `[Formatted] ${String(val ?? '')}`
    : undefined,
)

const staticSamples: FormatSample[] = [
  { label: 'currency', dataType: 'currency', value: 12450.5 },
  { label: 'number', dataType: 'number', value: 984210 },
  { label: 'duration (ms)', dataType: 'duration', value: 5400000 },
  { label: 'date', dataType: 'date', value: '2026-06-15' },
  { label: 'datetime', dataType: 'datetime', value: '2026-06-15T14:30:00Z' },
  { label: 'time', dataType: 'time', value: '14:30' },
  { label: 'boolean', dataType: 'boolean', value: true },
  { label: 'empty', dataType: 'string', value: null },
]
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
    @update-prop="setProp($event.key as keyof ValueFormatterState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="vf-stage">
      <div class="vf-card">
        <span
          class="vf-preview"
          data-testid="demo-value-formatter"
        >
          <ValueFormatter
            :value="formattedInput"
            :previous-value="previousInput"
            :data-type="state.dataType"
            :empty-value-string="state.emptyValueString || '-'"
            :format="customFormatter"
          />
        </span>
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        dataType: {{ state.dataType }} | raw: {{ JSON.stringify(formattedInput ?? null) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="types"
        title="Built-in data types"
        description="Deterministic static samples formatted across supported ExtendedDataType values."
      >
        <div class="vf-grid">
          <div
            v-for="sample in staticSamples"
            :key="sample.label"
            class="vf-sample"
          >
            <span class="vf-sample-label">
              {{ sample.label }}
            </span>
            <span class="vf-sample-value">
              <ValueFormatter
                :value="sample.value"
                :data-type="sample.dataType"
                empty-value-string="N/A"
              />
            </span>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.vf-stage {
  display: flex;
  width: 100%;
  max-width: 28rem;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.vf-card {
  display: flex;
  width: 100%;
  justify-content: center;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 1.5rem 1.25rem;
}

.vf-preview {
  display: inline-flex;
  align-items: baseline;
  gap: 0.75rem;
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--color-ink);

  :deep([data-slot='previous-value']) {
    font-size: 0.9375rem;
    font-weight: 400;
    color: var(--color-subtle);
    text-decoration: line-through;
  }
}

.vf-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
  gap: 0.75rem;
}

.vf-sample {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.75rem;
}

.vf-sample-label {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.7rem;
  color: var(--color-subtle);
}

.vf-sample-value {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-ink);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
