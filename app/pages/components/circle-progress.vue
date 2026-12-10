<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type CircleProgressState = {
  progress: number
  size: number
  color: string
  noProgressText: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'circle-progress')!

useHead({ title: meta.name })

const defaults: CircleProgressState = {
  progress: 72,
  size: 88,
  color: 'stroke-primary',
  noProgressText: false,
}

const presets: PlaygroundPreset<CircleProgressState>[] = [
  { id: 'default', label: '72%', props: { progress: 72, size: 88, color: 'stroke-primary', noProgressText: false } },
  {
    id: 'complete',
    label: 'Complete',
    props: { progress: 100, size: 88, color: 'stroke-emerald-500', noProgressText: false },
  },
  { id: 'compact', label: 'Compact', props: { progress: 45, size: 48, color: 'stroke-primary', noProgressText: true } },
  {
    id: 'warning',
    label: 'Warning',
    props: { progress: 25, size: 96, color: 'stroke-amber-500', noProgressText: false },
  },
]

const controls: PlaygroundControl<CircleProgressState>[] = [
  { key: 'progress', type: 'number', min: 0, max: 100, step: 5 },
  { key: 'size', type: 'number', min: 32, max: 160, step: 8 },
  {
    key: 'color',
    type: 'select',
    options: [
      { label: 'Primary', value: 'stroke-primary' },
      { label: 'Emerald', value: 'stroke-emerald-500' },
      { label: 'Amber', value: 'stroke-amber-500' },
      { label: 'Rose', value: 'stroke-rose-500' },
    ],
  },
  { key: 'noProgressText', type: 'boolean' },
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
  tag: 'CircleProgress',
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
    uploadProgress.value = 40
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

const uploadStrokeColor = computed(() => {
  if (uploadStatus.value === 'failed') {
    return 'stroke-rose-500'
  }

  if (uploadStatus.value === 'complete') {
    return 'stroke-emerald-500'
  }

  return 'stroke-primary'
})

const uploadStatusText = computed(() => {
  if (uploadStatus.value === 'failed') {
    return `Upload halted at ${uploadProgress.value}% — retry or reset to continue.`
  }

  if (uploadStatus.value === 'complete') {
    return 'Snapshot uploaded and verified (100%).'
  }

  if (uploadStatus.value === 'uploading') {
    return `Syncing workspace bundle (${uploadProgress.value}%)...`
  }

  return 'Idle · start an automatic upload or step progress manually.'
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
    @update-prop="setProp($event.key as keyof CircleProgressState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="circle-stage">
      <CircleProgress
        data-testid="demo-circle-progress"
        :progress="state.progress"
        :size="state.size"
        :color="state.color"
        :no-progress-text="state.noProgressText"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="simulated-upload"
        title="Simulated upload workflow"
        description="Interactive upload lifecycle driving CircleProgress value, semantic stroke color, and live status text."
      >
        <div class="upload-layout">
          <div class="upload-ring">
            <CircleProgress
              :progress="uploadProgress"
              :size="96"
              :color="uploadStrokeColor"
            />
          </div>

          <div class="upload-details">
            <div class="upload-head">
              <span class="upload-filename">workspace-snapshot.zip</span>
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

            <p class="upload-copy">
              {{ uploadStatusText }}
            </p>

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
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.circle-stage {
  display: flex;
  min-height: 7rem;
  align-items: center;
  justify-content: center;
}

.upload-layout {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.25rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.upload-ring {
  flex-shrink: 0;
}

.upload-details {
  display: flex;
  min-width: 15rem;
  flex: 1;
  flex-direction: column;
  gap: 0.625rem;
}

.upload-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.upload-filename {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.upload-copy {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--color-muted);
}

.upload-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
</style>
