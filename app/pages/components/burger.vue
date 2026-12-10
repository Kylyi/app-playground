<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type BurgerSize = 'xs' | 'xm' | 'sm' | 'md' | 'lg'

type BurgerState = {
  size: BurgerSize
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'burger')!

useHead({ title: meta.name })

const isOpen = ref(false)

const defaults: BurgerState = {
  size: 'md',
}

const presets: PlaygroundPreset<BurgerState>[] = [
  { id: 'md', label: 'Medium (md)', props: { size: 'md' } },
  { id: 'sm', label: 'Small (sm)', props: { size: 'sm' } },
  { id: 'lg', label: 'Large (lg)', props: { size: 'lg' } },
]

const controls: PlaygroundControl<BurgerState>[] = [
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'xs', value: 'xs' },
      { label: 'xm', value: 'xm' },
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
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
  tag: 'Burger',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: boolean | undefined) {
  isOpen.value = Boolean(val)
  logEvent('update:modelValue', isOpen.value)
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
    @update-prop="setProp($event.key as keyof BurgerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="burger-stage">
      <Burger
        data-testid="demo-burger"
        :model-value="isOpen"
        :size="state.size"
        @update:model-value="handleUpdate"
      />
      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ isOpen }}
      </span>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.burger-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
