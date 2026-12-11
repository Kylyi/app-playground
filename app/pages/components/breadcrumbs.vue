<script setup lang="ts">
import type { IBreadcrumb } from '#layers/ui/app/components/Breadcrumbs/types/breadcrumb.type'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type BreadcrumbsState = {
  homePath: string
  itemCount: number
  showAppend: boolean
  showRight: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'breadcrumbs')!

useHead({ title: meta.name })

const localePath = useLocalePath()

const defaults: BreadcrumbsState = {
  homePath: '/',
  itemCount: 3,
  showAppend: false,
  showRight: false,
}

const presets: PlaygroundPreset<BreadcrumbsState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: { homePath: '/', itemCount: 3, showAppend: false, showRight: false },
  },
  {
    id: 'deep-trail',
    label: 'Deep trail (scrollable)',
    props: { homePath: '/', itemCount: 7, showAppend: false, showRight: false },
  },
  {
    id: 'with-slots',
    label: 'With slots',
    props: { homePath: '/', itemCount: 3, showAppend: true, showRight: true },
  },
  {
    id: 'single-crumb',
    label: 'Single crumb',
    props: { homePath: '/', itemCount: 1, showAppend: false, showRight: false },
  },
]

const controls: PlaygroundControl<BreadcrumbsState>[] = [
  { key: 'homePath', type: 'text', placeholder: '/' },
  { key: 'itemCount', type: 'number', min: 1, step: 1 },
  { key: 'showAppend', type: 'boolean' },
  { key: 'showRight', type: 'boolean' },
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
  tag: 'Breadcrumbs',
  defaults,
  presets,
  controls,
})

const allBreadcrumbs = computed<IBreadcrumb[]>(() => [
  { label: 'Workspace', icon: 'i-lucide:folder', to: localePath({ path: '/' }) },
  { label: 'Components', to: localePath({ path: '/components/tabs' }) },
  { label: 'Layout & Navigation', to: localePath({ path: '/components/collapse' }) },
  { label: 'Navigation Shell', to: localePath({ path: '/components/navigation' }) },
  { label: 'Page Layout', to: localePath({ path: '/components/page-wrapper' }) },
  { label: 'Header Controls', to: localePath({ path: '/components/main-bar' }) },
  { label: 'Trail View', to: localePath({ path: '/components/ui-link' }) },
  { label: 'Breadcrumbs' },
])

const visibleBreadcrumbs = computed<IBreadcrumb[]>(() => {
  const count = Math.max(1, Math.trunc(Number(state.itemCount) || 1))
  const base = allBreadcrumbs.value
  const extra = Array.from(
    { length: Math.max(0, count - base.length) },
    (_, idx): IBreadcrumb => ({ label: `Level ${base.length + idx}`, to: localePath({ path: '/' }) }),
  )
  const sliced = extra.length
    ? [...base.slice(0, -1), ...extra, base.at(-1)!]
    : base.slice(0, count)

  return sliced.map((crumb, idx) => {
    if (idx === sliced.length - 1) {
      return { label: crumb.label, icon: crumb.icon }
    }

    return crumb
  })
})

const resolvedHomePath = computed(() => {
  const raw = (state.homePath ?? '').trim()
  const path = raw.startsWith('/') ? raw : '/'

  return localePath({ path })
})

// Toolbar composition section
const docStatus = ref<'Published' | 'Draft'>('Published')
const lastToolbarAction = ref('None')

const deepToolbarBreadcrumbs = computed<IBreadcrumb[]>(() => [
  { label: 'Acme Corp', icon: 'i-lucide:building-2', to: localePath({ path: '/' }) },
  { label: 'Engineering', to: localePath({ path: '/components/tabs' }) },
  { label: 'Platform Architecture', to: localePath({ path: '/components/section' }) },
  { label: 'Design System', to: localePath({ path: '/components/btn' }) },
  { label: 'Navigation Primitives', to: localePath({ path: '/components/navigation' }) },
  { label: 'Page Headers', to: localePath({ path: '/components/main-bar' }) },
  { label: 'Release v2.4 Spec' },
])

function toggleDocStatus() {
  docStatus.value = docStatus.value === 'Published' ? 'Draft' : 'Published'
  lastToolbarAction.value = `Status set to ${docStatus.value}`
}

function triggerToolbarAction(action: string) {
  lastToolbarAction.value = action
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
    @update-prop="setProp($event.key as keyof BreadcrumbsState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="breadcrumbs-stage">
      <div class="breadcrumbs-box">
        <Breadcrumbs
          data-testid="demo-breadcrumbs"
          :home-path="resolvedHomePath"
          :breadcrumbs="visibleBreadcrumbs"
        >
          <template
            v-if="state.showAppend"
            #append
          >
            <Badge
              inline
              color="primary"
            >
              v2.3
            </Badge>
          </template>
          <template
            v-if="state.showRight"
            #right
          >
            <span
              class="crumb-meta"
              data-testid="breadcrumbs-right-slot"
            >
              {{ visibleBreadcrumbs.length }} levels
            </span>
          </template>
        </Breadcrumbs>
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        crumbs: {{ visibleBreadcrumbs.length }} (+ home = {{ visibleBreadcrumbs.length + 1 }})
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="toolbar-composition"
        title="Page header toolbar composition"
        description="Deep scrollable breadcrumb trail paired with #append status metadata and #right page action buttons."
      >
        <div class="toolbar-demo">
          <div class="toolbar-bar">
            <Breadcrumbs
              :home-path="localePath({ path: '/' })"
              :breadcrumbs="deepToolbarBreadcrumbs"
            >
              <template #append>
                <Badge
                  inline
                  :color="docStatus === 'Published' ? 'positive' : 'warning'"
                >
                  {{ docStatus }}
                </Badge>
              </template>

              <template #right>
                <div class="toolbar-actions">
                  <Btn
                    :label="docStatus === 'Published' ? 'Unpublish' : 'Publish'"
                    size="xs"
                    outlined
                    no-uppercase
                    @click="toggleDocStatus"
                  />
                  <Btn
                    label="Share"
                    icon="i-lucide:share-2"
                    size="xs"
                    outlined
                    no-uppercase
                    @click="triggerToolbarAction('Shared spec link')"
                  />
                  <Btn
                    label="Edit"
                    preset="EDIT"
                    size="xs"
                    no-uppercase
                    @click="triggerToolbarAction('Opened spec editor')"
                  />
                </div>
              </template>
            </Breadcrumbs>
          </div>

          <span class="model-readout">
            status: {{ docStatus }} · last action: {{ lastToolbarAction }}
          </span>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.breadcrumbs-stage {
  display: flex;
  width: 100%;
  max-width: 34rem;
  flex-direction: column;
  gap: 0.75rem;
}

.breadcrumbs-box {
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.75rem 1rem;
}

.toolbar-demo {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.toolbar-bar {
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.625rem 0.875rem;
}

.toolbar-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.375rem;
}

.crumb-meta {
  font-size: 0.75rem;
  color: var(--color-subtle);
  white-space: nowrap;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
