<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type FileInputState = {
  label: string
  hint: string
  accept: string
  multi: boolean
  noPreview: boolean
  noDownloadButton: boolean
  readonly: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'file-input')!

useHead({ title: meta.name })

const sectionLinks = [
  { id: 'upload-lifecycle', title: 'Upload progress & file states' },
  { id: 'mixed-gallery', title: 'Mixed media gallery (image, PDF & CSV)' },
]

const PREVIEW_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="140" viewBox="0 0 240 140">',
  '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
  '<stop offset="0%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#10b981"/>',
  '</linearGradient></defs>',
  '<rect width="240" height="140" rx="14" fill="url(#g)"/>',
  '<circle cx="64" cy="54" r="20" fill="rgba(255,255,255,0.28)"/>',
  '<path d="M24 116 L88 64 L132 96 L168 62 L216 116 Z" fill="rgba(255,255,255,0.35)"/>',
  '</svg>',
].join('')

const BANNER_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="140" viewBox="0 0 240 140">',
  '<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1">',
  '<stop offset="0%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#ec4899"/>',
  '</linearGradient></defs>',
  '<rect width="240" height="140" rx="14" fill="url(#b)"/>',
  '<circle cx="176" cy="48" r="22" fill="rgba(255,255,255,0.26)"/>',
  '<path d="M18 118 L78 58 L126 94 L166 56 L222 118 Z" fill="rgba(255,255,255,0.32)"/>',
  '</svg>',
].join('')

const SAMPLE_PDF: IFile = {
  id: 1,
  name: 'quarterly-report.pdf',
  path: '/files/quarterly-report.pdf',
  size: 245760,
  type: 'application/pdf',
}

const SSR_SAMPLE_IMAGE: IFile = {
  id: 2,
  name: 'brand-cover.svg',
  path: '',
  size: PREVIEW_SVG.length,
  type: 'image/svg+xml',
}

function createSampleImageFile(name = 'brand-cover.svg', svg = PREVIEW_SVG): FileModel {
  const file = new File([svg], name, { type: 'image/svg+xml' })
  const model = new FileModel({ file })
  model.uploadProgress = 100
  model.uploadedFile = {
    filepath: `/files/${name}`,
    newFilename: name,
    originalFilename: name,
    mimetype: 'image/svg+xml',
    size: file.size,
  }

  return model
}

function createPrimarySamples(isMulti: boolean, withClientPreview: boolean): Array<File | IFile | FileModel> {
  if (!isMulti) {
    return [SAMPLE_PDF]
  }

  const imageItem: IFile | FileModel = withClientPreview && import.meta.client
    ? createSampleImageFile('brand-cover.svg', PREVIEW_SVG)
    : SSR_SAMPLE_IMAGE

  return [SAMPLE_PDF, imageItem]
}

const defaults: FileInputState = {
  label: 'Attachments',
  hint: 'Drag files here or click to browse. Toggle noPreview to switch image thumbnails to icons.',
  accept: '',
  multi: true,
  noPreview: false,
  noDownloadButton: false,
  readonly: false,
  disabled: false,
}

const presets: PlaygroundPreset<FileInputState>[] = [
  {
    id: 'multi',
    label: 'Multi-file',
    props: {
      label: 'Attachments',
      hint: 'Drag files here or click to browse. Toggle noPreview to switch image thumbnails to icons.',
      multi: true,
      noPreview: false,
      noDownloadButton: false,
      readonly: false,
      disabled: false,
    },
  },
  {
    id: 'single',
    label: 'Single file',
    props: {
      label: 'Primary document',
      accept: '.pdf,.csv',
      multi: false,
      noDownloadButton: false,
    },
  },
  {
    id: 'no-download',
    label: 'Icon only / No download',
    props: {
      label: 'Upload queue',
      multi: true,
      noPreview: true,
      noDownloadButton: true,
    },
  },
  {
    id: 'readonly',
    label: 'Read-only',
    props: {
      label: 'Archived files',
      multi: true,
      readonly: true,
    },
  },
]

const controls: PlaygroundControl<FileInputState>[] = [
  { key: 'label', type: 'text' },
  { key: 'hint', type: 'text' },
  { key: 'accept', type: 'text', placeholder: '.pdf,.png' },
  { key: 'multi', type: 'boolean' },
  { key: 'noPreview', type: 'boolean' },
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
  tag: 'FileInput',
  defaults,
  presets,
  controls,
})

const files = ref<Array<File | IFile | FileModel>>(
  createPrimarySamples(state.multi, false),
)

watch(() => state.multi, isMulti => {
  files.value = createPrimarySamples(isMulti, true)
})

const fileNames = computed(() => files.value.map(file => file.name ?? 'unnamed'))

function handleUpdate(val: Array<File | IFile | FileModel> | null | undefined) {
  files.value = val ?? []
  logEvent('update:modelValue', files.value.map(file => file.name))
}

function restoreSamples() {
  files.value = createPrimarySamples(state.multi, true)
  logEvent('restore-samples', fileNames.value)
}

// Section 1: Upload progress & lifecycle (FileModel states)
function makeLocalFileModel(options: {
  name: string
  type: string
  content: string
  progress: number
  hasError?: boolean
}): FileModel {
  const file = new File([options.content], options.name, { type: options.type })
  const model = new FileModel({ file })
  model.uploadProgress = options.progress
  model.hasError = Boolean(options.hasError)

  if (options.progress === 100 && !options.hasError) {
    model.uploadedFile = {
      filepath: `/files/${options.name}`,
      newFilename: options.name,
      originalFilename: options.name,
      mimetype: options.type,
      size: file.size,
    }
  }

  return model
}

function createUploadShowcaseFiles(withClientModels: boolean): Array<File | IFile | FileModel> {
  if (!withClientModels || !import.meta.client) {
    return [
      { id: 301, name: 'hero-banner.svg', path: '', size: BANNER_SVG.length, type: 'image/svg+xml' },
      { id: 302, name: 'product-demo.pdf', path: '', size: 184320, type: 'application/pdf' },
      { id: 303, name: 'release-notes.csv', path: '', size: 32768, type: 'text/csv' },
      { id: 304, name: 'corrupted-archive.zip', path: '', size: 912384, type: 'application/zip' },
    ]
  }

  return [
    makeLocalFileModel({
      name: 'hero-banner.svg',
      type: 'image/svg+xml',
      content: BANNER_SVG,
      progress: 100,
    }),
    makeLocalFileModel({
      name: 'product-demo.pdf',
      type: 'application/pdf',
      content: '%PDF-1.4 '.repeat(2400),
      progress: 64,
    }),
    makeLocalFileModel({
      name: 'release-notes.csv',
      type: 'text/csv',
      content: 'id,feature,status\n1,FileInput,ready\n'.repeat(320),
      progress: 0,
    }),
    makeLocalFileModel({
      name: 'corrupted-archive.zip',
      type: 'application/zip',
      content: 'PK'.repeat(4500),
      progress: 38,
      hasError: true,
    }),
  ]
}

const uploadFiles = ref<Array<File | IFile | FileModel>>(createUploadShowcaseFiles(false))
const isSimulatingUpload = ref(false)
const simulateFailureOnNext = ref(false)
const uploadQueueCounter = ref(0)
let uploadTimer: ReturnType<typeof setInterval> | null = null

function stopUploadSimulation() {
  if (uploadTimer) {
    clearInterval(uploadTimer)
    uploadTimer = null
  }

  isSimulatingUpload.value = false
}

const pendingUploadCount = computed(() =>
  uploadFiles.value.filter(
    item => item instanceof FileModel && !item.isUploaded && !item.hasError,
  ).length,
)

const failedUploadCount = computed(() =>
  uploadFiles.value.filter(item => item instanceof FileModel && item.hasError).length,
)

const uploadSummary = computed(() =>
  uploadFiles.value.map(item => {
    if (!(item instanceof FileModel)) {
      return `${item.name}: ready`
    }

    if (item.hasError) {
      return `${item.name}: failed`
    }

    if (item.isUploaded) {
      return `${item.name}: uploaded`
    }

    if (item.isUploading) {
      return `${item.name}: ${item.uploadProgress}%`
    }

    return `${item.name}: queued`
  }),
)

function startUploadSimulation() {
  if (isSimulatingUpload.value) {
    stopUploadSimulation()

    return
  }

  const targets = uploadFiles.value.filter(
    (item): item is FileModel => item instanceof FileModel && !item.isUploaded && !item.hasError,
  )

  if (!targets.length) {
    return
  }

  // Kick queued items to 8% immediately so progress bars appear on click
  for (const item of targets) {
    if (item.uploadProgress === 0) {
      item.uploadProgress = 8
    }
  }

  isSimulatingUpload.value = true
  let failTriggered = false

  uploadTimer = setInterval(() => {
    const active = uploadFiles.value.filter(
      (item): item is FileModel => item instanceof FileModel && !item.isUploaded && !item.hasError,
    )

    if (!active.length) {
      stopUploadSimulation()

      return
    }

    active.forEach((item, idx) => {
      const step = idx % 2 === 0 ? 11 : 7
      const next = Math.min(100, item.uploadProgress + step)

      if (simulateFailureOnNext.value && !failTriggered && next >= 55 && idx === active.length - 1) {
        item.uploadProgress = 55
        item.hasError = true
        failTriggered = true

        return
      }

      item.uploadProgress = next

      if (next === 100) {
        item.uploadedFile = {
          filepath: `/files/${item.name}`,
          newFilename: item.name,
          originalFilename: item.name,
          mimetype: item.type,
          size: item.file.size,
        }
      }
    })
  }, 180)
}

function retryFailedUploads() {
  for (const item of uploadFiles.value) {
    if (item instanceof FileModel && item.hasError) {
      item.hasError = false
      item.uploadProgress = 0
    }
  }

  if (!isSimulatingUpload.value) {
    startUploadSimulation()
  }
}

function addQueuedUploadFile() {
  uploadQueueCounter.value += 1
  const isSvg = uploadQueueCounter.value % 2 === 1
  const next = isSvg
    ? makeLocalFileModel({
        name: `mockup-0${uploadQueueCounter.value}.svg`,
        type: 'image/svg+xml',
        content: PREVIEW_SVG,
        progress: 0,
      })
    : makeLocalFileModel({
        name: `invoice-0${uploadQueueCounter.value}.pdf`,
        type: 'application/pdf',
        content: '%PDF-1.4 '.repeat(1200),
        progress: 0,
      })

  uploadFiles.value = [...uploadFiles.value, next]
}

function resetUploadShowcase() {
  stopUploadSimulation()
  uploadFiles.value = createUploadShowcaseFiles(true)
}

// Section 2: Mixed media gallery (image / PDF / CSV) with preview, remove & restore
const { formatBytes } = useNumber()

const GALLERY_DOC_FILES: IFile[] = [
  {
    id: 102,
    name: 'q2-board-deck.pdf',
    path: '/files/q2-board-deck.pdf',
    size: 412672,
    type: 'application/pdf',
  },
  {
    id: 103,
    name: 'revenue-ledger.csv',
    path: '/files/revenue-ledger.csv',
    size: 28672,
    type: 'text/csv',
  },
]

const SSR_IMAGE_PLACEHOLDER: IFile = {
  id: 101,
  name: 'brand-cover.svg',
  path: '',
  size: PREVIEW_SVG.length,
  type: 'image/svg+xml',
}

function createGalleryFiles(withLocalPreview: boolean): Array<File | IFile | FileModel> {
  if (withLocalPreview && import.meta.client) {
    return [createSampleImageFile('brand-cover.svg', PREVIEW_SVG), ...GALLERY_DOC_FILES]
  }

  return [SSR_IMAGE_PLACEHOLDER, ...GALLERY_DOC_FILES]
}

const galleryFiles = ref<Array<File | IFile | FileModel>>(createGalleryFiles(false))
const addedCounter = ref(0)

onMounted(() => {
  files.value = createPrimarySamples(state.multi, true)
  uploadFiles.value = createUploadShowcaseFiles(true)
  galleryFiles.value = createGalleryFiles(true)
})

onBeforeUnmount(() => {
  stopUploadSimulation()
})

function getFileSize(file: File | IFile | FileModel): number {
  if (file instanceof FileModel) {
    return file.file.size
  }

  return file.size ?? 0
}

const galleryTotalBytes = computed(() =>
  galleryFiles.value.reduce((sum, item) => sum + getFileSize(item), 0),
)

function restoreGallery() {
  galleryFiles.value = createGalleryFiles(true)
}

function addSampleReceipt() {
  addedCounter.value += 1
  galleryFiles.value = [
    ...galleryFiles.value,
    {
      id: 200 + addedCounter.value,
      name: `receipt-0${addedCounter.value}.pdf`,
      path: `/files/receipt-0${addedCounter.value}.pdf`,
      size: 64512,
      type: 'application/pdf',
    },
  ]
}

function clearGallery() {
  galleryFiles.value = []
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
    :sections="sectionLinks"
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof FileInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="file-stage">
      <FileInput
        data-testid="demo-file-input"
        :model-value="files"
        :label="state.label"
        :hint="state.hint || undefined"
        :accept="state.accept || undefined"
        :multi="state.multi"
        :no-preview="state.noPreview"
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
        id="upload-lifecycle"
        title="Upload progress & file states"
        description="Inspect queued, actively uploading (ProgressBar), completed, and failed FileModel states. Drop or add your own files and run the simulated uploader."
      >
        <div class="gallery-wrap">
          <div class="gallery-actions">
            <Btn
              :label="isSimulatingUpload ? 'Pause upload' : 'Simulate upload'"
              :icon="isSimulatingUpload ? 'i-lucide:pause' : 'i-lucide:upload'"
              size="xs"
              :outlined="isSimulatingUpload"
              :class="!isSimulatingUpload && 'bg-primary text-on-primary'"
              no-uppercase
              :disabled="!isSimulatingUpload && !pendingUploadCount"
              @click="startUploadSimulation"
            />
            <Btn
              label="Add queued file"
              icon="i-lucide:file-plus"
              size="xs"
              outlined
              no-uppercase
              @click="addQueuedUploadFile"
            />
            <Btn
              label="Retry failed"
              icon="i-lucide:rotate-ccw"
              size="xs"
              outlined
              no-uppercase
              :disabled="!failedUploadCount"
              @click="retryFailedUploads"
            />
            <Btn
              label="Reset states"
              size="xs"
              outlined
              no-uppercase
              @click="resetUploadShowcase"
            />

            <Toggle
              v-model="simulateFailureOnNext"
              size="sm"
              label="Fail last item during upload"
              class="ml-auto"
            />
          </div>

          <FileInput
            v-model="uploadFiles"
            label="Upload queue"
            hint="Shows uploaded, uploading (with ProgressBar), queued, and failed FileModel states. Click an image thumbnail to preview."
            multi
            :autofocus="false"
          />

          <span
            class="model-readout"
            data-testid="upload-lifecycle-readout"
          >
            {{ uploadSummary.join(' | ') }}
          </span>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="mixed-gallery"
        title="Mixed media gallery (image, PDF & CSV)"
        description="Preview inline image thumbnails alongside document icons, remove individual cards, append new files, or restore the full gallery."
      >
        <div class="gallery-wrap">
          <div class="gallery-actions">
            <Btn
              label="Add sample PDF"
              icon="i-lucide:file-plus"
              size="xs"
              outlined
              no-uppercase
              @click="addSampleReceipt"
            />
            <Btn
              label="Clear gallery"
              size="xs"
              outlined
              no-uppercase
              :disabled="!galleryFiles.length"
              @click="clearGallery"
            />
            <Btn
              label="Restore defaults"
              size="xs"
              outlined
              no-uppercase
              @click="restoreGallery"
            />
          </div>

          <FileInput
            v-model="galleryFiles"
            label="Project deliverables"
            hint="Images render a live thumbnail preview; PDF and CSV files display type icons and download controls."
            multi
            :autofocus="false"
          />

          <span class="model-readout">
            files: {{ galleryFiles.length }} | total size: {{ formatBytes(galleryTotalBytes) }} | names: {{ JSON.stringify(galleryFiles.map(item => item.name)) }}
          </span>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.file-stage {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.gallery-wrap {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.gallery-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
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
  word-break: break-word;
}
</style>
