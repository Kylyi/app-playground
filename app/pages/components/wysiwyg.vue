<script setup lang="ts">
import type { IWysiwygMention, IWysiwygMentionSection } from '#layers/extended-ui/app/types/wysiwyg-mention.type'
import { WYSIWYG_INLINE_SCOPE_CLASS } from '#layers/extended-ui/app/constants/wysiwyg-inline-scope.constant'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'
import {
  WYSIWYG_ARTICLE_MARKDOWN,
  WYSIWYG_SAMPLE_FILE,
  WYSIWYG_SAMPLE_HTML,
  WYSIWYG_SAMPLE_JSON,
  WYSIWYG_SAMPLE_MARKDOWN,
  wysiwygBigDocumentMarkdown,
} from '~/constants/wysiwyg-samples.constant'

type WysiwygState = {
  preset: 'full' | 'inline' | 'inlineRich'
  contentType: 'markdown' | 'html' | 'json' | 'text'
  sample: 'release' | 'article' | 'big'
  mentions: 'all' | 'people' | 'grouped' | 'template' | 'off'
  placeholder: string
  readonly: boolean
  singleLine: boolean
  allowFiles: boolean
  image: boolean
  preferInlineImage: boolean
  uploadFilesImmediately: boolean
  sinkPlacement: 'top' | 'bottom'
  sinkAlwaysVisible: boolean
  submitOnEnter: boolean
  emitOnBlur: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'wysiwyg')!

useHead({ title: meta.name })

const defaults: WysiwygState = {
  preset: 'full',
  contentType: 'markdown',
  sample: 'release',
  mentions: 'all',
  placeholder: 'Write something, type / for commands or @ to mention…',
  readonly: false,
  singleLine: false,
  allowFiles: true,
  image: true,
  preferInlineImage: true,
  uploadFilesImmediately: true,
  sinkPlacement: 'bottom',
  sinkAlwaysVisible: true,
  submitOnEnter: false,
  emitOnBlur: false,
}

const presets: PlaygroundPreset<WysiwygState>[] = [
  { id: 'full', label: 'Full editor', props: { ...defaults } },
  {
    id: 'comment',
    label: 'Comment box',
    props: {
      ...defaults,
      placeholder: 'Leave a comment… Enter sends, Shift+Enter adds a line',
      sinkPlacement: 'bottom',
      sinkAlwaysVisible: false,
      submitOnEnter: true,
    },
  },
  {
    id: 'template',
    label: 'Template field',
    props: {
      ...defaults,
      preset: 'inline',
      contentType: 'text',
      mentions: 'template',
      placeholder: 'Type @ to insert a variable',
      singleLine: true,
    },
  },
  {
    id: 'inline-rich',
    label: 'Inline rich text',
    props: { ...defaults, preset: 'inlineRich', contentType: 'text', mentions: 'off', singleLine: true, placeholder: 'Write something…' },
  },
  { id: 'readonly', label: 'Read-only', props: { ...defaults, readonly: true } },
  { id: 'text-around-images', label: 'Text around images', props: { ...defaults, sample: 'article' } },
  { id: 'big-document', label: 'Big document', props: { ...defaults, sample: 'big' } },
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
  {
    key: 'sample',
    type: 'select',
    options: [
      { label: 'release notes', value: 'release' },
      { label: 'text around images (markdown)', value: 'article' },
      { label: '3000 paragraphs (markdown)', value: 'big' },
    ],
  },
  {
    key: 'mentions',
    type: 'select',
    options: [
      { label: '@ people + # grouped', value: 'all' },
      { label: '@ people', value: 'people' },
      { label: '# grouped', value: 'grouped' },
      { label: '@ {{ variables }}', value: 'template' },
      { label: 'off', value: 'off' },
    ],
  },
  { key: 'placeholder', type: 'text' },
  { key: 'readonly', type: 'boolean' },
  { key: 'singleLine', type: 'boolean' },
  { key: 'allowFiles', type: 'boolean' },
  { key: 'image', type: 'boolean' },
  { key: 'preferInlineImage', type: 'boolean' },
  { key: 'uploadFilesImmediately', type: 'boolean' },
  {
    key: 'sinkPlacement',
    type: 'select',
    options: [
      { label: 'bottom', value: 'bottom' },
      { label: 'top', value: 'top' },
    ],
  },
  { key: 'sinkAlwaysVisible', type: 'boolean' },
  { key: 'submitOnEnter', type: 'boolean' },
  { key: 'emitOnBlur', type: 'boolean' },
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

// Mentions
// Stand-ins for what an app loads from its API
const PEOPLE = [
  { id: 'ada', label: 'Ada Lovelace' },
  { id: 'grace', label: 'Grace Hopper' },
  { id: 'margaret', label: 'Margaret Hamilton' },
  { id: 'katherine', label: 'Katherine Johnson' },
  { id: 'alan', label: 'Alan Turing' },
  { id: 'linus', label: 'Linus Torvalds' },
]

const TASKS = [
  { id: 'gen-12', label: 'Port Wysiwyg to Tailwind 4' },
  { id: 'gen-14', label: 'Kanban drag and drop' },
  { id: 'gen-21', label: 'Monaco loses diagnostics after a language switch' },
  { id: 'gen-23', label: 'Split Extended UI into its own repository' },
  { id: 'gen-30', label: 'Write the 3.0 breaking-changes guide' },
]

const DOCS = [
  { id: 'colour-roles', label: 'Colour roles', description: 'UI · docs', icon: 'i-lucide:file-text' },
  { id: 'breaking-changes', label: 'Breaking changes in 3.0', description: 'UI · docs', icon: 'i-lucide:file-text' },
  { id: 'kanban-api', label: 'Kanban API', description: 'Extended UI · docs', icon: 'i-lucide:file-code' },
]

const TAGS = ['bug', 'design', 'docs', 'performance', 'regression'].map(tag => ({
  id: tag,
  label: tag,
  icon: 'i-lucide:hash',
}))

const VARIABLES = [
  { id: 'user.value.firstName', label: 'user.firstName' },
  { id: 'user.value.lastName', label: 'user.lastName' },
  { id: 'user.value.email', label: 'user.email' },
  { id: 'task.value.name', label: 'task.name' },
  { id: 'task.value.dueDate', label: 'task.dueDate' },
]

function search<T extends { label: string, description?: string }>(rows: T[], term: string, limit = rows.length) {
  const needle = term.trim().toLowerCase()

  return rows
    .filter(row => !needle || `${row.label} ${row.description ?? ''}`.toLowerCase().includes(needle))
    .slice(0, limit)
}

// A short wait, as an API would take
function later<T>(value: T) {
  return new Promise<T>(resolve => setTimeout(resolve, 150, value))
}

const peopleMention: IWysiwygMention = {
  char: '@',
  type: 'person',
  loadData: { payloadKey: null, fnc: () => later(PEOPLE) },
}

const groupedSections: IWysiwygMentionSection[] = [
  {
    type: 'task',
    label: 'Tasks',
    icon: 'i-lucide:clipboard-check',
    moreLabel: 'All tasks',
    loadData: ({ search: term, limit }) => later(search(TASKS, term, limit).map(task => ({ ...task, icon: 'i-lucide:clipboard-check' }))),
  },
  {
    type: 'doc',
    label: 'Docs',
    icon: 'i-lucide:book-open',
    loadData: ({ search: term, limit }) => later(search(DOCS, term, limit)),
  },
  {
    type: 'tag',
    label: 'Tags',
    icon: 'i-lucide:tag',
    loadData: ({ search: term, limit }) => later(search(TAGS, term, limit)),
  },
]

const groupedMention: IWysiwygMention = {
  char: '#',
  type: 'reference',
  sections: groupedSections,
}

// `{{ path }}` in the stored text shows as a mention
const templateMention: IWysiwygMention = {
  char: '@',
  type: 'variable',
  loadData: { payloadKey: null, fnc: () => later(VARIABLES) },
  text: {
    pattern: /\{\{([\s\S]+?)\}\}/g,
    parse: match => {
      const id = match[1]!.trim()

      return id && !id.includes('{{') ? { id, label: id.replace(/\.value(?=\.|$)/g, '') } : undefined
    },
    serialize: ({ id }) => `{{ ${id} }}`,
  },
}

const mentions = computed<IWysiwygMention[]>(() => {
  switch (state.mentions) {
    case 'all':
      return [peopleMention, groupedMention]
    case 'people':
      return [peopleMention]
    case 'grouped':
      return [groupedMention]
    case 'template':
      return [templateMention]
    default:
      return []
  }
})

// Content
// One sample per content type, each with every node and mark (`constants/wysiwyg-samples.constant.ts`):
// the editor reads the model in the chosen format
const SAMPLES: Record<WysiwygState['contentType'], () => any> = {
  markdown: () => WYSIWYG_SAMPLE_MARKDOWN,
  html: () => WYSIWYG_SAMPLE_HTML,
  json: () => structuredClone(WYSIWYG_SAMPLE_JSON),
  text: () => state.preset === 'inlineRich'
    ? 'Make it <b>bold</b>, <span style="color: #2563eb">blue</span> or <i>italic</i>.'
    : state.mentions === 'template'
      ? 'Hi {{ user.value.firstName }}, your task {{ task.value.name }} is due on {{ task.value.dueDate }}.'
      : 'Plain text, with line breaks kept as they are.',
}

// The other samples show one thing (text on both sides of an image, a long document) and are markdown only
function sampleContent() {
  if (state.preset === 'full' && state.contentType === 'markdown') {
    if (state.sample === 'article') {
      return WYSIWYG_ARTICLE_MARKDOWN
    }

    if (state.sample === 'big') {
      return wysiwygBigDocumentMarkdown()
    }
  }

  return SAMPLES[state.contentType]()
}

const model = ref<any>(sampleContent())

// The sample's attached file, so its chip shows its size
const sampleFiles = () => [{ ...WYSIWYG_SAMPLE_FILE }]
const files = ref<Array<File | IFile | FileModel>>(sampleFiles())

// A new content type or mention style starts from its own sample
watch(() => [state.contentType, state.mentions, state.preset, state.sample], () => {
  model.value = sampleContent()
})

function resetContent() {
  model.value = sampleContent()
  files.value = sampleFiles()
}

// Options Tiptap reads when the editor is created: a change makes a new editor
const editorKey = computed(() => [
  state.preset,
  state.contentType,
  state.mentions,
  state.allowFiles,
  state.image,
  state.submitOnEnter,
  state.emitOnBlur,
].join('-'))

const modifiers = computed(() => ({
  preferInlineImage: state.preferInlineImage,
  uploadFilesImmediately: state.uploadFilesImmediately,
}))

const sinkProps = computed(() => ({
  placement: state.sinkPlacement,
  alwaysVisible: state.sinkAlwaysVisible,
}))

const fileRows = computed(() => files.value.map(file => {
  if (file instanceof FileModel) {
    return {
      name: file.file.name,
      size: file.file.size,
      state: file.hasError ? 'failed' : file.isUploaded ? 'uploaded' : file.isUploading ? `uploading ${file.uploadProgress}%` : 'not uploaded',
      path: file.path,
    }
  }

  if (file instanceof File) {
    return { name: file.name, size: file.size, state: 'not uploaded', path: undefined }
  }

  const uploaded = file as IFile

  return { name: uploaded.name, size: uploaded.size, state: 'uploaded', path: uploaded.path }
}))

const { formatBytes } = useNumber()

// Inline presets
// `WysiwygInline` is the one-line editor: no toolbar, a text model. `inlineRich` leaves its formatting controls to the
// host app, here a small bar marked with `WYSIWYG_INLINE_SCOPE_CLASS` so a click in it keeps the editor editing.
const isInline = computed(() => state.preset !== 'full')
const inlineEl = useTemplateRef<{ formatting?: any }>('inlineEl')

const INLINE_MARKS = [
  { mark: 'bold', icon: 'i-lucide:bold' },
  { mark: 'italic', icon: 'i-lucide:italic' },
  { mark: 'underline', icon: 'i-lucide:underline' },
  { mark: 'strike', icon: 'i-lucide:strikethrough' },
] as const

const INLINE_COLORS = ['#dc2626', '#2563eb', '#16a34a']

function isMarkActive(mark: string) {
  return inlineEl.value?.formatting?.state.value?.marks?.[mark] === true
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
    @update-prop="setProp($event.key as keyof WysiwygState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="wysiwyg-stage">
      <template v-if="isInline">
        <div
          v-if="state.preset === 'inlineRich'"
          class="inline-toolbar"
          :class="WYSIWYG_INLINE_SCOPE_CLASS"
        >
          <Btn
            v-for="item in INLINE_MARKS"
            :key="item.mark"
            size="sm"
            :icon="item.icon"
            :class="{ 'is-active': isMarkActive(item.mark) }"
            @mousedown.prevent
            @click="inlineEl?.formatting?.toggle(item.mark)"
          />

          <span class="inline-toolbar__divider" />

          <button
            v-for="color in INLINE_COLORS"
            :key="color"
            type="button"
            class="inline-toolbar__swatch"
            :style="{ backgroundColor: color }"
            :aria-label="`Colour ${color}`"
            @mousedown.prevent
            @click="inlineEl?.formatting?.setStyle('color', color)"
          />

          <Btn
            size="sm"
            icon="i-lucide:remove-formatting"
            @mousedown.prevent
            @click="inlineEl?.formatting?.clear()"
          />
        </div>

        <WysiwygInline
          ref="inlineEl"
          :key="editorKey"
          v-model="model"
          data-testid="demo-wysiwyg"
          content-type="text"
          :preset="state.preset"
          :placeholder="state.placeholder"
          :readonly="state.readonly"
          :single-line="state.singleLine"
          :mentions
          :emit-on-blur="state.emitOnBlur"
          :ui="{ contentClass: () => 'inline-field' }"
          @update:model-value="logEvent('update:modelValue', $event)"
          @blur="logEvent('blur', '')"
        />
      </template>

      <Wysiwyg
        v-else
        :key="editorKey"
        v-model="model"
        v-model:files="files"
        data-testid="demo-wysiwyg"
        :preset="state.preset"
        :content-type="state.contentType"
        :placeholder="state.placeholder"
        :readonly="state.readonly"
        :single-line="state.singleLine"
        :mentions
        :allow-files="state.allowFiles"
        :image="state.image"
        :modifiers
        :sink-props
        :submit-on-enter="state.submitOnEnter"
        :emit-on-blur="state.emitOnBlur"
        @update:model-value="logEvent('update:modelValue', $event)"
        @update:files="logEvent('update:files', `${$event?.length ?? 0} file(s)`)"
        @submit="logEvent('submit', $event.content)"
        @blur="logEvent('blur', '')"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="value"
        title="Value"
        description="The model in the chosen content type, and the files the editor holds."
      >
        <div class="flex flex-col gap-3">
          <div class="flex items-center gap-2">
            <Btn
              size="sm"
              label="Reset content"
              icon="i-lucide:rotate-ccw"
              data-testid="demo-wysiwyg-reset"
              @click="resetContent"
            />

            <Btn
              size="sm"
              label="Clear"
              icon="i-lucide:eraser"
              @click="model = undefined"
            />
          </div>

          <pre
            class="wysiwyg-value"
            data-testid="demo-wysiwyg-value"
          >{{ typeof model === 'string' ? model : JSON.stringify(model, null, 2) }}</pre>

          <table
            v-if="fileRows.length"
            class="wysiwyg-files"
            data-testid="demo-wysiwyg-files"
          >
            <thead>
              <tr>
                <th>File</th>
                <th>Size</th>
                <th>State</th>
                <th>Path</th>
              </tr>
            </thead>

            <tbody>
              <tr
                v-for="(row, idx) in fileRows"
                :key="idx"
              >
                <td>{{ row.name }}</td>
                <td>{{ formatBytes(row.size ?? 0) }}</td>
                <td>{{ row.state }}</td>
                <td class="font-mono">
                  {{ row.path ?? '–' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.wysiwyg-stage {
  display: flex;
  width: 100%;
  max-width: 48rem;
  min-height: 16rem;
  flex-direction: column;
}

:deep(.inline-field) {
  border: 1px solid var(--color-line);
  border-radius: var(--radius-custom);
  background-color: var(--color-surface);
  padding: calc(var(--spacing) * 1.5) calc(var(--spacing) * 2.5);
}

.inline-toolbar {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) * 1);
  margin-bottom: calc(var(--spacing) * 2);

  .is-active {
    color: var(--color-primary);
  }

  &__divider {
    width: 1px;
    height: calc(var(--spacing) * 5);
    margin-inline: calc(var(--spacing) * 1);
    background-color: var(--color-line);
  }

  &__swatch {
    width: calc(var(--spacing) * 5);
    height: calc(var(--spacing) * 5);
    border: 2px solid var(--color-surface);
    border-radius: 9999px;
    box-shadow: 0 0 0 1px var(--color-line);
    cursor: pointer;
  }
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

.wysiwyg-files {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-xs);

  th,
  td {
    border-bottom: 1px solid var(--color-line);
    padding: calc(var(--spacing) * 1.5) calc(var(--spacing) * 2);
    text-align: left;
  }

  th {
    color: var(--color-muted);
    font-weight: var(--font-weight-medium);
  }
}
</style>
