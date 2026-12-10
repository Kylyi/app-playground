<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type VirtualScrollerVerticalState = {
  rowCount: number
  rowHeight: number
  overscan: number
  stickyHeaders: boolean
  noScrollEmit: boolean
}

type DemoVirtualRow = {
  id: string
  index: number
  title: string
  group: string
  isGroupHeader: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'virtual-scroller-vertical')!

useHead({ title: meta.name })

const defaults: VirtualScrollerVerticalState = {
  rowCount: 250,
  rowHeight: 40,
  overscan: 5,
  stickyHeaders: true,
  noScrollEmit: false,
}

const presets: PlaygroundPreset<VirtualScrollerVerticalState>[] = [
  {
    id: 'default',
    label: 'Default (250 rows)',
    props: {
      rowCount: 250,
      rowHeight: 40,
      overscan: 5,
      stickyHeaders: true,
      noScrollEmit: false,
    },
  },
  {
    id: 'large',
    label: 'Large (1000 rows)',
    props: {
      rowCount: 1000,
      rowHeight: 36,
      overscan: 8,
      stickyHeaders: true,
      noScrollEmit: false,
    },
  },
  {
    id: 'plain',
    label: 'No sticky headers',
    props: {
      rowCount: 250,
      rowHeight: 44,
      overscan: 3,
      stickyHeaders: false,
      noScrollEmit: false,
    },
  },
]

const controls: PlaygroundControl<VirtualScrollerVerticalState>[] = [
  { key: 'rowCount', type: 'number', min: 20, max: 2000, step: 20 },
  { key: 'rowHeight', type: 'number', min: 28, max: 72, step: 4 },
  { key: 'overscan', type: 'number', min: 1, max: 20, step: 1 },
  { key: 'stickyHeaders', type: 'boolean' },
  { key: 'noScrollEmit', type: 'boolean' },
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
  tag: 'VirtualScrollerVertical',
  defaults,
  presets,
  controls,
})

const scrollerRef = useTemplateRef<{
  scrollToTop: () => void
  scrollToBottom: () => void
  scrollTo: (index: number) => void
}>('scrollerRef')

const visibleRange = ref('0–0')

const rows = computed<DemoVirtualRow[]>(() =>
  Array.from({ length: state.rowCount }, (_, index) => {
    const groupIndex = Math.floor(index / 25)
    const isGroupHeader = index % 25 === 0
    const sectionEnd = Math.min(index + 24, state.rowCount)

    return {
      id: `vrow-${index}`,
      index,
      group: `Section ${groupIndex + 1}`,
      isGroupHeader,
      title: isGroupHeader
        ? `Section ${groupIndex + 1} (rows ${index + 1}–${sectionEnd})`
        : `Entry #${index + 1}`,
    }
  }),
)

const stickyIndices = computed(() => {
  if (!state.stickyHeaders) {
    return undefined
  }

  return rows.value.reduce<number[]>((acc, row, idx) => {
    if (row.isGroupHeader) {
      acc.push(idx)
    }

    return acc
  }, [])
})

function handleVirtualScroll(payload: {
  visibleStartItem?: { index?: number }
  visibleEndItem?: { index?: number }
}) {
  const start = payload.visibleStartItem?.index ?? 0
  const end = payload.visibleEndItem?.index ?? 0
  visibleRange.value = `${start}–${end}`
  logEvent('virtualScroll', `${start}..${end}`)
}

// 2,000-row searchable dataset with sticky headers & jump targets
type LargeDatasetRow = {
  id: string
  index: number
  code: string
  title: string
  region: string
  isHeader: boolean
}

const REGIONS = ['EU-Central', 'US-East', 'US-West', 'AP-South', 'EU-North', 'SA-East', 'AP-Northeast', 'ME-Central']

const largeDatasetAll: LargeDatasetRow[] = Array.from({ length: 2000 }, (_, index) => {
  const groupIdx = Math.floor(index / 50)
  const region = REGIONS[groupIdx % REGIONS.length]!
  const isHeader = index % 50 === 0
  const groupEnd = Math.min(index + 49, 1999)

  return {
    id: `vlarge-${index}`,
    index,
    code: `EVT-${String(index + 1).padStart(4, '0')}`,
    region,
    isHeader,
    title: isHeader
      ? `Cluster ${groupIdx + 1} · ${region} (#${index}–#${groupEnd})`
      : `${region} telemetry event #${index + 1}`,
  }
})

const largeScrollerRef = useTemplateRef<{
  scrollToTop: () => void
  scrollToBottom: () => void
  scrollTo: (index: number) => void
}>('largeScrollerRef')

const searchQuery = ref('')
const largeVisibleRange = ref('0–0')

const filteredLargeRows = computed<LargeDatasetRow[]>(() => {
  const query = (searchQuery.value ?? '').trim().toLowerCase()
  if (!query) {
    return largeDatasetAll
  }

  return largeDatasetAll.filter(
    row =>
      row.title.toLowerCase().includes(query)
      || row.code.toLowerCase().includes(query)
      || row.region.toLowerCase().includes(query),
  )
})

const largeStickyIndices = computed(() =>
  filteredLargeRows.value.reduce<number[]>((acc, row, idx) => {
    if (row.isHeader) {
      acc.push(idx)
    }

    return acc
  }, []),
)

function jumpLargeTo(targetIndex: number) {
  if (filteredLargeRows.value.length === 0) {
    return
  }

  const clamped = Math.min(targetIndex, filteredLargeRows.value.length - 1)
  largeScrollerRef.value?.scrollTo(clamped)
}

function handleLargeScroll(payload: {
  visibleStartItem?: { index?: number }
  visibleEndItem?: { index?: number }
}) {
  const start = payload.visibleStartItem?.index ?? 0
  const end = payload.visibleEndItem?.index ?? 0
  largeVisibleRange.value = `${start}–${end}`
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
    @update-prop="setProp($event.key as keyof VirtualScrollerVerticalState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="vsv-stage">
      <div class="vsv-actions">
        <Btn
          size="xs"
          outlined
          no-uppercase
          label="Scroll to top"
          @click="scrollerRef?.scrollToTop()"
        />
        <Btn
          size="xs"
          outlined
          no-uppercase
          label="Jump to #120"
          @click="scrollerRef?.scrollTo(Math.min(120, rows.length - 1))"
        />
        <Btn
          size="xs"
          outlined
          no-uppercase
          label="Scroll to bottom"
          @click="scrollerRef?.scrollToBottom()"
        />
      </div>

      <VirtualScrollerVertical
        ref="scrollerRef"
        data-testid="demo-virtual-scroller-vertical"
        class="scroller-viewport"
        :rows
        :row-height="state.rowHeight"
        row-key="id"
        :sticky-indices
        :no-scroll-emit="state.noScrollEmit"
        :virtualizer-options="{ overscan: state.overscan }"
        @virtual-scroll="handleVirtualScroll"
      >
        <template #default="{ row, index, isSticky, isActiveSticky }">
          <div
            class="vsv-row"
            :class="{
              'vsv-row--sticky': isSticky,
              'vsv-row--active': isActiveSticky,
            }"
            :style="{ minHeight: `${state.rowHeight}px` }"
          >
            <span class="vsv-row-title">
              {{ row.title }}
            </span>
            <span class="vsv-row-meta">
              {{ isSticky ? 'Sticky section' : `${row.group} · #${index}` }}
            </span>
          </div>
        </template>
      </VirtualScrollerVertical>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        rows: {{ rows.length }} | visible: {{ visibleRange }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="large-dataset-jump"
        title="2,000-row filtered dataset & jump targets"
        description="Search across 2,000 virtualized entries with dynamic sticky section headers and direct index jumping."
      >
        <div class="large-demo">
          <div class="large-toolbar">
            <div class="large-search">
              <TextInput
                v-model="searchQuery"
                placeholder="Filter by code, region (e.g. EU-Central, EVT-0500)..."
                size="sm"
                clearable
              />
            </div>

            <div class="vsv-actions">
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Jump #0"
                @click="jumpLargeTo(0)"
              />
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Jump #500"
                @click="jumpLargeTo(500)"
              />
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Jump #1999"
                @click="jumpLargeTo(1999)"
              />
            </div>
          </div>

          <VirtualScrollerVertical
            ref="largeScrollerRef"
            class="scroller-viewport"
            :rows="filteredLargeRows"
            :row-height="38"
            row-key="id"
            :sticky-indices="largeStickyIndices"
            :virtualizer-options="{ overscan: 6 }"
            @virtual-scroll="handleLargeScroll"
          >
            <template #default="{ row, index, isSticky, isActiveSticky }">
              <div
                class="vsv-row"
                :class="{
                  'vsv-row--sticky': isSticky,
                  'vsv-row--active': isActiveSticky,
                }"
                :style="{ minHeight: '38px' }"
              >
                <span class="vsv-row-title">
                  {{ row.title }}
                </span>
                <span class="vsv-row-meta">
                  {{ isSticky ? `Sticky · ${row.region}` : `${row.code} · idx ${index}` }}
                </span>
              </div>
            </template>
          </VirtualScrollerVertical>

          <span class="model-readout">
            matches: {{ filteredLargeRows.length }} / 2000 · sticky headers: {{ largeStickyIndices.length }} · visible: {{ largeVisibleRange }}
          </span>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.vsv-stage {
  display: flex;
  width: 100%;
  max-width: 34rem;
  flex-direction: column;
  gap: 0.75rem;
}

.large-demo {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.large-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.large-search {
  min-width: 16rem;
  flex: 1;
}

.vsv-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.scroller-viewport {
  height: 22rem;
  width: 100%;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.vsv-row {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--color-line-soft);
  padding: 0 0.875rem;
  font-size: 0.875rem;
  color: var(--color-ink);
}

.vsv-row--sticky {
  background-color: var(--color-surface-alt);
  font-weight: 600;
  color: var(--color-primary-ink);
}

.vsv-row--active {
  border-bottom-color: var(--color-primary-line);
}

.vsv-row-meta {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
