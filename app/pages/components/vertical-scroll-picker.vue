<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ScrollPickerDataset = 'hours' | 'months' | 'priorities'

type VerticalScrollPickerState = {
  dataset: ScrollPickerDataset
  title: string
  maxVisible: number
  itemHeight: number
}

const DATASETS: Record<ScrollPickerDataset, string[]> = {
  hours: Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, '0')),
  months: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  priorities: ['Critical', 'High', 'Medium', 'Low', 'Backlog'],
}

const DEFAULT_VALUES: Record<ScrollPickerDataset, string> = {
  hours: '09',
  months: 'June',
  priorities: 'Medium',
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'vertical-scroll-picker')!

useHead({ title: meta.name })

const defaults: VerticalScrollPickerState = {
  dataset: 'hours',
  title: 'Hour',
  maxVisible: 5,
  itemHeight: 40,
}

const presets: PlaygroundPreset<VerticalScrollPickerState>[] = [
  { id: 'hours', label: 'Hours (00–23)', props: { dataset: 'hours', title: 'Hour', maxVisible: 5, itemHeight: 40 } },
  { id: 'months', label: 'Months', props: { dataset: 'months', title: 'Month', maxVisible: 5, itemHeight: 40 } },
  {
    id: 'compact',
    label: 'Compact (3 rows)',
    props: { dataset: 'priorities', title: 'Priority', maxVisible: 3, itemHeight: 44 },
  },
]

const controls: PlaygroundControl<VerticalScrollPickerState>[] = [
  {
    key: 'dataset',
    type: 'select',
    options: [
      { label: 'Hours', value: 'hours' },
      { label: 'Months', value: 'months' },
      { label: 'Priorities', value: 'priorities' },
    ],
  },
  { key: 'title', type: 'text', placeholder: 'Optional title' },
  { key: 'maxVisible', type: 'number', min: 3, max: 7, step: 2 },
  { key: 'itemHeight', type: 'number', min: 28, max: 56, step: 4 },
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
  tag: 'VerticalScrollPicker',
  defaults,
  presets,
  controls,
})

const selectedValue = ref<string>(DEFAULT_VALUES[state.dataset])

const activeItems = computed(() => DATASETS[state.dataset])

watch(
  () => state.dataset,
  next => {
    selectedValue.value = DEFAULT_VALUES[next]
  },
)

function handleSelect(val: string) {
  selectedValue.value = val
  logEvent('update:modelValue', val)
}

// Synchronized three-column time drum picker section
const drumHours = Array.from({ length: 12 }, (_, idx) => String(idx + 1).padStart(2, '0'))
const drumMinutes = Array.from({ length: 12 }, (_, idx) => String(idx * 5).padStart(2, '0'))
const drumPeriods = ['AM', 'PM']

const pickedHour = ref('09')
const pickedMinute = ref('30')
const pickedPeriod = ref('AM')

const formatted24Hour = computed(() => {
  const hourNum = Number(pickedHour.value) % 12
  const adjusted = pickedPeriod.value === 'PM' ? hourNum + 12 : hourNum

  return `${String(adjusted).padStart(2, '0')}:${pickedMinute.value}`
})

function applyTimePreset(hour: string, minute: string, period: 'AM' | 'PM') {
  pickedHour.value = hour
  pickedMinute.value = minute
  pickedPeriod.value = period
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
    @update-prop="setProp($event.key as keyof VerticalScrollPickerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="picker-stage">
      <div class="picker-frame">
        <VerticalScrollPicker
          data-testid="demo-vertical-scroll-picker"
          :model-value="selectedValue"
          :items="activeItems"
          :title="state.title || undefined"
          :max-visible="state.maxVisible"
          :item-height="state.itemHeight"
          @update:model-value="handleSelect"
        />
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        Selected: {{ selectedValue }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="time-drum-picker"
        title="Synchronized 3-column time drum picker"
        description="Combine three VerticalScrollPicker wheels (Hours, Minutes, AM/PM) with quick presets and a live 12h / 24h readout."
      >
        <div class="time-drum-demo">
          <div class="time-drum-toolbar">
            <Btn
              label="09:00 AM"
              size="xs"
              outlined
              no-uppercase
              @click="applyTimePreset('09', '00', 'AM')"
            />
            <Btn
              label="01:30 PM"
              size="xs"
              outlined
              no-uppercase
              @click="applyTimePreset('01', '30', 'PM')"
            />
            <Btn
              label="06:45 PM"
              size="xs"
              outlined
              no-uppercase
              @click="applyTimePreset('06', '45', 'PM')"
            />
            <span class="time-readout-pill">
              {{ pickedHour }}:{{ pickedMinute }} {{ pickedPeriod }} ({{ formatted24Hour }})
            </span>
          </div>

          <div class="time-drum-columns">
            <div class="time-drum-col">
              <VerticalScrollPicker
                v-model="pickedHour"
                title="Hour"
                :items="drumHours"
                :max-visible="5"
                :item-height="36"
              />
            </div>

            <span
              class="time-drum-sep"
              aria-hidden="true"
            >:</span>

            <div class="time-drum-col">
              <VerticalScrollPicker
                v-model="pickedMinute"
                title="Minute"
                :items="drumMinutes"
                :max-visible="5"
                :item-height="36"
              />
            </div>

            <div class="time-drum-col">
              <VerticalScrollPicker
                v-model="pickedPeriod"
                title="Period"
                :items="drumPeriods"
                :max-visible="5"
                :item-height="36"
              />
            </div>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.picker-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.picker-frame {
  width: 11rem;
}

.time-drum-demo {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.time-drum-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.time-readout-pill {
  margin-left: auto;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.25rem 0.625rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.time-drum-columns {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 0.5rem 0;
}

.time-drum-col {
  width: 6.5rem;
}

.time-drum-sep {
  margin-top: 1.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}
</style>
