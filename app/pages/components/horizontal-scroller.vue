<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type HorizontalScrollerState = {
  arrows: 'inside' | 'outside'
  noWheelScroll: boolean
  itemCount: number
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'horizontal-scroller')!

useHead({ title: meta.name })

const scrollPosition = ref(0)

const defaults: HorizontalScrollerState = {
  arrows: 'inside',
  noWheelScroll: false,
  itemCount: 12,
}

const presets: PlaygroundPreset<HorizontalScrollerState>[] = [
  {
    id: 'inside',
    label: 'Inside arrows',
    props: { arrows: 'inside', noWheelScroll: false, itemCount: 12 },
  },
  {
    id: 'outside',
    label: 'Outside arrows',
    props: { arrows: 'outside', noWheelScroll: false, itemCount: 12 },
  },
  {
    id: 'no-wheel',
    label: 'No wheel conversion',
    props: { arrows: 'inside', noWheelScroll: true, itemCount: 12 },
  },
  {
    id: 'fits',
    label: 'No overflow',
    props: { arrows: 'outside', noWheelScroll: false, itemCount: 3 },
  },
]

const controls: PlaygroundControl<HorizontalScrollerState>[] = [
  {
    key: 'arrows',
    type: 'select',
    options: [
      { label: 'inside', value: 'inside' },
      { label: 'outside', value: 'outside' },
    ],
  },
  { key: 'itemCount', type: 'number', min: 2, max: 20, step: 1 },
  { key: 'noWheelScroll', type: 'boolean' },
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
  tag: 'HorizontalScroller',
  defaults,
  presets,
  controls,
})

const cards = computed(() => {
  const count = Math.max(1, Math.min(20, Number(state.itemCount) || 1))

  return Array.from({ length: count }, (_, idx) => `Tile ${idx + 1}`)
})

function handleScrolled(x: number) {
  logEvent('scrolled', Math.round(x))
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
    @update-prop="setProp($event.key as keyof HorizontalScrollerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="hscroller-stage">
      <HorizontalScroller
        v-model:scroll-position="scrollPosition"
        data-testid="demo-horizontal-scroller"
        class="hscroller-frame"
        :arrows="state.arrows"
        :no-wheel-scroll="state.noWheelScroll"
        :ui="{ contentClass: ({ defaults: d }: { defaults: { all: string } }) => `${d.all} gap-2 p-2` }"
        @scrolled="handleScrolled"
      >
        <div
          v-for="label in cards"
          :key="label"
          class="hscroller-card"
        >
          {{ label }}
        </div>
      </HorizontalScroller>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        scrollPosition: {{ Math.round(scrollPosition) }}px
      </span>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.hscroller-stage {
  display: flex;
  width: 100%;
  max-width: 28rem;
  flex-direction: column;
  gap: 0.75rem;
}

.hscroller-frame {
  width: 100%;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.hscroller-card {
  display: flex;
  height: 4.5rem;
  width: 7rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-ink);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
