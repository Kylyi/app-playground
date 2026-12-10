<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type MarqueeState = {
  duration: string
  gap: string
  repeat: number
  pauseOnHover: boolean
  reverse: boolean
  vertical: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'marquee')!

useHead({ title: meta.name })

const tickerItems = [
  'Nuxt 4',
  'Vue Vapor',
  'Tailwind CSS 4',
  'TypeScript',
  'Gentl UI',
  'Playwright',
]

const defaults: MarqueeState = {
  duration: '24s',
  gap: '1rem',
  repeat: 4,
  pauseOnHover: true,
  reverse: false,
  vertical: false,
}

const presets: PlaygroundPreset<MarqueeState>[] = [
  {
    id: 'horizontal',
    label: 'Horizontal',
    props: {
      duration: '24s',
      gap: '1rem',
      repeat: 4,
      pauseOnHover: true,
      reverse: false,
      vertical: false,
    },
  },
  {
    id: 'reverse',
    label: 'Reverse',
    props: {
      duration: '18s',
      gap: '1rem',
      repeat: 4,
      pauseOnHover: true,
      reverse: true,
      vertical: false,
    },
  },
  {
    id: 'vertical',
    label: 'Vertical',
    props: {
      duration: '16s',
      gap: '0.75rem',
      repeat: 4,
      pauseOnHover: true,
      reverse: false,
      vertical: true,
    },
  },
]

const controls: PlaygroundControl<MarqueeState>[] = [
  {
    key: 'duration',
    type: 'select',
    options: [
      { label: '10s (fast)', value: '10s' },
      { label: '16s', value: '16s' },
      { label: '24s (default)', value: '24s' },
      { label: '40s (slow)', value: '40s' },
    ],
  },
  {
    key: 'gap',
    type: 'select',
    options: [
      { label: '0.5rem', value: '0.5rem' },
      { label: '0.75rem', value: '0.75rem' },
      { label: '1rem', value: '1rem' },
      { label: '2rem', value: '2rem' },
    ],
  },
  { key: 'repeat', type: 'number', min: 2, max: 8, step: 1 },
  { key: 'pauseOnHover', type: 'boolean' },
  { key: 'reverse', type: 'boolean' },
  { key: 'vertical', type: 'boolean' },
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
  tag: 'Marquee',
  defaults,
  presets,
  controls,
})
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
    @update-prop="setProp($event.key as keyof MarqueeState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div
      class="marquee-frame"
      :class="{ 'marquee-frame--vertical': state.vertical }"
    >
      <Marquee
        data-testid="demo-marquee"
        :duration="state.duration"
        :gap="state.gap"
        :repeat="state.repeat"
        :pause-on-hover="state.pauseOnHover"
        :reverse="state.reverse"
        :vertical="state.vertical"
      >
        <Chip
          v-for="label in tickerItems"
          :key="label"
          :label
        />
      </Marquee>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.marquee-frame {
  width: 100%;
  max-width: 36rem;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.75rem;
}

.marquee-frame--vertical {
  display: flex;
  height: 14rem;
  max-width: 16rem;
  justify-content: center;
}
</style>
