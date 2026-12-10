<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type NumberInputState = {
  label: string
  size: 'sm' | 'md' | 'lg'
  step: number
  min: number
  max: number
  fractionDigits: number
  clearable: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'number-input')!

useHead({ title: meta.name })

const amount = ref<number | undefined>(42)

const defaults: NumberInputState = {
  label: 'Quantity',
  size: 'md',
  step: 1,
  min: 0,
  max: 1000,
  fractionDigits: 0,
  clearable: true,
  disabled: false,
}

const presets: PlaygroundPreset<NumberInputState>[] = [
  { id: 'integer', label: 'Integer', props: { label: 'Quantity', step: 1, min: 0, max: 1000, fractionDigits: 0, clearable: true } },
  { id: 'decimal', label: 'Decimal (2 digits)', props: { label: 'Tax rate (%)', step: 0.25, min: 0, max: 100, fractionDigits: 2, clearable: true } },
  { id: 'disabled', label: 'Disabled', props: { label: 'Locked quantity', disabled: true, clearable: false } },
]

const controls: PlaygroundControl<NumberInputState>[] = [
  { key: 'label', type: 'text' },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
  { key: 'step', type: 'number', min: 0.01, max: 100 },
  { key: 'fractionDigits', type: 'number', min: 0, max: 6 },
  { key: 'clearable', type: 'boolean' },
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
  tag: 'NumberInput',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: number | null | undefined) {
  amount.value = val ?? undefined
  logEvent('update:modelValue', amount.value)
}

// Section: Linked min/max threshold bounds & live validation
const minThreshold = ref<number | undefined>(10)
const maxThreshold = ref<number | undefined>(80)
const targetAllocation = ref<number | undefined>(45)

const boundsError = computed(() => {
  if (minThreshold.value !== undefined && maxThreshold.value !== undefined && minThreshold.value > maxThreshold.value) {
    return ['Minimum must be less than or equal to maximum.']
  }

  return undefined
})

const targetErrors = computed(() => {
  if (targetAllocation.value === undefined) {
    return undefined
  }

  if (minThreshold.value !== undefined && targetAllocation.value < minThreshold.value) {
    return [`Below minimum threshold (${minThreshold.value}).`]
  }

  if (maxThreshold.value !== undefined && targetAllocation.value > maxThreshold.value) {
    return [`Exceeds maximum threshold (${maxThreshold.value}).`]
  }

  return undefined
})

function clampTargetToBounds() {
  const low = minThreshold.value ?? 0
  const high = maxThreshold.value ?? 100
  const current = targetAllocation.value ?? low
  targetAllocation.value = Math.min(Math.max(current, Math.min(low, high)), Math.max(low, high))
}

function resetThresholds() {
  minThreshold.value = 10
  maxThreshold.value = 80
  targetAllocation.value = 45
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
    @update-prop="setProp($event.key as keyof NumberInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <NumberInput
        data-testid="demo-number-input"
        :model-value="amount"
        :label="state.label"
        :size="state.size"
        :step="state.step"
        :min="state.min"
        :max="state.max"
        :fraction-digits="state.fractionDigits"
        :clearable="state.clearable"
        :disabled="state.disabled"
        @update:model-value="handleUpdate"
      />
      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(amount) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="linked-bounds"
        title="Linked min / max bounds & live clamping"
        description="Coordinate lower and upper NumberInput thresholds that dynamically bound and validate a target allocation."
      >
        <div class="bounds-wrap">
          <div class="bounds-grid">
            <NumberInput
              v-model="minThreshold"
              label="Min threshold"
              :step="5"
              :errors="boundsError"
              :autofocus="false"
            />
            <NumberInput
              v-model="maxThreshold"
              label="Max threshold"
              :step="5"
              :autofocus="false"
            />
            <NumberInput
              v-model="targetAllocation"
              label="Target allocation"
              :min="minThreshold"
              :max="maxThreshold"
              :step="5"
              :errors="targetErrors"
              :autofocus="false"
            />
          </div>

          <div class="bounds-footer">
            <span class="model-readout">
              range: [{{ minThreshold ?? '−∞' }}, {{ maxThreshold ?? '+∞' }}] | target: {{ targetAllocation ?? '—' }}
            </span>
            <div class="bounds-actions">
              <Btn
                v-if="targetErrors"
                label="Clamp to bounds"
                size="xs"
                outlined
                no-uppercase
                @click="clampTargetToBounds"
              />
              <Btn
                label="Reset"
                size="xs"
                outlined
                no-uppercase
                @click="resetThresholds"
              />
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

.bounds-wrap {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.bounds-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: 0.75rem;
}

.bounds-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.bounds-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
