<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type LoaderState = {
  variant: 'block' | 'inline'
  size: 'xs' | 'xm' | 'sm' | 'md' | 'lg' | 'xl'
  color: string
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'loader')!

useHead({ title: meta.name })

const defaults: LoaderState = {
  variant: 'block',
  size: 'md',
  color: '',
}

const presets: PlaygroundPreset<LoaderState>[] = [
  { id: 'block', label: 'Block', props: { variant: 'block', size: 'md', color: '' } },
  { id: 'inline', label: 'Inline', props: { variant: 'inline', size: 'md', color: '' } },
  { id: 'large', label: 'Large', props: { variant: 'block', size: 'xl', color: '' } },
  { id: 'emerald', label: 'Emerald', props: { variant: 'block', size: 'lg', color: 'fill-emerald-500' } },
]

const controls: PlaygroundControl<LoaderState>[] = [
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'block', value: 'block' },
      { label: 'inline', value: 'inline' },
    ],
  },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'xs', value: 'xs' },
      { label: 'xm', value: 'xm' },
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
      { label: 'xl', value: 'xl' },
    ],
  },
  {
    key: 'color',
    type: 'select',
    options: [
      { label: 'Default (primary)', value: '' },
      { label: 'Primary ink', value: 'fill-primary-ink' },
      { label: 'Emerald', value: 'fill-emerald-500' },
      { label: 'Amber', value: 'fill-amber-500' },
      { label: 'Rose', value: 'fill-rose-500' },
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
  clearEvents,
} = usePlaygroundState({
  tag: 'Loader',
  defaults,
  presets,
  controls,
})

const siblingSizes = ['xs', 'sm', 'md', 'lg'] as const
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
    @update-prop="setProp($event.key as keyof LoaderState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="loader-stage">
      <Loader
        data-testid="demo-loader"
        :variant="state.variant"
        :size="state.size"
        :color="state.color || undefined"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="siblings"
        title="LoaderBlock & LoaderInline"
        description="Sibling components rendered directly across size presets."
      >
        <div class="sibling-grid">
          <div class="sibling-card">
            <span class="sibling-label">LoaderBlock</span>
            <div class="sibling-row">
              <div
                v-for="size in siblingSizes"
                :key="size"
                class="sibling-item"
              >
                <LoaderBlock :size />
                <span class="sibling-caption">{{ size }}</span>
              </div>
            </div>
          </div>

          <div class="sibling-card">
            <span class="sibling-label">LoaderInline</span>
            <div class="sibling-row">
              <div
                v-for="size in siblingSizes"
                :key="size"
                class="sibling-item"
              >
                <LoaderInline :size />
                <span class="sibling-caption">{{ size }}</span>
              </div>
            </div>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.loader-stage {
  display: flex;
  min-height: 6rem;
  align-items: center;
  justify-content: center;
}

.sibling-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 1rem;
}

.sibling-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.sibling-label {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-ink);
}

.sibling-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 1.25rem;
}

.sibling-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
}

.sibling-caption {
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
