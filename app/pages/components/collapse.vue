<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type CollapseState = {
  title: string
  loading: boolean
  noExpandIcon: boolean
  noTransition: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'collapse')!

useHead({ title: meta.name })

const expanded = ref(true)

const defaults: CollapseState = {
  title: 'Advanced options',
  loading: false,
  noExpandIcon: false,
  noTransition: false,
}

const presets: PlaygroundPreset<CollapseState>[] = [
  { id: 'default', label: 'Default', props: { title: 'Advanced options', loading: false, noExpandIcon: false, noTransition: false } },
  { id: 'loading', label: 'Loading', props: { title: 'Fetching details...', loading: true, noExpandIcon: false } },
  { id: 'no-icon', label: 'No expand icon', props: { title: 'Minimal header', loading: false, noExpandIcon: true } },
]

const controls: PlaygroundControl<CollapseState>[] = [
  { key: 'title', type: 'text' },
  { key: 'loading', type: 'boolean' },
  { key: 'noExpandIcon', type: 'boolean' },
  { key: 'noTransition', type: 'boolean' },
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
  tag: 'Collapse',
  defaults,
  presets,
  controls,
})

type AccordionPanel = {
  id: string
  title: string
  subtitle: string
  icon: string
  badge: string
  badgeColor: 'primary' | 'positive' | 'warning'
  body: string
}

const accordionPanels: AccordionPanel[] = [
  {
    id: 'routing',
    title: 'Edge routing rules',
    subtitle: 'Traffic split and fallback targets',
    icon: 'i-lucide:network',
    badge: '3 active',
    badgeColor: 'positive',
    body: 'Incoming requests route to the closest healthy POP with automatic failover across EU and US regions.',
  },
  {
    id: 'webhooks',
    title: 'Webhook delivery',
    subtitle: 'Retry policy and signing secret',
    icon: 'i-lucide:webhook',
    badge: 'Retry x5',
    badgeColor: 'primary',
    body: 'Failed deliveries retry with exponential backoff up to 5 attempts before entering the dead-letter queue.',
  },
  {
    id: 'retention',
    title: 'Data retention',
    subtitle: 'Archive schedule and purge window',
    icon: 'i-lucide:database',
    badge: '90 days',
    badgeColor: 'warning',
    body: 'Operational logs stay hot for 30 days and move to cold storage for 60 days prior to automatic deletion.',
  },
]

const openAccordionId = ref<string | null>('routing')
const pingCount = ref<Record<string, number>>({
  routing: 0,
  webhooks: 0,
  retention: 0,
})
const outerNestedOpen = ref(true)
const innerNestedOpen = ref(false)

function toggleAccordion(id: string, nextOpen: boolean) {
  openAccordionId.value = nextOpen ? id : null
}

function handleHeaderAction(id: string) {
  pingCount.value = {
    ...pingCount.value,
    [id]: (pingCount.value[id] ?? 0) + 1,
  }
}

function handleUpdate(val: boolean | undefined) {
  expanded.value = Boolean(val)
  logEvent('update:modelValue', expanded.value)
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
    @update-prop="setProp($event.key as keyof CollapseState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="collapse-stage">
      <Collapse
        data-testid="demo-collapse"
        :model-value="expanded"
        :title="state.title"
        :loading="state.loading"
        :no-expand-icon="state.noExpandIcon"
        :no-transition="state.noTransition"
        @update:model-value="handleUpdate"
      >
        <div class="collapse-body">
          Expandable content panel inside Gentl UI Collapse. Click the header to toggle visibility.
        </div>
      </Collapse>
    </div>

    <template #sections>
      <PlaygroundSection
        id="accordion-and-nested"
        title="Controlled accordion & nested collapse"
        description="Single-open accordion using custom CollapseHeader badges and header actions, paired with an auto-adjusting nested collapse."
      >
        <div class="collapse-sections-grid">
          <div class="collapse-group">
            <div class="group-header">
              <span class="group-title">Controlled accordion (single open)</span>
              <span class="model-readout">
                open: {{ openAccordionId ?? 'none' }}
              </span>
            </div>

            <Collapse
              v-for="panel in accordionPanels"
              :key="panel.id"
              :model-value="openAccordionId === panel.id"
              @update:model-value="toggleAccordion(panel.id, Boolean($event))"
            >
              <template #header="{ isOpen, onClick, ui }">
                <CollapseHeader
                  :is-open
                  :title="panel.title"
                  :subtitle="panel.subtitle"
                  :icon="panel.icon"
                  :ui
                  @click="onClick"
                >
                  <template #append>
                    <div class="header-extras">
                      <Badge
                        inline
                        :color="panel.badgeColor"
                      >
                        {{ panel.badge }}
                      </Badge>
                      <Btn
                        :label="pingCount[panel.id] ? `Tested (${pingCount[panel.id]})` : 'Test'"
                        size="xs"
                        outlined
                        no-uppercase
                        @click.stop="handleHeaderAction(panel.id)"
                      />
                    </div>
                  </template>
                </CollapseHeader>
              </template>

              <div class="collapse-body">
                {{ panel.body }}
              </div>
            </Collapse>
          </div>

          <div class="collapse-group">
            <div class="group-header">
              <span class="group-title">Nested collapse (autoAdjustHeight)</span>
              <span class="model-readout">
                outer: {{ outerNestedOpen }} · inner: {{ innerNestedOpen }}
              </span>
            </div>

            <Collapse
              v-model="outerNestedOpen"
              auto-adjust-height
              title="Deployment pipeline"
              subtitle="Outer container recalculates height as nested sections toggle"
              icon="i-lucide:layers"
            >
              <div class="nested-body">
                <p class="nested-copy">
                  Build artifacts are signed and promoted automatically once staging smoke tests pass.
                </p>

                <Collapse
                  v-model="innerNestedOpen"
                  title="Environment overrides"
                  subtitle="2 region-specific variables"
                  icon="i-lucide:sliders-horizontal"
                >
                  <template #header="{ isOpen, onClick, ui }">
                    <CollapseHeader
                      :is-open
                      title="Environment overrides"
                      subtitle="2 region-specific variables"
                      icon="i-lucide:sliders-horizontal"
                      :ui
                      @click="onClick"
                    >
                      <template #append>
                        <Badge
                          inline
                          color="neutral"
                        >
                          Nested
                        </Badge>
                      </template>
                    </CollapseHeader>
                  </template>

                  <div class="collapse-body">
                    <code>CACHE_TTL=300</code> · <code>EDGE_REGION=eu-central</code>
                  </div>
                </Collapse>
              </div>
            </Collapse>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.collapse-stage {
  width: 100%;
  max-width: 28rem;
}

.collapse-sections-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr));
  gap: 1.25rem;
}

.collapse-group {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.group-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.group-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.header-extras {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-right: 0.5rem;
}

.collapse-body {
  padding: 0.75rem;
  font-size: 0.875rem;
  color: var(--color-muted);
}

.nested-body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.75rem;
}

.nested-copy {
  margin: 0;
  font-size: 0.875rem;
  color: var(--color-muted);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
