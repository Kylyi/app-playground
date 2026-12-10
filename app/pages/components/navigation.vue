<script setup lang="ts">
import { uiConfig } from '$uiConfig'
import { useLayoutStore } from '#layers/ui/app/stores/layout.store'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type NavigationState = {
  sticky: boolean
  noShadow: boolean
  noHide: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'navigation')!

useHead({ title: meta.name })

const layoutStore = useLayoutStore()

const defaults: NavigationState = {
  sticky: true,
  noShadow: false,
  noHide: false,
}

const presets: PlaygroundPreset<NavigationState>[] = [
  {
    id: 'sticky',
    label: 'Sticky',
    props: { sticky: true, noShadow: false, noHide: false },
  },
  {
    id: 'fixed',
    label: 'Contained fixed',
    props: { sticky: false, noShadow: false, noHide: true },
  },
  {
    id: 'flat',
    label: 'No shadow / No hide',
    props: { sticky: true, noShadow: true, noHide: true },
  },
]

const controls: PlaygroundControl<NavigationState>[] = [
  { key: 'sticky', type: 'boolean' },
  { key: 'noShadow', type: 'boolean' },
  { key: 'noHide', type: 'boolean' },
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
  tag: 'Navigation',
  defaults,
  presets,
  controls,
})

const previewRows = [
  'Overview metrics and weekly health summary for active workspaces.',
  'Recent deployments, release artifacts, and rollback checkpoints.',
  'Team roles, SSO policies, and audit log retention schedules.',
  'Billing forecasts, seat utilization, and invoice delivery rules.',
  'Webhook endpoints, retry queues, and signed payload verification.',
  'Environment secrets, rotated keys, and staging overrides.',
]

onBeforeUnmount(() => {
  layoutStore.navigationHeight = uiConfig.navigation.defaultNavigationHeight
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
    @update-prop="setProp($event.key as keyof NavigationState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="nav-stage">
      <div class="nav-containment-frame">
        <div class="nav-scroll-viewport">
          <Navigation
            data-testid="demo-navigation"
            :sticky="state.sticky"
            :no-shadow="state.noShadow"
            :no-hide="state.noHide"
          >
            <div class="nav-inner">
              <div class="nav-brand">
                <span class="i-lucide:compass nav-brand-icon" />
                <span>Gentl Console</span>
              </div>
              <div class="nav-links">
                <span class="nav-link-item">Overview</span>
                <span class="nav-link-item">Projects</span>
                <Badge
                  inline
                  color="primary"
                >
                  Beta
                </Badge>
              </div>
            </div>
          </Navigation>

          <div
            class="nav-demo-body"
            :class="{ 'is-fixed-preview': !state.sticky }"
          >
            <div
              v-for="(row, idx) in previewRows"
              :key="idx"
              class="nav-demo-card"
            >
              {{ row }}
            </div>
          </div>
        </div>
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        layoutStore.navigationHeight: {{ layoutStore.navigationHeight }}px
      </span>
    </div>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.nav-stage {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.nav-containment-frame {
  position: relative;
  height: 18rem;
  width: 100%;
  overflow: hidden;
  transform: translateZ(0);
  isolation: isolate;
  z-index: 0;
  border-radius: 0.75rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
}

.nav-scroll-viewport {
  height: 100%;
  overflow-y: auto;
}

.nav-inner {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0 0.75rem;
}

.nav-brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.nav-brand-icon {
  height: 1rem;
  width: 1rem;
  color: var(--color-primary);
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.nav-link-item {
  font-size: 0.8125rem;
  color: var(--color-muted);
}

.nav-demo-body {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 1rem;

  &.is-fixed-preview {
    padding-top: 4.25rem;
  }
}

.nav-demo-card {
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.75rem 1rem;
  font-size: 0.8125rem;
  color: var(--color-muted);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
