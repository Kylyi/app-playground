<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type RadioGroupState = {
  label: string
  orientation: 'vertical' | 'horizontal'
  color: 'primary' | 'secondary' | 'positive' | 'warning' | 'negative' | 'info'
  size: 'xs' | 'sm' | 'md' | 'lg'
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'radio-group')!

useHead({ title: meta.name })

const selectedPlan = ref('pro')

const options = [
  { val: 'starter', label: 'Starter plan' },
  { val: 'pro', label: 'Pro plan' },
  { val: 'enterprise', label: 'Enterprise plan' },
]

const defaults: RadioGroupState = {
  label: 'Subscription tier',
  orientation: 'vertical',
  color: 'primary',
  size: 'md',
  disabled: false,
}

const presets: PlaygroundPreset<RadioGroupState>[] = [
  {
    id: 'vertical',
    label: 'Vertical (default)',
    props: { label: 'Subscription tier', orientation: 'vertical', color: 'primary', size: 'md', disabled: false },
  },
  {
    id: 'horizontal',
    label: 'Horizontal',
    props: { label: 'Subscription tier', orientation: 'horizontal', color: 'primary', size: 'md', disabled: false },
  },
  {
    id: 'positive-lg',
    label: 'Positive large',
    props: { label: 'Release channel', orientation: 'vertical', color: 'positive', size: 'lg', disabled: false },
  },
  {
    id: 'disabled',
    label: 'Disabled group',
    props: { label: 'Locked tier', orientation: 'vertical', color: 'primary', size: 'md', disabled: true },
  },
]

const controls: PlaygroundControl<RadioGroupState>[] = [
  { key: 'label', type: 'text' },
  {
    key: 'orientation',
    type: 'select',
    options: [
      { label: 'vertical', value: 'vertical' },
      { label: 'horizontal', value: 'horizontal' },
    ],
  },
  {
    key: 'color',
    type: 'select',
    options: [
      { label: 'primary', value: 'primary' },
      { label: 'secondary', value: 'secondary' },
      { label: 'positive', value: 'positive' },
      { label: 'warning', value: 'warning' },
      { label: 'negative', value: 'negative' },
      { label: 'info', value: 'info' },
    ],
  },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'xs', value: 'xs' },
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
  { key: 'disabled', type: 'boolean' },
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
  tag: 'RadioGroup',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: string) {
  selectedPlan.value = val
  logEvent('update:modelValue', val)
}

// Section: Rich option slots inside RadioGroup with roving arrow-key navigation skipping disabled option
type DeploymentTier = {
  val: string
  title: string
  description: string
  badge: string
  disabled?: boolean
}

const deploymentTiers: DeploymentTier[] = [
  { val: 'standard', title: 'Standard Cloud', description: 'Shared multi-region runtime with automated nightly backups.', badge: '$19 / mo' },
  { val: 'dedicated', title: 'Dedicated EU', description: 'Isolated compute in Frankfurt with 99.95% uptime SLA.', badge: '$89 / mo' },
  { val: 'on-prem', title: 'Air-gapped On-Prem', description: 'Requires Enterprise license — contact sales to unlock.', badge: 'Locked', disabled: true },
  { val: 'hybrid', title: 'Hybrid Edge', description: 'EU control plane with regional edge read replicas.', badge: '$149 / mo' },
]

const selectedTier = ref('dedicated')
const activeTier = computed(() => deploymentTiers.find(item => item.val === selectedTier.value))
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
    @update-prop="setProp($event.key as keyof RadioGroupState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stage-stack">
      <RadioGroup
        data-testid="demo-radio-group"
        :model-value="selectedPlan"
        :label="state.label"
        :orientation="state.orientation"
        :color="state.color"
        :size="state.size"
        :disabled="state.disabled"
        name="subscription-plan"
        @update:model-value="handleUpdate"
      >
        <Radio
          v-for="opt in options"
          :key="opt.val"
          :val="opt.val"
          :label="opt.label"
        />
      </RadioGroup>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(selectedPlan) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="rich-options"
        title="Rich options inside RadioGroup (arrow-key roving)"
        description="Arrow keys move through enabled rich option cards and automatically skip individually disabled Radio items."
      >
        <div class="rich-group-wrap">
          <RadioGroup
            v-model="selectedTier"
            label="Deployment architecture"
            name="deployment-tier"
          >
            <Radio
              v-for="tier in deploymentTiers"
              :key="tier.val"
              :val="tier.val"
              :disabled="tier.disabled"
              :ui="{ base: 'w-full items-start rounded-lg border border-ca p-3' }"
            >
              <div class="tier-slot">
                <div class="tier-head">
                  <span class="tier-title">{{ tier.title }}</span>
                  <span class="tier-badge">{{ tier.badge }}</span>
                </div>
                <span class="tier-desc">{{ tier.description }}</span>
              </div>
            </Radio>
          </RadioGroup>

          <span class="model-readout">
            selected: {{ JSON.stringify(selectedTier) }} ({{ activeTier?.title }} · {{ activeTier?.badge }})
          </span>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.stage-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.rich-group-wrap {
  display: flex;
  width: 100%;
  max-width: 34rem;
  flex-direction: column;
  gap: 0.75rem;
}

.tier-slot {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.125rem;
  padding-left: 0.25rem;
}

.tier-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.tier-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.tier-badge {
  border-radius: 999px;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  color: var(--color-muted);
}

.tier-desc {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
