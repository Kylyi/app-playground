<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type BannerState = {
  label: string
  variant?: 'info' | 'success' | 'warning' | 'error'
  outlined: boolean
  dismissable: boolean
  iconCenter: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'banner')!

useHead({ title: meta.name })

const visible = ref(true)

const defaults: BannerState = {
  label: 'Your workspace settings have been synchronized.',
  variant: 'info',
  outlined: false,
  dismissable: false,
  iconCenter: false,
}

const presets: PlaygroundPreset<BannerState>[] = [
  { id: 'info', label: 'Info', props: { label: 'Your workspace settings have been synchronized.', variant: 'info', outlined: false, dismissable: false } },
  { id: 'success', label: 'Success', props: { label: 'Invoice #2026-0418 saved successfully.', variant: 'success', outlined: false, dismissable: false } },
  { id: 'warning', label: 'Warning', props: { label: 'API token expires in 3 days.', variant: 'warning', outlined: true, dismissable: false } },
  { id: 'error', label: 'Error', props: { label: 'Unable to reach remote endpoint.', variant: 'error', outlined: false, dismissable: true } },
  { id: 'neutral', label: 'Neutral', props: { label: 'Scheduled maintenance window starts Sunday at 02:00 UTC.', variant: undefined, outlined: false, dismissable: false } },
]

const controls: PlaygroundControl<BannerState>[] = [
  { key: 'label', type: 'text' },
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'neutral (none)', value: undefined },
      { label: 'info', value: 'info' },
      { label: 'success', value: 'success' },
      { label: 'warning', value: 'warning' },
      { label: 'error', value: 'error' },
    ],
  },
  { key: 'outlined', type: 'boolean' },
  { key: 'dismissable', type: 'boolean' },
  { key: 'iconCenter', type: 'boolean' },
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
  tag: 'Banner',
  defaults,
  presets,
  controls,
})

function handleDismiss(val: boolean | undefined) {
  visible.value = Boolean(val)
  logEvent('update:modelValue', visible.value)
}

// Dismissible stack + custom action slot section
type StackBannerItem = {
  id: string
  variant: 'info' | 'warning' | 'error'
  outlined: boolean
  label: string
  counter: number
  visible: boolean
}

function createInitialStack(): StackBannerItem[] {
  return [
    {
      id: 'sync',
      variant: 'info',
      outlined: false,
      label: 'Background workspace index refresh is queued.',
      counter: 2,
      visible: true,
    },
    {
      id: 'quota',
      variant: 'warning',
      outlined: true,
      label: 'Webhook retry queue reached 80% of daily allowance.',
      counter: 4,
      visible: true,
    },
    {
      id: 'cert',
      variant: 'error',
      outlined: false,
      label: 'Custom domain TLS renewal failed on eu-edge-02.',
      counter: 1,
      visible: true,
    },
  ]
}

const bannerStack = ref<StackBannerItem[]>(createInitialStack())
const actionBannerVisible = ref(true)
const lastBannerAction = ref('None')

const activeStackCount = computed(() => bannerStack.value.filter(item => item.visible).length)

function dismissStackItem(id: string) {
  bannerStack.value = bannerStack.value.map(item =>
    item.id === id ? { ...item, visible: false } : item,
  )
}

function bumpFirstActiveCounter() {
  const target = bannerStack.value.find(item => item.visible)
  if (!target) {
    return
  }

  bannerStack.value = bannerStack.value.map(item =>
    item.id === target.id ? { ...item, counter: item.counter + 1 } : item,
  )
}

function restoreAllBanners() {
  bannerStack.value = createInitialStack()
  actionBannerVisible.value = true
  lastBannerAction.value = 'Restored all banners'
}

function handleBannerAction(message: string) {
  lastBannerAction.value = message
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
    @update-prop="setProp($event.key as keyof BannerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="banner-stage">
      <Banner
        v-if="visible"
        data-testid="demo-banner"
        :model-value="visible"
        :label="state.label"
        :variant="state.variant"
        :outlined="state.outlined"
        :dismissable="state.dismissable"
        :icon-center="state.iconCenter"
        @update:model-value="handleDismiss"
      />
      <Btn
        v-else
        label="Restore banner"
        size="sm"
        outlined
        no-uppercase
        @click="visible = true"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="dismissible-and-actions"
        title="Dismissible stack & custom action slot"
        description="Click any dismissible banner to clear it, bump a repeated-event counter badge, or trigger inline action buttons via the default slot."
      >
        <div class="stack-demo">
          <div class="stack-toolbar">
            <Btn
              label="Bump counter (+1)"
              icon="i-lucide:bell-plus"
              size="xs"
              outlined
              no-uppercase
              :disabled="activeStackCount === 0"
              @click="bumpFirstActiveCounter"
            />
            <Btn
              label="Restore all"
              icon="i-lucide:rotate-ccw"
              size="xs"
              outlined
              no-uppercase
              :disabled="activeStackCount === bannerStack.length && actionBannerVisible"
              @click="restoreAllBanners"
            />
            <span class="model-readout">
              active stack: {{ activeStackCount }} / {{ bannerStack.length }} · action: {{ lastBannerAction }}
            </span>
          </div>

          <div class="banner-stack">
            <Banner
              v-for="item in bannerStack"
              :key="item.id"
              :model-value="item.visible"
              :variant="item.variant"
              :outlined="item.outlined"
              :label="item.label"
              :counter="item.counter"
              dismissable
              @update:model-value="!$event && dismissStackItem(item.id)"
            />

            <Banner
              v-model="actionBannerVisible"
              variant="warning"
              outlined
              icon-center
              dismissable
            >
              <div class="banner-slot-row">
                <span class="banner-slot-copy">
                  Invoice export stalled while awaiting updated VAT tax ID.
                </span>
                <div class="banner-slot-actions">
                  <Btn
                    label="Retry export"
                    size="xs"
                    outlined
                    no-uppercase
                    @click.stop="handleBannerAction('Retried invoice export')"
                  />
                  <Btn
                    label="Update tax ID"
                    size="xs"
                    no-uppercase
                    @click.stop="handleBannerAction('Opened tax ID settings')"
                  />
                </div>
              </div>
            </Banner>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.banner-stage {
  display: flex;
  width: 100%;
  max-width: 32rem;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.stack-demo {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.stack-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.banner-stack {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.banner-slot-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.banner-slot-copy {
  flex: 1;
  min-width: 14rem;
}

.banner-slot-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.model-readout {
  margin-left: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
