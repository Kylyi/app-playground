<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type IconInputState = {
  label: string
  placeholder: string
  hint: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  minSearchLength: number
  clearable: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'icon-input')!

useHead({ title: meta.name })

// Keep empty initially so IconPicker never fires an automatic remote Iconify search on load.
const iconValue = ref<string | undefined>('')

const quickIcons = [
  { label: 'Sparkles', value: 'i-lucide:sparkles' },
  { label: 'Home', value: 'i-lucide:home' },
  { label: 'Search', value: 'i-lucide:search' },
]

const defaults: IconInputState = {
  label: 'Icon',
  placeholder: 'Type to search icons...',
  hint: 'Type an icon name to query Iconify, or pick a local preset below.',
  size: 'md',
  layout: 'regular',
  minSearchLength: 2,
  clearable: true,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<IconInputState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      label: 'Icon',
      placeholder: 'Type to search icons...',
      minSearchLength: 2,
      clearable: true,
      disabled: false,
      readonly: false,
    },
  },
  {
    id: 'min-length-3',
    label: 'Min 3 chars',
    props: {
      label: 'Navigation icon',
      placeholder: 'Enter at least 3 chars...',
      minSearchLength: 3,
      clearable: true,
    },
  },
  {
    id: 'inline',
    label: 'Inline layout',
    props: {
      label: 'Badge icon',
      layout: 'inline',
      size: 'sm',
      clearable: true,
    },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: {
      label: 'Locked icon',
      disabled: true,
      clearable: false,
    },
  },
]

const controls: PlaygroundControl<IconInputState>[] = [
  { key: 'label', type: 'text' },
  { key: 'placeholder', type: 'text' },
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
  { key: 'minSearchLength', type: 'number', min: 1, max: 5 },
  { key: 'clearable', type: 'boolean' },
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
  logEvent,
  clearEvents,
} = usePlaygroundState({
  tag: 'IconInput',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: string | null | undefined) {
  iconValue.value = val ?? undefined
  logEvent('update:modelValue', iconValue.value)
}

function applyQuickIcon(val: string) {
  iconValue.value = val
  logEvent('quick-select', val)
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
    @update-prop="setProp($event.key as keyof IconInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <IconInput
        data-testid="demo-icon-input"
        :model-value="iconValue"
        :label="state.label"
        :placeholder="state.placeholder"
        :hint="state.hint || undefined"
        :size="state.size"
        :layout="state.layout"
        :min-search-length="state.minSearchLength"
        :clearable="state.clearable"
        :disabled="state.disabled"
        :readonly="state.readonly"
        @update:model-value="handleUpdate"
        @clear="logEvent('clear')"
      />

      <div class="quick-row">
        <Btn
          v-for="item in quickIcons"
          :key="item.value"
          :icon="item.value"
          :label="item.label"
          size="xs"
          outlined
          no-uppercase
          @click="applyQuickIcon(item.value)"
        />
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(iconValue) }}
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

.quick-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
