<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ColorPickerState = {
  rgba: boolean
  tw: boolean
  hideNeutrals: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'color-picker')!

useHead({ title: meta.name })

const defaults: ColorPickerState = {
  rgba: false,
  tw: false,
  hideNeutrals: false,
}

const presets: PlaygroundPreset<ColorPickerState>[] = [
  {
    id: 'hex',
    label: 'HEX swatches',
    props: { rgba: false, tw: false, hideNeutrals: false },
  },
  {
    id: 'rgba',
    label: 'RGBA + opacity slider',
    props: { rgba: true, tw: false, hideNeutrals: false },
  },
  {
    id: 'tw',
    label: 'Tailwind names',
    props: { rgba: false, tw: true, hideNeutrals: false },
  },
  {
    id: 'disallowed',
    label: 'Hide neutral colors',
    props: { rgba: false, tw: false, hideNeutrals: true },
  },
]

const controls: PlaygroundControl<ColorPickerState>[] = [
  { key: 'rgba', type: 'boolean' },
  { key: 'tw', type: 'boolean' },
  { key: 'hideNeutrals', type: 'boolean', label: 'Hide transparent/white/black' },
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
  tag: 'ColorPicker',
  defaults,
  presets,
  controls,
})

function getInitialColor(rgba: boolean, tw: boolean): string {
  if (rgba) {
    return 'rgba(59, 130, 246, 0.8)'
  }

  if (tw) {
    return 'blue-500'
  }

  return '#3b82f6'
}

const selectedColor = ref<string | undefined>(getInitialColor(state.rgba, state.tw))

const disallowedColors = computed(() => {
  return state.hideNeutrals ? ['transparent', 'white', 'black'] : []
})

watch([() => state.rgba, () => state.tw], ([rgba, tw]) => {
  selectedColor.value = getInitialColor(rgba, tw)
})

function handleUpdate(val: string | undefined) {
  selectedColor.value = val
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
    @update-prop="setProp($event.key as keyof ColorPickerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="picker-stage">
      <div class="picker-panel">
        <ColorPicker
          data-testid="demo-color-picker"
          :model-value="selectedColor"
          :rgba="state.rgba"
          :tw="state.tw"
          :disallowed-colors="disallowedColors"
          @update:model-value="handleUpdate"
          @update:opacity="logEvent('update:opacity', $event)"
        />
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(selectedColor) }}
      </span>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.picker-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  max-width: 100%;
}

.picker-panel {
  max-width: 100%;
  overflow-x: auto;
  padding: 1rem;
  border: 1px solid var(--color-line-soft);
  border-radius: var(--radius-custom, 0.5rem);
  background: var(--color-surface);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
