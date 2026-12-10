<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type TextAreaState = {
  label: string
  placeholder: string
  autogrow: boolean
  rows: number
  clearable: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'text-area')!

useHead({ title: meta.name })

const notes = ref('First line of release notes.\nSecond line with more detail.')

const defaults: TextAreaState = {
  label: 'Notes',
  placeholder: 'Write details...',
  autogrow: true,
  rows: 3,
  clearable: true,
  disabled: false,
}

const presets: PlaygroundPreset<TextAreaState>[] = [
  { id: 'autogrow', label: 'Autogrow', props: { label: 'Notes', autogrow: true, rows: 3, clearable: true, disabled: false } },
  { id: 'fixed', label: 'Fixed rows', props: { label: 'Description', autogrow: false, rows: 4, clearable: true, disabled: false } },
  { id: 'disabled', label: 'Disabled', props: { label: 'Read-only notes', disabled: true, clearable: false } },
]

const controls: PlaygroundControl<TextAreaState>[] = [
  { key: 'label', type: 'text' },
  { key: 'placeholder', type: 'text' },
  { key: 'rows', type: 'number', min: 1, max: 12 },
  { key: 'autogrow', type: 'boolean' },
  { key: 'clearable', type: 'boolean' },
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
  tag: 'TextArea',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: string | number | null | undefined) {
  notes.value = String(val ?? '')
  logEvent('update:modelValue', `${notes.value.length} chars`)
}

// Section: Character counter & soft-limit validation
const SOFT_LIMIT = 120
const INITIAL_SUMMARY = 'Shipped Vapor form inputs with faster initial mount and unified keyboard focus behavior.'
const summaryText = ref(INITIAL_SUMMARY)

const summaryRemaining = computed(() => SOFT_LIMIT - summaryText.value.length)
const summaryRatio = computed(() => Math.min(100, Math.round((summaryText.value.length / SOFT_LIMIT) * 100)))
const summaryErrors = computed(() => {
  if (summaryText.value.length > SOFT_LIMIT) {
    return [`Release summary exceeds the ${SOFT_LIMIT}-character limit by ${Math.abs(summaryRemaining.value)} characters.`]
  }

  return undefined
})

function insertOverflowSample() {
  summaryText.value = `${INITIAL_SUMMARY} Also updated date pickers, currency formatting, and IMask handling across every form view.`
}

function trimToLimit() {
  summaryText.value = summaryText.value.slice(0, SOFT_LIMIT).trimEnd()
}

function resetSummary() {
  summaryText.value = INITIAL_SUMMARY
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
    @update-prop="setProp($event.key as keyof TextAreaState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <TextArea
        data-testid="demo-text-area"
        :model-value="notes"
        :label="state.label"
        :placeholder="state.placeholder"
        :autogrow="state.autogrow"
        :rows="state.rows"
        :clearable="state.clearable"
        :disabled="state.disabled"
        @update:model-value="handleUpdate"
      />
      <span
        class="model-readout"
        data-testid="model-value"
      >
        length: {{ notes.length }} chars
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="counter-and-validation"
        title="Live character counter & soft-limit validation"
        description="Track character count against a 120-character soft limit and pass dynamic errors when exceeded."
      >
        <div class="counter-wrap">
          <TextArea
            v-model="summaryText"
            label="Changelog summary"
            placeholder="Summarize the release in 120 characters or fewer..."
            :hint="`${summaryText.length} / ${SOFT_LIMIT} characters`"
            :errors="summaryErrors"
            :autofocus="false"
            autogrow
            clearable
          />

          <div class="counter-bar-track">
            <div
              class="counter-bar-fill"
              :class="{ 'is-over': summaryRemaining < 0 }"
              :style="{ width: `${summaryRatio}%` }"
            />
          </div>

          <div class="counter-footer">
            <span
              class="model-readout"
              :class="{ 'is-over-text': summaryRemaining < 0 }"
            >
              <template v-if="summaryRemaining >= 0">
                {{ summaryRemaining }} characters remaining
              </template>
              <template v-else>
                {{ Math.abs(summaryRemaining) }} characters over limit
              </template>
            </span>

            <div class="counter-actions">
              <Btn
                label="Test overflow"
                size="xs"
                outlined
                no-uppercase
                @click="insertOverflowSample"
              />
              <Btn
                v-if="summaryRemaining < 0"
                label="Trim to 120"
                size="xs"
                outlined
                no-uppercase
                @click="trimToLimit"
              />
              <Btn
                label="Reset"
                size="xs"
                outlined
                no-uppercase
                @click="resetSummary"
              />
            </div>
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
  max-width: 28rem;
  flex-direction: column;
  gap: 0.75rem;
}

.counter-wrap {
  display: flex;
  width: 100%;
  max-width: 34rem;
  flex-direction: column;
  gap: 0.625rem;
}

.counter-bar-track {
  height: 0.375rem;
  width: 100%;
  overflow: hidden;
  border-radius: 999px;
  background-color: var(--color-surface-muted);
}

.counter-bar-fill {
  height: 100%;
  border-radius: 999px;
  background-color: var(--color-primary);
  transition:
    width 0.15s ease,
    background-color 0.15s ease;

  &.is-over {
    background-color: var(--color-negative, #ef4444);
  }
}

.counter-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.counter-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);

  &.is-over-text {
    color: var(--color-negative, #ef4444);
  }
}
</style>
