<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type KeyboardShortcutState = {
  shortcut: string
  char: string
  withCtrl: boolean
  withAlt: boolean
  withShift: boolean
  noPlus: boolean
  forceVisibility: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'keyboard-shortcut')!

useHead({ title: meta.name })

const uiStore = useUIStore()

onMounted(() => {
  if (!uiStore.lastPointerDownType) {
    uiStore.lastPointerDownType = 'mouse'
  }
})

const defaults: KeyboardShortcutState = {
  shortcut: 'mod+k',
  char: '',
  withCtrl: false,
  withAlt: false,
  withShift: false,
  noPlus: false,
  forceVisibility: true,
}

const presets: PlaygroundPreset<KeyboardShortcutState>[] = [
  {
    id: 'command-palette',
    label: 'Command palette',
    props: {
      shortcut: 'mod+k',
      char: '',
      withCtrl: false,
      withAlt: false,
      withShift: false,
      noPlus: false,
      forceVisibility: true,
    },
  },
  {
    id: 'save-as',
    label: 'Save as',
    props: {
      shortcut: 'mod+shift+s',
      char: '',
      withCtrl: false,
      withAlt: false,
      withShift: false,
      noPlus: false,
      forceVisibility: true,
    },
  },
  {
    id: 'manual',
    label: 'Manual modifiers',
    props: {
      shortcut: '',
      char: 'Enter',
      withCtrl: true,
      withAlt: true,
      withShift: false,
      noPlus: false,
      forceVisibility: true,
    },
  },
  {
    id: 'compact',
    label: 'Compact (no +)',
    props: {
      shortcut: 'mod+shift+p',
      char: '',
      withCtrl: false,
      withAlt: false,
      withShift: false,
      noPlus: true,
      forceVisibility: true,
    },
  },
]

const controls: PlaygroundControl<KeyboardShortcutState>[] = [
  { key: 'shortcut', type: 'text', placeholder: 'e.g. mod+k, mod+shift+s' },
  { key: 'char', type: 'text', placeholder: 'Override key label (e.g. K)' },
  { key: 'withCtrl', type: 'boolean' },
  { key: 'withAlt', type: 'boolean' },
  { key: 'withShift', type: 'boolean' },
  { key: 'noPlus', type: 'boolean' },
  { key: 'forceVisibility', type: 'boolean' },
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
  tag: 'KeyboardShortcut',
  defaults,
  presets,
  controls,
})

const commonShortcuts = [
  { label: 'Quick search', shortcut: 'mod+k' },
  { label: 'Save document', shortcut: 'mod+s' },
  { label: 'Command menu', shortcut: 'mod+shift+p' },
  { label: 'Submit form', shortcut: 'alt+enter' },
  { label: 'Close overlay', shortcut: 'escape' },
] as const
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
    @update-prop="setProp($event.key as keyof KeyboardShortcutState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div
      data-testid="demo-keyboard-shortcut"
      class="shortcut-stage"
    >
      <div class="shortcut-pill">
        <span class="shortcut-action">Trigger action</span>
        <KeyboardShortcut
          :shortcut="state.shortcut || undefined"
          :char="state.char || undefined"
          :with-ctrl="state.withCtrl"
          :with-alt="state.withAlt"
          :with-shift="state.withShift"
          :no-plus="state.noPlus"
          :force-visibility="state.forceVisibility"
        />
      </div>

      <span class="shortcut-note">
        {{ state.forceVisibility
          ? 'forceVisibility is enabled so keycaps remain visible on load.'
          : 'Hidden when keyboardShortcuts UI preference is disabled.' }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="gallery"
        title="Common shortcuts"
        description="Platform-aware formatting for standard desktop combinations."
      >
        <div class="shortcut-gallery">
          <div
            v-for="item in commonShortcuts"
            :key="item.shortcut"
            class="gallery-row"
          >
            <span class="gallery-label">{{ item.label }}</span>
            <KeyboardShortcut
              :shortcut="item.shortcut"
              force-visibility
            />
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.shortcut-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.shortcut-pill {
  display: flex;
  min-width: 16rem;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.625rem 0.875rem;
}

.shortcut-action {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-ink);
}

.shortcut-note {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.shortcut-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 0.75rem;
}

.gallery-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.5rem 0.75rem;
}

.gallery-label {
  font-size: 0.8125rem;
  color: var(--color-ink);
}
</style>
