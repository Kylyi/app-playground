<script setup lang="ts">
import type { ExtendedDataType } from '$dataType'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type DynamicInputState = {
  dataType: ExtendedDataType
  label: string
  placeholder: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  clearable: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'dynamic-input')!

useHead({ title: meta.name })

function getSampleValueForDataType(dataType: ExtendedDataType): unknown {
  switch (dataType) {
    case 'number':
    case 'numberSimple':
    case 'percent':
    case 'percentSimple':
      return 42
    case 'currency':
    case 'currencySimple':
      return 1299.5
    case 'duration':
    case 'durationSimple':
      return 3600000
    case 'boolean':
    case 'booleanSimple':
    case 'bool':
    case 'boolSimple':
      return true
    case 'date':
    case 'dateSimple':
    case 'datetime':
    case 'datetimeSimple':
    case 'fullDateTime':
    case 'fullDateTimeSimple':
      return '2026-07-15'
    case 'timestamp':
    case 'timestampSimple':
      return '2026-07-15T10:30:00.000Z'
    case 'yearMonth':
    case 'yearMonthSimple':
      return '2026-07'
    case 'time':
    case 'timeSimple':
      return '14:30'
    default:
      return 'Gentl UI'
  }
}

function formatDynamicReadout(val: unknown): string {
  if (val === undefined) {
    return 'undefined'
  }

  if (val === null) {
    return 'null'
  }

  if (isTemporalDate(val)) {
    return val.toString()
  }

  return JSON.stringify(val)
}

const defaults: DynamicInputState = {
  dataType: 'string',
  label: 'Dynamic field',
  placeholder: 'Enter value...',
  size: 'md',
  clearable: true,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<DynamicInputState>[] = [
  {
    id: 'string',
    label: 'String',
    props: { dataType: 'string', label: 'Full name', placeholder: 'Enter text...' },
  },
  {
    id: 'currency',
    label: 'Currency',
    props: { dataType: 'currency', label: 'Amount', placeholder: '0.00' },
  },
  {
    id: 'duration',
    label: 'Duration',
    props: { dataType: 'duration', label: 'Estimated time', placeholder: '0' },
  },
  {
    id: 'date',
    label: 'Date',
    props: { dataType: 'date', label: 'Due date', placeholder: '' },
  },
  {
    id: 'time',
    label: 'Time',
    props: { dataType: 'time', label: 'Start time', placeholder: '' },
  },
  {
    id: 'boolean',
    label: 'Boolean',
    props: { dataType: 'boolean', label: 'Active status', placeholder: '' },
  },
]

const controls: PlaygroundControl<DynamicInputState>[] = [
  {
    key: 'dataType',
    type: 'select',
    options: [
      { label: 'string', value: 'string' },
      { label: 'number', value: 'number' },
      { label: 'percent', value: 'percent' },
      { label: 'currency', value: 'currency' },
      { label: 'duration', value: 'duration' },
      { label: 'boolean', value: 'boolean' },
      { label: 'bool', value: 'bool' },
      { label: 'date', value: 'date' },
      { label: 'datetime', value: 'datetime' },
      { label: 'timestamp', value: 'timestamp' },
      { label: 'fullDateTime', value: 'fullDateTime' },
      { label: 'yearMonth', value: 'yearMonth' },
      { label: 'time', value: 'time' },
      { label: 'decimal', value: 'decimal' },
      { label: 'custom', value: 'custom' },
    ],
  },
  { key: 'label', type: 'text' },
  { key: 'placeholder', type: 'text' },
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
  tag: 'DynamicInput',
  defaults,
  presets,
  controls,
})

const dynamicValue = ref<unknown>(getSampleValueForDataType(state.dataType))

watch(() => state.dataType, nextType => {
  dynamicValue.value = getSampleValueForDataType(nextType)
})

function handleUpdate(val: unknown) {
  dynamicValue.value = val
  logEvent('update:modelValue', formatDynamicReadout(val))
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
    @update-prop="setProp($event.key as keyof DynamicInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <DynamicInput
        data-testid="demo-dynamic-input"
        :data-type="state.dataType"
        :model-value="dynamicValue"
        :label="state.label"
        :placeholder="state.placeholder"
        :size="state.size"
        :clearable="state.clearable"
        :disabled="state.disabled"
        :readonly="state.readonly"
        @update:model-value="handleUpdate"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        dataType: {{ state.dataType }} | v-model: {{ formatDynamicReadout(dynamicValue) }}
      </span>
    </div>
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

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
  word-break: break-word;
}
</style>
