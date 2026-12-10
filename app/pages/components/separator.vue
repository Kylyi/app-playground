<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type SeparatorState = {
  vertical: boolean
  spaced: boolean
  inset: boolean
  decorative: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'separator')!

useHead({ title: meta.name })

const defaults: SeparatorState = {
  vertical: false,
  spaced: false,
  inset: false,
  decorative: false,
}

const presets: PlaygroundPreset<SeparatorState>[] = [
  {
    id: 'horizontal',
    label: 'Horizontal',
    props: { vertical: false, spaced: false, inset: false, decorative: false },
  },
  {
    id: 'inset',
    label: 'Horizontal inset',
    props: { vertical: false, spaced: true, inset: true, decorative: false },
  },
  {
    id: 'vertical',
    label: 'Vertical',
    props: { vertical: true, spaced: false, inset: false, decorative: false },
  },
  {
    id: 'vertical-inset',
    label: 'Vertical inset',
    props: { vertical: true, spaced: true, inset: true, decorative: true },
  },
]

const controls: PlaygroundControl<SeparatorState>[] = [
  { key: 'vertical', type: 'boolean' },
  { key: 'spaced', type: 'boolean' },
  { key: 'inset', type: 'boolean' },
  { key: 'decorative', type: 'boolean' },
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
  tag: 'Separator',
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
    @update-prop="setProp($event.key as keyof SeparatorState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div
      class="separator-stage"
      :class="{ 'is-vertical': state.vertical }"
    >
      <div class="separator-block">
        Primary panel
      </div>
      <Separator
        data-testid="demo-separator"
        :vertical="state.vertical"
        :spaced="state.spaced"
        :inset="state.inset"
        :decorative="state.decorative"
      />
      <div class="separator-block">
        Secondary panel
      </div>
    </div>

    <template #sections>
      <PlaygroundSection
        id="compositions"
        title="Common compositions"
        description="Toolbar action dividers and inline labeled horizontal separators."
      >
        <div class="composition-grid">
          <div class="toolbar-demo">
            <Btn
              label="Cut"
              size="xs"
              no-uppercase
            />
            <Btn
              label="Copy"
              size="xs"
              no-uppercase
            />
            <Separator
              vertical
              inset
            />
            <Btn
              label="Paste"
              size="xs"
              no-uppercase
            />
          </div>

          <div class="labeled-divider-demo">
            <Separator>
              <span class="divider-badge">OR</span>
            </Separator>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.separator-stage {
  display: flex;
  width: 100%;
  max-width: 28rem;
  flex-direction: column;
  gap: 0.75rem;
  border-radius: 0.75rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 1rem;

  &.is-vertical {
    height: 4.5rem;
    flex-direction: row;
    align-items: stretch;
  }
}

.separator-block {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  color: var(--color-muted);
}

.composition-grid {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.toolbar-demo {
  display: inline-flex;
  height: 2.25rem;
  width: fit-content;
  align-items: stretch;
  gap: 0.5rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.25rem 0.5rem;
}

.labeled-divider-demo {
  width: 100%;
  max-width: 24rem;
  padding: 0.5rem 0;
}

.divider-badge {
  border-radius: 9999px;
  background-color: var(--color-surface);
  padding: 0 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-subtle);
}
</style>
