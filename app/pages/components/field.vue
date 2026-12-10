<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type FieldState = {
  label: string
  placeholder: string
  hint: string
  errorText: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  variant: 'outlined' | 'filled' | 'cell' | 'bare'
  noContent: boolean
  loading: boolean
  noBorder: boolean
  required: boolean
  readonly: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'field')!

useHead({ title: meta.name })

const clickCount = ref(0)

const defaults: FieldState = {
  label: 'Assigned owner',
  placeholder: 'No owner assigned',
  hint: 'Focusable non-input wrapper for custom controls or display values.',
  errorText: '',
  size: 'md',
  layout: 'regular',
  variant: 'outlined',
  noContent: false,
  loading: false,
  noBorder: false,
  required: false,
  readonly: false,
  disabled: false,
}

const presets: PlaygroundPreset<FieldState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      label: 'Assigned owner',
      placeholder: 'No owner assigned',
      hint: 'Focusable non-input wrapper for custom controls or display values.',
      errorText: '',
      noContent: false,
      layout: 'regular',
      variant: 'outlined',
      readonly: false,
      disabled: false,
    },
  },
  {
    id: 'empty-placeholder',
    label: 'Empty placeholder',
    props: {
      label: 'Assigned owner',
      placeholder: 'Click to select an owner...',
      noContent: true,
      errorText: '',
    },
  },
  {
    id: 'label-inside',
    label: 'Label inside',
    props: {
      label: 'Environment',
      layout: 'label-inside',
      noContent: false,
      required: true,
    },
  },
  {
    id: 'error',
    label: 'Error state',
    props: {
      label: 'Reviewer',
      noContent: true,
      placeholder: 'Unassigned',
      errorText: 'At least one reviewer is required.',
      required: true,
    },
  },
  {
    id: 'readonly',
    label: 'Read-only',
    props: {
      label: 'Created by',
      readonly: true,
      noContent: false,
      hint: '',
    },
  },
]

const controls: PlaygroundControl<FieldState>[] = [
  { key: 'label', type: 'text' },
  { key: 'placeholder', type: 'text' },
  { key: 'hint', type: 'text' },
  { key: 'errorText', type: 'text', label: 'error' },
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
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'outlined', value: 'outlined' },
      { label: 'filled', value: 'filled' },
      { label: 'cell', value: 'cell' },
      { label: 'bare', value: 'bare' },
    ],
  },
  { key: 'noContent', type: 'boolean' },
  { key: 'loading', type: 'boolean' },
  { key: 'noBorder', type: 'boolean' },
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
  tag: 'Field',
  defaults,
  presets,
  controls,
})

function handleClick() {
  if (state.disabled || state.readonly) {
    return
  }

  clickCount.value += 1
  logEvent('click', clickCount.value)
}

// Section: Custom slots, dirty tracking, marker tooltip & cell variant inside a mini table
const OWNERS = ['Jane Doe', 'Tomas Novak', 'Elena Kovac', 'Marcus Chen']
const INITIAL_OWNER = 'Jane Doe'
const selectedOwner = ref<string | null>(INITIAL_OWNER)
const isOwnerDirty = computed(() => selectedOwner.value !== INITIAL_OWNER)

function cycleOwner() {
  const currentIdx = selectedOwner.value ? OWNERS.indexOf(selectedOwner.value) : -1
  selectedOwner.value = OWNERS[(currentIdx + 1) % OWNERS.length]!
}

function clearOwner() {
  selectedOwner.value = null
}

function revertOwner() {
  selectedOwner.value = INITIAL_OWNER
}

type ReviewRow = {
  id: string
  task: string
  status: 'Draft' | 'In review' | 'Approved'
  originalStatus: 'Draft' | 'In review' | 'Approved'
}

const STATUS_CYCLE: Array<ReviewRow['status']> = ['Draft', 'In review', 'Approved']

const INITIAL_REVIEWS: ReviewRow[] = [
  { id: 'rev-1', task: 'Release notes', status: 'In review', originalStatus: 'In review' },
  { id: 'rev-2', task: 'API changelog', status: 'Draft', originalStatus: 'Draft' },
  { id: 'rev-3', task: 'Security checklist', status: 'Approved', originalStatus: 'Approved' },
]

const reviewRows = ref<ReviewRow[]>(INITIAL_REVIEWS.map(row => ({ ...row })))

function cycleRowStatus(row: ReviewRow) {
  const nextIdx = (STATUS_CYCLE.indexOf(row.status) + 1) % STATUS_CYCLE.length
  row.status = STATUS_CYCLE[nextIdx]!
}

function resetReviewRows() {
  reviewRows.value = INITIAL_REVIEWS.map(row => ({ ...row }))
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
    @update-prop="setProp($event.key as keyof FieldState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <Field
        data-testid="demo-field"
        :label="state.label"
        :placeholder="state.placeholder"
        :hint="state.hint || undefined"
        :errors="state.errorText ? [state.errorText] : undefined"
        :size="state.size"
        :layout="state.layout"
        :variant="state.variant"
        :no-content="state.noContent"
        :has-content="!state.noContent"
        :loading="state.loading"
        :no-border="state.noBorder"
        :required="state.required"
        :readonly="state.readonly"
        :disabled="state.disabled"
        @click="handleClick"
        @focus="logEvent('focus')"
        @blur="logEvent('blur')"
      >
        <template #prepend>
          <span
            class="i-lucide:user field-icon"
            aria-hidden="true"
          />
        </template>

        <template v-if="!state.noContent">
          <span class="field-value">
            Jane Doe · Design Systems
          </span>
        </template>
      </Field>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        clicks: {{ clickCount }} | hasContent: {{ !state.noContent }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="slots-and-dirty-tracking"
        title="Custom slots, dirty tracking, marker & table cells"
        description="Build interactive non-input pickers with #prepend/#append, originalValue tracking, marker tooltips, and variant='cell' rows."
      >
        <div class="field-workflows">
          <div class="owner-block">
            <Field
              label="Release owner"
              placeholder="Click to assign an owner..."
              hint="Click the field or Cycle button to rotate owners; originalValue marks unsaved changes."
              :model-value="selectedOwner"
              :original-value="INITIAL_OWNER"
              :no-content="!selectedOwner"
              :has-content="Boolean(selectedOwner)"
              :marker="{ text: 'Required sign-off', color: 'bg-primary' }"
              :autofocus="false"
              @click="cycleOwner"
            >
              <template #prepend>
                <span
                  class="i-lucide:user-check field-icon"
                  aria-hidden="true"
                />
              </template>

              <template v-if="selectedOwner">
                <span class="field-value">{{ selectedOwner }}</span>
              </template>

              <template #append>
                <div
                  class="append-actions"
                  @click.stop
                >
                  <Btn
                    label="Cycle"
                    size="xs"
                    outlined
                    no-uppercase
                    @click="cycleOwner"
                  />
                  <Btn
                    v-if="selectedOwner"
                    icon="i-lucide:x"
                    size="xs"
                    no-uppercase
                    aria-label="Clear owner"
                    @click="clearOwner"
                  />
                </div>
              </template>
            </Field>

            <div class="owner-footer">
              <span class="model-readout">
                owner: {{ JSON.stringify(selectedOwner) }} | modified: {{ isOwnerDirty }}
              </span>
              <Btn
                label="Revert owner"
                size="xs"
                outlined
                no-uppercase
                :disabled="!isOwnerDirty"
                @click="revertOwner"
              />
            </div>
          </div>

          <div class="table-block">
            <div class="table-head-bar">
              <span class="table-title">Interactive cell fields (click status to cycle)</span>
              <Btn
                label="Reset statuses"
                size="xs"
                outlined
                no-uppercase
                @click="resetReviewRows"
              />
            </div>

            <table class="mini-table">
              <thead>
                <tr>
                  <th>Deliverable</th>
                  <th>Status cell (variant="cell" · size="xs")</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in reviewRows"
                  :key="row.id"
                >
                  <td class="task-col">
                    {{ row.task }}
                  </td>
                  <td>
                    <Field
                      variant="cell"
                      size="xs"
                      cursor="cursor-pointer"
                      :model-value="row.status"
                      :original-value="row.originalStatus"
                      :has-content="true"
                      :autofocus="false"
                      @click="cycleRowStatus(row)"
                    >
                      <span class="status-cell-value">{{ row.status }}</span>
                    </Field>
                  </td>
                </tr>
              </tbody>
            </table>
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

.field-workflows {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 1.25rem;
}

.owner-block {
  display: flex;
  max-width: 32rem;
  flex-direction: column;
  gap: 0.5rem;
}

.append-actions {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding-right: 0.25rem;
}

.owner-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.table-block {
  display: flex;
  max-width: 36rem;
  flex-direction: column;
  gap: 0.5rem;
}

.table-head-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.table-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.mini-table {
  width: 100%;
  border-collapse: collapse;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  font-size: 0.8125rem;

  th {
    border-bottom: 1px solid var(--color-line-soft);
    background-color: var(--color-surface-alt);
    padding: 0.375rem 0.625rem;
    text-align: left;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--color-subtle);
  }

  td {
    border-top: 1px solid var(--color-line-soft);
    padding: 0.125rem 0.375rem;
  }
}

.task-col {
  font-weight: 500;
  color: var(--color-ink);
  padding-left: 0.625rem;
}

.status-cell-value {
  font-size: 0.8125rem;
  color: var(--color-ink);
}

.field-icon {
  width: 1rem;
  height: 1rem;
  margin-left: 0.625rem;
  color: var(--color-subtle);
}

.field-value {
  color: var(--color-ink);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
