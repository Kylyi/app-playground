<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ChipInputState = {
  label: string
  placeholder: string
  hint: string
  dataType: 'string' | 'number'
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  clearable: boolean
  required: boolean
  readonly: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'chip-input')!

useHead({ title: meta.name })

const defaults: ChipInputState = {
  label: 'Tags',
  placeholder: 'Type value and press Enter...',
  hint: 'Separate strings with commas, semicolons, tabs, or newlines.',
  dataType: 'string',
  size: 'md',
  layout: 'regular',
  clearable: true,
  required: false,
  readonly: false,
  disabled: false,
}

const presets: PlaygroundPreset<ChipInputState>[] = [
  {
    id: 'strings',
    label: 'Text tags',
    props: {
      label: 'Tags',
      placeholder: 'Type value and press Enter...',
      hint: 'Separate strings with commas, semicolons, tabs, or newlines.',
      dataType: 'string',
      layout: 'regular',
      disabled: false,
      readonly: false,
    },
  },
  {
    id: 'numbers',
    label: 'Numeric values',
    props: {
      label: 'Port numbers / amounts',
      placeholder: 'Add number...',
      hint: 'Numeric mode preserves commas as separators; split with ; or newline.',
      dataType: 'number',
      layout: 'regular',
      disabled: false,
      readonly: false,
    },
  },
  {
    id: 'inline',
    label: 'Inline layout',
    props: {
      label: 'Keywords',
      placeholder: 'Add keyword...',
      layout: 'inline',
      size: 'sm',
      required: true,
    },
  },
  {
    id: 'readonly',
    label: 'Read-only',
    props: {
      label: 'Assigned labels',
      readonly: true,
      hint: 'Chip remove buttons are hidden in readonly mode.',
    },
  },
]

const controls: PlaygroundControl<ChipInputState>[] = [
  { key: 'label', type: 'text' },
  { key: 'placeholder', type: 'text' },
  { key: 'hint', type: 'text' },
  {
    key: 'dataType',
    type: 'select',
    options: [
      { label: 'string', value: 'string' },
      { label: 'number', value: 'number' },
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
  {
    key: 'layout',
    type: 'select',
    options: [
      { label: 'regular', value: 'regular' },
      { label: 'inline', value: 'inline' },
      { label: 'label-inside', value: 'label-inside' },
    ],
  },
  { key: 'clearable', type: 'boolean' },
  { key: 'required', type: 'boolean' },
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
  tag: 'ChipInput',
  defaults,
  presets,
  controls,
})

const tags = ref<Array<string | number>>(
  state.dataType === 'number' ? [100, 250.5, 1024] : ['vue', 'nuxt', 'vapor'],
)

watch(() => state.dataType, nextType => {
  if (nextType === 'number') {
    tags.value = [100, 250.5, 1024]
  } else {
    tags.value = ['vue', 'nuxt', 'vapor']
  }
})

function handleUpdate(val: Array<string | number> | undefined) {
  tags.value = val ?? []
  logEvent('update:modelValue', tags.value)
}

// Section: Tag editor with duplicate/whitespace guard, max limit & quick suggestions
const MAX_TAGS = 5
const DEFAULT_EDITOR_TAGS = ['accessibility', 'vapor']
const SUGGESTED_TAGS = ['accessibility', 'performance', 'vapor', 'ssr', 'typescript', 'i18n']

const editorTags = ref<string[]>([...DEFAULT_EDITOR_TAGS])
const duplicateFeedback = ref<string | null>(null)

const editorErrors = computed(() => {
  const issues: string[] = []

  if (editorTags.value.length > MAX_TAGS) {
    issues.push(`Select at most ${MAX_TAGS} tags (currently ${editorTags.value.length}).`)
  }

  if (duplicateFeedback.value) {
    issues.push(duplicateFeedback.value)
  }

  return issues.length ? issues : undefined
})

function handleEditorTagsUpdate(nextVal: Array<string | number> | undefined) {
  const raw = (nextVal ?? []).map(item => String(item).trim().toLowerCase()).filter(Boolean)
  const deduped = Array.from(new Set(raw))

  duplicateFeedback.value = deduped.length < raw.length
    ? 'Duplicate or empty tags were ignored automatically.'
    : null
  editorTags.value = deduped
}

function addSuggestedTag(tag: string) {
  if (editorTags.value.includes(tag)) {
    duplicateFeedback.value = `"${tag}" is already added.`

    return
  }

  duplicateFeedback.value = null
  editorTags.value = [...editorTags.value, tag]
}

function resetEditorTags() {
  editorTags.value = [...DEFAULT_EDITOR_TAGS]
  duplicateFeedback.value = null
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
    @update-prop="setProp($event.key as keyof ChipInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <ChipInput
        data-testid="demo-chip-input"
        :model-value="tags"
        :label="state.label"
        :placeholder="state.placeholder"
        :hint="state.hint || undefined"
        :data-type="state.dataType"
        :size="state.size"
        :layout="state.layout"
        :clearable="state.clearable"
        :required="state.required"
        :readonly="state.readonly"
        :disabled="state.disabled"
        @update:model-value="handleUpdate"
        @clear="logEvent('clear')"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(tags) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="tag-editor"
        title="Deduplicated tag editor with suggestions & max limit"
        description="Normalize and deduplicate typed or pasted tags, enforce a 5-tag maximum via dynamic errors, and insert quick suggestions."
      >
        <div class="editor-wrap">
          <ChipInput
            :model-value="editorTags"
            label="Topic tags (max 5)"
            placeholder="Type or paste comma-separated tags..."
            :hint="`${editorTags.length} / ${MAX_TAGS} tags used`"
            :errors="editorErrors"
            :autofocus="false"
            @update:model-value="handleEditorTagsUpdate"
          />

          <div class="suggestions-row">
            <span class="suggestions-label">Suggestions:</span>
            <Btn
              v-for="tag in SUGGESTED_TAGS"
              :key="tag"
              :label="`+ ${tag}`"
              size="xs"
              outlined
              no-uppercase
              :disabled="editorTags.includes(tag)"
              @click="addSuggestedTag(tag)"
            />
          </div>

          <div class="editor-footer">
            <span class="model-readout">
              tags ({{ editorTags.length }}): {{ JSON.stringify(editorTags) }}
            </span>
            <Btn
              label="Reset tags"
              size="xs"
              outlined
              no-uppercase
              @click="resetEditorTags"
            />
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

.editor-wrap {
  display: flex;
  width: 100%;
  max-width: 34rem;
  flex-direction: column;
  gap: 0.75rem;
}

.suggestions-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.suggestions-label {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-subtle);
}

.editor-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
