<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type RangeInputState = {
  min: number
  max: number
  step: number
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'range-input')!

useHead({ title: meta.name })

const defaults: RangeInputState = {
  min: 0,
  max: 100,
  step: 1,
  disabled: false,
}

const presets: PlaygroundPreset<RangeInputState>[] = [
  {
    id: 'percentage',
    label: '0–100 (step 1)',
    props: { min: 0, max: 100, step: 1, disabled: false },
  },
  {
    id: 'coarse',
    label: 'Coarse (step 10)',
    props: { min: 0, max: 100, step: 10, disabled: false },
  },
  {
    id: 'signed',
    label: 'Signed (-50 to 50)',
    props: { min: -50, max: 50, step: 5, disabled: false },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: { min: 0, max: 100, step: 1, disabled: true },
  },
]

const controls: PlaygroundControl<RangeInputState>[] = [
  { key: 'min', type: 'number' },
  { key: 'max', type: 'number' },
  { key: 'step', type: 'number', min: 0.1, max: 50 },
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
  tag: 'RangeInput',
  defaults,
  presets,
  controls,
})

const sliderValue = ref<number>(Math.min(Math.max(40, state.min), state.max))

watch([() => state.min, () => state.max], ([min, max]) => {
  if (sliderValue.value < min) {
    sliderValue.value = min
  } else if (sliderValue.value > max) {
    sliderValue.value = max
  }
})

function handleUpdate(val: number) {
  sliderValue.value = val
  logEvent('update:modelValue', val)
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
    <div class="input-stage">
      <div class="range-header">
        <label
          for="demo-range-input"
          class="range-label"
        >
          Value
        </label>
        <span class="range-bounds">
          {{ state.min }} to {{ state.max }} (step {{ state.step }})
        </span>
      </div>

      <RangeInput
        id="demo-range-input"
        data-testid="demo-range-input"
        class="range-control"
        aria-label="Range value"
        :model-value="sliderValue"
        :min="state.min"
        :max="state.max"
        :step="state.step"
        :disabled="state.disabled"
        @update:model-value="handleUpdate"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(sliderValue) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="rgba-mixer"
        title="Interactive RGBA & opacity mixer"
        description="Coordinate four RangeInput sliders to mix RGB channels and alpha transparency with a live checkerboard preview."
      >
        <div class="mixer-layout">
          <div class="mixer-sliders">
            <div class="channel-row">
              <div class="range-header">
                <label
                  for="range-r"
                  class="range-label"
                >Red</label>
                <span class="model-readout">{{ channelR }}</span>
              </div>
              <RangeInput
                id="range-r"
                v-model="channelR"
                class="range-control"
                :min="0"
                :max="255"
                :step="1"
              />
            </div>

            <div class="channel-row">
              <div class="range-header">
                <label
                  for="range-g"
                  class="range-label"
                >Green</label>
                <span class="model-readout">{{ channelG }}</span>
              </div>
              <RangeInput
                id="range-g"
                v-model="channelG"
                class="range-control"
                :min="0"
                :max="255"
                :step="1"
              />
            </div>

            <div class="channel-row">
              <div class="range-header">
                <label
                  for="range-b"
                  class="range-label"
                >Blue</label>
                <span class="model-readout">{{ channelB }}</span>
              </div>
              <RangeInput
                id="range-b"
                v-model="channelB"
                class="range-control"
                :min="0"
                :max="255"
                :step="1"
              />
            </div>

            <div class="channel-row">
              <div class="range-header">
                <label
                  for="range-alpha"
                  class="range-label"
                >Opacity</label>
                <span class="model-readout">{{ channelAlpha }}%</span>
              </div>
              <RangeInput
                id="range-alpha"
                v-model="channelAlpha"
                class="range-control"
                :min="0"
                :max="100"
                :step="5"
              />
            </div>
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
  gap: 0.75rem;
}

.channel-row {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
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

.range-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.range-label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-ink);
}

.range-bounds {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.range-control {
  width: 100%;
  cursor: pointer;
  accent-color: var(--color-primary);

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
