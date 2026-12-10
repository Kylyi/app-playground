<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ButtonGroupState = {
  variant: 'pill' | 'segmented'
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'button-group')!

useHead({ title: meta.name })

const selectedValue = ref<string>('week')

const buttons = [
  { label: 'Day', value: 'day' },
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
  { label: 'Year', value: 'year' },
]

const defaults: ButtonGroupState = {
  variant: 'pill',
  disabled: false,
}

const presets: PlaygroundPreset<ButtonGroupState>[] = [
  { id: 'pill', label: 'Pill', props: { variant: 'pill', disabled: false } },
  { id: 'segmented', label: 'Segmented', props: { variant: 'segmented', disabled: false } },
  { id: 'disabled', label: 'Disabled', props: { variant: 'segmented', disabled: true } },
]

const controls: PlaygroundControl<ButtonGroupState>[] = [
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'pill', value: 'pill' },
      { label: 'segmented', value: 'segmented' },
    ],
  },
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
  tag: 'ButtonGroup',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: string | number | undefined) {
  selectedValue.value = String(val ?? '')
  logEvent('update:modelValue', selectedValue.value)
}

// Section: View switcher & multi-toggle formatting toolbar
type ViewMode = 'list' | 'board' | 'calendar'
type TextAlign = 'left' | 'center' | 'right'

const activeView = ref<ViewMode>('list')

const viewButtons = [
  { label: 'List', value: 'list', icon: 'i-material-symbols:view-list-rounded' },
  { label: 'Board', value: 'board', icon: 'i-material-symbols:view-kanban-outline-rounded' },
  { label: 'Calendar', value: 'calendar', icon: 'i-material-symbols:calendar-month-outline-rounded' },
]

const sampleTasks = [
  { id: 'T-12', title: 'Finalize dialog top-layer focus trap', column: 'In Progress', day: 'Mon 12' },
  { id: 'T-18', title: 'Add keyboard roving tabindex tests', column: 'Review', day: 'Wed 14' },
  { id: 'T-24', title: 'Ship notification deduplication badge', column: 'Done', day: 'Fri 16' },
]

const formatBold = ref(false)
const formatItalic = ref(false)
const formatUnderline = ref(false)
const textAlign = ref<TextAlign>('left')

const alignButtons = [
  { label: 'Left', value: 'left', icon: 'i-material-symbols:format-align-left-rounded' },
  { label: 'Center', value: 'center', icon: 'i-material-symbols:format-align-center-rounded' },
  { label: 'Right', value: 'right', icon: 'i-material-symbols:format-align-right-rounded' },
]

const activeFormatSummary = computed(() => {
  const styles: string[] = []

  if (formatBold.value) {
    styles.push('bold')
  }
  if (formatItalic.value) {
    styles.push('italic')
  }
  if (formatUnderline.value) {
    styles.push('underline')
  }

  return `${styles.length > 0 ? styles.join(', ') : 'regular'} · align: ${textAlign.value}`
})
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
    @update-prop="setProp($event.key as keyof ButtonGroupState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stage-stack">
      <ButtonGroup
        data-testid="demo-button-group"
        :model-value="selectedValue"
        :buttons
        :variant="state.variant"
        :disabled="state.disabled"
        @update:model-value="handleUpdate"
      />
      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: "{{ selectedValue }}"
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="view-switcher-and-toolbar"
        title="View switcher & formatting toolbar"
        description="Use segmented ButtonGroups for mutually exclusive view/alignment modes alongside multi-toggle formatting buttons."
      >
        <div class="workflow-grid">
          <div class="demo-panel">
            <div class="panel-header">
              <span class="panel-title">Workspace view switcher</span>
              <ButtonGroup
                v-model="activeView"
                variant="segmented"
                :buttons="viewButtons"
              />
            </div>

            <div
              v-if="activeView === 'list'"
              class="preview-list"
            >
              <div
                v-for="task in sampleTasks"
                :key="task.id"
                class="preview-list-row"
              >
                <span class="preview-id">{{ task.id }}</span>
                <span class="preview-task-title">{{ task.title }}</span>
                <span class="preview-pill">{{ task.column }}</span>
              </div>
            </div>

            <div
              v-else-if="activeView === 'board'"
              class="preview-board"
            >
              <div
                v-for="task in sampleTasks"
                :key="task.id"
                class="preview-board-col"
              >
                <span class="preview-board-head">{{ task.column }}</span>
                <div class="preview-board-card">
                  <span class="preview-id">{{ task.id }}</span>
                  <span class="preview-task-title">{{ task.title }}</span>
                </div>
              </div>
            </div>

            <div
              v-else
              class="preview-calendar"
            >
              <div
                v-for="task in sampleTasks"
                :key="task.id"
                class="preview-calendar-slot"
              >
                <span class="preview-calendar-day">{{ task.day }}</span>
                <span class="preview-task-title">{{ task.title }}</span>
              </div>
            </div>
          </div>

          <div class="demo-panel">
            <div class="panel-header">
              <span class="panel-title">Rich-text formatting toolbar</span>
              <div class="toolbar-controls">
                <div
                  class="multi-toggle-group"
                  role="group"
                  aria-label="Text formatting"
                >
                  <Btn
                    label="B"
                    size="xs"
                    :outlined="!formatBold"
                    :aria-pressed="formatBold"
                    :ui="{
                      containerClass: ({ defaults }) => [
                        defaults.all,
                        formatBold ? 'bg-primary text-on-primary' : 'text-ink',
                      ],
                    }"
                    @click="formatBold = !formatBold"
                  />
                  <Btn
                    label="I"
                    size="xs"
                    :outlined="!formatItalic"
                    :aria-pressed="formatItalic"
                    :ui="{
                      containerClass: ({ defaults }) => [
                        defaults.all,
                        formatItalic ? 'bg-primary text-on-primary' : 'text-ink',
                      ],
                    }"
                    @click="formatItalic = !formatItalic"
                  />
                  <Btn
                    label="U"
                    size="xs"
                    :outlined="!formatUnderline"
                    :aria-pressed="formatUnderline"
                    :ui="{
                      containerClass: ({ defaults }) => [
                        defaults.all,
                        formatUnderline ? 'bg-primary text-on-primary' : 'text-ink',
                      ],
                    }"
                    @click="formatUnderline = !formatUnderline"
                  />
                </div>

                <ButtonGroup
                  v-model="textAlign"
                  variant="segmented"
                  :buttons="alignButtons"
                />
              </div>
            </div>

            <div
              class="format-preview"
              :style="{
                fontWeight: formatBold ? '700' : '400',
                fontStyle: formatItalic ? 'italic' : 'normal',
                textDecoration: formatUnderline ? 'underline' : 'none',
                textAlign,
              }"
            >
              Gentl UI button groups pair keyboard-navigable segmented radio choices with multi-toggle toolbar controls.
            </div>

            <span class="model-readout">
              Active formatting: {{ activeFormatSummary }}
            </span>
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

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.workflow-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr));
  gap: 1rem;
}

.demo-panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  border: 1px solid var(--color-line-soft);
  border-radius: 0.5rem;
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.panel-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.panel-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.preview-list {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.preview-list-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border: 1px solid var(--color-line-soft);
  border-radius: 0.375rem;
  background-color: var(--color-surface);
  padding: 0.5rem 0.625rem;
}

.preview-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.preview-task-title {
  flex: 1 1 auto;
  font-size: 0.8125rem;
  color: var(--color-ink);
}

.preview-pill {
  border-radius: 9999px;
  background-color: var(--color-surface-muted);
  padding: 0.0625rem 0.4375rem;
  font-size: 0.6875rem;
  font-weight: 500;
  color: var(--color-muted);
}

.preview-board {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.preview-board-col {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.preview-board-head {
  font-size: 0.6875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-subtle);
}

.preview-board-card {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  border: 1px solid var(--color-line-soft);
  border-radius: 0.375rem;
  background-color: var(--color-surface);
  padding: 0.5rem;
}

.preview-calendar {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.preview-calendar-slot {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  border: 1px solid var(--color-line-soft);
  border-radius: 0.375rem;
  background-color: var(--color-surface);
  padding: 0.5rem;
}

.preview-calendar-day {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-primary-ink);
}

.toolbar-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.multi-toggle-group {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.format-preview {
  border: 1px solid var(--color-line-soft);
  border-radius: 0.375rem;
  background-color: var(--color-surface);
  padding: 0.875rem;
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--color-ink);
}
</style>
