<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type RadioState = {
  color: 'primary' | 'secondary' | 'positive' | 'warning' | 'negative' | 'info'
  size: 'xs' | 'sm' | 'md' | 'lg'
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'radio')!

useHead({ title: meta.name })

const selected = ref('monthly')

const options = [
  { val: 'monthly', label: 'Monthly billing' },
  { val: 'quarterly', label: 'Quarterly billing' },
  { val: 'annual', label: 'Annual billing' },
]

const defaults: RadioState = {
  color: 'primary',
  size: 'md',
  disabled: false,
}

const presets: PlaygroundPreset<RadioState>[] = [
  { id: 'default', label: 'Primary', props: { color: 'primary', size: 'md', disabled: false } },
  { id: 'positive', label: 'Positive', props: { color: 'positive', size: 'md', disabled: false } },
  { id: 'large', label: 'Large', props: { color: 'primary', size: 'lg', disabled: false } },
  { id: 'disabled', label: 'Disabled', props: { color: 'primary', size: 'md', disabled: true } },
]

const controls: PlaygroundControl<RadioState>[] = [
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
  tag: 'Radio',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: string) {
  selected.value = val
  logEvent('update:modelValue', val)
}

// Section: Rich option slots with title, description, price badge & individually disabled tier
type PlanOption = {
  val: string
  title: string
  description: string
  price: string
  disabled?: boolean
}

const richPlans: PlanOption[] = [
  { val: 'starter', title: 'Starter', description: 'Up to 3 workspace members and community support.', price: '$0 / mo' },
  { val: 'pro', title: 'Pro', description: 'Unlimited projects, SSO bridge, and priority SLAs.', price: '$29 / mo' },
  { val: 'enterprise', title: 'Enterprise', description: 'Dedicated cluster, audit exports, and custom contracts.', price: 'Custom' },
  { val: 'legacy', title: 'Legacy Self-Hosted', description: 'Retired licensing tier — no longer available for new teams.', price: 'Unavailable', disabled: true },
]

const selectedRichPlan = ref('pro')
const activeRichPlan = computed(() => richPlans.find(plan => plan.val === selectedRichPlan.value))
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
    @update-prop="setProp($event.key as keyof RadioState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stage-stack">
      <div
        class="radio-group"
        data-testid="demo-radio-group"
      >
        <Radio
          v-for="opt in options"
          :key="opt.val"
          :model-value="selected"
          :val="opt.val"
          :label="opt.label"
          :color="state.color"
          :size="state.size"
          :disabled="state.disabled"
          name="billing-cycle"
          @update:model-value="handleUpdate"
        />
      </div>
      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: "{{ selected }}"
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="rich-options"
        title="Rich option slots & individually disabled tier"
        description="Render structured plan titles, descriptions, and price badges inside Radio's default slot with one disabled option."
      >
        <div class="rich-radio-wrap">
          <div class="rich-radio-list">
            <Radio
              v-for="plan in richPlans"
              :key="plan.val"
              v-model="selectedRichPlan"
              :val="plan.val"
              :disabled="plan.disabled"
              name="rich-billing-plan"
              :ui="{ base: 'w-full items-start rounded-lg border border-ca p-3' }"
            >
              <div class="plan-slot">
                <div class="plan-head">
                  <span class="plan-title">{{ plan.title }}</span>
                  <span class="plan-price">{{ plan.price }}</span>
                </div>
                <span class="plan-desc">{{ plan.description }}</span>
              </div>
            </Radio>
          </div>

          <span class="model-readout">
            selected: "{{ selectedRichPlan }}" ({{ activeRichPlan?.title }} · {{ activeRichPlan?.price }})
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

.radio-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.rich-radio-wrap {
  display: flex;
  width: 100%;
  max-width: 34rem;
  flex-direction: column;
  gap: 0.75rem;
}

.rich-radio-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.plan-slot {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.125rem;
  padding-left: 0.25rem;
}

.plan-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.plan-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.plan-price {
  border-radius: 999px;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  color: var(--color-muted);
}

.plan-desc {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
