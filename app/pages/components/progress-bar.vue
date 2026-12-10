<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ProgressBarState = {
  color: 'primary' | 'secondary' | 'positive' | 'negative' | 'warning' | 'info'
  progress: number
  label: string
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'progress-bar')!

useHead({ title: meta.name })

const defaults: ProgressBarState = {
  color: 'primary',
  progress: 65,
  label: '',
}

const presets: PlaygroundPreset<ProgressBarState>[] = [
  { id: 'mid', label: '65%', props: { color: 'primary', progress: 65, label: '' } },
  { id: 'complete', label: 'Complete', props: { color: 'positive', progress: 100, label: 'Done' } },
  { id: 'low', label: 'Starting', props: { color: 'primary', progress: 15, label: 'Uploading...' } },
]

const controls: PlaygroundControl<ProgressBarState>[] = [
  {
    key: 'color',
    type: 'select',
    options: [
      { label: 'primary', value: 'primary' },
      { label: 'positive', value: 'positive' },
      { label: 'negative', value: 'negative' },
      { label: 'warning', value: 'warning' },
      { label: 'info', value: 'info' },
      { label: 'secondary', value: 'secondary' },
    ],
  },
  { key: 'progress', type: 'number', min: 0, max: 100, step: 5 },
  { key: 'label', type: 'text', placeholder: 'Optional custom label' },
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
} = usePlaygroundState({
  tag: 'ProgressBar',
  defaults,
  presets,
  controls,
})

// Simulated upload workflow section
type UploadStatus = 'idle' | 'uploading' | 'complete' | 'failed'

const uploadProgress = ref(0)
const uploadStatus = ref<UploadStatus>('idle')
let uploadInterval: ReturnType<typeof setInterval> | undefined

function stopUploadTimer() {
  if (!isNil(uploadInterval)) {
    clearInterval(uploadInterval)
    uploadInterval = undefined
  }
}

function startUpload() {
  stopUploadTimer()
  if (uploadStatus.value === 'complete' || uploadStatus.value === 'failed') {
    uploadProgress.value = 0
  }

  uploadStatus.value = 'uploading'
  uploadInterval = setInterval(() => {
    const next = Math.min(100, uploadProgress.value + 10)
    uploadProgress.value = next

    if (next >= 100) {
      uploadStatus.value = 'complete'
      stopUploadTimer()
    }
  }, 350)
}

function stepUpload() {
  stopUploadTimer()
  const next = Math.min(100, uploadProgress.value + 20)
  uploadProgress.value = next
  uploadStatus.value = next >= 100 ? 'complete' : 'uploading'
}

function failUpload() {
  stopUploadTimer()
  if (uploadProgress.value === 0) {
    uploadProgress.value = 42
  }
  uploadStatus.value = 'failed'
}

function completeUpload() {
  stopUploadTimer()
  uploadProgress.value = 100
  uploadStatus.value = 'complete'
}

function resetUpload() {
  stopUploadTimer()
  uploadProgress.value = 0
  uploadStatus.value = 'idle'
}

const uploadLabel = computed(() => {
  if (uploadStatus.value === 'failed') {
    return `Failed at ${uploadProgress.value}%`
  }

  if (uploadStatus.value === 'complete') {
    return 'Upload complete (100%)'
  }

  if (uploadStatus.value === 'uploading') {
    return `Uploading · ${uploadProgress.value}%`
  }

  return 'Ready (0%)'
})

const uploadStatusText = computed(() => {
  if (uploadStatus.value === 'failed') {
    return 'Connection interrupted while transferring chunk 4/10.'
  }

  if (uploadStatus.value === 'complete') {
    return 'Checksum verified · 48.4 MB stored in eu-central-1.'
  }

  if (uploadStatus.value === 'uploading') {
    const transferred = ((48.4 * uploadProgress.value) / 100).toFixed(1)

    return `Transferring ${transferred} / 48.4 MB...`
  }

  return 'Click Start or +20% to simulate a chunked file upload.'
})

const uploadBarColor = computed<ProgressBarState['color']>(() => {
  if (uploadStatus.value === 'failed') {
    return 'negative'
  }

  if (uploadStatus.value === 'complete') {
    return 'positive'
  }

  return 'primary'
})

onBeforeUnmount(stopUploadTimer)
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
    @update-prop="setProp($event.key as keyof ProgressBarState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="progress-stage">
      <ProgressBar
        data-testid="demo-progress-bar"
        :color="state.color"
        :progress="state.progress"
        :label="state.label || `${state.progress}%`"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="simulated-upload"
        title="Simulated upload workflow"
        description="Drive ProgressBar state transitions across idle, streaming progress, manual stepping, failure, and completion."
      >
        <div class="upload-card">
          <div class="upload-head">
            <div class="upload-file">
              <span class="upload-filename">archive-2026-q4.tar.gz</span>
              <span class="upload-meta">{{ uploadStatusText }}</span>
            </div>
            <Badge
              inline
              :color="uploadStatus === 'complete'
                ? 'positive'
                : uploadStatus === 'failed'
                  ? 'negative'
                  : uploadStatus === 'uploading'
                    ? 'primary'
                    : 'neutral'"
            >
              {{ uploadStatus }}
            </Badge>
          </div>

          <ProgressBar
            :color="uploadBarColor"
            :progress="uploadProgress"
            :label="uploadLabel"
          />

          <div class="upload-actions">
            <Btn
              label="Start"
              icon="i-lucide:play"
              size="xs"
              no-uppercase
              :disabled="uploadStatus === 'uploading'"
              @click="startUpload"
            />
            <Btn
              label="+20%"
              size="xs"
              outlined
              no-uppercase
              :disabled="uploadProgress >= 100"
              @click="stepUpload"
            />
            <Btn
              label="Fail"
              size="xs"
              outlined
              no-uppercase
              @click="failUpload"
            />
            <Btn
              label="Complete"
              size="xs"
              outlined
              no-uppercase
              @click="completeUpload"
            />
            <Btn
              label="Reset"
              icon="i-lucide:rotate-ccw"
              size="xs"
              outlined
              no-uppercase
              @click="resetUpload"
            />
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.progress-stage {
  width: 100%;
  max-width: 28rem;
}

.upload-card {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.upload-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.upload-file {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.upload-filename {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.upload-meta {
  font-size: 0.75rem;
  color: var(--color-muted);
}

.upload-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
</style>
