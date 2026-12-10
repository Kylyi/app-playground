<script setup lang="ts">
import type { Placement } from '@floating-ui/dom'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type TooltipState = {
  title: string
  description: string
  placement: Placement
  mode: 'hover' | 'click'
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'tooltip')!

useHead({ title: meta.name })

const uiStore = useUIStore()

onMounted(() => {
  if (!uiStore.lastPointerDownType) {
    uiStore.lastPointerDownType = 'mouse'
  }
})

const deployReady = ref(false)
const deployCount = ref(0)

const defaults: TooltipState = {
  title: 'Keyboard shortcut',
  description: 'Press ⌘K to filter components anywhere.',
  placement: 'top',
  mode: 'hover',
}

const presets: PlaygroundPreset<TooltipState>[] = [
  { id: 'hover-top', label: 'Hover · Top', props: { title: 'Keyboard shortcut', description: 'Press ⌘K to filter components.', placement: 'top', mode: 'hover' } },
  { id: 'click-bottom', label: 'Click · Bottom', props: { title: 'Click tooltip', description: 'Opens on click instead of hover.', placement: 'bottom', mode: 'click' } },
  { id: 'right', label: 'Right', props: { title: 'Side hint', description: 'Anchored to the right edge.', placement: 'right', mode: 'hover' } },
]

const controls: PlaygroundControl<TooltipState>[] = [
  { key: 'title', type: 'text' },
  { key: 'description', type: 'text' },
  {
    key: 'placement',
    type: 'select',
    options: [
      { label: 'top', value: 'top' },
      { label: 'bottom', value: 'bottom' },
      { label: 'left', value: 'left' },
      { label: 'right', value: 'right' },
    ],
  },
  {
    key: 'mode',
    type: 'select',
    options: [
      { label: 'hover', value: 'hover' },
      { label: 'click', value: 'click' },
    ],
  },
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
  tag: 'Tooltip',
  defaults,
  presets,
  controls,
})

function handleDeployClick() {
  deployCount.value += 1
  logEvent('deploy', deployCount.value)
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
    @update-prop="setProp($event.key as keyof TooltipState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <Tooltip
      data-testid="demo-tooltip"
      :placement="state.placement"
      :mode="state.mode"
      :content="{
        title: state.title || undefined,
        description: state.description || undefined,
      }"
      @update:model-value="logEvent($event ? 'show' : 'hide')"
    >
      <template #trigger="{ props: triggerProps }">
        <Btn
          v-bind="triggerProps"
          data-testid="demo-tooltip-trigger"
          :label="state.mode === 'click' ? 'Click for tooltip' : 'Hover for tooltip'"
          outlined
          no-uppercase
        />
      </template>
    </Tooltip>

    <template #sections>
      <PlaygroundSection
        id="rich-and-disabled"
        title="Rich slot content & disabled trigger"
        description="Render custom markup such as KeyboardShortcut badges in the default slot, and bind #trigger to a focusable wrapper around disabled buttons."
      >
        <div class="tooltip-demos-grid">
          <div class="tooltip-demo-card">
            <div class="demo-heading">
              Rich slot with KeyboardShortcut
            </div>
            <p class="demo-copy">
              Hover or focus either button to see structured title, description, and platform-aware shortcut keycaps.
            </p>
            <div class="demo-row">
              <Tooltip placement="top">
                <template #trigger="{ props: triggerProps }">
                  <Btn
                    v-bind="triggerProps"
                    label="Command palette"
                    icon="i-material-symbols:search-rounded"
                    size="sm"
                    outlined
                    no-uppercase
                  />
                </template>

                <template #default="{ titleClass, descriptionClass }">
                  <div class="rich-tooltip-body">
                    <div class="rich-tooltip-head">
                      <span :class="titleClass">Open command palette</span>
                      <KeyboardShortcut
                        shortcut="mod+k"
                        force-visibility
                      />
                    </div>
                    <span :class="descriptionClass">
                      Jump to any component, preset, or workspace action.
                    </span>
                  </div>
                </template>
              </Tooltip>

              <Tooltip placement="top">
                <template #trigger="{ props: triggerProps }">
                  <Btn
                    v-bind="triggerProps"
                    label="Save snapshot"
                    preset="SAVE"
                    size="sm"
                    outlined
                    no-uppercase
                  />
                </template>

                <template #default="{ titleClass, descriptionClass }">
                  <div class="rich-tooltip-body">
                    <div class="rich-tooltip-head">
                      <span :class="titleClass">Save current snapshot</span>
                      <KeyboardShortcut
                        shortcut="mod+shift+s"
                        force-visibility
                      />
                    </div>
                    <span :class="descriptionClass">
                      Persists draft changes to the active branch.
                    </span>
                  </div>
                </template>
              </Tooltip>
            </div>
          </div>

          <div class="tooltip-demo-card">
            <div class="demo-heading">
              Tooltip on a disabled button
            </div>
            <p class="demo-copy">
              Disabled native buttons suppress pointer events. Bind #trigger onto a focusable wrapper span so keyboard
              and mouse users still see why the action is locked.
            </p>
            <div class="demo-row">
              <Tooltip
                placement="top"
                :content="deployReady
                  ? { title: 'Ready to deploy', description: 'All checks passed. Click to release.' }
                  : { title: 'Deployment blocked', description: 'Wait for required checks to pass before deploying.' }"
              >
                <template #trigger="{ props: triggerProps }">
                  <span
                    v-bind="triggerProps"
                    class="disabled-trigger-wrap"
                    tabindex="0"
                  >
                    <Btn
                      label="Deploy to production"
                      preset="LAUNCH"
                      size="sm"
                      :disabled="!deployReady"
                      no-uppercase
                      @click="handleDeployClick"
                    />
                  </span>
                </template>
              </Tooltip>

              <Toggle
                v-model="deployReady"
                label="Checks passed"
                size="sm"
              />
            </div>
            <span class="model-readout">
              button: {{ deployReady ? 'enabled' : 'disabled' }} · deploys: {{ deployCount }}
            </span>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.tooltip-demos-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
  gap: 1rem;
}

.tooltip-demo-card {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  border: 1px solid var(--color-line-soft);
  border-radius: 0.5rem;
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.demo-heading {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.demo-copy {
  font-size: 0.8125rem;
  line-height: 1.45;
  color: var(--color-muted);
}

.demo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.625rem;
}

.disabled-trigger-wrap {
  display: inline-flex;
  border-radius: var(--radius-custom, 0.5rem);
  cursor: not-allowed;
}

.rich-tooltip-body {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.rich-tooltip-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.625rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
