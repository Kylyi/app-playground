<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type TimeInputState = {
  label: string
  hint: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  noIcon: boolean
  clearable: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'time-input')!

useHead({ title: meta.name })

const timeValue = ref<string | undefined>('09:30')

const shortcuts: ITimeInputShortcut[] = [
  { label: '08:00', value: '08:00' },
  { label: '09:30', value: '09:30' },
  { label: '12:00', value: '12:00' },
  { label: '14:30', value: '14:30' },
  { label: '17:00', value: '17:00' },
]

const defaults: TimeInputState = {
  label: 'Meeting time',
  hint: '',
  size: 'md',
  layout: 'regular',
  noIcon: false,
  clearable: true,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<TimeInputState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      label: 'Meeting time',
      layout: 'regular',
      noIcon: false,
      clearable: true,
      disabled: false,
    },
  },
  {
    id: 'no-icon',
    label: 'No icon',
    props: {
      label: 'Shift start',
      noIcon: true,
      clearable: true,
    },
  },
  {
    id: 'inline',
    label: 'Inline layout',
    props: {
      label: 'Reminder',
      layout: 'inline',
      size: 'sm',
      clearable: true,
    },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: {
      label: 'Locked time',
      disabled: true,
      clearable: false,
    },
  },
]

const controls: PlaygroundControl<TimeInputState>[] = [
  { key: 'label', type: 'text' },
  { key: 'hint', type: 'text' },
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
  { key: 'noIcon', type: 'boolean' },
  { key: 'clearable', type: 'boolean' },
  { key: 'disabled', type: 'boolean' },
  { key: 'readonly', type: 'boolean' },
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
  tag: 'TimeInput',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: string | null | undefined) {
  timeValue.value = val ?? undefined
  logEvent('update:modelValue', timeValue.value)
}

// Section: Custom #shortcuts slot & quick-pick presets
type ShiftPreset = {
  name: string
  value: string
  note: string
}

const SHIFT_PRESETS: ShiftPreset[] = [
  { name: 'Standup', value: '09:00', note: 'Daily team sync' },
  { name: 'Lunch', value: '12:30', note: 'Midday break' },
  { name: 'Deploy window', value: '15:00', note: 'Release cutoff' },
  { name: 'EOD', value: '17:30', note: 'End of workday' },
]

const scheduleTime = ref<string | undefined>('09:00')

const matchedShiftPreset = computed(() =>
  SHIFT_PRESETS.find(item => item.value === scheduleTime.value),
)

function selectShiftPreset(value: string) {
  scheduleTime.value = value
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
    @update-prop="setProp($event.key as keyof TimeInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <TimeInput
        data-testid="demo-time-input"
        :model-value="timeValue"
        :shortcuts
        :label="state.label"
        :hint="state.hint || undefined"
        :size="state.size"
        :layout="state.layout"
        :no-icon="state.noIcon"
        :clearable="state.clearable"
        :disabled="state.disabled"
        :readonly="state.readonly"
        @update:model-value="handleUpdate"
        @clear="logEvent('clear')"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(timeValue) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="custom-shortcuts"
        title="Custom #shortcuts slot & named presets"
        description="Replace the default shortcut strip in the picker popup with named workflow buttons using the #shortcuts slot."
      >
        <div class="shortcuts-workflow">
          <TimeInput
            v-model="scheduleTime"
            label="Workday milestone"
            hint="Open the picker to use the custom #shortcuts slot, or pick a milestone below."
            :autofocus="false"
            clearable
          >
            <template #shortcuts>
              <div class="slot-shortcuts">
                <span class="slot-shortcuts-title">Quick milestones</span>
                <div class="slot-shortcuts-grid">
                  <Btn
                    v-for="preset in SHIFT_PRESETS"
                    :key="preset.value"
                    :label="`${preset.name} (${preset.value})`"
                    size="xs"
                    no-uppercase
                    :outlined="scheduleTime !== preset.value"
                    @click="selectShiftPreset(preset.value)"
                  />
                </div>
              </div>
            </template>
          </TimeInput>

          <div class="preset-buttons">
            <Btn
              v-for="preset in SHIFT_PRESETS"
              :key="preset.value"
              :label="`${preset.name} · ${preset.value}`"
              size="xs"
              no-uppercase
              :outlined="scheduleTime !== preset.value"
              @click="selectShiftPreset(preset.value)"
            />
          </div>

          <span class="model-readout">
            selected: {{ scheduleTime ?? '—' }}
            <template v-if="matchedShiftPreset">
              ({{ matchedShiftPreset.name }} — {{ matchedShiftPreset.note }})
            </template>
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
  max-width: 24rem;
  flex-direction: column;
  gap: 0.75rem;
}

.shortcuts-workflow {
  display: flex;
  width: 100%;
  max-width: 30rem;
  flex-direction: column;
  gap: 0.75rem;
}

.slot-shortcuts {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  border-top: 1px solid var(--color-line-soft);
  padding-top: 0.625rem;
  margin-top: 0.5rem;
}

.slot-shortcuts-title {
  font-size: 0.6875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-subtle);
}

.slot-shortcuts-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.preset-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
