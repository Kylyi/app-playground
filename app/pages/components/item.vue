<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ItemState = {
  tag: 'div' | 'button' | 'article'
  noHoverEffect: boolean
  readonly: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'item')!

useHead({ title: meta.name })

const defaults: ItemState = {
  tag: 'div',
  noHoverEffect: false,
  readonly: false,
  disabled: false,
}

const presets: PlaygroundPreset<ItemState>[] = [
  {
    id: 'interactive',
    label: 'Interactive',
    props: {
      tag: 'div',
      noHoverEffect: false,
      readonly: false,
      disabled: false,
    },
  },
  {
    id: 'button',
    label: 'Button tag',
    props: {
      tag: 'button',
      noHoverEffect: false,
      readonly: false,
      disabled: false,
    },
  },
  {
    id: 'readonly',
    label: 'Read-only',
    props: {
      tag: 'div',
      noHoverEffect: false,
      readonly: true,
      disabled: false,
    },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: {
      tag: 'div',
      noHoverEffect: false,
      readonly: false,
      disabled: true,
    },
  },
]

const controls: PlaygroundControl<ItemState>[] = [
  {
    key: 'tag',
    type: 'select',
    options: [
      { label: 'div', value: 'div' },
      { label: 'button', value: 'button' },
      { label: 'article', value: 'article' },
    ],
  },
  { key: 'noHoverEffect', type: 'boolean' },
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
  tag: 'Item',
  defaults,
  presets,
  controls,
})

const clickCount = ref(0)

const itemUi: IItemProps['ui'] = {
  containerClass: ({ defaults: d }) =>
    `${d.all} w-full justify-between border border-line bg-surface px-4 py-3 text-left`,
}

function handleItemClick() {
  if (state.disabled) {
    return
  }

  clickCount.value += 1
  logEvent('click', `${state.tag} (#${clickCount.value})`)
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
    @update-prop="setProp($event.key as keyof ItemState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="item-stage">
      <Item
        data-testid="demo-item"
        :tag="state.tag"
        :no-hover-effect="state.noHoverEffect"
        :readonly="state.readonly"
        :disabled="state.disabled"
        :ui="itemUi"
        @click="handleItemClick"
      >
        <div class="item-body">
          <div class="item-icon i-lucide:layers" />
          <div class="item-copy">
            <span class="item-title">
              Design Token Sync
            </span>
            <span class="item-subtitle">
              Click or hover to preview focus-helper feedback
            </span>
          </div>
        </div>
        <Chip label="Active" />
      </Item>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        clicks: {{ clickCount }} | tag: {{ state.tag }}
      </span>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.item-stage {
  display: flex;
  width: 100%;
  max-width: 28rem;
  flex-direction: column;
  gap: 0.75rem;
}

.item-body {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.item-icon {
  height: 1.25rem;
  width: 1.25rem;
  flex-shrink: 0;
  color: var(--color-primary-ink);
}

.item-copy {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.item-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.item-subtitle {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
