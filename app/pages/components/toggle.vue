<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ToggleState = {
  label: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  contained: boolean
  allowIndeterminate: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'toggle')!

useHead({ title: meta.name })

const enabled = ref<boolean | null>(true)

const defaults: ToggleState = {
  label: 'Auto-save changes',
  size: 'md',
  contained: true,
  allowIndeterminate: false,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<ToggleState>[] = [
  { id: 'default', label: 'Default', props: { label: 'Auto-save changes', size: 'md', contained: true, disabled: false } },
  { id: 'uncontained', label: 'Uncontained', props: { label: 'Compact switch', size: 'md', contained: false, disabled: false } },
  { id: 'indeterminate', label: 'Tri-state', props: { label: 'Allow indeterminate', allowIndeterminate: true, disabled: false } },
  { id: 'disabled', label: 'Disabled', props: { label: 'Disabled switch', disabled: true } },
]

const controls: PlaygroundControl<ToggleState>[] = [
  { key: 'label', type: 'text' },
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
  { key: 'contained', type: 'boolean' },
  { key: 'allowIndeterminate', type: 'boolean' },
  { key: 'disabled', type: 'boolean' },
  { key: 'readonly', type: 'boolean' },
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
  tag: 'Toggle',
  defaults,
  presets,
  controls,
})

watch(() => state.allowIndeterminate, allowIndeterminate => {
  if (allowIndeterminate) {
    enabled.value = null
  } else if (enabled.value === null) {
    enabled.value = true
  }
})

function handleUpdate(val: boolean | null | undefined) {
  enabled.value = val === undefined ? false : val
  logEvent('update:modelValue', enabled.value)
}

// Section: Parent "Select all" tri-state group controlling 3 child toggles
type ChannelItem = {
  id: string
  label: string
  enabled: boolean
}

const channels = ref<ChannelItem[]>([
  { id: 'email', label: 'Email alerts', enabled: true },
  { id: 'push', label: 'Push notifications', enabled: true },
  { id: 'digest', label: 'Weekly digest', enabled: false },
])

const parentToggleState = computed<boolean | null>(() => {
  const activeCount = channels.value.filter(item => item.enabled).length

  if (activeCount === 0) {
    return false
  }

  if (activeCount === channels.value.length) {
    return true
  }

  return null
})

function handleParentToggle(nextVal: boolean | null | undefined) {
  const enableAll = nextVal === true

  for (const item of channels.value) {
    item.enabled = enableAll
  }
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
    @update-prop="setProp($event.key as keyof ToggleState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stage-stack">
      <Toggle
        data-testid="demo-toggle"
        :model-value="enabled"
        :label="state.label"
        :size="state.size"
        :contained="state.contained"
        :allow-indeterminate="state.allowIndeterminate"
        :disabled="state.disabled"
        :readonly="state.readonly"
        @update:model-value="handleUpdate"
      />
      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(enabled) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="indeterminate-group"
        title="Tri-state parent / child group"
        description="Drive a parent Select-all Toggle from 3 child channels with live null (indeterminate) / true / false synchronization."
      >
        <div class="group-stack">
          <div class="group-parent">
            <Toggle
              :model-value="parentToggleState"
              label="All notification channels"
              @update:model-value="handleParentToggle"
            />
          </div>

          <div class="group-children">
            <Toggle
              v-for="item in channels"
              :key="item.id"
              v-model="item.enabled"
              :label="item.label"
              size="sm"
            />
          </div>

          <span class="model-readout">
            parent: {{ JSON.stringify(parentToggleState) }} | active: {{ JSON.stringify(channels.filter(c => c.enabled).map(c => c.id)) }}
          </span>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.stage-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.group-stack {
  display: flex;
  max-width: 28rem;
  flex-direction: column;
  gap: 0.75rem;
}

.group-parent {
  border-bottom: 1px solid var(--color-line-soft);
  padding-bottom: 0.625rem;
}

.group-children {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding-left: 1.25rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
