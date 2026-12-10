<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type YearSelectorState = {
  utc: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'year-selector')!

useHead({ title: meta.name })

const { formatDate } = useDateUtils()
const timeZone = useDisplayTimeZone()

const model = ref<Datetime>(Date.UTC(2026, 5, 15, 12, 0, 0))

const defaults: YearSelectorState = {
  utc: false,
}

const presets: PlaygroundPreset<YearSelectorState>[] = [
  { id: 'local', label: 'Local time', props: { utc: false } },
  { id: 'utc', label: 'UTC mode', props: { utc: true } },
]

const controls: PlaygroundControl<YearSelectorState>[] = [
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
  tag: 'YearSelector',
  defaults,
  presets,
  controls,
})

const quickYears = [2020, 2026, 2030] as const

const formattedYear = computed(() => {
  if (isNil(model.value)) {
    return 'none'
  }

  return formatDate(model.value, state.utc ? 'utcYearMonth' : 'yearMonth', timeZone.value)
})

function handleUpdate(val: Datetime) {
  model.value = val
  logEvent('update:modelValue', val)
}

function jumpToYear(year: number) {
  const next = Date.UTC(year, 5, 15, 12, 0, 0)
  model.value = next
  logEvent('jump-year', year)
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
    @update-prop="setProp($event.key as keyof YearSelectorState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="selector-stage">
      <div class="selector-surface">
        <YearSelector
          data-testid="demo-year-selector"
          :model-value="model"
          :utc="state.utc"
          @update:model-value="handleUpdate"
        />
      </div>

      <div class="quick-row">
        <Btn
          v-for="year in quickYears"
          :key="year"
          :label="String(year)"
          size="xs"
          outlined
          no-uppercase
          @click="jumpToYear(year)"
        />
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        Selected: {{ formattedYear }}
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
  width: 15rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.375rem;
}

.quick-row {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}
</style>
