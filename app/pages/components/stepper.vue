<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type StepperState = {
  orientation: 'horizontal' | 'vertical'
  labelPlacement: 'end' | 'bottom'
  size: 'xs' | 'sm' | 'md' | 'lg'
  linear: boolean
  disabled: boolean
  hasErrorStep: boolean
}

type StepperInstance = {
  next: () => void
  prev: () => void
  hasNext: boolean
  hasPrev: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'stepper')!

useHead({ title: meta.name })

const activeStep = ref<string>('account')
const stepperRef = ref<StepperInstance | null>(null)

const defaults: StepperState = {
  orientation: 'horizontal',
  labelPlacement: 'end',
  size: 'md',
  linear: false,
  disabled: false,
  hasErrorStep: false,
}

const presets: PlaygroundPreset<StepperState>[] = [
  {
    id: 'default',
    label: 'Horizontal',
    props: {
      orientation: 'horizontal',
      labelPlacement: 'end',
      size: 'md',
      linear: false,
      disabled: false,
      hasErrorStep: false,
    },
  },
  {
    id: 'bottom-labels',
    label: 'Bottom labels',
    props: {
      orientation: 'horizontal',
      labelPlacement: 'bottom',
      size: 'md',
      linear: false,
      disabled: false,
      hasErrorStep: false,
    },
  },
  {
    id: 'vertical',
    label: 'Vertical',
    props: {
      orientation: 'vertical',
      labelPlacement: 'end',
      size: 'md',
      linear: false,
      disabled: false,
      hasErrorStep: false,
    },
  },
  {
    id: 'linear',
    label: 'Linear',
    props: {
      orientation: 'horizontal',
      labelPlacement: 'end',
      size: 'md',
      linear: true,
      disabled: false,
      hasErrorStep: false,
    },
  },
  {
    id: 'error',
    label: 'With error',
    props: {
      orientation: 'horizontal',
      labelPlacement: 'end',
      size: 'md',
      linear: false,
      disabled: false,
      hasErrorStep: true,
    },
  },
]

const controls: PlaygroundControl<StepperState>[] = [
  {
    key: 'orientation',
    type: 'select',
    options: [
      { label: 'horizontal', value: 'horizontal' },
      { label: 'vertical', value: 'vertical' },
    ],
  },
  {
    key: 'labelPlacement',
    type: 'select',
    options: [
      { label: 'end', value: 'end' },
      { label: 'bottom', value: 'bottom' },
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
  { key: 'linear', type: 'boolean' },
  { key: 'disabled', type: 'boolean' },
  { key: 'hasErrorStep', type: 'boolean' },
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
  tag: 'Stepper',
  defaults,
  presets,
  controls,
})

function handleStepChange(val: string | undefined) {
  activeStep.value = val ?? 'account'
  logEvent('update:modelValue', activeStep.value)
}

function handlePrev() {
  stepperRef.value?.prev()
}

function handleNext() {
  stepperRef.value?.next()
}

// Validated linear wizard section
const wizardStepperRef = ref<StepperInstance | null>(null)
const wizardKey = ref(0)
const wizardStep = ref<string>('project')
const projectName = ref<string | undefined>('')
const environmentRegion = ref('eu-central-1')
const simulateCheckError = ref(false)
const enableAuditLog = ref(true)
const wizardCompleted = ref(false)

const isProjectStepValid = computed(() => (projectName.value ?? '').trim().length > 0)

const canAdvanceWizard = computed(() => {
  if (wizardStep.value === 'project') {
    return isProjectStepValid.value
  }

  if (wizardStep.value === 'checks') {
    return !simulateCheckError.value
  }

  return false
})

function handleWizardNext() {
  if (!canAdvanceWizard.value) {
    return
  }

  wizardStepperRef.value?.next()
}

function handleWizardPrev() {
  wizardStepperRef.value?.prev()
}

function handleWizardFinish() {
  wizardCompleted.value = true
}

function resetWizard() {
  wizardStep.value = 'project'
  projectName.value = ''
  environmentRegion.value = 'eu-central-1'
  simulateCheckError.value = false
  enableAuditLog.value = true
  wizardCompleted.value = false
  wizardKey.value += 1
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
    @update-prop="setProp($event.key as keyof StepperState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stepper-stage">
      <Stepper
        ref="stepperRef"
        data-testid="demo-stepper"
        :model-value="activeStep"
        :orientation="state.orientation"
        :label-placement="state.labelPlacement"
        :size="state.size"
        :linear="state.linear"
        :disabled="state.disabled"
        @update:model-value="handleStepChange"
      >
        <Step
          name="account"
          label="Account"
          description="Credentials & profile"
          icon="i-lucide:user"
        >
          <div class="step-panel">
            Configure administrator email, workspace slug, and two-factor authentication policy.
          </div>
        </Step>
        <Step
          name="billing"
          label="Billing"
          description="Plan & payment"
          icon="i-lucide:credit-card"
          :error="state.hasErrorStep"
        >
          <div class="step-panel">
            Select seat tier, billing cycle, and invoice delivery preferences.
          </div>
        </Step>
        <Step
          name="review"
          label="Review"
          description="Confirm & launch"
          icon="i-lucide:check-circle"
        >
          <div class="step-panel">
            Verify all details and provision the new environment.
          </div>
        </Step>
      </Stepper>

      <div class="stepper-footer">
        <div class="stepper-actions">
          <Btn
            data-testid="stepper-prev"
            label="Previous"
            size="xs"
            outlined
            no-uppercase
            :disabled="!stepperRef?.hasPrev || state.disabled"
            @click="handlePrev"
          />
          <Btn
            data-testid="stepper-next"
            label="Next"
            size="xs"
            no-uppercase
            :disabled="!stepperRef?.hasNext || state.disabled"
            @click="handleNext"
          />
        </div>
        <span
          class="model-readout"
          data-testid="model-value"
        >
          active step: "{{ activeStep }}"
        </span>
      </div>
    </div>

    <template #sections>
      <PlaygroundSection
        id="validated-wizard"
        title="Linear validated wizard"
        description="Enforce step prerequisites in linear mode: Step 1 requires a project name, Step 2 blocks on error state, and Step 3 summarizes and resets."
      >
        <div class="wizard-shell">
          <Stepper
            :key="wizardKey"
            ref="wizardStepperRef"
            v-model="wizardStep"
            linear
          >
            <Step
              name="project"
              label="Project details"
              description="Required name"
              icon="i-lucide:folder-plus"
            >
              <div class="wizard-panel">
                <div class="wizard-fields">
                  <TextInput
                    v-model="projectName"
                    label="Project name"
                    placeholder="Enter a project name to unlock Next"
                    size="sm"
                  />
                  <TextInput
                    v-model="environmentRegion"
                    label="Primary region"
                    placeholder="eu-central-1"
                    size="sm"
                  />
                </div>
                <p
                  v-if="!isProjectStepValid"
                  class="wizard-hint"
                >
                  Provide a non-empty project name to advance to Step 2.
                </p>
              </div>
            </Step>

            <Step
              name="checks"
              label="Preflight checks"
              description="Error & audit toggle"
              icon="i-lucide:shield-check"
              :disabled="!isProjectStepValid"
              :error="simulateCheckError"
            >
              <div class="wizard-panel">
                <div class="wizard-toggles">
                  <Toggle
                    v-model="simulateCheckError"
                    label="Simulate policy validation error (blocks Next)"
                    size="sm"
                  />
                  <Toggle
                    v-model="enableAuditLog"
                    label="Enable immutable audit logging"
                    size="sm"
                  />
                </div>
                <Banner
                  v-if="simulateCheckError"
                  variant="error"
                  outlined
                  label="Policy check failed. Clear the error toggle before continuing to summary."
                />
              </div>
            </Step>

            <Step
              name="summary"
              label="Summary"
              description="Review & finish"
              icon="i-lucide:rocket"
              :disabled="!isProjectStepValid || simulateCheckError"
            >
              <div class="wizard-panel">
                <dl class="wizard-summary">
                  <div class="wizard-summary-row">
                    <dt>Project</dt>
                    <dd>{{ projectName || '—' }}</dd>
                  </div>
                  <div class="wizard-summary-row">
                    <dt>Region</dt>
                    <dd>{{ environmentRegion || 'eu-central-1' }}</dd>
                  </div>
                  <div class="wizard-summary-row">
                    <dt>Audit logging</dt>
                    <dd>{{ enableAuditLog ? 'Enabled' : 'Disabled' }}</dd>
                  </div>
                </dl>

                <Banner
                  v-if="wizardCompleted"
                  variant="success"
                  label="Workspace provisioned. Click Reset wizard to run the flow again."
                />
              </div>
            </Step>
          </Stepper>

          <div class="stepper-footer">
            <div class="stepper-actions">
              <Btn
                label="Back"
                size="xs"
                outlined
                no-uppercase
                :disabled="!wizardStepperRef?.hasPrev"
                @click="handleWizardPrev"
              />
              <Btn
                v-if="wizardStep !== 'summary'"
                label="Next"
                size="xs"
                no-uppercase
                :disabled="!canAdvanceWizard"
                @click="handleWizardNext"
              />
              <Btn
                v-else
                label="Confirm & provision"
                preset="DONE"
                size="xs"
                no-uppercase
                :disabled="wizardCompleted"
                @click="handleWizardFinish"
              />
              <Btn
                label="Reset wizard"
                icon="i-lucide:rotate-ccw"
                size="xs"
                outlined
                no-uppercase
                @click="resetWizard"
              />
            </div>

            <span class="model-readout">
              step: "{{ wizardStep }}" · valid: {{ isProjectStepValid && !simulateCheckError }}
            </span>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.stepper-stage {
  display: flex;
  width: 100%;
  max-width: 42rem;
  flex-direction: column;
  gap: 1rem;
}

.wizard-shell {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.step-panel,
.wizard-panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 1rem;
  font-size: 0.875rem;
  color: var(--color-muted);
}

.wizard-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
  gap: 0.75rem;
}

.wizard-toggles {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.wizard-hint {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.wizard-summary {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin: 0;
}

.wizard-summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  border-bottom: 1px dashed var(--color-line-soft);
  padding-bottom: 0.375rem;

  &:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }

  dt {
    font-size: 0.75rem;
    color: var(--color-subtle);
  }

  dd {
    margin: 0;
    font-weight: 600;
    color: var(--color-ink);
  }
}

.stepper-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.stepper-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
