<script setup lang="ts">
import type { ExtendedDataType } from '$dataType'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type FieldWithFormatterState = {
  label: string
  dataType: ExtendedDataType
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  variant: 'outlined' | 'filled' | 'cell' | 'bare'
  noBorder: boolean
  readonly: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'field-with-formatter')!

useHead({ title: meta.name })

function getSampleValueForDataType(dataType: ExtendedDataType): unknown {
  switch (dataType) {
    case 'number':
      return 12540.75
    case 'percent':
      return 0.845
    case 'currency':
      return 4890.5
    case 'duration':
      return 5400000
    case 'date':
      return '2026-06-15'
    case 'datetime':
      return '2026-06-15T14:30'
    case 'timestamp':
      return '2026-06-15T14:30:00.000Z'
    case 'yearMonth':
      return '2026-06'
    case 'boolean':
      return true
    default:
      return 'Gentl Platform'
  }
}

const defaults: FieldWithFormatterState = {
  label: 'Formatted value',
  dataType: 'currency',
  size: 'md',
  layout: 'regular',
  variant: 'outlined',
  noBorder: false,
  readonly: true,
  disabled: false,
}

const presets: PlaygroundPreset<FieldWithFormatterState>[] = [
  {
    id: 'currency',
    label: 'Currency',
    props: { label: 'Total revenue', dataType: 'currency', readonly: true },
  },
  {
    id: 'date',
    label: 'Date',
    props: { label: 'Launch date', dataType: 'date', readonly: true },
  },
  {
    id: 'duration',
    label: 'Duration',
    props: { label: 'Average cycle', dataType: 'duration', readonly: true },
  },
  {
    id: 'percent',
    label: 'Percent',
    props: { label: 'Completion rate', dataType: 'percent', readonly: true },
  },
  {
    id: 'boolean',
    label: 'Boolean',
    props: { label: 'Verified account', dataType: 'boolean', readonly: true },
  },
]

const controls: PlaygroundControl<FieldWithFormatterState>[] = [
  { key: 'label', type: 'text' },
  {
    key: 'dataType',
    type: 'select',
    options: [
      { label: 'string', value: 'string' },
      { label: 'number', value: 'number' },
      { label: 'percent', value: 'percent' },
      { label: 'currency', value: 'currency' },
      { label: 'duration', value: 'duration' },
      { label: 'date', value: 'date' },
      { label: 'datetime', value: 'datetime' },
      { label: 'timestamp', value: 'timestamp' },
      { label: 'yearMonth', value: 'yearMonth' },
      { label: 'boolean', value: 'boolean' },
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
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'outlined', value: 'outlined' },
      { label: 'filled', value: 'filled' },
      { label: 'cell', value: 'cell' },
      { label: 'bare', value: 'bare' },
    ],
  },
  { key: 'noBorder', type: 'boolean' },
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
  clearEvents,
} = usePlaygroundState({
  tag: 'FieldWithFormatter',
  defaults,
  presets,
  controls,
})

const rawValue = computed(() => getSampleValueForDataType(state.dataType))

// Section: Formatted value comparison with previousValue, originalValue & emptyValueString
const comparisonCurrent = ref(4890.5)
const comparisonPrevious = 4200
const comparisonOriginal = 4200

function toggleComparisonValue() {
  comparisonCurrent.value = comparisonCurrent.value === comparisonOriginal ? 4890.5 : comparisonOriginal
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
    @update-prop="setProp($event.key as keyof FieldWithFormatterState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <FieldWithFormatter
        data-testid="demo-field-with-formatter"
        :label="state.label"
        :model-value="rawValue"
        :data-type="state.dataType"
        :size="state.size"
        :layout="state.layout"
        :variant="state.variant"
        :no-border="state.noBorder"
        :readonly="state.readonly"
        :disabled="state.disabled"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        dataType: {{ state.dataType }} | raw: {{ JSON.stringify(rawValue) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="previous-and-original"
        title="Previous value comparison & empty fallback"
        description="Forward ValueFormatter props such as previousValue, originalValue, and emptyValueString alongside formatted display."
      >
        <div class="comparison-grid">
          <div class="comparison-card">
            <FieldWithFormatter
              data-testid="formatter-comparison"
              label="Quarterly ARR"
              data-type="currency"
              :model-value="comparisonCurrent"
              :previous-value="comparisonPrevious"
              :original-value="comparisonOriginal"
              readonly
            />
            <div class="comparison-footer">
              <span class="model-readout">
                modified: {{ comparisonCurrent !== comparisonOriginal }}
              </span>
              <Btn
                :label="comparisonCurrent === comparisonOriginal ? 'Apply updated value' : 'Revert to baseline'"
                size="xs"
                outlined
                no-uppercase
                @click="toggleComparisonValue"
              />
            </div>
          </div>

          <div class="comparison-card">
            <FieldWithFormatter
              data-testid="formatter-empty"
              label="Unassigned metric"
              data-type="number"
              :model-value="null"
              empty-value-string="N/A"
              readonly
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

.comparison-grid {
  display: grid;
  width: 100%;
  max-width: 38rem;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: 1rem;
}

.comparison-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.comparison-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
