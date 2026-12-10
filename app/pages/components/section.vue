<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type SectionState = {
  title: string
  subtitle: string
  titleElement: 'heading' | 'h2' | 'h3' | 'div'
  dense: boolean
  loading: boolean
  fieldset: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'section')!

useHead({ title: meta.name })

const emailAlerts = ref(true)
const weeklyDigest = ref(false)

const defaults: SectionState = {
  title: 'Billing preferences',
  subtitle: 'Configure invoice recipients and default payment terms.',
  titleElement: 'heading',
  dense: false,
  loading: false,
  fieldset: false,
}

const presets: PlaygroundPreset<SectionState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      title: 'Billing preferences',
      subtitle: 'Configure invoice recipients and default payment terms.',
      titleElement: 'heading',
      dense: false,
      loading: false,
      fieldset: false,
    },
  },
  {
    id: 'fieldset',
    label: 'Fieldset',
    props: {
      title: 'Notification channels',
      subtitle: 'Grouped inside a semantic <fieldset> and <legend>.',
      titleElement: 'h3',
      dense: false,
      loading: false,
      fieldset: true,
    },
  },
  {
    id: 'dense',
    label: 'Dense',
    props: {
      title: 'Compact summary',
      subtitle: 'Zero outer padding via dense mode.',
      titleElement: 'heading',
      dense: true,
      loading: false,
      fieldset: false,
    },
  },
  {
    id: 'loading',
    label: 'Loading',
    props: {
      title: 'Syncing workspace',
      subtitle: 'Skeleton overlay covers section while aria-busy is true.',
      titleElement: 'heading',
      dense: false,
      loading: true,
      fieldset: false,
    },
  },
]

const controls: PlaygroundControl<SectionState>[] = [
  { key: 'title', type: 'text' },
  { key: 'subtitle', type: 'text' },
  {
    key: 'titleElement',
    type: 'select',
    options: [
      { label: 'Default (<Heading>)', value: 'heading' },
      { label: 'h2', value: 'h2' },
      { label: 'h3', value: 'h3' },
      { label: 'div', value: 'div' },
    ],
  },
  { key: 'dense', type: 'boolean' },
  { key: 'loading', type: 'boolean' },
  { key: 'fieldset', type: 'boolean' },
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
  tag: 'Section',
  defaults,
  presets,
  controls,
})

// Settings composition section
const workspaceName = ref('Gentl Europe HQ')
const billingEmail = ref('finance@gentl.example')
const enforceSso = ref(true)
const autoArchive = ref(false)
const isSavingSettings = ref(false)
const saveRevision = ref(0)
let saveTimer: ReturnType<typeof setTimeout> | undefined

function simulateSaveSettings() {
  if (isSavingSettings.value) {
    return
  }

  isSavingSettings.value = true
  saveTimer = setTimeout(() => {
    isSavingSettings.value = false
    saveRevision.value += 1
  }, 700)
}

function resetSettingsForm() {
  clearTimeout(saveTimer)
  isSavingSettings.value = false
  workspaceName.value = 'Gentl Europe HQ'
  billingEmail.value = 'finance@gentl.example'
  enforceSso.value = true
  autoArchive.value = false
}

onBeforeUnmount(() => {
  clearTimeout(saveTimer)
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
    @update-prop="setProp($event.key as keyof SectionState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="section-stage">
      <Section
        data-testid="demo-section"
        :title="state.title"
        :subtitle="state.subtitle"
        :title-element="state.titleElement === 'heading' ? undefined : state.titleElement"
        :dense="state.dense"
        :loading="state.loading"
        :fieldset="state.fieldset"
        :ui="{ base: 'rounded-lg border border-line bg-surface p-4' }"
      >
        <div class="section-body">
          <Toggle
            v-model="emailAlerts"
            label="Send email receipts automatically"
            size="sm"
          />
          <Toggle
            v-model="weeklyDigest"
            label="Include weekly usage summary"
            size="sm"
          />
        </div>
      </Section>
    </div>

    <template #sections>
      <PlaygroundSection
        id="settings-composition"
        title="Multi-section settings panel"
        description="Combines a semantic fieldset Section, a custom #title slot with header actions, and a simulated async save loading overlay."
      >
        <div class="settings-panel">
          <Section
            title="Workspace identity"
            subtitle="Changes apply to invoices, emails, and SSO metadata."
            :loading="isSavingSettings"
            :ui="{ base: 'relative rounded-lg border border-line bg-surface-alt p-4' }"
          >
            <template #title="{ titleClass }">
              <div class="section-header-row">
                <h3 :class="titleClass">
                  Workspace identity
                </h3>
                <div class="section-header-actions">
                  <Btn
                    label="Reset"
                    size="xs"
                    outlined
                    no-uppercase
                    :disabled="isSavingSettings"
                    @click="resetSettingsForm"
                  />
                  <Btn
                    label="Save changes"
                    preset="SAVE"
                    size="xs"
                    no-uppercase
                    :loading="isSavingSettings"
                    @click="simulateSaveSettings"
                  />
                </div>
              </div>
            </template>

            <div class="settings-fields">
              <TextInput
                v-model="workspaceName"
                label="Workspace name"
                size="sm"
              />
              <TextInput
                v-model="billingEmail"
                label="Billing contact"
                size="sm"
              />
            </div>
          </Section>

          <Section
            fieldset
            title="Security & retention policy"
            subtitle="Grouped inside a semantic <fieldset> with <legend>."
            title-element="h3"
            :loading="isSavingSettings"
            :ui="{ base: 'relative rounded-lg border border-line bg-surface-alt p-4' }"
          >
            <div class="section-body">
              <Toggle
                v-model="enforceSso"
                label="Require SAML SSO for all workspace members"
                size="sm"
              />
              <Toggle
                v-model="autoArchive"
                label="Auto-archive inactive projects after 90 days"
                size="sm"
              />
            </div>
          </Section>

          <span class="model-readout">
            status: {{ isSavingSettings ? 'saving...' : saveRevision > 0 ? `saved (rev ${saveRevision})` : 'idle' }}
          </span>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.section-stage {
  width: 100%;
  max-width: 30rem;
}

.settings-panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.section-header-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.section-header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.settings-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 0.75rem;
  padding-top: 0.5rem;
}

.section-body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
