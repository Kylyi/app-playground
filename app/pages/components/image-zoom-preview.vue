<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ImageZoomPreviewState = {
  editable: boolean
  alt: string
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'image-zoom-preview')!

useHead({ title: meta.name })

const defaults: ImageZoomPreviewState = {
  editable: true,
  alt: 'Sample chart',
}

const presets: PlaygroundPreset<ImageZoomPreviewState>[] = [
  { id: 'drawing', label: 'With drawing', props: { editable: true } },
  { id: 'view-only', label: 'View only', props: { editable: false } },
]

const controls: PlaygroundControl<ImageZoomPreviewState>[] = [
  { key: 'editable', type: 'boolean' },
  { key: 'alt', type: 'text' },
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
  logEvent,
} = usePlaygroundState({
  tag: 'ImageZoomPreview',
  defaults,
  presets,
  controls,
})

// A small chart drawn as SVG, so the page needs no image file
const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
<rect width="960" height="540" fill="#f8fafc"/>
<g fill="#075985">
<rect x="120" y="300" width="100" height="160" rx="8"/>
<rect x="270" y="220" width="100" height="240" rx="8"/>
<rect x="420" y="260" width="100" height="200" rx="8"/>
<rect x="570" y="140" width="100" height="320" rx="8"/>
<rect x="720" y="90" width="100" height="370" rx="8"/>
</g>
<line x1="80" y1="460" x2="880" y2="460" stroke="#94a3b8" stroke-width="4"/>
<text x="80" y="60" font-family="sans-serif" font-size="36" fill="#0f172a">Weekly throughput</text>
</svg>`

const src = ref(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLE_SVG)}`)
const isOpen = ref(false)

function handleSave(dataUrl: string) {
  src.value = dataUrl
  logEvent('save', `${dataUrl.slice(0, 32)}…`)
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
    @update-prop="setProp($event.key as keyof ImageZoomPreviewState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="image-zoom-stage">
      <img
        :src
        :alt="state.alt"
        class="image-zoom-thumb"
      >
      <Btn
        label="Open preview"
        icon="i-lucide:zoom-in"
        size="sm"
        data-testid="demo-image-zoom-open"
        @click="isOpen = true"
      />
      <ClientOnly>
        <ImageZoomPreview
          v-model="isOpen"
          :src
          :alt="state.alt"
          :editable="state.editable"
          @save="handleSave"
        />
      </ClientOnly>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.image-zoom-stage {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
}

.image-zoom-thumb {
  width: 24rem;
  max-width: 100%;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
}
</style>
