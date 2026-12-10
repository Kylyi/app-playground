<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ResizeCorner = 'nw' | 'n' | 'ne' | 'w' | 'e' | 'sw' | 's' | 'se'
type CornerValues = Partial<Record<ResizeCorner, number>>

type CornerResizeState = {
  cornerSet: 'corners' | 'edges' | 'all'
  step: number
  min: number
  max: number
  inverted: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'corner-resize')!

useHead({ title: meta.name })

const defaults: CornerResizeState = {
  cornerSet: 'corners',
  step: 4,
  min: 0,
  max: 64,
  inverted: false,
}

const presets: PlaygroundPreset<CornerResizeState>[] = [
  { id: 'corners', label: 'Corners (4)', props: { cornerSet: 'corners', step: 4, min: 0, max: 64, inverted: false } },
  { id: 'all', label: 'All 8 handles', props: { cornerSet: 'all', step: 4, min: 0, max: 64, inverted: false } },
  { id: 'stepped', label: '12px step', props: { cornerSet: 'corners', step: 12, min: 0, max: 60, inverted: false } },
  { id: 'inverted', label: 'Inverted', props: { cornerSet: 'corners', step: 4, min: 0, max: 64, inverted: true } },
]

const controls: PlaygroundControl<CornerResizeState>[] = [
  {
    key: 'cornerSet',
    label: 'Active keys',
    type: 'select',
    options: [
      { label: 'Corners (nw, ne, sw, se)', value: 'corners' },
      { label: 'Edges (n, e, s, w)', value: 'edges' },
      { label: 'All (8)', value: 'all' },
    ],
  },
  { key: 'step', type: 'number', min: 0, max: 24, step: 2 },
  { key: 'min', type: 'number', min: 0, max: 32, step: 4 },
  { key: 'max', type: 'number', min: 16, max: 96, step: 8 },
  { key: 'inverted', type: 'boolean' },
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
  tag: 'CornerResize',
  defaults,
  presets,
  controls,
})

function buildInitialCorners(setName: CornerResizeState['cornerSet']): CornerValues {
  if (setName === 'edges') {
    return { n: 12, e: 12, s: 12, w: 12 }
  }

  if (setName === 'all') {
    return { nw: 16, n: 12, ne: 16, w: 12, e: 12, sw: 16, s: 12, se: 16 }
  }

  return { nw: 16, ne: 16, sw: 16, se: 16 }
}

const corners = ref<CornerValues>(buildInitialCorners(state.cornerSet))

watch(
  () => state.cornerSet,
  setName => {
    corners.value = buildInitialCorners(setName)
  },
)

const cornerLimits = computed(() => {
  const result: Partial<Record<ResizeCorner, { min: number, max: number }>> = {}
  const keys = Object.keys(corners.value) as ResizeCorner[]

  for (const key of keys) {
    result[key] = { min: state.min, max: state.max }
  }

  return result
})

const boxStyle = computed(() => {
  const c = corners.value

  return {
    borderTopLeftRadius: `${c.nw ?? 12}px`,
    borderTopRightRadius: `${c.ne ?? 12}px`,
    borderBottomRightRadius: `${c.se ?? 12}px`,
    borderBottomLeftRadius: `${c.sw ?? 12}px`,
  }
})

const readoutText = computed(() => {
  return Object.entries(corners.value)
    .map(([key, val]) => `${key}:${val}`)
    .join('  ')
})

function handleUpdate(val: CornerValues | undefined) {
  if (val) {
    logEvent('update:modelValue', val)
  }
}

function resetCorners() {
  corners.value = buildInitialCorners(state.cornerSet)
}

// Resizable workspace card section (using e and s handles for W x H)
const WORKSPACE_BOUNDS = {
  e: { min: 220, max: 480 },
  s: { min: 150, max: 300 },
}

const workspaceEdges = ref<CornerValues>({
  e: 320,
  s: 196,
})

const cardWidth = computed(() => Math.round(workspaceEdges.value.e ?? 320))
const cardHeight = computed(() => Math.round(workspaceEdges.value.s ?? 196))

const clampFlags = computed(() => {
  const flags: string[] = []
  if (cardWidth.value <= WORKSPACE_BOUNDS.e.min) {
    flags.push('Min width')
  } else if (cardWidth.value >= WORKSPACE_BOUNDS.e.max) {
    flags.push('Max width')
  }

  if (cardHeight.value <= WORKSPACE_BOUNDS.s.min) {
    flags.push('Min height')
  } else if (cardHeight.value >= WORKSPACE_BOUNDS.s.max) {
    flags.push('Max height')
  }

  return flags
})

function resetWorkspaceSize() {
  workspaceEdges.value = { e: 320, s: 196 }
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
    @update-prop="setProp($event.key as keyof CornerResizeState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="corner-stage">
      <div
        data-testid="demo-corner-resize"
        class="corner-box"
        :style="boxStyle"
      >
        <CornerResize
          v-model="corners"
          :limits="cornerLimits"
          :step="state.step || null"
          :inverted="state.inverted"
          @update:model-value="handleUpdate"
        />

        <div class="corner-content">
          <span class="corner-title">Drag active handles</span>
          <span class="corner-hint">Corner values drive border-radius live</span>
        </div>
      </div>

      <div class="corner-footer">
        <span
          class="model-readout"
          data-testid="model-value"
        >
          {{ readoutText }}
        </span>
        <Btn
          label="Reset values"
          size="xs"
          outlined
          no-uppercase
          @click="resetCorners"
        />
      </div>
    </div>

    <template #sections>
      <PlaygroundSection
        id="resizable-workspace-card"
        title="Resizable workspace preview card"
        description="Bind east (e) and south (s) CornerResize channels with 4px stepping and min/max limits to resize a live preview pane."
      >
        <div class="workspace-demo">
          <div class="workspace-toolbar">
            <span class="model-readout">
              {{ cardWidth }} × {{ cardHeight }} px (bounds: {{ WORKSPACE_BOUNDS.e.min }}–{{ WORKSPACE_BOUNDS.e.max }} × {{ WORKSPACE_BOUNDS.s.min }}–{{ WORKSPACE_BOUNDS.s.max }})
            </span>
            <div class="workspace-badges">
              <Badge
                v-for="flag in clampFlags"
                :key="flag"
                inline
                color="warning"
              >
                {{ flag }}
              </Badge>
              <Badge
                v-if="clampFlags.length === 0"
                inline
                color="positive"
              >
                Within bounds
              </Badge>
              <Btn
                label="Reset size"
                icon="i-lucide:rotate-ccw"
                size="xs"
                outlined
                no-uppercase
                @click="resetWorkspaceSize"
              />
            </div>
          </div>

          <div class="workspace-canvas">
            <div
              class="workspace-card"
              :style="{
                width: `${cardWidth}px`,
                height: `${cardHeight}px`,
              }"
            >
              <CornerResize
                v-model="workspaceEdges"
                :limits="WORKSPACE_BOUNDS"
                :step="4"
              />

              <div class="workspace-card-head">
                <span class="workspace-card-title">Preview card (drag right or bottom edge)</span>
                <span class="workspace-card-dims">{{ cardWidth }} × {{ cardHeight }}</span>
              </div>

              <div class="workspace-card-body">
                <div class="workspace-metric">
                  <span>Columns</span>
                  <strong>{{ cardWidth >= 360 ? '2-up' : '1-up' }}</strong>
                </div>
                <div class="workspace-metric">
                  <span>Snap step</span>
                  <strong>4 px</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.corner-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.corner-box {
  position: relative;
  display: flex;
  width: 15rem;
  height: 9rem;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--color-primary-line);
  background-color: var(--color-surface);
  box-shadow: 0 4px 12px rgb(0 0 0 / 0.06);
}

.corner-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 1rem;
  text-align: center;
  user-select: none;
}

.corner-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.corner-hint {
  font-size: 0.75rem;
  color: var(--color-muted);
}

.corner-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
}

.workspace-demo {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.workspace-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.workspace-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.workspace-canvas {
  overflow-x: auto;
  border-radius: 0.5rem;
  border: 1px dashed var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.workspace-card {
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-primary-line);
  background-color: var(--color-surface);
  user-select: none;
}

.workspace-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border-bottom: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.5rem 0.75rem;
}

.workspace-card-title {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-ink);
}

.workspace-card-dims {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.7rem;
  color: var(--color-subtle);
  white-space: nowrap;
}

.workspace-card-body {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 0.5rem;
  padding: 0.75rem;
}

.workspace-metric {
  display: flex;
  flex: 1 1 8rem;
  flex-direction: column;
  gap: 0.125rem;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.5rem;
  font-size: 0.75rem;
  color: var(--color-muted);

  strong {
    color: var(--color-ink);
  }
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}
</style>
