<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type VirtualScrollerState = {
  rowCount: number
  rowHeight: number
  threshold: number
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

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'virtual-scroller')!

useHead({ title: meta.name })

const defaults: VirtualScrollerState = {
  rowCount: 200,
  rowHeight: 40,
  threshold: 80,
  stickyHeaders: true,
  noScrollEmit: false,
}

const presets: PlaygroundPreset<VirtualScrollerState>[] = [
  {
    id: 'virtualized',
    label: 'Virtualized (200 rows)',
    props: {
      rowCount: 200,
      rowHeight: 40,
      threshold: 80,
      stickyHeaders: true,
      noScrollEmit: false,
    },
  },
  {
    id: 'sticky-dense',
    label: 'Dense + Sticky',
    props: {
      rowCount: 500,
      rowHeight: 32,
      threshold: 50,
      stickyHeaders: true,
      noScrollEmit: false,
    },
  },
  {
    id: 'below-threshold',
    label: 'Below threshold',
    props: {
      rowCount: 40,
      rowHeight: 40,
      threshold: 80,
      stickyHeaders: false,
      noScrollEmit: false,
    },
  },
]

const controls: PlaygroundControl<VirtualScrollerState>[] = [
  { key: 'rowCount', type: 'number', min: 10, max: 1000, step: 10 },
  { key: 'rowHeight', type: 'number', min: 28, max: 72, step: 4 },
  { key: 'threshold', type: 'number', min: 10, max: 300, step: 10 },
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
  tag: 'VirtualScroller',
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
    const groupIndex = Math.floor(index / 20)
    const isGroupHeader = index % 20 === 0
    const batchEnd = Math.min(index + 19, state.rowCount)

    return {
      id: `row-${index}`,
      index,
      group: `Batch ${groupIndex + 1}`,
      isGroupHeader,
      title: isGroupHeader
        ? `Batch ${groupIndex + 1} (items ${index + 1}–${batchEnd})`
        : `Record #${index + 1}`,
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
  department: string
  isHeader: boolean
}

const DEPARTMENTS = ['Platform', 'Billing', 'Analytics', 'Security', 'Logistics', 'Support', 'Search', 'Identity']

const largeDatasetAll: LargeDatasetRow[] = Array.from({ length: 2000 }, (_, index) => {
  const groupIdx = Math.floor(index / 50)
  const department = DEPARTMENTS[groupIdx % DEPARTMENTS.length]!
  const isHeader = index % 50 === 0
  const groupEnd = Math.min(index + 49, 1999)

  return {
    id: `large-${index}`,
    index,
    code: `REC-${String(index + 1).padStart(4, '0')}`,
    department,
    isHeader,
    title: isHeader
      ? `Section ${groupIdx + 1} · ${department} (#${index}–#${groupEnd})`
      : `${department} ledger entry #${index + 1}`,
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
      || row.department.toLowerCase().includes(query),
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
    @update-prop="setProp($event.key as keyof VirtualScrollerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="vs-stage">
      <div class="vs-actions">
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
          label="Jump to #100"
          @click="scrollerRef?.scrollTo(Math.min(100, rows.length - 1))"
        />
        <Btn
          size="xs"
          outlined
          no-uppercase
          label="Scroll to bottom"
          @click="scrollerRef?.scrollToBottom()"
        />
      </div>

      <VirtualScroller
        ref="scrollerRef"
        data-testid="demo-virtual-scroller"
        class="scroller-viewport"
        :rows
        :row-height="state.rowHeight"
        row-key="id"
        :threshold="state.threshold"
        :sticky-indices
        :no-scroll-emit="state.noScrollEmit"
        @virtual-scroll="handleVirtualScroll"
      >
        <template #default="{ row, index, isSticky, isStuck }">
          <div
            class="vs-row"
            :class="{
              'vs-row--sticky': isSticky,
              'vs-row--stuck': isStuck,
            }"
            :style="{ minHeight: `${state.rowHeight}px` }"
          >
            <span class="vs-row-title">
              {{ row.title }}
            </span>
            <span class="vs-row-meta">
              {{ isSticky ? 'Sticky header' : `${row.group} · #${index}` }}
            </span>
          </div>
        </template>
      </VirtualScroller>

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
        description="Filter 2,000 deterministic records live with dynamic sticky section headers and instant index jumps."
      >
        <div class="large-demo">
          <div class="large-toolbar">
            <div class="large-search">
              <TextInput
                v-model="searchQuery"
                placeholder="Filter by code, department (e.g. Security, REC-0500)..."
                size="sm"
                clearable
              />
            </div>

            <div class="vs-actions">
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

          <VirtualScroller
            ref="largeScrollerRef"
            class="scroller-viewport"
            :rows="filteredLargeRows"
            :row-height="38"
            row-key="id"
            :threshold="50"
            :sticky-indices="largeStickyIndices"
            @virtual-scroll="handleLargeScroll"
          >
            <template #default="{ row, index, isSticky, isStuck }">
              <div
                class="vs-row"
                :class="{
                  'vs-row--sticky': isSticky,
                  'vs-row--stuck': isStuck,
                }"
                :style="{ minHeight: '38px' }"
              >
                <span class="vs-row-title">
                  {{ row.title }}
                </span>
                <span class="vs-row-meta">
                  {{ isSticky ? `Sticky · ${row.department}` : `${row.code} · idx ${index}` }}
                </span>
              </div>
            </template>
          </VirtualScroller>

          <span class="model-readout">
            matches: {{ filteredLargeRows.length }} / 2000 · sticky headers: {{ largeStickyIndices.length }} · visible: {{ largeVisibleRange }}
          </span>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.vs-stage {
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

.vs-actions {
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

.vs-row {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--color-line-soft);
  padding: 0 0.875rem;
  font-size: 0.875rem;
  color: var(--color-ink);
}

.vs-row--sticky {
  background-color: var(--color-surface-alt);
  font-weight: 600;
  color: var(--color-primary-ink);
}

.vs-row--stuck {
  border-bottom-color: var(--color-primary-line);
}

.vs-row-meta {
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
