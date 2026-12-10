<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type IconSize = 'sm' | 'md' | 'lg' | 'xl'

type IconRendererState = {
  name: string
  size: IconSize
}

const SIZE_CLASSES: Record<IconSize, string> = {
  sm: 'size-5',
  md: 'size-6',
  lg: 'size-8',
  xl: 'size-12',
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'icon-renderer')!

useHead({ title: meta.name })

const defaults: IconRendererState = {
  name: 'i-lucide:sparkles',
  size: 'lg',
}

const presets: PlaygroundPreset<IconRendererState>[] = [
  { id: 'lucide', label: 'Lucide', props: { name: 'i-lucide:sparkles', size: 'lg' } },
  {
    id: 'material',
    label: 'Material Symbols',
    props: { name: 'i-material-symbols:rocket-launch-outline', size: 'lg' },
  },
  { id: 'canonical', label: 'Canonical name', props: { name: 'lucide:compass', size: 'lg' } },
  { id: 'large', label: 'Large check', props: { name: 'i-lucide:circle-check', size: 'xl' } },
]

const controls: PlaygroundControl<IconRendererState>[] = [
  { key: 'name', type: 'text', placeholder: 'e.g. i-lucide:sparkles or lucide:compass' },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'sm (20px)', value: 'sm' },
      { label: 'md (24px)', value: 'md' },
      { label: 'lg (32px)', value: 'lg' },
      { label: 'xl (48px)', value: 'xl' },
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
  tag: 'IconRenderer',
  defaults,
  presets,
  controls,
})

const sizeClass = computed(() => SIZE_CLASSES[state.size])

const galleryIcons = [
  'i-lucide:sparkles',
  'i-lucide:compass',
  'i-lucide:layers',
  'i-lucide:terminal',
  'i-lucide:shield-check',
  'i-lucide:bell',
  'i-material-symbols:rocket-launch-outline',
  'i-material-symbols:palette-outline',
] as const

function pickIcon(iconName: string) {
  setProp('name', iconName)
  logEvent('select-icon', iconName)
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
    @update-prop="setProp($event.key as keyof IconRendererState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="icon-stage">
      <div class="icon-frame">
        <IconRenderer
          data-testid="demo-icon-renderer"
          :name="state.name"
          :class="sizeClass"
        />
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        {{ state.name || '(empty)' }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="gallery"
        title="Sample icons"
        description="Click any icon to load its identifier into IconRenderer."
      >
        <div class="icon-gallery">
          <button
            v-for="iconName in galleryIcons"
            :key="iconName"
            type="button"
            class="icon-tile"
            :class="{ 'is-active': state.name === iconName }"
            @click="pickIcon(iconName)"
          >
            <IconRenderer
              :name="iconName"
              class="size-6 shrink-0"
            />
            <span class="icon-tile-name">{{ iconName }}</span>
          </button>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.icon-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.icon-frame {
  display: flex;
  height: 5rem;
  width: 5rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.75rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  color: var(--color-primary-ink);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}

.icon-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: 0.625rem;
}

.icon-tile {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.5rem 0.75rem;
  color: var(--color-ink);
  cursor: pointer;
  text-align: left;
  transition: border-color 120ms ease;

  &:hover {
    border-color: var(--color-primary-line);
  }

  &.is-active {
    border-color: var(--color-primary);
    color: var(--color-primary-ink);
  }
}

.icon-tile-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
}
</style>
