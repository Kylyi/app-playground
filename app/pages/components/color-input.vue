<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ColorInputState = {
  label: string
  placeholder: string
  hint: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  rgba: boolean
  tw: boolean
  transformTw: boolean
  autoClose: boolean
  clearable: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'color-input')!

useHead({ title: meta.name })

const defaults: ColorInputState = {
  label: 'Brand color',
  placeholder: '#3b82f6',
  hint: '',
  size: 'md',
  layout: 'regular',
  rgba: false,
  tw: false,
  transformTw: false,
  autoClose: false,
  clearable: true,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<ColorInputState>[] = [
  {
    id: 'hex',
    label: 'HEX (default)',
    props: {
      label: 'Brand color',
      placeholder: '#3b82f6',
      rgba: false,
      tw: false,
      transformTw: false,
      autoClose: false,
      clearable: true,
    },
  },
  {
    id: 'rgba',
    label: 'RGBA + Opacity',
    props: {
      label: 'Overlay tint',
      placeholder: 'rgba(59, 130, 246, 0.8)',
      rgba: true,
      tw: false,
      autoClose: false,
      clearable: true,
    },
  },
  {
    id: 'tailwind',
    label: 'Tailwind token',
    props: {
      label: 'Semantic token',
      placeholder: 'blue-500',
      rgba: false,
      tw: true,
      autoClose: true,
      clearable: true,
    },
  },
  {
    id: 'transform-tw',
    label: 'Transform TW on blur',
    props: {
      label: 'Convert token to HEX',
      placeholder: 'Type emerald-500 and blur',
      hint: 'Converts Tailwind tokens like blue-600 into HEX on blur.',
      rgba: false,
      tw: false,
      transformTw: true,
      clearable: true,
    },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: {
      label: 'Locked color',
      disabled: true,
      clearable: false,
    },
  },
]

const controls: PlaygroundControl<ColorInputState>[] = [
  { key: 'label', type: 'text' },
  { key: 'placeholder', type: 'text' },
  { key: 'hint', type: 'text' },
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
  {
    key: 'layout',
    type: 'select',
    options: [
      { label: 'regular', value: 'regular' },
      { label: 'inline', value: 'inline' },
      { label: 'label-inside', value: 'label-inside' },
    ],
  },
  { key: 'rgba', type: 'boolean' },
  { key: 'tw', type: 'boolean' },
  { key: 'transformTw', type: 'boolean' },
  { key: 'autoClose', type: 'boolean' },
  { key: 'clearable', type: 'boolean' },
  { key: 'readonly', type: 'boolean' },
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
  tag: 'ColorInput',
  defaults,
  presets,
  controls,
})

function getInitialColor(rgba: boolean, tw: boolean): string {
  if (rgba) {
    return 'rgba(59, 130, 246, 0.8)'
  }

  if (tw) {
    return 'blue-500'
  }

  return '#3b82f6'
}

const colorValue = ref<string | undefined>(getInitialColor(state.rgba, state.tw))

watch([() => state.rgba, () => state.tw], ([rgba, tw]) => {
  colorValue.value = getInitialColor(rgba, tw)
})

function handleUpdate(val: string | null | undefined) {
  colorValue.value = val ?? undefined
  logEvent('update:modelValue', colorValue.value)
}

// Section: disallowedColors enforcement + live card preview
const DISALLOWED_TOKENS = ['transparent', 'white', 'black', 'red-500', 'rose-500']
const DEFAULT_ACCENT = '#2563eb'
const DEFAULT_SURFACE = 'rgba(37, 99, 235, 0.14)'

const cardAccent = ref<string | undefined>(DEFAULT_ACCENT)
const cardSurface = ref<string | undefined>(DEFAULT_SURFACE)

function resetPreviewColors() {
  cardAccent.value = DEFAULT_ACCENT
  cardSurface.value = DEFAULT_SURFACE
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
    @update-prop="setProp($event.key as keyof ColorInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <ColorInput
        data-testid="demo-color-input"
        :model-value="colorValue"
        :label="state.label"
        :placeholder="state.placeholder"
        :hint="state.hint || undefined"
        :size="state.size"
        :layout="state.layout"
        :rgba="state.rgba"
        :tw="state.tw"
        :transform-tw="state.transformTw"
        :auto-close="state.autoClose"
        :clearable="state.clearable"
        :disabled="state.disabled"
        :readonly="state.readonly"
        @update:model-value="handleUpdate"
        @clear="logEvent('clear')"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(colorValue) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="disallowed-and-preview"
        title="Restricted palette (disallowedColors) & live card preview"
        description="Hide reserved swatches via disallowedColors and drive a live card preview from coordinated HEX and RGBA pickers."
      >
        <div class="theme-builder">
          <div class="theme-inputs">
            <ColorInput
              v-model="cardAccent"
              label="Accent HEX (restricted palette)"
              hint="Blocks: transparent, white, black, red-500, rose-500"
              :disallowed-colors="DISALLOWED_TOKENS"
              :autofocus="false"
              clearable
            />

            <ColorInput
              v-model="cardSurface"
              label="Surface tint (RGBA + opacity)"
              hint="Adjust the opacity slider inside the picker popup."
              rgba
              :autofocus="false"
              clearable
            />
          </div>

          <div
            class="live-card"
            :style="{
              borderColor: cardAccent || 'var(--color-line-soft)',
              backgroundColor: cardSurface || 'var(--color-surface-alt)',
            }"
          >
            <div class="live-card-head">
              <span
                class="live-card-badge"
                :style="{ backgroundColor: cardAccent || 'var(--color-primary)' }"
              >
                Live theme
              </span>
              <Btn
                label="Reset colors"
                size="xs"
                outlined
                no-uppercase
                @click="resetPreviewColors"
              />
            </div>

            <div class="live-card-title">
              Workspace Announcement Banner
            </div>
            <p class="live-card-copy">
              Accent border and badge track the HEX picker; translucent surface fill tracks the RGBA picker.
            </p>
            <span class="model-readout">
              accent: {{ cardAccent ?? 'unset' }} | surface: {{ cardSurface ?? 'unset' }}
            </span>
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
  max-width: 24rem;
  flex-direction: column;
  gap: 0.75rem;
}

.theme-builder {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 1rem;
}

.theme-inputs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: 0.875rem;
}

.live-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border-radius: 0.625rem;
  border: 2px solid var(--color-line-soft);
  padding: 1rem 1.125rem;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.live-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.live-card-badge {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 0.1875rem 0.625rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: #ffffff;
}

.live-card-title {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-ink);
}

.live-card-copy {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--color-muted);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
