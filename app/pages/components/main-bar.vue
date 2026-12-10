<script setup lang="ts">
import type { CrudAction } from '#layers/ui/app/components/Crud/types/crud-action.type'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type MainBarState = {
  title: string
  subtitle: string
  loading: boolean
  noBreadcrumbs: boolean
  showSave: boolean
  showDelete: boolean
  showArchive: boolean
  showRestore: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'main-bar')!

useHead({ title: meta.name })

const localePath = useLocalePath()

useBreadcrumbs(
  () => [
    { label: 'Workspace', to: localePath({ path: '/' }) },
    { label: 'Settings' },
  ],
  { title: () => meta.name },
)

const defaults: MainBarState = {
  title: 'Project Settings',
  subtitle: 'Manage workspace permissions and billing metadata',
  loading: false,
  noBreadcrumbs: false,
  showSave: true,
  showDelete: true,
  showArchive: false,
  showRestore: false,
}

const presets: PlaygroundPreset<MainBarState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      title: 'Project Settings',
      subtitle: 'Manage workspace permissions and billing metadata',
      loading: false,
      noBreadcrumbs: false,
      showSave: true,
      showDelete: true,
      showArchive: false,
      showRestore: false,
    },
  },
  {
    id: 'archive',
    label: 'With archive',
    props: {
      title: 'Active Contract #402',
      subtitle: 'Renewal due Q4',
      loading: false,
      noBreadcrumbs: false,
      showSave: true,
      showDelete: false,
      showArchive: true,
      showRestore: false,
    },
  },
  {
    id: 'restore',
    label: 'Archived (Restore)',
    props: {
      title: 'Archived Contract #118',
      subtitle: 'Read-only archived record',
      loading: false,
      noBreadcrumbs: false,
      showSave: false,
      showDelete: false,
      showArchive: false,
      showRestore: true,
    },
  },
  {
    id: 'loading',
    label: 'Loading',
    props: {
      title: 'Saving Changes...',
      subtitle: 'Syncing with server',
      loading: true,
      noBreadcrumbs: true,
      showSave: true,
      showDelete: true,
      showArchive: false,
      showRestore: false,
    },
  },
]

const controls: PlaygroundControl<MainBarState>[] = [
  { key: 'title', type: 'text' },
  { key: 'subtitle', type: 'text' },
  { key: 'loading', type: 'boolean' },
  { key: 'noBreadcrumbs', type: 'boolean' },
  { key: 'showSave', label: 'actions.save', type: 'boolean' },
  { key: 'showDelete', label: 'actions.delete', type: 'boolean' },
  { key: 'showArchive', label: 'actions.archive', type: 'boolean' },
  { key: 'showRestore', label: 'actions.restore', type: 'boolean' },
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
  tag: 'MainBar',
  defaults,
  presets,
  controls,
})

const actions = computed<Partial<Record<CrudAction, boolean>> | undefined>(() => {
  const next: Partial<Record<CrudAction, boolean>> = {}
  if (state.showSave) {
    next.save = true
  }
  if (state.showDelete) {
    next.delete = true
  }
  if (state.showArchive) {
    next.archive = true
  }
  if (state.showRestore) {
    next.restore = true
  }

  return Object.keys(next).length > 0 ? next : undefined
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
    @update-prop="setProp($event.key as keyof MainBarState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="main-bar-frame">
      <MainBar
        data-testid="demo-main-bar"
        :title="state.title"
        :subtitle="state.subtitle || undefined"
        :loading="state.loading"
        :no-breadcrumbs="state.noBreadcrumbs"
        :actions="actions"
        @save="logEvent('save')"
        @delete="logEvent('delete')"
        @archive="logEvent('archive')"
        @restore="logEvent('restore')"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="slots"
        title="Custom slots"
        description="Compose #left, #title-append, #right-bottom, and #breadcrumbs-right slots."
      >
        <div class="main-bar-frame">
          <MainBar
            title="Release v4.2"
            subtitle="Production deployment pipeline"
            :actions="{ save: true }"
            @save="logEvent('save', 'slots-demo')"
          >
            <template #left>
              <Btn
                icon="i-lucide:arrow-left"
                size="sm"
                outlined
                round
              />
            </template>
            <template #title-append>
              <Badge
                inline
                color="primary"
              >
                Live
              </Badge>
            </template>
            <template #breadcrumbs-right>
              <span class="slot-caption">Env: eu-central-1</span>
            </template>
            <template #right-bottom>
              <span class="slot-caption">Last saved 2m ago</span>
            </template>
          </MainBar>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.main-bar-frame {
  width: 100%;
  overflow: hidden;
  isolation: isolate;
  z-index: 0;
  border-radius: 0.75rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0 1rem;
}

.slot-caption {
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
