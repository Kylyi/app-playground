<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type MonacoLanguage = 'typescript' | 'json' | 'yaml' | 'css' | 'html' | 'sql'

type MonacoEditorState = {
  language: MonacoLanguage
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'monaco-editor')!

useHead({ title: meta.name })

const SAMPLES: Record<MonacoLanguage, string> = {
  typescript: 'type Task = { id: string, done: boolean }\n\nexport function openTasks(tasks: Task[]) {\n  return tasks.filter(task => !task.done)\n}\n',
  json: '{\n  "name": "@gentl/extended-ui",\n  "layers": ["ui", "utilities"]\n}\n',
  yaml: 'name: extended-ui\nextends:\n  - ui\n  - utilities\n',
  css: '.card {\n  border-radius: var(--radius);\n  color: var(--color-ink);\n}\n',
  html: '<section class="card">\n  <h2>Extended UI</h2>\n</section>\n',
  sql: 'select id, title\nfrom task\nwhere done = false\norder by created_at desc;\n',
}

const defaults: MonacoEditorState = {
  language: 'typescript',
  readonly: false,
}

const presets: PlaygroundPreset<MonacoEditorState>[] = [
  { id: 'typescript', label: 'TypeScript', props: { language: 'typescript', readonly: false } },
  { id: 'yaml', label: 'YAML', props: { language: 'yaml', readonly: false } },
  { id: 'readonly-sql', label: 'Read-only SQL', props: { language: 'sql', readonly: true } },
]

const controls: PlaygroundControl<MonacoEditorState>[] = [
  {
    key: 'language',
    type: 'select',
    options: Object.keys(SAMPLES).map(language => ({ label: language, value: language })),
  },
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
  clearEvents,
  logEvent,
} = usePlaygroundState({
  tag: 'MonacoEditor',
  defaults,
  presets,
  controls,
})

const code = ref(SAMPLES[state.language])

watch(() => state.language, language => {
  code.value = SAMPLES[language]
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
    @update-prop="setProp($event.key as keyof MonacoEditorState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="monaco-stage">
      <ClientOnly>
        <MonacoEditor
          :key="state.language"
          v-model="code"
          data-testid="demo-monaco-editor"
          :language="state.language"
          :readonly="state.readonly"
          @update:model-value="logEvent('update:modelValue', $event)"
        />
      </ClientOnly>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.monaco-stage {
  display: flex;
  width: 100%;
  max-width: 48rem;
  height: 20rem;
  flex-direction: column;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  overflow: hidden;
}
</style>
