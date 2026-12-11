<script setup lang="ts">
import { klona } from 'klona'
import { useLayoutStore } from '#layers/ui/app/stores/layout.store'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type PageWrapperState = {
  title: string
  breadcrumbs: boolean
  loading: boolean
  pad: boolean
  moveContent: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'page-wrapper')!

useHead({ title: meta.name })

const localePath = useLocalePath()
const layoutStore = useLayoutStore()
const siblingDrawerOpen = ref(false)

useBreadcrumbs(
  () => [
    { label: 'Customers', to: localePath({ path: '/' }) },
    { label: 'Acme Corp' },
  ],
  { title: () => meta.name },
)

const defaults: PageWrapperState = {
  title: 'Customer Overview',
  breadcrumbs: true,
  loading: false,
  pad: false,
  moveContent: false,
}

const presets: PlaygroundPreset<PageWrapperState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      title: 'Customer Overview',
      breadcrumbs: true,
      loading: false,
      pad: false,
      moveContent: false,
    },
  },
  {
    id: 'padded',
    label: 'Nav padded',
    props: {
      title: 'Nav Padded View',
      breadcrumbs: true,
      loading: false,
      pad: true,
      moveContent: false,
    },
  },
  {
    id: 'move-content',
    label: 'Move content',
    props: {
      title: 'Sliding Content',
      breadcrumbs: true,
      loading: false,
      pad: false,
      moveContent: true,
    },
  },
  {
    id: 'loading',
    label: 'Loading',
    props: {
      title: 'Loading Workspace',
      breadcrumbs: true,
      loading: true,
      pad: false,
      moveContent: false,
    },
  },
]

const controls: PlaygroundControl<PageWrapperState>[] = [
  { key: 'title', type: 'text' },
  { key: 'breadcrumbs', type: 'boolean' },
  { key: 'loading', type: 'boolean' },
  { key: 'pad', type: 'boolean' },
  { key: 'moveContent', type: 'boolean' },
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
  tag: 'PageWrapper',
  defaults,
  presets,
  controls,
})

function toggleSiblingDrawer() {
  siblingDrawerOpen.value = !siblingDrawerOpen.value
  logEvent('siblingDrawer', siblingDrawerOpen.value)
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
    @update-prop="setProp($event.key as keyof PageWrapperState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="page-wrapper-stage">
      <div class="page-wrapper-toolbar">
        <Btn
          data-testid="demo-page-wrapper-drawer-toggle"
          :label="siblingDrawerOpen ? 'Close sibling drawer' : 'Open sibling drawer'"
          size="xs"
          outlined
          no-uppercase
          @click="toggleSiblingDrawer"
        />
        <span
          class="model-readout"
          data-testid="model-value"
        >
          drawer: {{ siblingDrawerOpen }} · moveContent: {{ state.moveContent }}
        </span>
      </div>

      <div class="page-wrapper-frame">
        <!-- Client only: during SSR it would write the layout store after the
             playground's PageWrapper has already rendered from it -->
        <ClientOnly>
          <PageDrawer
            v-model="siblingDrawerOpen"
            :width="200"
            absolute-breakpoint="xs"
            absolute-full-width-breakpoint="xs"
            full-height
            no-bottom
            :ignore-click-outside="['[data-testid=demo-page-wrapper-drawer-toggle]']"
          >
            <div class="drawer-nav-list">
              <div class="drawer-nav-item">
                Overview
              </div>
              <div class="drawer-nav-item">
                Contacts
              </div>
              <div class="drawer-nav-item">
                Invoices
              </div>
            </div>
          </PageDrawer>
        </ClientOnly>

        <PageWrapper
          data-testid="demo-page-wrapper"
          :breadcrumbs="state.breadcrumbs"
          :loading="state.loading"
          :pad="state.pad"
          :move-content="state.moveContent"
          :page-title-props="{ title: state.title }"
        >
          <div class="wrapper-demo-cards">
            <div class="wrapper-demo-card">
              Account status: Active Enterprise plan
            </div>
            <div class="wrapper-demo-card">
              Primary region: Frankfurt (eu-central-1)
            </div>
          </div>
        </PageWrapper>
      </div>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.page-wrapper-stage {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.page-wrapper-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.page-wrapper-frame {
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

.drawer-nav-list {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.75rem;
}

.drawer-nav-item {
  border-radius: 0.375rem;
  padding: 0.5rem 0.75rem;
  font-size: 0.8125rem;
  color: var(--color-muted);
  background-color: var(--color-surface-alt);
}

.wrapper-demo-cards {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 0.5rem;
}

.wrapper-demo-card {
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.75rem 1rem;
  font-size: 0.875rem;
  color: var(--color-ink);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
