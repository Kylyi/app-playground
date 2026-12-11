<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type WysiwygState = {
  preset: 'full' | 'inline' | 'inlineRich'
  contentType: 'markdown' | 'html' | 'json' | 'text'
  placeholder: string
  readonly: boolean
  singleLine: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'wysiwyg')!

useHead({ title: meta.name })

const defaults: WysiwygState = {
  preset: 'full',
  contentType: 'markdown',
  placeholder: 'Write something…',
  readonly: false,
  singleLine: false,
}

const presets: PlaygroundPreset<WysiwygState>[] = [
  { id: 'full', label: 'Full editor', props: { preset: 'full', readonly: false, singleLine: false } },
  { id: 'inline-rich', label: 'Inline rich text', props: { preset: 'inlineRich', readonly: false, singleLine: true } },
  { id: 'readonly', label: 'Read-only', props: { preset: 'full', readonly: true, singleLine: false } },
]

const controls: PlaygroundControl<WysiwygState>[] = [
  {
    key: 'preset',
    type: 'select',
    options: [
      { label: 'full', value: 'full' },
      { label: 'inline', value: 'inline' },
      { label: 'inlineRich', value: 'inlineRich' },
    ],
  },
  {
    key: 'contentType',
    type: 'select',
    options: [
      { label: 'markdown', value: 'markdown' },
      { label: 'html', value: 'html' },
      { label: 'json', value: 'json' },
      { label: 'text', value: 'text' },
    ],
  },
  { key: 'placeholder', type: 'text' },
  { key: 'readonly', type: 'boolean' },
  { key: 'singleLine', type: 'boolean' },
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
  tag: 'Wysiwyg',
  defaults,
  presets,
  controls,
})

const model = ref<any>([
  '## Release notes',
  '',
  'The **Extended UI** layer runs on *UI 3.0* now.',
  '',
  '- Wysiwyg, MonacoEditor, Kanban',
  '- ImageZoomPreview',
  '',
  '> Tailwind 4 instead of UnoCSS.',
].join('\n'))

// A new content type starts from an empty value, as the editor reads the model in that format
watch(() => state.contentType, () => {
  model.value = undefined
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
    @update-prop="setProp($event.key as keyof WysiwygState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="wysiwyg-stage">
      <Wysiwyg
        :key="`${state.preset}-${state.contentType}`"
        v-model="model"
        data-testid="demo-wysiwyg"
        :preset="state.preset"
        :content-type="state.contentType"
        :placeholder="state.placeholder"
        :readonly="state.readonly"
        :single-line="state.singleLine"
        @update:model-value="logEvent('update:modelValue', $event)"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="value"
        title="Value"
        description="The model in the chosen content type."
      >
        <pre class="wysiwyg-value">{{ typeof model === 'string' ? model : JSON.stringify(model, null, 2) }}</pre>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.wysiwyg-stage {
  display: flex;
  width: 100%;
  max-width: 44rem;
  min-height: 14rem;
  flex-direction: column;
}

.wysiwyg-value {
  max-height: 16rem;
  overflow: auto;
  border-radius: 0.5rem;
  background-color: var(--color-surface-muted);
  padding: 0.75rem;
  font-size: 0.75rem;
  white-space: pre-wrap;
}
</style>
