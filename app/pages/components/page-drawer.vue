<script setup lang="ts">
import { klona } from 'klona'
import { useLayoutStore } from '#layers/ui/app/stores/layout.store'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type PageDrawerState = {
  side: 'left' | 'right'
  width: number
  miniWidth: number
  fullHeight: boolean
  noBottom: boolean
  resizable: boolean
  closeOnClickOutside: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'page-drawer')!

useHead({ title: meta.name })

const layoutStore = useLayoutStore()

const defaults: PageDrawerState = {
  side: 'left',
  width: 240,
  miniWidth: 64,
  fullHeight: true,
  noBottom: false,
  resizable: true,
  closeOnClickOutside: false,
}

const presets: PlaygroundPreset<PageDrawerState>[] = [
  {
    id: 'left',
    label: 'Left resizable',
    props: {
      side: 'left',
      width: 240,
      miniWidth: 64,
      fullHeight: true,
      noBottom: false,
      resizable: true,
      closeOnClickOutside: false,
    },
  },
  {
    id: 'right',
    label: 'Right sidebar',
    props: {
      side: 'right',
      width: 260,
      miniWidth: 64,
      fullHeight: true,
      noBottom: false,
      resizable: true,
      closeOnClickOutside: false,
    },
  },
  {
    id: 'with-filler',
    label: 'With nav filler',
    props: {
      side: 'left',
      width: 240,
      miniWidth: 64,
      fullHeight: false,
      noBottom: false,
      resizable: false,
      closeOnClickOutside: false,
    },
  },
  {
    id: 'no-bottom',
    label: 'No bottom toggle',
    props: {
      side: 'left',
      width: 220,
      miniWidth: 64,
      fullHeight: true,
      noBottom: true,
      resizable: false,
      closeOnClickOutside: true,
    },
  },
]

const controls: PlaygroundControl<PageDrawerState>[] = [
  {
    key: 'side',
    type: 'select',
    options: [
      { label: 'left', value: 'left' },
      { label: 'right', value: 'right' },
    ],
  },
  { key: 'width', type: 'number', min: 0, step: 20 },
  { key: 'miniWidth', type: 'number', min: 0, step: 8 },
  { key: 'fullHeight', type: 'boolean' },
  { key: 'noBottom', type: 'boolean' },
  { key: 'resizable', type: 'boolean' },
  { key: 'closeOnClickOutside', type: 'boolean' },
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
  tag: 'PageDrawer',
  defaults,
  presets,
  controls,
})

const isOpen = ref(true)
const isMini = ref(false)
const drawerWidth = ref(state.width)

watch(
  () => state.width,
  nextWidth => {
    drawerWidth.value = Number(nextWidth) || 240
  },
)

const navItems = [
  { icon: 'i-lucide:layout-dashboard', label: 'Dashboard' },
  { icon: 'i-lucide:folder-kanban', label: 'Projects' },
  { icon: 'i-lucide:users', label: 'Team' },
  { icon: 'i-lucide:settings', label: 'Settings' },
]

function toggleOpen() {
  isOpen.value = !isOpen.value
  logEvent('update:modelValue', isOpen.value)
}

function toggleMini() {
  isMini.value = !isMini.value
  logEvent('update:mini', isMini.value)
}

// The playground layout keeps its own PageDrawer in the same store, so the
// demo restores what it found instead of resetting to the config defaults
const layoutSnapshot = klona({
  navigationHeight: layoutStore.navigationHeight,
  isDrawerOpen: layoutStore.isDrawerOpen,
  isDrawerMini: layoutStore.isDrawerMini,
  drawerWidth: layoutStore.drawerWidth,
})

onBeforeUnmount(() => {
  layoutStore.$patch(klona(layoutSnapshot))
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
    @update-prop="setProp($event.key as keyof PageDrawerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="page-drawer-stage">
      <div class="page-drawer-toolbar">
        <div class="page-drawer-actions">
          <Btn
            data-testid="demo-page-drawer-toggle"
            :label="isOpen ? 'Close drawer' : 'Open drawer'"
            size="xs"
            outlined
            no-uppercase
            @click="toggleOpen"
          />
          <Btn
            data-testid="demo-page-drawer-mini-toggle"
            :label="isMini ? 'Expand' : 'Mini mode'"
            size="xs"
            outlined
            no-uppercase
            @click="toggleMini"
          />
        </div>
        <span
          class="model-readout"
          data-testid="model-value"
        >
          open: {{ isOpen }} · mini: {{ isMini }} · width: {{ drawerWidth }}px
        </span>
      </div>

      <div class="page-drawer-frame">
        <!-- Client only: during SSR it would write the layout store after the
             playground's PageWrapper has already rendered from it -->
        <ClientOnly>
          <PageDrawer
            v-model="isOpen"
            v-model:mini="isMini"
            v-model:width="drawerWidth"
            data-testid="demo-page-drawer"
            :mini-width="state.miniWidth"
            :side="state.side"
            :full-height="state.fullHeight"
            :no-bottom="state.noBottom"
            :resizable-config="{ enabled: state.resizable }"
            :close-on-click-outside="state.closeOnClickOutside"
            absolute-breakpoint="xs"
            absolute-full-width-breakpoint="xs"
            :ignore-click-outside="[
              '[data-testid=demo-page-drawer-toggle]',
              '[data-testid=demo-page-drawer-mini-toggle]',
            ]"
          >
            <template #default="{ mini }">
              <nav class="drawer-menu">
                <div
                  v-for="item in navItems"
                  :key="item.label"
                  class="drawer-menu-item"
                  :class="{ 'is-mini': mini }"
                >
                  <span
                    class="drawer-menu-icon"
                    :class="item.icon"
                  />
                  <span v-if="!mini">{{ item.label }}</span>
                </div>
              </nav>
            </template>
          </PageDrawer>
        </ClientOnly>

        <div class="drawer-preview-body">
          <p class="drawer-preview-hint">
            Contained preview frame for PageDrawer. Drag the edge handle when resizable is enabled.
          </p>
        </div>
      </div>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.page-drawer-stage {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.page-drawer-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.page-drawer-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.page-drawer-frame {
  position: relative;
  display: flex;
  height: 22rem;
  width: 100%;
  overflow: hidden;
  transform: translateZ(0);
  isolation: isolate;
  z-index: 0;
  border-radius: 0.75rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
}

.drawer-menu {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.75rem 0.5rem;
}

.drawer-menu-item {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  border-radius: 0.375rem;
  padding: 0.5rem 0.625rem;
  font-size: 0.875rem;
  color: var(--color-ink);

  &.is-mini {
    justify-content: center;
    padding: 0.5rem;
  }
}

.drawer-menu-icon {
  height: 1.125rem;
  width: 1.125rem;
  flex-shrink: 0;
  color: var(--color-muted);
}

.drawer-preview-body {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
}

.drawer-preview-hint {
  max-width: 18rem;
  text-align: center;
  font-size: 0.8125rem;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
