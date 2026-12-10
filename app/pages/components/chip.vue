<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ChipState = {
  label: string
  hasRemove: boolean
  hasCopy: boolean
  ripple: boolean
  center: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'chip')!

useHead({ title: meta.name })

const defaults: ChipState = {
  label: 'Enterprise',
  hasRemove: false,
  hasCopy: false,
  ripple: false,
  center: false,
  disabled: false,
}

const presets: PlaygroundPreset<ChipState>[] = [
  { id: 'default', label: 'Default', props: { label: 'Enterprise', hasRemove: false, hasCopy: false, disabled: false } },
  { id: 'removable', label: 'Removable', props: { label: 'EU-VAT', hasRemove: true, hasCopy: false, disabled: false } },
  { id: 'copyable', label: 'Copyable', props: { label: 'INV-2026-0418', hasRemove: false, hasCopy: true, disabled: false } },
  { id: 'full', label: 'Copy & Remove', props: { label: 'tag-alpha', hasRemove: true, hasCopy: true, disabled: false } },
]

const controls: PlaygroundControl<ChipState>[] = [
  { key: 'label', type: 'text' },
  { key: 'hasRemove', type: 'boolean' },
  { key: 'hasCopy', type: 'boolean' },
  { key: 'ripple', type: 'boolean' },
  { key: 'center', type: 'boolean' },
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
  tag: 'Chip',
  defaults,
  presets,
  controls,
})

// Interactive tags & live filter chips section
const INITIAL_TAGS = ['EU-VAT', 'Priority', 'Auto-renew', 'SOC2']

const tags = ref<string[]>([...INITIAL_TAGS])
const newTagText = ref<string | undefined>('')

function addTag() {
  const cleaned = (newTagText.value ?? '').trim()
  if (!cleaned || tags.value.includes(cleaned)) {
    return
  }

  tags.value = [...tags.value, cleaned]
  newTagText.value = ''
}

function removeTag(tag: string) {
  tags.value = tags.value.filter(item => item !== tag)
}

function resetTags() {
  tags.value = [...INITIAL_TAGS]
  newTagText.value = ''
}

type TaskCategory = 'Frontend' | 'Backend' | 'Infra' | 'Design'

type WorkspaceTask = {
  id: string
  title: string
  category: TaskCategory
  status: string
}

const filterCategories: TaskCategory[] = ['Frontend', 'Backend', 'Infra', 'Design']
const activeCategories = ref<TaskCategory[]>(['Frontend', 'Infra'])

const workspaceTasks: WorkspaceTask[] = [
  { id: 't1', title: 'Migrate tabs strip to Vapor renderer', category: 'Frontend', status: 'In progress' },
  { id: 't2', title: 'Add idempotency key to webhook worker', category: 'Backend', status: 'Review' },
  { id: 't3', title: 'Automate EU-Central TLS rotation', category: 'Infra', status: 'Ready' },
  { id: 't4', title: 'Refine dark surface contrast tokens', category: 'Design', status: 'Done' },
  { id: 't5', title: 'Virtualize 2,000-row audit table', category: 'Frontend', status: 'In progress' },
  { id: 't6', title: 'Failover drill for replica cluster', category: 'Infra', status: 'Scheduled' },
]

function toggleCategory(category: TaskCategory) {
  if (activeCategories.value.includes(category)) {
    activeCategories.value = activeCategories.value.filter(item => item !== category)
  } else {
    activeCategories.value = [...activeCategories.value, category]
  }
}

function clearCategoryFilters() {
  activeCategories.value = []
}

const filteredTasks = computed(() => {
  if (activeCategories.value.length === 0) {
    return workspaceTasks
  }

  return workspaceTasks.filter(task => activeCategories.value.includes(task.category))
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
    @update-prop="setProp($event.key as keyof ChipState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <Chip
      data-testid="demo-chip"
      :label="state.label"
      :has-remove="state.hasRemove"
      :has-copy="state.hasCopy"
      :ripple="state.ripple"
      :center="state.center"
      :disabled="state.disabled"
      @remove="logEvent('remove')"
    />

    <template #sections>
      <PlaygroundSection
        id="interactive-tags-and-filters"
        title="Interactive tag editor & live filter chips"
        description="Add, remove, and reset removable tags, or toggle category filter chips to filter a live task list."
      >
        <div class="chip-sections-grid">
          <div class="chip-panel">
            <div class="chip-panel-head">
              <span class="chip-panel-title">Removable tag list</span>
              <span class="model-readout">{{ tags.length }} tags</span>
            </div>

            <div class="tag-input-row">
              <div class="tag-input-field">
                <TextInput
                  v-model="newTagText"
                  placeholder="Add a tag..."
                  size="sm"
                  @keydown.enter.prevent="addTag"
                />
              </div>
              <Btn
                label="Add"
                icon="i-lucide:plus"
                size="xs"
                outlined
                no-uppercase
                :disabled="!(newTagText ?? '').trim()"
                @click="addTag"
              />
              <Btn
                label="Reset"
                size="xs"
                outlined
                no-uppercase
                @click="resetTags"
              />
            </div>

            <div class="chip-wrap">
              <Chip
                v-for="tag in tags"
                :key="tag"
                :label="tag"
                has-remove
                has-copy
                @remove="removeTag(tag)"
              />
              <span
                v-if="tags.length === 0"
                class="empty-note"
              >
                All tags removed — add one above or click Reset.
              </span>
            </div>
          </div>

          <div class="chip-panel">
            <div class="chip-panel-head">
              <span class="chip-panel-title">Toggleable filter chips</span>
              <span class="model-readout">
                showing {{ filteredTasks.length }} / {{ workspaceTasks.length }}
              </span>
            </div>

            <div class="chip-wrap">
              <Chip
                label="All"
                ripple
                :ui="{
                  base: activeCategories.length === 0
                    ? 'cursor-pointer bg-primary text-on-primary border-primary'
                    : 'cursor-pointer',
                }"
                @click="clearCategoryFilters"
              />
              <Chip
                v-for="cat in filterCategories"
                :key="cat"
                :label="cat"
                :icon="activeCategories.includes(cat) ? 'i-lucide:check' : undefined"
                ripple
                :ui="{
                  base: activeCategories.includes(cat)
                    ? 'cursor-pointer bg-primary text-on-primary border-primary'
                    : 'cursor-pointer',
                }"
                @click="toggleCategory(cat)"
              />
            </div>

            <ul class="task-list">
              <li
                v-for="task in filteredTasks"
                :key="task.id"
                class="task-row"
              >
                <span class="task-title">{{ task.title }}</span>
                <span class="task-meta">{{ task.category }} · {{ task.status }}</span>
              </li>
            </ul>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.chip-sections-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: 1.25rem;
}

.chip-panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.875rem;
}

.chip-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.chip-panel-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.tag-input-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.tag-input-field {
  min-width: 10rem;
  flex: 1;
}

.chip-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.empty-note {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.task-list {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.task-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.4375rem 0.625rem;
  font-size: 0.8125rem;
}

.task-title {
  color: var(--color-ink);
}

.task-meta {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.7rem;
  color: var(--color-subtle);
  white-space: nowrap;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
