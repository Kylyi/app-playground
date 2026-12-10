<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type TaskItem = {
  id: string
  label: string
  tag: string
}

type DraggableContainerState = {
  direction: 'vertical' | 'horizontal'
  noDrop: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'draggable-container')!

useHead({ title: meta.name })

const INITIAL_ITEMS: TaskItem[] = [
  { id: 'task-1', label: 'Audit color tokens', tag: 'UI' },
  { id: 'task-2', label: 'Review Vapor bindings', tag: 'Core' },
  { id: 'task-3', label: 'Verify keyboard nav', tag: 'A11y' },
  { id: 'task-4', label: 'Publish release notes', tag: 'Docs' },
]

const items = ref<TaskItem[]>(INITIAL_ITEMS.map(item => ({ ...item })))

const backlogItems = ref<TaskItem[]>([
  { id: 'b-1', label: 'Draft API contract', tag: 'Spec' },
  { id: 'b-2', label: 'Add smoke tests', tag: 'QA' },
])

const activeItems = ref<TaskItem[]>([
  { id: 'a-1', label: 'Implement grid view', tag: 'UI' },
  { id: 'a-2', label: 'Wire state sync', tag: 'Core' },
])

const defaults: DraggableContainerState = {
  direction: 'vertical',
  noDrop: false,
}

const presets: PlaygroundPreset<DraggableContainerState>[] = [
  { id: 'vertical', label: 'Vertical list', props: { direction: 'vertical', noDrop: false } },
  { id: 'horizontal', label: 'Horizontal row', props: { direction: 'horizontal', noDrop: false } },
  { id: 'locked', label: 'Drop disabled', props: { direction: 'vertical', noDrop: true } },
]

const controls: PlaygroundControl<DraggableContainerState>[] = [
  {
    key: 'direction',
    type: 'select',
    options: [
      { label: 'vertical', value: 'vertical' },
      { label: 'horizontal', value: 'horizontal' },
    ],
  },
  { key: 'noDrop', type: 'boolean' },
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
  tag: 'DraggableContainer',
  defaults,
  presets,
  controls,
})

const orderSummary = computed(() => items.value.map(item => item.id).join(' → '))

function handleItemsUpdate(next: TaskItem[]) {
  logEvent('update:items', next.map(item => item.id).join(', '))
}

function resetItems() {
  items.value = INITIAL_ITEMS.map(item => ({ ...item }))
  logEvent('reset-order')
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
    @update-prop="setProp($event.key as keyof DraggableContainerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="dnd-stage">
      <DraggableContainer
        v-model:items="items"
        data-testid="demo-draggable-container"
        :direction="state.direction"
        :no-drop="state.noDrop"
        item-key="id"
        :ui="{ base: 'gap-2 p-2 rounded-lg border border-line-soft bg-surface-alt' }"
        @update:items="handleItemsUpdate"
      >
        <template #default="{ item, idx }">
          <div class="dnd-card">
            <span class="dnd-grip i-lucide:grip-vertical" />
            <span class="dnd-index">{{ idx + 1 }}</span>
            <span class="dnd-label">{{ item.label }}</span>
            <span class="dnd-tag">{{ item.tag }}</span>
          </div>
        </template>
      </DraggableContainer>

      <div class="dnd-footer">
        <span
          class="model-readout"
          data-testid="model-value"
        >
          Order: {{ orderSummary }}
        </span>
        <Btn
          label="Reset order"
          size="xs"
          outlined
          no-uppercase
          @click="resetItems"
        />
      </div>
    </div>

    <template #sections>
      <PlaygroundSection
        id="cross-container"
        title="Cross-container drag & drop"
        description="Drag cards between two DraggableContainer columns sharing a group."
      >
        <div class="board-grid">
          <div class="board-col">
            <span class="board-title">Backlog ({{ backlogItems.length }})</span>
            <DraggableContainer
              v-model:items="backlogItems"
              group="sprint"
              item-key="id"
              :ui="{ base: 'min-h-28 gap-2 p-2 rounded-lg border border-line-soft bg-surface-alt' }"
              @insert:item="logEvent('insert:item', `backlog:${$event.item.id}`)"
              @remove:item="logEvent('remove:item', `backlog:${$event.id}`)"
            >
              <template #default="{ item }">
                <div class="dnd-card">
                  <span class="dnd-grip i-lucide:grip-vertical" />
                  <span class="dnd-label">{{ item.label }}</span>
                  <span class="dnd-tag">{{ item.tag }}</span>
                </div>
              </template>
            </DraggableContainer>
          </div>

          <div class="board-col">
            <span class="board-title">In progress ({{ activeItems.length }})</span>
            <DraggableContainer
              v-model:items="activeItems"
              group="sprint"
              item-key="id"
              :ui="{ base: 'min-h-28 gap-2 p-2 rounded-lg border border-line-soft bg-surface-alt' }"
              @insert:item="logEvent('insert:item', `active:${$event.item.id}`)"
              @remove:item="logEvent('remove:item', `active:${$event.id}`)"
            >
              <template #default="{ item }">
                <div class="dnd-card">
                  <span class="dnd-grip i-lucide:grip-vertical" />
                  <span class="dnd-label">{{ item.label }}</span>
                  <span class="dnd-tag">{{ item.tag }}</span>
                </div>
              </template>
            </DraggableContainer>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.dnd-stage {
  display: flex;
  width: 100%;
  max-width: 34rem;
  flex-direction: column;
  gap: 0.75rem;
}

.dnd-card {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.5rem 0.75rem;
  font-size: 0.8125rem;
  color: var(--color-ink);
  cursor: grab;
  user-select: none;
  white-space: nowrap;
}

.dnd-grip {
  width: 0.875rem;
  height: 0.875rem;
  flex-shrink: 0;
  color: var(--color-subtle);
}

.dnd-index {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.dnd-label {
  flex: 1;
  font-weight: 500;
}

.dnd-tag {
  border-radius: 0.25rem;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.375rem;
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--color-muted);
}

.dnd-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}

.board-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: 1rem;
}

.board-col {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.board-title {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-subtle);
}
</style>
