<script setup lang="ts">
import { z } from 'zod'
import ValidatedForm from '#layers/ui/recipes/validated-form.vue'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type FormState = {
  label: string
  editControls: boolean
  submitConfirmation: boolean
  showErrors: boolean
  loading: boolean
  submitDisabled: boolean
  controlsOnTop: boolean
  noControls: boolean
  preventSubmitOnEnter: boolean
  noShortcuts: boolean
  focusFirstInput: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'form')!

useHead({ title: meta.name })

const INITIAL_FORM = {
  name: 'Jane Doe',
  seats: 5,
  newsletter: true,
}

const SAMPLE_ERRORS = [
  'Display name is required.',
  'Seat count must be positive.',
]

const defaults: FormState = {
  label: 'Save profile',
  editControls: false,
  submitConfirmation: false,
  showErrors: false,
  loading: false,
  submitDisabled: false,
  controlsOnTop: false,
  noControls: false,
  preventSubmitOnEnter: true,
  noShortcuts: false,
  focusFirstInput: false,
}

const presets: PlaygroundPreset<FormState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      label: 'Save profile',
      editControls: false,
      submitConfirmation: false,
      showErrors: false,
      loading: false,
      submitDisabled: false,
      noControls: false,
    },
  },
  {
    id: 'edit-controls',
    label: 'Edit / Cancel mode',
    props: {
      label: 'Save profile',
      editControls: true,
      submitConfirmation: false,
      showErrors: false,
    },
  },
  {
    id: 'confirmation',
    label: 'Submit confirmation',
    props: {
      label: 'Publish changes',
      submitConfirmation: true,
      editControls: false,
      showErrors: false,
    },
  },
  {
    id: 'errors',
    label: 'With errors',
    props: {
      label: 'Retry submit',
      showErrors: true,
      editControls: false,
    },
  },
  {
    id: 'loading',
    label: 'Loading / Disabled',
    props: {
      label: 'Saving...',
      loading: true,
      submitDisabled: true,
    },
  },
]

const controls: PlaygroundControl<FormState>[] = [
  { key: 'label', type: 'text' },
  { key: 'editControls', type: 'boolean' },
  { key: 'submitConfirmation', type: 'boolean' },
  { key: 'showErrors', type: 'boolean', label: 'Show form errors' },
  { key: 'loading', type: 'boolean' },
  { key: 'submitDisabled', type: 'boolean' },
  { key: 'controlsOnTop', type: 'boolean' },
  { key: 'noControls', type: 'boolean' },
  { key: 'preventSubmitOnEnter', type: 'boolean' },
  { key: 'noShortcuts', type: 'boolean' },
  { key: 'focusFirstInput', type: 'boolean' },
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
  tag: 'Form',
  defaults,
  presets,
  controls,
})

const formModel = ref({ ...INITIAL_FORM })
const isEditing = ref(!state.editControls)
const formErrors = ref<string[]>(state.showErrors ? [...SAMPLE_ERRORS] : [])
const submitCount = ref(0)

watch(() => state.editControls, hasEdit => {
  isEditing.value = !hasEdit
})

watch(() => state.showErrors, show => {
  formErrors.value = show ? [...SAMPLE_ERRORS] : []
})

function handleReset() {
  formModel.value = { ...INITIAL_FORM }
  logEvent('reset')
}

function handleSubmit() {
  submitCount.value += 1

  if (state.editControls) {
    isEditing.value = false
  }

  logEvent('submit', { ...formModel.value })
}

function handleCancel() {
  logEvent('cancel')
}

function handleUpdateErrors(nextErrors: string[]) {
  formErrors.value = nextErrors
  logEvent('update:errors', nextErrors)
}

const sectionLinks = [
  { id: 'validated-form', title: 'Mixed field validation' },
  { id: 'zod-validation', title: 'Zod schema validation' },
  { id: 'edit-mode-confirmation', title: 'Edit mode & confirmation' },
]

// Section 1: Zod schema validation
const signupSchema = z.object({
  displayName: z.string().trim().min(2, 'Display name must be at least 2 characters.'),
  email: z.email('Enter a valid work email address.'),
  seats: z.number({ error: 'Enter a valid seat count.' }).int('Seats must be a whole number.').min(1, 'At least 1 seat is required.').max(50, 'Maximum 50 seats per self-serve plan.'),
  acceptedTerms: z.literal(true, { error: 'You must accept the workspace terms before submitting.' }),
})

type SignupForm = {
  displayName: string
  email: string
  seats: number | undefined
  acceptedTerms: boolean
}

const INITIAL_SIGNUP: SignupForm = {
  displayName: 'Ada Lovelace',
  email: 'ada@gentl.io',
  seats: 8,
  acceptedTerms: true,
}

const signupModel = ref<SignupForm>({ ...INITIAL_SIGNUP })
const signupFieldErrors = ref<Partial<Record<keyof SignupForm, string[]>>>({})
const signupFormErrors = ref<string[]>([])
const signupSummary = ref<string | null>(null)

function handleSignupSubmit() {
  const result = signupSchema.safeParse(signupModel.value)

  if (!result.success) {
    const nextFieldErrors: Partial<Record<keyof SignupForm, string[]>> = {}
    const nextFormErrors: string[] = []

    for (const issue of result.error.issues) {
      const key = issue.path[0] as keyof SignupForm | undefined

      if (key === 'displayName' || key === 'email' || key === 'seats') {
        nextFieldErrors[key] = [...(nextFieldErrors[key] ?? []), issue.message]
      } else {
        nextFormErrors.push(issue.message)
      }
    }

    if (nextFormErrors.length === 0) {
      nextFormErrors.push('Please fix the highlighted fields and try again.')
    }

    signupFieldErrors.value = nextFieldErrors
    signupFormErrors.value = nextFormErrors
    signupSummary.value = null

    return
  }

  signupFieldErrors.value = {}
  signupFormErrors.value = []
  signupSummary.value = `Provisioned ${result.data.seats} seats for ${result.data.displayName} (${result.data.email}).`
}

function handleSignupReset() {
  signupModel.value = { ...INITIAL_SIGNUP }
  signupFieldErrors.value = {}
  signupFormErrors.value = []
  signupSummary.value = null
}

function fillInvalidSignup() {
  signupModel.value = {
    displayName: 'A',
    email: 'not-an-email',
    seats: 0,
    acceptedTerms: false,
  }
  handleSignupSubmit()
}

// Section 2: Edit mode with InputBlock & submit confirmation
type WorkspaceProfile = {
  company: string
  billingEmail: string
  seats: number
}

const INITIAL_PROFILE: WorkspaceProfile = {
  company: 'Gentl Labs',
  billingEmail: 'billing@gentl.io',
  seats: 24,
}

const savedProfile = ref<WorkspaceProfile>({ ...INITIAL_PROFILE })
const draftProfile = ref<WorkspaceProfile>({ ...INITIAL_PROFILE })
const profileEditing = ref(false)
const profileSaveCount = ref(0)

function handleProfileSubmit() {
  savedProfile.value = { ...draftProfile.value }
  profileEditing.value = false
  profileSaveCount.value += 1
}

function handleProfileReset() {
  draftProfile.value = { ...savedProfile.value }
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
    :sections="sectionLinks"
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof FormState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="form-stage">
      <Form
        v-model:is-editing="isEditing"
        data-testid="demo-form"
        :label="state.label || undefined"
        :edit-controls="state.editControls"
        :submit-confirmation="state.submitConfirmation"
        :loading="state.loading"
        :submit-disabled="state.submitDisabled"
        :no-controls="state.noControls"
        :controls-on-top="state.controlsOnTop"
        :prevent-submit-on-enter="state.preventSubmitOnEnter"
        :focus-first-input="state.focusFirstInput"
        :no-shortcuts="state.noShortcuts"
        :errors="formErrors"
        :reset="handleReset"
        @submit="handleSubmit"
        @cancel="handleCancel"
        @update:errors="handleUpdateErrors"
      >
        <div class="form-fields">
          <TextInput
            v-model="formModel.name"
            data-testid="form-name-input"
            label="Full name"
            placeholder="Jane Doe"
            :disabled="!isEditing"
          />

          <NumberInput
            v-model="formModel.seats"
            data-testid="form-seats-input"
            label="Team seats"
            :min="1"
            :max="100"
            :step="1"
            :disabled="!isEditing"
          />

          <Checkbox
            v-model="formModel.newsletter"
            data-testid="form-newsletter-checkbox"
            label="Subscribe to release updates"
            :disabled="!isEditing"
          />
        </div>
      </Form>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        editing: {{ isEditing }} | submits: {{ submitCount }} | model: {{ JSON.stringify(formModel) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="validated-form"
        title="Mixed field validation"
        description="Submit an empty profile to see the first invalid field take focus. Files stay on this device."
      >
        <ValidatedForm />
      </PlaygroundSection>

      <PlaygroundSection
        id="zod-validation"
        title="Zod schema validation"
        description="Validate fields with Zod safeParse, surface field and form errors, and reset cleanly."
      >
        <div class="section-form-wrap">
          <div class="section-toolbar">
            <Btn
              label="Trigger invalid submit"
              size="xs"
              outlined
              no-uppercase
              @click="fillInvalidSignup"
            />
            <Btn
              label="Reset form"
              size="xs"
              outlined
              no-uppercase
              @click="handleSignupReset"
            />
          </div>

          <Form
            label="Provision workspace"
            :errors="signupFormErrors"
            :focus-first-input="false"
            :reset="handleSignupReset"
            @submit="handleSignupSubmit"
            @update:errors="signupFormErrors = $event"
          >
            <div class="form-fields">
              <TextInput
                v-model="signupModel.displayName"
                label="Display name"
                placeholder="Ada Lovelace"
                required
                :autofocus="false"
                :errors="signupFieldErrors.displayName"
              />

              <TextInput
                v-model="signupModel.email"
                label="Work email"
                type="email"
                placeholder="ada@gentl.io"
                required
                :autofocus="false"
                :errors="signupFieldErrors.email"
              />

              <NumberInput
                v-model="signupModel.seats"
                label="Licensed seats (1–50)"
                :min="0"
                :max="100"
                :step="1"
                required
                :autofocus="false"
                :errors="signupFieldErrors.seats"
              />

              <Checkbox
                v-model="signupModel.acceptedTerms"
                label="I accept the workspace provisioning terms"
              />
            </div>
          </Form>

          <Banner
            v-if="signupSummary"
            variant="success"
            :label="signupSummary"
          />
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="edit-mode-confirmation"
        title="Edit mode & submit confirmation"
        description="Pair v-model:is-editing and editControls with InputBlock fields and submitConfirmation."
      >
        <div class="section-form-wrap">
          <Form
            v-model:is-editing="profileEditing"
            label="Save workspace"
            edit-controls
            submit-confirmation
            submit-confirmation-text="Apply workspace profile changes?"
            :focus-first-input="false"
            :reset="handleProfileReset"
            @submit="handleProfileSubmit"
          >
            <div class="profile-grid">
              <InputBlock
                :editable="profileEditing"
                label="Company"
                icon="i-lucide:building-2"
                :value="draftProfile.company"
              >
                <TextInput
                  v-model="draftProfile.company"
                  label="Company"
                  :autofocus="false"
                />
              </InputBlock>

              <InputBlock
                :editable="profileEditing"
                label="Billing email"
                icon="i-lucide:mail"
                :value="draftProfile.billingEmail"
              >
                <TextInput
                  v-model="draftProfile.billingEmail"
                  label="Billing email"
                  type="email"
                  :autofocus="false"
                />
              </InputBlock>

              <InputBlock
                :editable="profileEditing"
                label="Seats"
                icon="i-lucide:users"
                :value="`${draftProfile.seats} seats`"
              >
                <NumberInput
                  v-model="draftProfile.seats"
                  label="Seats"
                  :min="1"
                  :max="500"
                  :step="1"
                  :autofocus="false"
                />
              </InputBlock>
            </div>
          </Form>

          <span class="model-readout">
            editing: {{ profileEditing }} | saved count: {{ profileSaveCount }} | committed: {{ JSON.stringify(savedProfile) }}
          </span>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.form-stage {
  display: flex;
  width: 100%;
  max-width: 32rem;
  flex-direction: column;
  gap: 0.75rem;
}

.section-form-wrap {
  display: flex;
  width: 100%;
  max-width: 34rem;
  flex-direction: column;
  gap: 0.875rem;
}

.section-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.form-fields {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.profile-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 0.75rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
  word-break: break-word;
}
</style>
