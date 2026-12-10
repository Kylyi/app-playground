<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type PageTitleState = {
  title: string
  showLeft: boolean
  showRight: boolean
  showBelow: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'page-title')!

useHead({ title: meta.name })

const defaults: PageTitleState = {
  title: 'Billing & Invoices',
  showLeft: true,
  showRight: true,
  showBelow: true,
}

const presets: PlaygroundPreset<PageTitleState>[] = [
  {
    id: 'full',
    label: 'Full slots',
    props: { title: 'Billing & Invoices', showLeft: true, showRight: true, showBelow: true },
  },
  {
    id: 'simple',
    label: 'Title only',
    props: { title: 'Workspace Settings', showLeft: false, showRight: false, showBelow: false },
  },
  {
    id: 'actions',
    label: 'With right actions',
    props: { title: 'API Keys', showLeft: false, showRight: true, showBelow: false },
  },
]

const controls: PlaygroundControl<PageTitleState>[] = [
  { key: 'title', type: 'text' },
  { key: 'showLeft', type: 'boolean' },
  { key: 'showRight', type: 'boolean' },
  { key: 'showBelow', type: 'boolean' },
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
  tag: 'PageTitle',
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
    @update-prop="setProp($event.key as keyof PageTitleState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="page-title-stage">
      <PageTitle
        data-testid="demo-page-title"
        :title="state.title || 'Page Title'"
      >
        <template
          v-if="state.showLeft"
          #left
        >
          <Btn
            icon="i-lucide:arrow-left"
            size="sm"
            outlined
            round
            @click="logEvent('back')"
          />
        </template>
        <template
          v-if="state.showRight"
          #right
        >
          <Btn
            preset="ADD"
            label="New Invoice"
            size="sm"
            no-uppercase
            @click="logEvent('add')"
          />
        </template>
        <template
          v-if="state.showBelow"
          #below
        >
          <p class="page-title-sub">
            Review monthly charges, tax IDs, and downloadable PDF statements.
          </p>
        </template>
      </PageTitle>
    </div>

    <template #sections>
      <PlaygroundSection
        id="prepend-append"
        title="Prepend & append slots"
        description="Inline icons or badges flanking the title text via #prepend and #append."
      >
        <div class="page-title-stage">
          <PageTitle title="Security Policy">
            <template #prepend>
              <span class="i-lucide:shield-check title-icon" />
            </template>
            <template #append>
              <Badge
                inline
                color="primary"
              >
                Enforced
              </Badge>
            </template>
          </PageTitle>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.page-title-stage {
  width: 100%;
  max-width: 40rem;
  border-radius: 0.75rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.75rem 1rem;
}

.page-title-sub {
  margin: 0;
  font-size: 0.875rem;
  color: var(--color-muted);
}

.title-icon {
  height: 1.25rem;
  width: 1.25rem;
  color: var(--color-primary);
}
</style>
