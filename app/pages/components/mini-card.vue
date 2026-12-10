<script setup lang="ts">
import type { ExtendedDataType } from '$dataType'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type MiniCardDataType = 'string' | 'number' | 'currency' | 'date' | 'boolean'

type MiniCardState = {
  label: string
  value: string
  dataType: MiniCardDataType
  icon: string | undefined
  previousValue: string
  originalValue: string
  emptyValueString: string
  noBold: boolean
  withLink: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'mini-card')!

useHead({ title: meta.name })

const localePath = useLocalePath()

const defaults: MiniCardState = {
  label: 'Monthly revenue',
  value: '24850.5',
  dataType: 'currency',
  icon: 'i-lucide:wallet',
  previousValue: '',
  originalValue: '',
  emptyValueString: '-',
  noBold: false,
  withLink: false,
}

const presets: PlaygroundPreset<MiniCardState>[] = [
  {
    id: 'default',
    label: 'Currency',
    props: {
      label: 'Monthly revenue',
      value: '24850.5',
      dataType: 'currency',
      icon: 'i-lucide:wallet',
      previousValue: '',
      originalValue: '',
      noBold: false,
      withLink: false,
    },
  },
  {
    id: 'modified',
    label: 'Modified & previous',
    props: {
      label: 'Unit price',
      value: '149.9',
      dataType: 'currency',
      icon: 'i-lucide:tag',
      previousValue: '129.0',
      originalValue: '119.0',
      noBold: false,
      withLink: false,
    },
  },
  {
    id: 'date-link',
    label: 'Date link',
    props: {
      label: 'Target release',
      value: '2026-12-09',
      dataType: 'date',
      icon: 'i-lucide:calendar',
      previousValue: '',
      originalValue: '',
      withLink: true,
    },
  },
  {
    id: 'empty',
    label: 'Empty fallback',
    props: {
      label: 'Notes',
      value: '',
      dataType: 'string',
      icon: 'i-lucide:file-text',
      previousValue: '',
      originalValue: '',
      emptyValueString: 'No data',
    },
  },
]

const controls: PlaygroundControl<MiniCardState>[] = [
  { key: 'label', type: 'text' },
  { key: 'value', type: 'text' },
  {
    key: 'dataType',
    type: 'select',
    options: [
      { label: 'string', value: 'string' },
      { label: 'number', value: 'number' },
      { label: 'currency', value: 'currency' },
      { label: 'date', value: 'date' },
      { label: 'boolean', value: 'boolean' },
    ],
  },
  {
    key: 'icon',
    type: 'select',
    options: [
      { label: 'None', value: undefined },
      { label: 'Wallet', value: 'i-lucide:wallet' },
      { label: 'Tag', value: 'i-lucide:tag' },
      { label: 'Calendar', value: 'i-lucide:calendar' },
      { label: 'File text', value: 'i-lucide:file-text' },
    ],
  },
  { key: 'previousValue', type: 'text', placeholder: 'Optional previous value' },
  { key: 'originalValue', type: 'text', placeholder: 'Triggers history badge' },
  { key: 'emptyValueString', type: 'text', placeholder: '-' },
  { key: 'noBold', type: 'boolean' },
  { key: 'withLink', type: 'boolean' },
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
  tag: 'MiniCard',
  defaults,
  presets,
  controls,
})

const resolvedValue = computed(() => {
  if (state.dataType === 'boolean') {
    if (state.value === '') {
      return undefined
    }

    return state.value === 'true'
  }

  return state.value
})

const resolvedTo = computed(() => {
  return state.withLink ? localePath({ path: '/components/section' }) : undefined
})

// Record summary grid section
type SummaryCardItem = {
  id: string
  label: string
  icon: string
  dataType: ExtendedDataType
  baseValue: unknown
  editedValue: unknown
  previousValue?: unknown
  emptyValueString?: string
}

const showEditedDiff = ref(true)

const summaryCards: SummaryCardItem[] = [
  {
    id: 'contract-value',
    label: 'Contract value',
    icon: 'i-lucide:wallet',
    dataType: 'currency',
    baseValue: 48200,
    editedValue: 54600,
    previousValue: 42500,
  },
  {
    id: 'renewal-date',
    label: 'Renewal date',
    icon: 'i-lucide:calendar',
    dataType: 'date',
    baseValue: '2026-12-31',
    editedValue: '2027-03-31',
    previousValue: '2025-12-31',
  },
  {
    id: 'sla-response',
    label: 'Mean response',
    icon: 'i-lucide:timer',
    dataType: 'duration',
    baseValue: 5400000,
    editedValue: 3600000,
    previousValue: 7200000,
  },
  {
    id: 'margin-rate',
    label: 'Gross margin',
    icon: 'i-lucide:percent',
    dataType: 'percent',
    baseValue: 0.785,
    editedValue: 0.824,
    previousValue: 0.74,
  },
  {
    id: 'escalation-owner',
    label: 'Escalation owner',
    icon: 'i-lucide:user-check',
    dataType: 'string',
    baseValue: '',
    editedValue: 'Alex Novak',
    emptyValueString: 'Unassigned',
  },
]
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
    @update-prop="setProp($event.key as keyof MiniCardState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="mini-card-stage">
      <MiniCard
        data-testid="demo-mini-card"
        :label="state.label"
        :value="resolvedValue"
        :data-type="state.dataType"
        :icon="state.icon"
        :previous-value="state.previousValue !== '' ? state.previousValue : undefined"
        :original-value="state.originalValue !== '' ? state.originalValue : undefined"
        :empty-value-string="state.emptyValueString || '-'"
        :no-bold="state.noBold"
        :to="resolvedTo"
        :ui="{ base: 'border border-line-soft bg-surface p-3' }"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="record-summary-grid"
        title="Record summary grid with diff history"
        description="Formatted currency, date, duration, percent, and empty-fallback cards. Toggle Edit & diff to trigger originalValue history popovers and previousValue comparisons."
      >
        <div class="summary-demo">
          <div class="summary-toolbar">
            <Toggle
              v-model="showEditedDiff"
              label="Edit & diff mode (click purple history icon on modified cards)"
              size="sm"
            />
            <span class="model-readout">
              mode: {{ showEditedDiff ? 'edited (diff active)' : 'baseline' }}
            </span>
          </div>

          <div class="summary-grid">
            <MiniCard
              v-for="card in summaryCards"
              :key="card.id"
              :label="card.label"
              :icon="card.icon"
              :data-type="card.dataType"
              :value="showEditedDiff ? card.editedValue : card.baseValue"
              :original-value="showEditedDiff ? card.baseValue : undefined"
              :previous-value="card.previousValue"
              :empty-value-string="card.emptyValueString ?? '-'"
              :ui="{ base: 'border border-line-soft bg-surface-alt p-3' }"
            />
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.mini-card-stage {
  display: flex;
  width: 100%;
  max-width: 22rem;
  flex-direction: column;
  gap: 0.75rem;
}

.summary-demo {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.summary-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(13.5rem, 1fr));
  gap: 0.75rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
