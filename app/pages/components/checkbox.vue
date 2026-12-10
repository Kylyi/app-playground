<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type CheckboxState = {
  label: string
  color: 'primary' | 'secondary' | 'positive' | 'warning' | 'negative' | 'info'
  size: 'xs' | 'sm' | 'md' | 'lg'
  indeterminate: boolean
  readonly: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'checkbox')!

useHead({ title: meta.name })

const checked = ref<boolean | null>(true)

const defaults: CheckboxState = {
  label: 'Accept terms and conditions',
  color: 'primary',
  size: 'md',
  indeterminate: false,
  readonly: false,
  disabled: false,
}

const presets: PlaygroundPreset<CheckboxState>[] = [
  { id: 'default', label: 'Primary', props: { label: 'Accept terms and conditions', color: 'primary', size: 'md', disabled: false } },
  { id: 'positive', label: 'Positive', props: { label: 'Auto-sync enabled', color: 'positive', size: 'md', disabled: false } },
  { id: 'indeterminate', label: 'Indeterminate', props: { label: 'Select all items', color: 'primary', indeterminate: true, disabled: false } },
  { id: 'disabled', label: 'Disabled', props: { label: 'Locked setting', color: 'primary', disabled: true } },
]

const controls: PlaygroundControl<CheckboxState>[] = [
  { key: 'label', type: 'text' },
  {
    key: 'color',
    type: 'select',
    options: [
      { label: 'primary', value: 'primary' },
      { label: 'secondary', value: 'secondary' },
      { label: 'positive', value: 'positive' },
      { label: 'warning', value: 'warning' },
      { label: 'negative', value: 'negative' },
      { label: 'info', value: 'info' },
    ],
  },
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
  { key: 'indeterminate', type: 'boolean' },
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
  tag: 'Checkbox',
  defaults,
  presets,
  controls,
})

watch(() => state.indeterminate, isIndeterminate => {
  if (isIndeterminate) {
    checked.value = null
  } else if (checked.value === null) {
    checked.value = true
  }
})

function handleUpdate(val: boolean | null | undefined) {
  checked.value = val === undefined ? false : val
  logEvent('update:modelValue', checked.value)
}

// Section: Parent "Select all" tri-state group controlling 3 child checkboxes
type PermissionItem = {
  id: string
  label: string
  checked: boolean
}

const permissions = ref<PermissionItem[]>([
  { id: 'read', label: 'Read workspace projects', checked: true },
  { id: 'deploy', label: 'Trigger production deployments', checked: false },
  { id: 'billing', label: 'Manage invoices & seats', checked: true },
])

const selectedCount = computed(() => permissions.value.filter(item => item.checked).length)

const selectAllState = computed<boolean | null>(() => {
  if (selectedCount.value === 0) {
    return false
  }

  if (selectedCount.value === permissions.value.length) {
    return true
  }

  return null
})

function handleSelectAll(nextVal: boolean | null | undefined) {
  const checkAll = nextVal === true

  for (const item of permissions.value) {
    item.checked = checkAll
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
    @update-prop="setProp($event.key as keyof CheckboxState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stage-stack">
      <Checkbox
        data-testid="demo-checkbox"
        :model-value="checked"
        :label="state.label"
        :color="state.color"
        :size="state.size"
        :indeterminate="state.indeterminate"
        :readonly="state.readonly"
        :disabled="state.disabled"
        @update:model-value="handleUpdate"
      />
      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(checked) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="indeterminate-group"
        title="Select-all tri-state checklist"
        description="Synchronize a parent Select-all Checkbox (null / true / false) with 3 child permissions and an #append count badge."
      >
        <div class="group-stack">
          <div class="group-parent">
            <Checkbox
              :model-value="selectAllState"
              label="Select all permissions"
              @update:model-value="handleSelectAll"
            >
              <template #append>
                <span class="count-pill">
                  {{ selectedCount }} / {{ permissions.length }}
                </span>
              </template>
            </Checkbox>
          </div>

          <div class="group-children">
            <Checkbox
              v-for="item in permissions"
              :key="item.id"
              v-model="item.checked"
              :label="item.label"
              size="sm"
            />
          </div>

          <span class="model-readout">
            parent: {{ JSON.stringify(selectAllState) }} | selected: {{ JSON.stringify(permissions.filter(p => p.checked).map(p => p.id)) }}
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

.count-pill {
  margin-left: 0.5rem;
  border-radius: 999px;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  color: var(--color-muted);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
