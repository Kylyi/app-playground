<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type KanbanState = {
  reorderableColumns: boolean
  disableDone: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'kanban')!

useHead({ title: meta.name })

const defaults: KanbanState = {
  reorderableColumns: true,
  disableDone: false,
}

const presets: PlaygroundPreset<KanbanState>[] = [
  { id: 'board', label: 'Board', props: { reorderableColumns: true, disableDone: false } },
  { id: 'locked-done', label: 'Done column locked', props: { reorderableColumns: false, disableDone: true } },
]

const controls: PlaygroundControl<KanbanState>[] = [
  { key: 'reorderableColumns', type: 'boolean' },
  { key: 'disableDone', type: 'boolean' },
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
  logEvent,
} = usePlaygroundState({
  tag: 'Kanban',
  defaults,
  presets,
  controls,
})

// `color` is the column's accent, drawn under its header
const columns = ref([
  { id: 'todo', name: 'To do', color: 'var(--color-neutral-400)' },
  { id: 'doing', name: 'In progress', color: 'var(--color-sky-500)' },
  { id: 'review', name: 'Review', color: 'var(--color-amber-500)' },
  { id: 'done', name: 'Done', color: 'var(--color-emerald-500)' },
])

const TAGS = {
  ui: { label: 'UI', class: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  bug: { label: 'Bug', class: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' },
  docs: { label: 'Docs', class: 'bg-violet-500/15 text-violet-700 dark:text-violet-300' },
  infra: { label: 'Infra', class: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
} as const

const items = ref([
  { id: 1, columnId: 'todo', position: 1000, title: 'Port Wysiwyg to Tailwind 4', tag: 'ui', assignee: 'JK', due: 'Dec 18' },
  { id: 2, columnId: 'todo', position: 2000, title: 'Check Monaco themes in dark mode', tag: 'ui', assignee: 'AM' },
  { id: 3, columnId: 'todo', position: 3000, title: 'Write the 3.0 breaking-changes guide', tag: 'docs', assignee: 'FN', due: 'Dec 20' },
  { id: 4, columnId: 'doing', position: 1000, title: 'Kanban drag and drop', tag: 'ui', assignee: 'JK' },
  { id: 5, columnId: 'doing', position: 2000, title: 'Monaco loses diagnostics after a language switch', tag: 'bug', assignee: 'AM', due: 'Dec 12' },
  { id: 6, columnId: 'review', position: 1000, title: 'ImageZoomPreview drawing', tag: 'ui', assignee: 'FN' },
  { id: 7, columnId: 'done', position: 1000, title: 'Split the repository out of mono-new', tag: 'infra', assignee: 'JK' },
])

function getTag(tag: string) {
  return TAGS[tag as keyof typeof TAGS]
}

const disabledColumnIds = computed(() => state.disableDone ? ['done'] : [])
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
    @update-prop="setProp($event.key as keyof KanbanState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="kanban-stage">
      <ClientOnly>
        <Kanban
          v-model:columns="columns"
          v-model:items="items"
          data-testid="demo-kanban"
          :disabled-column-ids
          :columns-config="{ labelKey: 'name', reorderable: state.reorderableColumns }"
          @drag:end="logEvent('drag:end', $event.item)"
        >
          <template #item="{ item }">
            <div class="kanban-card">
              <div class="kanban-card__meta">
                <span class="font-mono">GEN-{{ item.id }}</span>

                <span
                  class="kanban-card__tag"
                  :class="getTag(item.tag).class"
                >
                  {{ getTag(item.tag).label }}
                </span>
              </div>

              <div class="kanban-card__title">
                {{ item.title }}
              </div>

              <div class="kanban-card__footer">
                <span
                  v-if="item.due"
                  class="flex items-center gap-1"
                >
                  <span class="i-lucide:calendar size-3.5" />
                  {{ item.due }}
                </span>

                <span class="kanban-card__avatar">{{ item.assignee }}</span>
              </div>
            </div>
          </template>
        </Kanban>
      </ClientOnly>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.kanban-stage {
  display: flex;
  width: 100%;
  min-height: 24rem;
  overflow: auto;
}

.kanban-card {
  display: flex;
  flex-direction: column;
  gap: calc(var(--spacing) * 2);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-custom);
  background-color: var(--color-surface);
  padding: calc(var(--spacing) * 3);
  box-shadow: var(--shadow-control);
  color: var(--color-ink);
  transition: border-color 150ms;

  &:hover {
    border-color: color-mix(in oklab, var(--color-muted) 45%, var(--color-line));
  }

  &__meta,
  &__footer {
    display: flex;
    align-items: center;
    gap: calc(var(--spacing) * 2);
    color: var(--color-muted);
    font-size: var(--text-xs);
  }

  &__tag {
    border-radius: 9999px;
    padding: 0 calc(var(--spacing) * 2);
    font-weight: var(--font-weight-medium);
    line-height: calc(var(--spacing) * 5);
  }

  &__title {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    line-height: 1.35;
  }

  &__avatar {
    display: grid;
    width: calc(var(--spacing) * 6);
    height: calc(var(--spacing) * 6);
    margin-left: auto;
    place-items: center;
    border-radius: 9999px;
    background-color: var(--color-surface-muted);
    color: var(--color-ink);
    font-size: 0.625rem;
    font-weight: var(--font-weight-semibold);
  }
}
</style>
