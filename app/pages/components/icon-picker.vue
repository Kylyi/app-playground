<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type IconPickerState = {
  minSearchLength: number
  noSearch: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'icon-picker')!

useHead({ title: meta.name })

const selectedIcon = ref<string | null>(null)
// Keep search empty on initial mount so no remote Iconify request runs automatically.
const searchQuery = ref('')

const defaults: IconPickerState = {
  minSearchLength: 2,
  noSearch: false,
  readonly: false,
}

const presets: PlaygroundPreset<IconPickerState>[] = [
  {
    id: 'default',
    label: 'Default (min 2)',
    props: { minSearchLength: 2, noSearch: false, readonly: false },
  },
  {
    id: 'min-3',
    label: 'Min 3 chars',
    props: { minSearchLength: 3, noSearch: false, readonly: false },
  },
  {
    id: 'readonly',
    label: 'Read-only',
    props: { minSearchLength: 2, noSearch: false, readonly: true },
  },
  {
    id: 'no-search',
    label: 'Hidden search bar',
    props: { minSearchLength: 2, noSearch: true, readonly: false },
  },
]

const controls: PlaygroundControl<IconPickerState>[] = [
  { key: 'minSearchLength', type: 'number', min: 1, max: 5 },
  { key: 'noSearch', type: 'boolean' },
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
  tag: 'IconPicker',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: string | null | undefined) {
  selectedIcon.value = val ?? null
  logEvent('update:modelValue', selectedIcon.value)
}

function handleSearchUpdate(val: string | undefined) {
  searchQuery.value = val ?? ''
  logEvent('update:search', searchQuery.value)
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
    @update-prop="setProp($event.key as keyof IconPickerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="picker-stage">
      <div class="picker-frame">
        <IconPicker
          data-testid="demo-icon-picker"
          :model-value="selectedIcon"
          :search="searchQuery"
          :min-search-length="state.minSearchLength"
          :no-search="state.noSearch"
          :readonly="state.readonly"
          :search-input-props="{ autofocus: false }"
          @update:model-value="handleUpdate"
          @update:search="handleSearchUpdate"
        />
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(selectedIcon) }} | search: {{ JSON.stringify(searchQuery) }}
      </span>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.picker-stage {
  display: flex;
  width: 100%;
  max-width: 24rem;
  flex-direction: column;
  gap: 0.75rem;
}

.picker-frame {
  border: 1px solid var(--color-line-soft);
  border-radius: var(--radius-custom, 0.5rem);
  overflow: hidden;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
