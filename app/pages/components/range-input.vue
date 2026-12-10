<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type RangeInputState = {
  label: string
  min: number
  max: number
  step: number
  size: 'sm' | 'md' | 'lg'
  bubble: 'active' | 'always' | 'never'
  marks: boolean
  interval: boolean
  vertical: boolean
  percent: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'range-input')!

useHead({ title: meta.name })

const defaults: RangeInputState = {
  label: 'Opacity',
  min: 0,
  max: 100,
  step: 1,
  size: 'md',
  bubble: 'active',
  marks: false,
  interval: false,
  vertical: false,
  percent: false,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<RangeInputState>[] = [
  { id: 'percentage', label: '0–100 (step 1)', props: {} },
  { id: 'coarse', label: 'Steps of 10 with marks', props: { label: 'Volume', step: 10, marks: true } },
  { id: 'signed', label: 'Signed (-50 to 50)', props: { label: 'Balance', min: -50, max: 50, step: 5 } },
  { id: 'fine', label: 'Fractions as percent', props: { label: 'Mix', min: 0, max: 1, step: 0.01, percent: true } },
  { id: 'interval', label: 'Interval', props: { label: 'Price', min: 0, max: 1000, step: 10, interval: true } },
  { id: 'vertical', label: 'Vertical', props: { label: 'Bass', vertical: true } },
  { id: 'disabled', label: 'Disabled', props: { disabled: true } },
  { id: 'readonly', label: 'Read-only', props: { readonly: true, bubble: 'always' } },
]

const controls: PlaygroundControl<RangeInputState>[] = [
  { key: 'label', type: 'text' },
  { key: 'min', type: 'number' },
  { key: 'max', type: 'number' },
  { key: 'step', type: 'number', min: 0.01, max: 100 },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
  {
    key: 'bubble',
    type: 'select',
    options: [
      { label: 'active', value: 'active' },
      { label: 'always', value: 'always' },
      { label: 'never', value: 'never' },
    ],
  },
  { key: 'marks', type: 'boolean' },
  { key: 'interval', type: 'boolean' },
  { key: 'vertical', type: 'boolean' },
  { key: 'percent', label: 'percent format', type: 'boolean' },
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
  tag: 'RangeInput',
  defaults,
  presets,
  controls,
})

// The value keeps its shape: a number, or a pair for the interval
function clampToState(n: number) {
  return Math.min(Math.max(n, state.min), state.max)
}

function initialValue(): number | number[] {
  const span = state.max - state.min

  return state.interval
    ? [clampToState(state.min + span * 0.2), clampToState(state.min + span * 0.7)]
    : clampToState(state.min + span * 0.4)
}

const sliderValue = ref<number | number[]>(initialValue())
const committed = ref<number | number[]>()

watch(
  () => [state.min, state.max, state.interval],
  () => {
    sliderValue.value = initialValue()
    committed.value = undefined
  },
)

const format = computed(() => (state.percent ? { style: 'percent' as const } : undefined))
const marks = computed(() => (state.marks ? true : undefined))

function handleUpdate(val: number | number[]) {
  sliderValue.value = val
  logEvent('update:modelValue', val)
}

function handleCommit(val: number | number[]) {
  committed.value = val
  logEvent('commit', val)
}

// Section: Interactive RGBA color & opacity mixer
const channelR = ref(59)
const channelG = ref(130)
const channelB = ref(246)
const channelAlpha = ref(85)

const mixedRgba = computed(() =>
  `rgba(${channelR.value}, ${channelG.value}, ${channelB.value}, ${(channelAlpha.value / 100).toFixed(2)})`,
)

const mixedHex = computed(() => {
  const toHex = (num: number) => num.toString(16).padStart(2, '0')

  return `#${toHex(channelR.value)}${toHex(channelG.value)}${toHex(channelB.value)}`
})

function resetMixer() {
  channelR.value = 59
  channelG.value = 130
  channelB.value = 246
  channelAlpha.value = 85
}

// Section: Equalizer (vertical sliders with marks)
const bands = reactive([
  { label: '60 Hz', value: 4 },
  { label: '250 Hz', value: 1 },
  { label: '1 kHz', value: -2 },
  { label: '4 kHz', value: 3 },
  { label: '16 kHz', value: 5 },
])

const formatDb = (n: number) => `${n > 0 ? '+' : ''}${n} dB`

// Section: Price filter (interval with labelled marks)
const price = ref([200, 750])
const priceMarks = [
  { value: 0, label: '$0' },
  { value: 250, label: '$250' },
  { value: 500, label: '$500' },
  { value: 750, label: '$750' },
  { value: 1000, label: '$1k' },
]
const currency = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const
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
    @update-prop="setProp($event.key as keyof RangeInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div
      class="input-stage"
      :class="{ 'is-vertical': state.vertical }"
    >
      <RangeInput
        id="demo-range-input"
        data-testid="demo-range-input"
        :model-value="sliderValue"
        :label="state.label || undefined"
        :thumb-labels="state.interval ? ['Minimum', 'Maximum'] : undefined"
        :min="state.min"
        :max="state.max"
        :step="state.step"
        :size="state.size"
        :bubble="state.bubble"
        :marks
        :format
        :orientation="state.vertical ? 'vertical' : 'horizontal'"
        :disabled="state.disabled"
        :readonly="state.readonly"
        @update:model-value="handleUpdate"
        @commit="handleCommit"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(sliderValue) }}
      </span>
      <span
        class="model-readout"
        data-testid="committed-value"
      >
        committed: {{ committed === undefined ? '—' : JSON.stringify(committed) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="rgba-mixer"
        title="Interactive RGBA & opacity mixer"
        description="Four RangeInputs with labels and values in their headers mix RGB channels and alpha transparency over a checkerboard."
      >
        <div class="mixer-layout">
          <div class="mixer-sliders">
            <RangeInput
              id="range-r"
              v-model="channelR"
              label="Red"
              size="sm"
              :max="255"
              :ui="{ indicator: 'bg-red-500', thumb: 'border-red-500' }"
            />
            <RangeInput
              id="range-g"
              v-model="channelG"
              label="Green"
              size="sm"
              :max="255"
              :ui="{ indicator: 'bg-green-500', thumb: 'border-green-500' }"
            />
            <RangeInput
              id="range-b"
              v-model="channelB"
              label="Blue"
              size="sm"
              :max="255"
              :ui="{ indicator: 'bg-blue-500', thumb: 'border-blue-500' }"
            />
            <RangeInput
              id="range-alpha"
              v-model="channelAlpha"
              label="Opacity"
              size="sm"
              :step="5"
              :format="(n: number) => `${n}%`"
            />
          </div>

          <div class="mixer-preview-col">
            <div class="swatch-checkerboard">
              <div
                class="swatch-fill"
                :style="{ backgroundColor: mixedRgba }"
              />
            </div>
            <span class="model-readout">{{ mixedRgba }}</span>
            <span class="model-readout">hex: {{ mixedHex }}</span>
            <Btn
              label="Reset color"
              size="xs"
              outlined
              no-uppercase
              @click="resetMixer"
            />
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="price-filter"
        title="Price filter"
        description="An interval with a currency format, labelled marks and a minimum gap of five steps between the thumbs."
      >
        <div class="price-filter">
          <RangeInput
            v-model="price"
            label="Price"
            :thumb-labels="['Minimum price', 'Maximum price']"
            :max="1000"
            :step="10"
            :min-steps-between-thumbs="5"
            :marks="priceMarks"
            :format="currency"
          />
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="equalizer"
        title="Equalizer"
        description="Vertical sliders from -12 to 12 dB; the bubble sits beside the thumb."
      >
        <div class="equalizer">
          <div
            v-for="band in bands"
            :key="band.label"
            class="band"
          >
            <RangeInput
              v-model="band.value"
              :aria-label="band.label"
              orientation="vertical"
              size="sm"
              :min="-12"
              :max="12"
              :format="formatDb"
            />
            <span class="model-readout">{{ band.label }}</span>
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

  &.is-vertical {
    align-items: flex-start;
  }
}

.mixer-layout {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 1.5rem;
}

.mixer-sliders {
  display: flex;
  min-width: 16rem;
  flex: 1;
  flex-direction: column;
  gap: 1rem;
}

.mixer-preview-col {
  display: flex;
  min-width: 13rem;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}

.swatch-checkerboard {
  width: 100%;
  height: 6rem;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-image:
    linear-gradient(45deg, var(--color-surface-muted) 25%, transparent 25%),
    linear-gradient(-45deg, var(--color-surface-muted) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, var(--color-surface-muted) 75%),
    linear-gradient(-45deg, transparent 75%, var(--color-surface-muted) 75%);
  background-size: 16px 16px;
  background-position:
    0 0,
    0 8px,
    8px -8px,
    -8px 0;
}

.swatch-fill {
  width: 100%;
  height: 100%;
}

.price-filter {
  width: 100%;
  max-width: 28rem;
}

.equalizer {
  display: flex;
  gap: 2.5rem;
}

.band {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
