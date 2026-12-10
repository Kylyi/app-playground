<script setup lang="ts">
import type { FactoryOpts } from 'imask'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type TextInputState = {
  label: string
  placeholder: string
  hint: string
  type: 'text' | 'password' | 'email'
  layout: 'regular' | 'inline' | 'label-inside'
  variant: 'outlined' | 'filled' | 'cell' | 'bare'
  size: 'sm' | 'md' | 'lg'
  clearable: boolean
  disabled: boolean
  readonly: boolean
  required: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'text-input')!

useHead({ title: meta.name })

const inputValue = ref('hello@gentl.io')

const defaults: TextInputState = {
  label: 'Email address',
  placeholder: 'name@company.com',
  hint: '',
  type: 'text',
  layout: 'regular',
  variant: 'outlined',
  size: 'md',
  clearable: true,
  disabled: false,
  readonly: false,
  required: false,
}

const presets: PlaygroundPreset<TextInputState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: { label: 'Email address', placeholder: 'name@company.com', type: 'text', layout: 'regular', variant: 'outlined', clearable: true },
  },
  {
    id: 'filled',
    label: 'Filled',
    props: { label: 'Email address', placeholder: 'name@company.com', type: 'text', layout: 'regular', variant: 'filled', clearable: true },
  },
  {
    id: 'password',
    label: 'Password',
    props: { label: 'Password', placeholder: 'Enter secret', type: 'password', layout: 'regular', clearable: false },
  },
  {
    id: 'label-inside',
    label: 'Label inside',
    props: { label: 'Full name', placeholder: 'Jane Doe', type: 'text', layout: 'label-inside', clearable: true },
  },
  {
    id: 'hint-required',
    label: 'Hint & Required',
    props: { label: 'Workspace slug', placeholder: 'my-team', hint: 'Used in public URLs', required: true, clearable: true },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: { label: 'Read-only field', disabled: true, clearable: false },
  },
]

const controls: PlaygroundControl<TextInputState>[] = [
  { key: 'label', type: 'text' },
  { key: 'placeholder', type: 'text' },
  { key: 'hint', type: 'text' },
  {
    key: 'type',
    type: 'select',
    options: [
      { label: 'text', value: 'text' },
      { label: 'email', value: 'email' },
      { label: 'password', value: 'password' },
    ],
  },
  {
    key: 'layout',
    type: 'select',
    options: [
      { label: 'regular', value: 'regular' },
      { label: 'inline', value: 'inline' },
      { label: 'label-inside', value: 'label-inside' },
    ],
  },
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'outlined', value: 'outlined' },
      { label: 'filled', value: 'filled' },
      { label: 'cell', value: 'cell' },
      { label: 'bare', value: 'bare' },
    ],
  },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
  { key: 'clearable', type: 'boolean' },
  { key: 'required', type: 'boolean' },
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
  tag: 'TextInput',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: string | number | null | undefined) {
  inputValue.value = String(val ?? '')
  logEvent('update:modelValue', inputValue.value)
}

// Section: Addons, IMask, readonly auto-copy & dirty tracking
const slugValue = ref('gentl-labs')
const invoiceCode = ref('20264812')
const apiToken = ref('gtl_live_84f1c2e9b70a4d3f')
const hideCopy = ref(false)
const baselineNote = ref('Quarterly rollout approved')
const trackedNote = ref('Quarterly rollout approved')

const invoiceMask: FactoryOpts = {
  mask: 'INV-0000-0000',
  lazy: false,
}

const isNoteDirty = computed(() => trackedNote.value !== baselineNote.value)

function generateSlug() {
  const suffixes = ['core', 'cloud', 'studio', 'design']
  const nextIndex = (suffixes.findIndex(item => slugValue.value.endsWith(item)) + 1) % suffixes.length
  slugValue.value = `gentl-${suffixes[nextIndex]}`
}

function revertTrackedNote() {
  trackedNote.value = baselineNote.value
}

function commitTrackedNote() {
  baselineNote.value = trackedNote.value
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
    @update-prop="setProp($event.key as keyof TextInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <TextInput
        data-testid="demo-text-input"
        :model-value="inputValue"
        :label="state.label"
        :placeholder="state.placeholder"
        :hint="state.hint || undefined"
        :type="state.type"
        :layout="state.layout"
        :variant="state.variant"
        :size="state.size"
        :clearable="state.clearable"
        :disabled="state.disabled"
        :readonly="state.readonly"
        :required="state.required"
        @update:model-value="handleUpdate"
      />
      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: "{{ inputValue }}"
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="addons-and-mask"
        title="Addons, IMask, readonly auto-copy & dirty tracking"
        description="Compose #prepend/#append slots, enforce IMask formatting, test built-in readonly copy, and track edits against originalValue."
      >
        <div class="features-grid">
          <div class="feature-card">
            <TextInput
              v-model="slugValue"
              label="Workspace handle (#prepend & #append)"
              placeholder="my-team"
              clearable
              :autofocus="false"
            >
              <template #prepend>
                <span
                  class="i-lucide:at-sign addon-icon"
                  aria-hidden="true"
                />
              </template>
              <template #append>
                <span class="addon-unit">.gentl.io</span>
                <Btn
                  label="Cycle"
                  size="xs"
                  outlined
                  no-uppercase
                  @click="generateSlug"
                />
              </template>
            </TextInput>
            <span class="model-readout">
              url: https://{{ slugValue || '—' }}.gentl.io
            </span>
          </div>

          <div class="feature-card">
            <TextInput
              v-model="invoiceCode"
              label="Invoice code (IMask)"
              hint="Format: INV-0000-0000"
              :mask="invoiceMask"
              clearable
              :autofocus="false"
            />
            <span class="model-readout">
              masked: {{ JSON.stringify(invoiceCode) }}
            </span>
          </div>

          <div class="feature-card">
            <TextInput
              :model-value="apiToken"
              label="API token (readonly auto-copy)"
              readonly
              :no-copy="hideCopy"
              :autofocus="false"
            />
            <div class="feature-actions">
              <Toggle
                v-model="hideCopy"
                label="noCopy"
                size="sm"
              />
            </div>
          </div>

          <div class="feature-card">
            <TextInput
              v-model="trackedNote"
              label="Release note (originalValue tracking)"
              :original-value="baselineNote"
              hint="Edit the value to reveal the modified indicator."
              :autofocus="false"
            />
            <div class="feature-actions">
              <span class="model-readout">
                dirty: {{ isNoteDirty }}
              </span>
              <div class="button-row">
                <Btn
                  label="Revert"
                  size="xs"
                  outlined
                  no-uppercase
                  :disabled="!isNoteDirty"
                  @click="revertTrackedNote"
                />
                <Btn
                  label="Commit baseline"
                  size="xs"
                  outlined
                  no-uppercase
                  :disabled="!isNoteDirty"
                  @click="commitTrackedNote"
                />
              </div>
            </div>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.input-stage {
  display: flex;
  width: 100%;
  max-width: 24rem;
  flex-direction: column;
  gap: 0.75rem;
}

.features-grid {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
  gap: 1.25rem;
}

.feature-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.feature-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.button-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.addon-icon {
  width: 1rem;
  height: 1rem;
  margin-left: 0.625rem;
  color: var(--color-subtle);
}

.addon-unit {
  font-size: 0.75rem;
  color: var(--color-subtle);
  white-space: nowrap;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
