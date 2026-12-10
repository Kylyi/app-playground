<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type VerticalScrollerState = {
  arrows: 'inside' | 'outside'
  itemCount: number
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'vertical-scroller')!

useHead({ title: meta.name })

const scrollPosition = ref(0)

const defaults: VerticalScrollerState = {
  arrows: 'inside',
  itemCount: 14,
}

const presets: PlaygroundPreset<VerticalScrollerState>[] = [
  {
    id: 'inside',
    label: 'Inside arrows',
    props: { arrows: 'inside', itemCount: 14 },
  },
  {
    id: 'outside',
    label: 'Outside arrows',
    props: { arrows: 'outside', itemCount: 14 },
  },
  {
    id: 'fits',
    label: 'No overflow',
    props: { arrows: 'outside', itemCount: 3 },
  },
]

const controls: PlaygroundControl<VerticalScrollerState>[] = [
  {
    key: 'arrows',
    type: 'select',
    options: [
      { label: 'inside', value: 'inside' },
      { label: 'outside', value: 'outside' },
    ],
  },
  { key: 'itemCount', type: 'number', min: 2, max: 24, step: 1 },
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
  tag: 'VerticalScroller',
  defaults,
  presets,
  controls,
})

const rows = computed(() => {
  const count = Math.max(1, Math.min(24, Number(state.itemCount) || 1))

  return Array.from({ length: count }, (_, idx) => ({
    id: idx + 1,
    label: `Row ${idx + 1}`,
    meta: `Item #${100 + idx}`,
  }))
})

function handleScrolled(y: number) {
  logEvent('scrolled', Math.round(y))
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
    @update-prop="setProp($event.key as keyof VerticalScrollerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="vscroller-stage">
      <VerticalScroller
        v-model:scroll-position="scrollPosition"
        data-testid="demo-vertical-scroller"
        class="vscroller-frame"
        :arrows="state.arrows"
        :ui="{ contentClass: ({ defaults: d }: { defaults: { all: string } }) => `${d.all} gap-2 p-2` }"
        @scrolled="handleScrolled"
      >
        <div
          v-for="row in rows"
          :key="row.id"
          class="vscroller-row"
        >
          <span>{{ row.label }}</span>
          <span class="vscroller-meta">{{ row.meta }}</span>
        </div>
      </VerticalScroller>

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
.vscroller-stage {
  display: flex;
  width: 100%;
  max-width: 26rem;
  flex-direction: column;
  gap: 0.75rem;
}

.vscroller-frame {
  height: 15rem;
  width: 100%;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.vscroller-row {
  display: flex;
  min-height: 2.75rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.5rem 0.75rem;
  font-size: 0.875rem;
  color: var(--color-ink);
}

.vscroller-meta {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
