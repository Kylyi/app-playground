<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type InputBlockState = {
  label: string
  editable: boolean
  icon?: string
  noBold: boolean
  emptyValueString: string
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'input-block')!

useHead({ title: meta.name })

const INITIAL_BLOCK_VALUE = 'Acme Corporation'
const blockValue = ref(INITIAL_BLOCK_VALUE)

const defaults: InputBlockState = {
  label: 'Company name',
  editable: false,
  icon: 'i-lucide:building-2',
  noBold: false,
  emptyValueString: '—',
}

const presets: PlaygroundPreset<InputBlockState>[] = [
  {
    id: 'readonly',
    label: 'Read-only (MiniCard)',
    props: {
      label: 'Company name',
      editable: false,
      icon: 'i-lucide:building-2',
      noBold: false,
    },
  },
  {
    id: 'editable',
    label: 'Editable slot',
    props: {
      label: 'Company name',
      editable: true,
      icon: 'i-lucide:building-2',
      noBold: false,
    },
  },
  {
    id: 'no-icon',
    label: 'Without icon',
    props: {
      label: 'Account title',
      editable: false,
      icon: undefined,
      noBold: true,
    },
  },
]

const controls: PlaygroundControl<InputBlockState>[] = [
  { key: 'label', type: 'text' },
  { key: 'editable', type: 'boolean' },
  {
    key: 'icon',
    type: 'select',
    options: [
      { label: 'None', value: undefined },
      { label: 'Building', value: 'i-lucide:building-2' },
      { label: 'User', value: 'i-lucide:user' },
      { label: 'Mail', value: 'i-lucide:mail' },
    ],
  },
  { key: 'noBold', type: 'boolean' },
  { key: 'emptyValueString', type: 'text' },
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
  tag: 'InputBlock',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: string | number | null | undefined) {
  blockValue.value = String(val ?? '')
  logEvent('update:value', blockValue.value)
}

function toggleEditable() {
  setProp('editable', !state.editable)
  logEvent('toggle-editable', state.editable)
}

// Section: Multi-field Profile card (MiniCard read view vs inline edit)
type ProfileData = {
  fullName: string
  email: string
  teamSize: number
  bio: string
}

const INITIAL_PROFILE: ProfileData = {
  fullName: 'Clara Novak',
  email: 'clara.novak@gentl.io',
  teamSize: 14,
  bio: 'Design systems lead overseeing Vapor component migration.',
}

const savedProfile = ref<ProfileData>({ ...INITIAL_PROFILE })
const draftProfile = ref<ProfileData>({ ...INITIAL_PROFILE })
const isEditingProfile = ref(false)
const profileRevision = ref(1)

const isProfileDirty = computed(() =>
  draftProfile.value.fullName !== savedProfile.value.fullName
  || draftProfile.value.email !== savedProfile.value.email
  || draftProfile.value.teamSize !== savedProfile.value.teamSize
  || draftProfile.value.bio !== savedProfile.value.bio,
)

function startEditProfile() {
  draftProfile.value = { ...savedProfile.value }
  isEditingProfile.value = true
}

function cancelEditProfile() {
  draftProfile.value = { ...savedProfile.value }
  isEditingProfile.value = false
}

function saveEditProfile() {
  savedProfile.value = { ...draftProfile.value }
  profileRevision.value += 1
  isEditingProfile.value = false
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
    @update-prop="setProp($event.key as keyof InputBlockState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <div
        class="input-block-host"
        data-testid="demo-input-block"
      >
        <InputBlock
          :editable="state.editable"
          :label="state.label"
          :value="blockValue"
          :original-value="INITIAL_BLOCK_VALUE"
          :icon="state.icon"
          :no-bold="state.noBold"
          :empty-value-string="state.emptyValueString"
        >
          <TextInput
            :model-value="blockValue"
            :label="state.label"
            placeholder="Enter company name..."
            clearable
            @update:model-value="handleUpdate"
          />
        </InputBlock>
      </div>

      <div class="stage-footer">
        <span
          class="model-readout"
          data-testid="model-value"
        >
          editable: {{ state.editable }} | value: {{ JSON.stringify(blockValue) }}
        </span>

        <Btn
          :label="state.editable ? 'Switch to read-only' : 'Switch to editable'"
          size="xs"
          outlined
          no-uppercase
          @click="toggleEditable"
        />
      </div>
    </div>

    <template #sections>
      <PlaygroundSection
        id="profile-card"
        title="Multi-field Profile card (Read vs Inline Edit)"
        description="Toggle a full profile card between compact MiniCard summaries and inline editable fields with Save and Cancel."
      >
        <div class="profile-card">
          <div class="profile-card-head">
            <div class="profile-card-title-group">
              <span class="profile-card-title">Workspace Owner</span>
              <span class="model-readout">
                rev {{ profileRevision }} · {{ isEditingProfile ? 'editing' : 'read-only' }}
              </span>
            </div>

            <div class="profile-card-actions">
              <Btn
                v-if="!isEditingProfile"
                label="Edit profile"
                icon="i-lucide:pencil"
                size="xs"
                outlined
                no-uppercase
                @click="startEditProfile"
              />
              <template v-else>
                <Btn
                  label="Cancel"
                  size="xs"
                  outlined
                  no-uppercase
                  @click="cancelEditProfile"
                />
                <Btn
                  label="Save changes"
                  icon="i-lucide:check"
                  size="xs"
                  no-uppercase
                  :disabled="!isProfileDirty"
                  @click="saveEditProfile"
                />
              </template>
            </div>
          </div>

          <div class="profile-fields-grid">
            <InputBlock
              :editable="isEditingProfile"
              label="Full name"
              icon="i-lucide:user"
              :value="draftProfile.fullName"
            >
              <TextInput
                v-model="draftProfile.fullName"
                label="Full name"
                :original-value="savedProfile.fullName"
                :autofocus="false"
                clearable
              />
            </InputBlock>

            <InputBlock
              :editable="isEditingProfile"
              label="Email address"
              icon="i-lucide:mail"
              :value="draftProfile.email"
            >
              <TextInput
                v-model="draftProfile.email"
                label="Email address"
                type="email"
                :original-value="savedProfile.email"
                :autofocus="false"
                clearable
              />
            </InputBlock>

            <InputBlock
              :editable="isEditingProfile"
              label="Team size"
              icon="i-lucide:users"
              :value="`${draftProfile.teamSize} members`"
            >
              <NumberInput
                v-model="draftProfile.teamSize"
                label="Team size"
                :min="1"
                :max="250"
                :step="1"
                :original-value="savedProfile.teamSize"
                :autofocus="false"
              />
            </InputBlock>

            <div class="profile-field-wide">
              <InputBlock
                :editable="isEditingProfile"
                label="Role summary"
                icon="i-lucide:file-text"
                :value="draftProfile.bio"
              >
                <TextArea
                  v-model="draftProfile.bio"
                  label="Role summary"
                  :original-value="savedProfile.bio"
                  :autofocus="false"
                  autogrow
                />
              </InputBlock>
            </div>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.input-stage {
  display: flex;
  width: 100%;
  max-width: 26rem;
  flex-direction: column;
  gap: 0.75rem;
}

.input-block-host {
  padding: 0.75rem 1rem;
  border: 1px solid var(--color-line-soft);
  border-radius: var(--radius-custom, 0.5rem);
  background: var(--color-surface);
}

.profile-card {
  display: flex;
  width: 100%;
  max-width: 42rem;
  flex-direction: column;
  gap: 1rem;
  border-radius: 0.625rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 1rem 1.125rem;
}

.profile-card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border-bottom: 1px solid var(--color-line-soft);
  padding-bottom: 0.75rem;
}

.profile-card-title-group {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.profile-card-title {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-ink);
}

.profile-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.profile-fields-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: 0.875rem;
}

.profile-field-wide {
  grid-column: 1 / -1;
}

.stage-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
