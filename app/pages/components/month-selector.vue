<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type MonthSelectorState = {
  utc: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'month-selector')!

useHead({ title: meta.name })

const { formatDate } = useDateUtils()
const timeZone = useDisplayTimeZone()

const model = ref<Datetime>(Date.UTC(2026, 5, 15, 12, 0, 0))

const defaults: MonthSelectorState = {
  utc: false,
}

const presets: PlaygroundPreset<MonthSelectorState>[] = [
  { id: 'local', label: 'Local time', props: { utc: false } },
  { id: 'utc', label: 'UTC mode', props: { utc: true } },
]

const controls: PlaygroundControl<MonthSelectorState>[] = [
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
  tag: 'MonthSelector',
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
    @update-prop="setProp($event.key as keyof MonthSelectorState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="selector-stage">
      <div class="selector-surface">
        <MonthSelector
          data-testid="demo-month-selector"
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
.selector-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.selector-surface {
  width: 16rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.375rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}
</style>
