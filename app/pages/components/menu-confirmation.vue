<script setup lang="ts">
import type { PopupPlacement } from '#layers/ui/app/composables/usePopupPosition'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type MenuConfirmationState = {
  title: string
  confirmationText: string
  placement: PopupPlacement
  trigger: 'click' | 'contextmenu'
  hasConfirmation: boolean
  noConfirmBtn: boolean
  noArrow: boolean
  persistent: boolean
  focusConfirmButton: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'menu-confirmation')!

useHead({ title: meta.name })

const okCount = ref(0)
const lastStatus = ref<'idle' | 'confirmed' | 'closed'>('idle')

const defaults: MenuConfirmationState = {
  title: 'Confirm deletion',
  confirmationText: 'Are you sure you want to delete this record?',
  placement: 'bottom-start',
  trigger: 'click',
  hasConfirmation: false,
  noConfirmBtn: false,
  noArrow: false,
  persistent: false,
  focusConfirmButton: true,
}

const presets: PlaygroundPreset<MenuConfirmationState>[] = [
  {
    id: 'default',
    label: 'Basic confirmation',
    props: {
      title: 'Confirm deletion',
      confirmationText: 'Are you sure you want to delete this record?',
      placement: 'bottom-start',
      trigger: 'click',
      hasConfirmation: false,
      noConfirmBtn: false,
      noArrow: false,
      persistent: false,
      focusConfirmButton: true,
    },
  },
  {
    id: 'with-feedback',
    label: 'Post-confirm step',
    props: {
      title: 'Publish release',
      confirmationText: 'Deploy v2.4.0 to production?',
      placement: 'bottom',
      trigger: 'click',
      hasConfirmation: true,
      noConfirmBtn: false,
      noArrow: false,
      persistent: false,
      focusConfirmButton: true,
    },
  },
  {
    id: 'persistent',
    label: 'Persistent',
    props: {
      title: 'Confirm reset',
      confirmationText: 'Discard unsaved workspace edits?',
      placement: 'top',
      trigger: 'click',
      hasConfirmation: false,
      noConfirmBtn: false,
      noArrow: false,
      persistent: true,
      focusConfirmButton: true,
    },
  },
  {
    id: 'custom-slot',
    label: 'Custom actions',
    props: {
      title: 'Custom actions',
      confirmationText: 'Choose how to proceed with this batch:',
      placement: 'bottom',
      trigger: 'click',
      hasConfirmation: false,
      noConfirmBtn: true,
      noArrow: false,
      persistent: false,
      focusConfirmButton: false,
    },
  },
]

const controls: PlaygroundControl<MenuConfirmationState>[] = [
  { key: 'title', type: 'text' },
  { key: 'confirmationText', type: 'text' },
  {
    key: 'placement',
    type: 'select',
    options: [
      { label: 'bottom-start', value: 'bottom-start' },
      { label: 'bottom', value: 'bottom' },
      { label: 'bottom-end', value: 'bottom-end' },
      { label: 'top', value: 'top' },
      { label: 'left', value: 'left' },
      { label: 'right', value: 'right' },
    ],
  },
  {
    key: 'trigger',
    type: 'select',
    options: [
      { label: 'click', value: 'click' },
      { label: 'contextmenu', value: 'contextmenu' },
    ],
  },
  { key: 'hasConfirmation', type: 'boolean' },
  { key: 'noConfirmBtn', type: 'boolean' },
  { key: 'noArrow', type: 'boolean' },
  { key: 'persistent', type: 'boolean' },
  { key: 'focusConfirmButton', type: 'boolean' },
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
  tag: 'MenuConfirmation',
  defaults,
  presets,
  controls,
})

function handleOk() {
  okCount.value += 1
  lastStatus.value = 'confirmed'
  logEvent('ok', { count: okCount.value })
}

function handleHide() {
  if (lastStatus.value === 'idle') {
    lastStatus.value = 'closed'
  }
  logEvent('hide')
}

function handleCustomAction(choice: string, hide: () => void) {
  okCount.value += 1
  lastStatus.value = 'confirmed'
  logEvent('custom-ok', choice)
  hide()
}

// Section: Inline list row actions
type WorkspaceRecord = {
  id: string
  name: string
  meta: string
  status: 'active' | 'archived'
}

const initialRecords: WorkspaceRecord[] = [
  { id: 'rec-1', name: 'Production API Key', meta: 'Last used 4 min ago · eu-central', status: 'active' },
  { id: 'rec-2', name: 'Staging Webhook', meta: '248 deliveries today · HTTP 200', status: 'active' },
  { id: 'rec-3', name: 'Analytics Export Job', meta: 'Scheduled nightly at 02:00 UTC', status: 'active' },
  { id: 'rec-4', name: 'Legacy OAuth Client', meta: 'Deprecated · 0 active tokens', status: 'active' },
]

const records = ref<WorkspaceRecord[]>(initialRecords.map(record => ({ ...record })))

const deletedCount = computed(() => initialRecords.length - records.value.length)
const archivedCount = computed(() => records.value.filter(record => record.status === 'archived').length)
const activeCount = computed(() => records.value.filter(record => record.status === 'active').length)
const hasRecordChanges = computed(() => deletedCount.value > 0 || archivedCount.value > 0)

function handleArchiveRecord(id: string) {
  const target = records.value.find(record => record.id === id)
  if (!target) {
    return
  }

  target.status = 'archived'
  logEvent('row-archive', target.name)
}

function handleRestoreRecord(id: string) {
  const target = records.value.find(record => record.id === id)
  if (!target) {
    return
  }

  target.status = 'active'
  logEvent('row-restore', target.name)
}

function handleDeleteRecord(id: string) {
  const target = records.value.find(record => record.id === id)
  records.value = records.value.filter(record => record.id !== id)
  if (target) {
    logEvent('row-delete', target.name)
  }
}

function handleRestoreAllRecords() {
  records.value = initialRecords.map(record => ({ ...record }))
  logEvent('row-restore-all')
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
    @update-prop="setProp($event.key as keyof MenuConfirmationState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stage-stack">
      <MenuConfirmation
        data-testid="demo-menu-confirmation"
        :title="state.title || undefined"
        :confirmation-text="state.confirmationText"
        :placement="state.placement"
        :trigger="state.trigger"
        :has-confirmation="state.hasConfirmation"
        :no-confirm-btn="state.noConfirmBtn"
        :no-arrow="state.noArrow"
        :persistent="state.persistent"
        :focus-confirm-button="state.focusConfirmButton"
        @ok="handleOk"
        @hide="handleHide"
        @show="logEvent('show')"
      >
        <template #trigger="{ props: triggerProps }">
          <Btn
            data-testid="demo-menu-confirmation-trigger"
            v-bind="triggerProps"
            :label="state.trigger === 'contextmenu' ? 'Right-click to confirm' : 'Delete item'"
            preset="TRASH"
            outlined
            no-uppercase
          />
        </template>

        <template #default="{ isConfirmation, hide }">
          <div
            v-if="isConfirmation"
            class="confirm-done"
          >
            <p class="confirm-done-text">
              Action confirmed successfully.
            </p>
            <Btn
              label="Done"
              size="xs"
              preset="DONE"
              no-uppercase
              @click="hide()"
            />
          </div>

          <div
            v-else
            class="confirm-prompt"
          >
            <p class="confirm-copy">
              {{ state.confirmationText || 'Are you sure you want to continue?' }}
            </p>
            <div
              v-if="state.noConfirmBtn"
              class="custom-actions"
            >
              <Btn
                label="Cancel"
                size="xs"
                outlined
                no-uppercase
                @click="hide()"
              />
              <Btn
                label="Proceed"
                size="xs"
                preset="SAVE"
                no-uppercase
                @click="handleCustomAction('proceed', hide)"
              />
            </div>
          </div>
        </template>
      </MenuConfirmation>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        status: {{ lastStatus }} · ok count: {{ okCount }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="inline-list-actions"
        title="Inline list row actions"
        description="Confirm destructive or archive actions directly on each row without leaving the list context."
      >
        <div class="list-workflow">
          <div class="list-toolbar">
            <span class="model-readout">
              Active: {{ activeCount }} · Archived: {{ archivedCount }} · Deleted: {{ deletedCount }}
            </span>
            <Btn
              label="Restore all"
              preset="RESTORE"
              size="xs"
              outlined
              no-uppercase
              :disabled="!hasRecordChanges"
              @click="handleRestoreAllRecords"
            />
          </div>

          <div
            v-if="records.length === 0"
            class="list-empty"
          >
            All records were deleted. Use "Restore all" to reset the list.
          </div>

          <div
            v-else
            class="record-list"
          >
            <div
              v-for="record in records"
              :key="record.id"
              class="record-row"
              :class="{ 'is-archived': record.status === 'archived' }"
            >
              <div class="record-info">
                <div class="record-name-row">
                  <span class="record-name">{{ record.name }}</span>
                  <span
                    class="record-status"
                    :class="`is-${record.status}`"
                  >
                    {{ record.status }}
                  </span>
                </div>
                <span class="record-meta">{{ record.meta }}</span>
              </div>

              <div class="record-actions">
                <Btn
                  v-if="record.status === 'archived'"
                  label="Restore"
                  preset="RESTORE"
                  size="xs"
                  outlined
                  no-uppercase
                  @click="handleRestoreRecord(record.id)"
                />

                <MenuConfirmation
                  v-else
                  :title="`Archive ${record.name}`"
                  confirmation-text="Move this item to archive? You can restore it later."
                  placement="bottom-end"
                  :confirm-btn-props="{ label: 'Archive', preset: 'ARCHIVE' }"
                  @ok="handleArchiveRecord(record.id)"
                >
                  <template #trigger="{ props: archiveProps }">
                    <Btn
                      v-bind="archiveProps"
                      label="Archive"
                      preset="ARCHIVE"
                      size="xs"
                      outlined
                      no-uppercase
                    />
                  </template>
                </MenuConfirmation>

                <MenuConfirmation
                  :title="`Delete ${record.name}`"
                  confirmation-text="Remove this item from the active workspace list?"
                  placement="bottom-end"
                  :confirm-btn-props="{ label: 'Delete', preset: 'TRASH' }"
                  @ok="handleDeleteRecord(record.id)"
                >
                  <template #trigger="{ props: deleteProps }">
                    <Btn
                      v-bind="deleteProps"
                      label="Delete"
                      preset="TRASH"
                      size="xs"
                      outlined
                      no-uppercase
                    />
                  </template>
                </MenuConfirmation>
              </div>
            </div>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.stage-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.confirm-prompt,
.confirm-done {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.25rem 0;
}

.confirm-copy {
  font-size: 0.875rem;
  line-height: 1.45;
  color: var(--color-muted);
}

.confirm-done-text {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-positive-ink);
}

.custom-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.list-workflow {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.list-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.list-empty {
  border: 1px dashed var(--color-line);
  border-radius: 0.5rem;
  padding: 1.5rem;
  text-align: center;
  font-size: 0.875rem;
  color: var(--color-muted);
}

.record-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.record-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border: 1px solid var(--color-line-soft);
  border-radius: 0.5rem;
  background-color: var(--color-surface-alt);
  padding: 0.75rem 0.875rem;

  &.is-archived {
    opacity: 0.75;
  }
}

.record-info {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 0.1875rem;
}

.record-name-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.record-name {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.record-status {
  border-radius: 9999px;
  padding: 0.0625rem 0.4375rem;
  font-size: 0.6875rem;
  font-weight: 500;
  text-transform: capitalize;

  &.is-active {
    background-color: var(--color-surface-muted);
    color: var(--color-positive-ink);
  }

  &.is-archived {
    background-color: var(--color-surface-muted);
    color: var(--color-subtle);
  }
}

.record-meta {
  font-size: 0.75rem;
  color: var(--color-muted);
}

.record-actions {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}
</style>
