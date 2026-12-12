<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type FileInputSimpleState = {
  label: string
  hint: string
  accept: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  multi: boolean
  useScroller: boolean
  maxChipsRows: number
  noDownloadButton: boolean
  readonly: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'file-input-simple')!

useHead({ title: meta.name })

const SAMPLE_FILES: IFile[] = [
  {
    id: 1,
    name: 'invoice-042.pdf',
    path: '/files/invoice-042.pdf',
    size: 132096,
    type: 'application/pdf',
  },
  {
    id: 2,
    name: 'contract-signed.docx',
    path: '/files/contract-signed.docx',
    size: 84992,
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  {
    id: 3,
    name: 'summary.csv',
    path: '/files/summary.csv',
    size: 12288,
    type: 'text/csv',
  },
]

const defaults: FileInputSimpleState = {
  label: 'Documents',
  hint: '',
  accept: '',
  size: 'md',
  layout: 'regular',
  multi: true,
  useScroller: false,
  maxChipsRows: 3,
  noDownloadButton: false,
  readonly: false,
  disabled: false,
}

const presets: PlaygroundPreset<FileInputSimpleState>[] = [
  {
    id: 'default',
    label: 'Multi chips',
    props: {
      label: 'Documents',
      multi: true,
      useScroller: false,
      maxChipsRows: 3,
      noDownloadButton: false,
      readonly: false,
      disabled: false,
    },
  },
  {
    id: 'scroller',
    label: 'Horizontal scroller',
    props: {
      label: 'Single-row files',
      multi: true,
      useScroller: true,
      noDownloadButton: false,
    },
  },
  {
    id: 'single',
    label: 'Single file',
    props: {
      label: 'Attachment',
      accept: '.pdf',
      multi: false,
      useScroller: false,
      noDownloadButton: true,
    },
  },
  {
    id: 'readonly',
    label: 'Read-only',
    props: {
      label: 'Submitted files',
      multi: true,
      readonly: true,
    },
  },
]

const controls: PlaygroundControl<FileInputSimpleState>[] = [
  { key: 'label', type: 'text' },
  { key: 'hint', type: 'text' },
  { key: 'accept', type: 'text', placeholder: '.pdf,.csv' },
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
  { key: 'multi', type: 'boolean' },
  { key: 'useScroller', type: 'boolean' },
  { key: 'maxChipsRows', type: 'number', min: 1 },
  { key: 'noDownloadButton', type: 'boolean' },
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
  tag: 'FileInputSimple',
  defaults,
  presets,
  controls,
})

const files = ref<Array<File | IFile | FileModel>>(
  state.multi ? [...SAMPLE_FILES] : [SAMPLE_FILES[0]!],
)

watch(() => state.multi, isMulti => {
  files.value = isMulti ? [...SAMPLE_FILES] : [SAMPLE_FILES[0]!]
})

const fileNames = computed(() => files.value.map(file => file.name ?? 'unnamed'))

function handleUpdate(val: Array<File | IFile | FileModel> | null | undefined) {
  files.value = val ?? []
  logEvent('update:modelValue', files.value.map(file => file.name))
}

function restoreSamples() {
  files.value = state.multi ? [...SAMPLE_FILES] : [SAMPLE_FILES[0]!]
  logEvent('restore-samples', fileNames.value)
}

// Section: Mixed gallery queue (image / PDF / CSV) with remove, add & restore
const { formatBytes } = useNumber()

const MIXED_QUEUE_DEFAULTS: IFile[] = [
  {
    id: 201,
    name: 'architecture-diagram.png',
    path: '/files/architecture-diagram.png',
    size: 198400,
    type: 'image/png',
  },
  {
    id: 202,
    name: 'audit-report.pdf',
    path: '/files/audit-report.pdf',
    size: 318976,
    type: 'application/pdf',
  },
  {
    id: 203,
    name: 'usage-export.csv',
    path: '/files/usage-export.csv',
    size: 14336,
    type: 'text/csv',
  },
]

const queueFiles = ref<Array<File | IFile | FileModel>>([...MIXED_QUEUE_DEFAULTS])
const queueUseScroller = ref(false)
const extraAttachmentIndex = ref(0)

function getQueueItemSize(file: File | IFile | FileModel): number {
  if (file instanceof FileModel) {
    return file.file.size
  }

  return file.size ?? 0
}

const queueTotalBytes = computed(() =>
  queueFiles.value.reduce((sum, item) => sum + getQueueItemSize(item), 0),
)

function appendSampleAttachment() {
  extraAttachmentIndex.value += 1
  queueFiles.value = [
    ...queueFiles.value,
    {
      id: 300 + extraAttachmentIndex.value,
      name: `release-notes-v${extraAttachmentIndex.value}.csv`,
      path: `/files/release-notes-v${extraAttachmentIndex.value}.csv`,
      size: 9216,
      type: 'text/csv',
    },
  ]
}

function restoreQueue() {
  queueFiles.value = [...MIXED_QUEUE_DEFAULTS]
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
    @update-prop="setProp($event.key as keyof FileInputSimpleState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <FileInputSimple
        data-testid="demo-file-input-simple"
        :model-value="files"
        :label="state.label"
        :hint="state.hint || undefined"
        :accept="state.accept || undefined"
        :size="state.size"
        :layout="state.layout"
        :multi="state.multi"
        :use-scroller="state.useScroller"
        :max-chips-rows="state.maxChipsRows"
        :no-download-button="state.noDownloadButton"
        :readonly="state.readonly"
        :disabled="state.disabled"
        @update:model-value="handleUpdate"
        @files-added="logEvent('filesAdded', $event.length)"
        @files-removed="logEvent('filesRemoved', $event.length)"
      />

      <div class="stage-footer">
        <span
          class="model-readout"
          data-testid="model-value"
        >
          v-model ({{ files.length }}): {{ JSON.stringify(fileNames) }}
        </span>

        <Btn
          v-if="!files.length"
          label="Restore sample files"
          size="xs"
          outlined
          no-uppercase
          @click="restoreSamples"
        />
      </div>
    </div>

    <template #sections>
      <PlaygroundSection
        id="mixed-gallery"
        title="Mixed attachment queue & manifest"
        description="Manage image, PDF, and CSV chips with live size accounting, optional single-row scroller, and restore workflow."
      >
        <div class="queue-wrap">
          <div class="queue-toolbar">
            <Btn
              label="Append CSV"
              icon="i-lucide:file-plus"
              size="xs"
              outlined
              no-uppercase
              @click="appendSampleAttachment"
            />
            <Btn
              label="Restore gallery"
              size="xs"
              outlined
              no-uppercase
              @click="restoreQueue"
            />
            <Toggle
              v-model="queueUseScroller"
              label="Single-row scroller"
              size="sm"
            />
          </div>

          <FileInputSimple
            v-model="queueFiles"
            label="Mixed attachments"
            hint="Click any chip's close icon to remove it, or append more attachments above."
            multi
            :use-scroller="queueUseScroller"
            :autofocus="false"
          >
            <template #append="{ clear }">
              <Btn
                label="Clear all"
                size="xs"
                outlined
                no-uppercase
                :disabled="!queueFiles.length"
                @click="clear(false)"
              />
            </template>
          </FileInputSimple>

          <ul
            v-if="queueFiles.length"
            class="manifest-list"
          >
            <li
              v-for="(item, idx) in queueFiles"
              :key="`${item.name}-${idx}`"
              class="manifest-row"
            >
              <span class="manifest-name">{{ item.name }}</span>
              <span class="manifest-meta">{{ item.type || 'unknown' }} · {{ formatBytes(getQueueItemSize(item)) }}</span>
            </li>
          </ul>

          <span class="model-readout">
            count: {{ queueFiles.length }} | total: {{ formatBytes(queueTotalBytes) }}
          </span>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.input-stage {
  display: flex;
  width: 100%;
  max-width: 28rem;
  flex-direction: column;
  gap: 0.75rem;
}

.queue-wrap {
  display: flex;
  width: 100%;
  max-width: 38rem;
  flex-direction: column;
  gap: 0.75rem;
}

.queue-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.manifest-list {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.manifest-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.375rem 0.625rem;
  font-size: 0.75rem;
}

.manifest-name {
  font-weight: 500;
  color: var(--color-ink);
}

.manifest-meta {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: var(--color-subtle);
}

.stage-footer {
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
