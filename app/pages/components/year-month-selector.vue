<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type YearMonthSelectorState = {
  label: string
  placeholder: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  valueFormat: 'timestamp' | 'year-month'
  clearable: boolean
  utc: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'year-month-selector')!

useHead({ title: meta.name })

const defaults: YearMonthSelectorState = {
  label: 'Billing period',
  placeholder: 'Select month',
  size: 'md',
  valueFormat: 'timestamp',
  clearable: true,
  utc: false,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<YearMonthSelectorState>[] = [
  {
    id: 'timestamp',
    label: 'Timestamp',
    props: {
      label: 'Billing period',
      valueFormat: 'timestamp',
      clearable: true,
      utc: false,
      disabled: false,
      readonly: false,
    },
  },
  {
    id: 'year-month',
    label: 'YYYY-MM string',
    props: {
      label: 'Reporting month',
      valueFormat: 'year-month',
      clearable: true,
      utc: false,
      disabled: false,
      readonly: false,
    },
  },
  {
    id: 'utc',
    label: 'UTC mode',
    props: {
      label: 'UTC month',
      valueFormat: 'timestamp',
      clearable: true,
      utc: true,
      disabled: false,
      readonly: false,
    },
  },
  {
    id: 'readonly',
    label: 'Read-only',
    props: {
      label: 'Locked period',
      valueFormat: 'year-month',
      clearable: false,
      utc: false,
      disabled: false,
      readonly: true,
    },
  },
]

const controls: PlaygroundControl<YearMonthSelectorState>[] = [
  { key: 'label', type: 'text', placeholder: 'Field label' },
  { key: 'placeholder', type: 'text', placeholder: 'Placeholder' },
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
    key: 'valueFormat',
    type: 'select',
    options: [
      { label: 'timestamp', value: 'timestamp' },
      { label: 'year-month', value: 'year-month' },
    ],
  },
  { key: 'clearable', type: 'boolean' },
  { key: 'utc', type: 'boolean' },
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
  tag: 'YearMonthSelector',
  defaults,
  presets,
  controls,
})

const model = ref<Datetime>(
  state.valueFormat === 'year-month' ? '2026-06' : Date.UTC(2026, 5, 15, 12, 0, 0),
)

watch(
  () => state.valueFormat,
  format => {
    model.value = format === 'year-month' ? '2026-06' : Date.UTC(2026, 5, 15, 12, 0, 0)
  },
)

function handleUpdate(val: Datetime) {
  model.value = val
  logEvent('update:modelValue', val)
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
    @update-prop="setProp($event.key as keyof YearMonthSelectorState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="field-stage">
      <YearMonthSelector
        data-testid="demo-year-month-selector"
        :model-value="model"
        :label="state.label"
        :placeholder="state.placeholder"
        :size="state.size"
        :value-format="state.valueFormat"
        :clearable="state.clearable"
        :utc="state.utc"
        :disabled="state.disabled"
        :readonly="state.readonly"
        @update:model-value="handleUpdate"
        @clear="logEvent('clear')"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        Value: {{ isNil(model) || model === '' ? 'empty' : model }}
      </span>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.field-stage {
  display: flex;
  width: 100%;
  max-width: 22rem;
  flex-direction: column;
  gap: 0.75rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}
</style>
