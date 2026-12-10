<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ConfirmationState = {
  confirmationText: string
  delay: number
  noActions: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'confirmation')!

useHead({ title: meta.name })

const isVisible = ref(false)

const defaults: ConfirmationState = {
  confirmationText: 'Changes saved and published.',
  delay: 500,
  noActions: false,
}

const presets: PlaygroundPreset<ConfirmationState>[] = [
  {
    id: 'default',
    label: 'With actions',
    props: {
      confirmationText: 'Changes saved and published.',
      delay: 500,
      noActions: false,
    },
  },
  {
    id: 'instant',
    label: 'Instant · No delay',
    props: {
      confirmationText: 'Invoice #4092 approved.',
      delay: 0,
      noActions: false,
    },
  },
  {
    id: 'no-actions',
    label: 'No actions',
    props: {
      confirmationText: 'Auto-saved to cloud.',
      delay: 300,
      noActions: true,
    },
  },
]

const controls: PlaygroundControl<ConfirmationState>[] = [
  { key: 'confirmationText', type: 'text' },
  { key: 'delay', type: 'number', min: 0, max: 2000, step: 100 },
  { key: 'noActions', type: 'boolean' },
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
  tag: 'Confirmation',
  defaults,
  presets,
  controls,
})

function triggerConfirmation() {
  isVisible.value = true
  logEvent('update:visible', true)
}

function resetConfirmation() {
  isVisible.value = false
  logEvent('update:visible', false)
}

function handleVisibleUpdate(visible: boolean | undefined) {
  logEvent('update:visible', Boolean(visible))
}

// Section: Interactive record cards + compact 180px container
const archiveCardArchived = ref(false)
const archiveOverlayVisible = ref(false)

const tokenVersion = ref(1)
const compactOverlayVisible = ref(false)

function handleArchiveCard() {
  archiveCardArchived.value = true
  archiveOverlayVisible.value = true
  logEvent('workflow-archive')
}

function handleRestoreArchiveCard() {
  archiveCardArchived.value = false
  archiveOverlayVisible.value = false
  logEvent('workflow-restore-archive')
}

function handleRotateToken() {
  tokenVersion.value += 1
  compactOverlayVisible.value = true
  logEvent('workflow-reset-token', tokenVersion.value)
}

function handleRestoreToken() {
  tokenVersion.value = 1
  compactOverlayVisible.value = false
  logEvent('workflow-restore-token')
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
    @update-prop="setProp($event.key as keyof ConfirmationState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="confirmation-stage">
      <div
        class="confirmation-card"
        data-testid="demo-confirmation-container"
      >
        <div class="card-copy">
          <h3 class="card-title">
            Publish workspace changes
          </h3>
          <p class="card-description">
            Confirmation overlays its nearest relative container using inset: 0 and animates a checkmark on reveal.
          </p>
        </div>

        <Btn
          data-testid="demo-confirmation-trigger"
          label="Confirm action"
          preset="SAVE"
          no-uppercase
          @click="triggerConfirmation"
        />

        <Confirmation
          v-model:visible="isVisible"
          data-testid="demo-confirmation"
          :confirmation-text="state.confirmationText"
          :delay="state.delay"
          :no-actions="state.noActions"
          @update:visible="handleVisibleUpdate"
          @close="logEvent('close')"
        />
      </div>

      <div class="status-bar">
        <span
          class="model-readout"
          data-testid="model-value"
        >
          visible: {{ isVisible }}
        </span>
        <Btn
          data-testid="demo-confirmation-reset"
          label="Reset"
          size="xs"
          outlined
          no-uppercase
          :disabled="!isVisible"
          @click="resetConfirmation"
        />
      </div>
    </div>

    <template #sections>
      <PlaygroundSection
        id="compact-and-workflow"
        title="Record cards & compact container"
        description="Trigger Confirmation overlays on real workflow cards, including a compact 180px container where the checkmark scales to fit."
      >
        <div class="workflow-grid">
          <div class="workflow-card">
            <div class="workflow-head">
              <div>
                <h3 class="workflow-title">
                  Billing profile · EU-VAT
                </h3>
                <p class="workflow-subtitle">
                  Invoices routed to finance@gentl.dev
                </p>
              </div>
              <span
                class="workflow-pill"
                :class="archiveCardArchived ? 'is-archived' : 'is-active'"
              >
                {{ archiveCardArchived ? 'Archived' : 'Active' }}
              </span>
            </div>

            <p class="workflow-copy">
              Archiving pauses automatic monthly PDF exports while keeping historical receipts accessible.
            </p>

            <div class="workflow-actions">
              <Btn
                v-if="archiveCardArchived"
                label="Restore profile"
                preset="RESTORE"
                size="sm"
                outlined
                no-uppercase
                @click="handleRestoreArchiveCard"
              />
              <Btn
                v-else
                label="Archive profile"
                preset="ARCHIVE"
                size="sm"
                outlined
                no-uppercase
                @click="handleArchiveCard"
              />
            </div>

            <Confirmation
              v-model:visible="archiveOverlayVisible"
              confirmation-text="Billing profile archived."
              :delay="250"
            >
              <template #actions>
                <Btn
                  label="Undo"
                  preset="RESTORE"
                  size="sm"
                  no-uppercase
                  @click="handleRestoreArchiveCard"
                />
              </template>
            </Confirmation>
          </div>

          <div class="workflow-card is-compact">
            <div class="workflow-head">
              <div>
                <h3 class="workflow-title">
                  Signing token (compact · 180px)
                </h3>
                <p class="workflow-subtitle">
                  Active key: gnt_sig_v{{ tokenVersion }}_94c2
                </p>
              </div>
              <span class="workflow-pill is-active">
                v{{ tokenVersion }}
              </span>
            </div>

            <div class="workflow-actions">
              <Btn
                label="Reset token"
                preset="SAVE"
                size="sm"
                outlined
                no-uppercase
                @click="handleRotateToken"
              />
              <Btn
                v-if="tokenVersion > 1"
                label="Restore v1"
                preset="RESTORE"
                size="sm"
                outlined
                no-uppercase
                @click="handleRestoreToken"
              />
            </div>

            <Confirmation
              v-model:visible="compactOverlayVisible"
              :confirmation-text="`Rotated to token v${tokenVersion}.`"
              :delay="150"
            >
              <template #actions>
                <Btn
                  label="Restore v1"
                  preset="RESTORE"
                  size="sm"
                  no-uppercase
                  @click="handleRestoreToken"
                />
              </template>
            </Confirmation>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.confirmation-stage {
  display: flex;
  width: 100%;
  max-width: 26rem;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.confirmation-card {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 17rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  overflow: hidden;
  padding: 1.5rem;
  border: 1px solid var(--color-line-soft);
  border-radius: var(--radius-custom, 0.5rem);
  background-color: var(--color-surface);
  text-align: center;
}

.card-copy {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.card-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-ink);
}

.card-description {
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--color-muted);
}

.status-bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.workflow-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
  align-items: start;
  gap: 1rem;
}

.workflow-card {
  position: relative;
  display: flex;
  min-height: 13.5rem;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.875rem;
  overflow: hidden;
  border: 1px solid var(--color-line-soft);
  border-radius: var(--radius-custom, 0.5rem);
  background-color: var(--color-surface-alt);
  padding: 1rem;

  &.is-compact {
    height: 180px;
    min-height: 180px;
  }
}

.workflow-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.workflow-title {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-ink);
}

.workflow-subtitle {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.workflow-copy {
  font-size: 0.8125rem;
  line-height: 1.45;
  color: var(--color-muted);
}

.workflow-pill {
  flex-shrink: 0;
  border-radius: 9999px;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-size: 0.6875rem;
  font-weight: 600;

  &.is-active {
    color: var(--color-positive-ink);
  }

  &.is-archived {
    color: var(--color-subtle);
  }
}

.workflow-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
</style>
