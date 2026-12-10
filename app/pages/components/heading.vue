<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6

type HeadingState = {
  text: string
  level: HeadingLevel
  highlighted: boolean
  filled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'heading')!

useHead({ title: meta.name })

const headingLevels: HeadingLevel[] = [1, 2, 3, 4, 5, 6]

const defaults: HeadingState = {
  text: 'Quarterly Revenue Summary',
  level: 2,
  highlighted: false,
  filled: false,
}

const presets: PlaygroundPreset<HeadingState>[] = [
  {
    id: 'default',
    label: 'Default (h2)',
    props: {
      text: 'Quarterly Revenue Summary',
      level: 2,
      highlighted: false,
      filled: false,
    },
  },
  {
    id: 'highlighted',
    label: 'Highlighted',
    props: {
      text: 'Highlighted Section',
      level: 3,
      highlighted: true,
      filled: false,
    },
  },
  {
    id: 'filled',
    label: 'Filled surface',
    props: {
      text: 'Filled Header Surface',
      level: 4,
      highlighted: false,
      filled: true,
    },
  },
  {
    id: 'h1',
    label: 'Display h1',
    props: {
      text: 'Workspace Overview',
      level: 1,
      highlighted: true,
      filled: false,
    },
  },
]

const controls: PlaygroundControl<HeadingState>[] = [
  { key: 'text', type: 'text', placeholder: 'Heading text' },
  {
    key: 'level',
    type: 'select',
    options: [
      { label: 'h1 (1)', value: 1 },
      { label: 'h2 (2)', value: 2 },
      { label: 'h3 (3)', value: 3 },
      { label: 'h4 (4)', value: 4 },
      { label: 'h5 (5)', value: 5 },
      { label: 'h6 (6)', value: 6 },
    ],
  },
  { key: 'highlighted', type: 'boolean' },
  { key: 'filled', type: 'boolean' },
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
} = usePlaygroundState({
  tag: 'Heading',
  defaults,
  presets,
  controls,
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
    @update-prop="setProp($event.key as keyof HeadingState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="heading-stage">
      <Heading
        data-testid="demo-heading"
        :level="state.level"
        :highlighted="state.highlighted"
        :filled="state.filled"
        :ui="state.filled ? { base: 'bg-surface-muted py-2' } : undefined"
      >
        {{ state.text }}
      </Heading>
    </div>

    <template #sections>
      <PlaygroundSection
        id="levels"
        title="Heading levels (h1–h6)"
        description="Semantic Typography heading hierarchy from h1 through h6."
      >
        <div class="heading-levels">
          <div
            v-for="lvl in headingLevels"
            :key="lvl"
            class="heading-level-row"
          >
            <span class="heading-level-tag">
              h{{ lvl }}
            </span>
            <Heading :level="lvl">
              Typography level {{ lvl }}
            </Heading>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.heading-stage {
  display: flex;
  width: 100%;
  justify-content: center;
  padding-bottom: 0.75rem;
}

.heading-levels {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.heading-level-row {
  display: flex;
  align-items: baseline;
  gap: 1rem;
  border-bottom: 1px solid var(--color-line-soft);
  padding-bottom: 0.5rem;
}

.heading-level-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.heading-level-tag {
  min-width: 2rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
