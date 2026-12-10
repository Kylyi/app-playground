<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type MonthSelectorGridState = {
  utc: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'month-selector-grid')!

useHead({ title: meta.name })

const { formatDate } = useDateUtils()
const timeZone = useDisplayTimeZone()

const model = ref<Datetime>(Date.UTC(2026, 5, 15, 12, 0, 0))

const defaults: MonthSelectorGridState = {
  utc: false,
}

const presets: PlaygroundPreset<MonthSelectorGridState>[] = [
  { id: 'local', label: 'Local time', props: { utc: false } },
  { id: 'utc', label: 'UTC mode', props: { utc: true } },
]

const controls: PlaygroundControl<MonthSelectorGridState>[] = [
  { key: 'utc', type: 'boolean' },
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
  tag: 'MonthSelectorGrid',
  defaults,
  presets,
  controls,
})

const formattedMonth = computed(() => {
  if (isNil(model.value)) {
    return 'none'
  }

  return formatDate(model.value, state.utc ? 'utcYearMonth' : 'yearMonth', timeZone.value)
})

function handleUpdate(val: Datetime) {
  model.value = val
  logEvent('update:modelValue', val)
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
    @update-prop="setProp($event.key as keyof MonthSelectorGridState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="grid-stage">
      <div class="grid-surface">
        <MonthSelectorGrid
          data-testid="demo-month-selector-grid"
          :model-value="model"
          :utc="state.utc"
          @update:model-value="handleUpdate"
        />
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        Selected: {{ formattedMonth }}
      </span>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.grid-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.grid-surface {
  width: 19rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}
</style>
