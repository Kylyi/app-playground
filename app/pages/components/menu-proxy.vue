<script setup lang="ts">
import type { PopupPlacement } from '#layers/ui/app/composables/usePopupPosition'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type BreakpointKey = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'inf'
type DialogPositionKey = 'center' | 'top' | 'bottom' | 'left' | 'right'

type MenuProxyState = {
  title: string
  breakpoint: BreakpointKey
  placement: PopupPlacement
  position: DialogPositionKey
  trigger: 'click' | 'contextmenu'
  noArrow: boolean
  persistent: boolean
  dense: boolean
  noClose: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'menu-proxy')!

useHead({ title: meta.name })

const isOpen = ref(false)
const lastSelected = ref('None')

const proxyActions = [
  { id: 'share', label: 'Share link', preset: 'LAUNCH' as const },
  { id: 'edit', label: 'Rename item', preset: 'EDIT' as const },
  { id: 'archive', label: 'Archive', preset: 'ARCHIVE' as const },
]

const defaults: MenuProxyState = {
  title: 'Responsive actions',
  breakpoint: 'sm',
  placement: 'bottom-start',
  position: 'center',
  trigger: 'click',
  noArrow: false,
  persistent: false,
  dense: false,
  noClose: false,
}

const presets: PlaygroundPreset<MenuProxyState>[] = [
  {
    id: 'responsive',
    label: 'Responsive (sm)',
    props: {
      title: 'Responsive actions',
      breakpoint: 'sm',
      placement: 'bottom-start',
      position: 'center',
      trigger: 'click',
      noArrow: false,
      persistent: false,
      dense: false,
      noClose: false,
    },
  },
  {
    id: 'force-dialog',
    label: 'Dialog mode (inf)',
    props: {
      title: 'Mobile sheet preview',
      breakpoint: 'inf',
      placement: 'bottom',
      position: 'bottom',
      trigger: 'click',
      noArrow: true,
      persistent: false,
      dense: false,
      noClose: false,
    },
  },
  {
    id: 'persistent-dialog',
    label: 'Persistent dialog',
    props: {
      title: 'Confirm choice',
      breakpoint: 'inf',
      placement: 'bottom',
      position: 'center',
      trigger: 'click',
      noArrow: true,
      persistent: true,
      dense: false,
      noClose: false,
    },
  },
  {
    id: 'desktop-lg',
    label: 'Menu >= lg',
    props: {
      title: 'Large screen popover',
      breakpoint: 'lg',
      placement: 'right-start',
      position: 'center',
      trigger: 'click',
      noArrow: false,
      persistent: false,
      dense: true,
      noClose: false,
    },
  },
]

const controls: PlaygroundControl<MenuProxyState>[] = [
  { key: 'title', type: 'text' },
  {
    key: 'breakpoint',
    type: 'select',
    options: [
      { label: 'xs (360px)', value: 'xs' },
      { label: 'sm (640px)', value: 'sm' },
      { label: 'md (768px)', value: 'md' },
      { label: 'lg (1024px)', value: 'lg' },
      { label: 'xl (1280px)', value: 'xl' },
      { label: 'inf (always Dialog)', value: 'inf' },
    ],
  },
  {
    key: 'placement',
    type: 'select',
    options: [
      { label: 'bottom-start', value: 'bottom-start' },
      { label: 'bottom', value: 'bottom' },
      { label: 'bottom-end', value: 'bottom-end' },
      { label: 'top', value: 'top' },
      { label: 'left', value: 'left' },
      { label: 'right-start', value: 'right-start' },
    ],
  },
  {
    key: 'position',
    type: 'select',
    options: [
      { label: 'center', value: 'center' },
      { label: 'top', value: 'top' },
      { label: 'bottom', value: 'bottom' },
      { label: 'left', value: 'left' },
      { label: 'right', value: 'right' },
    ],
  },
  {
    key: 'trigger',
    type: 'select',
    options: [
      { label: 'click', value: 'click' },
      { label: 'contextmenu', value: 'contextmenu' },
    ],
  },
  { key: 'noArrow', type: 'boolean' },
  { key: 'persistent', type: 'boolean' },
  { key: 'dense', type: 'boolean' },
  { key: 'noClose', type: 'boolean' },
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
  tag: 'MenuProxy',
  defaults,
  presets,
  controls,
})

function handleSelect(label: string, hide: () => void) {
  lastSelected.value = label
  logEvent('select', label)
  hide()
}

// Section: Rich adaptive picker/filter panel
const pickerOpen = ref(false)
const pickerForceDialog = ref(false)
const pickerSearch = ref('')
const pickerActiveOnly = ref(false)
const pickerSelectedIds = ref<string[]>(['design', 'platform'])
const pickerAppliedSummary = ref('2 teams selected · all statuses')

const pickerTeams = [
  { id: 'design', name: 'Design Systems', active: true, members: 6 },
  { id: 'platform', name: 'Core Platform', active: true, members: 11 },
  { id: 'analytics', name: 'Data & Analytics', active: true, members: 4 },
  { id: 'legacy', name: 'Legacy Billing', active: false, members: 2 },
  { id: 'mobile', name: 'Mobile Apps', active: true, members: 8 },
]

const filteredTeams = computed(() => {
  const needle = (pickerSearch.value ?? '').trim().toLowerCase()

  return pickerTeams.filter(team => {
    if (pickerActiveOnly.value && !team.active) {
      return false
    }
    if (!needle) {
      return true
    }

    return team.name.toLowerCase().includes(needle)
  })
})

function togglePickerTeam(teamId: string) {
  if (pickerSelectedIds.value.includes(teamId)) {
    pickerSelectedIds.value = pickerSelectedIds.value.filter(id => id !== teamId)
  } else {
    pickerSelectedIds.value = [...pickerSelectedIds.value, teamId]
  }
}

function applyPicker(hide: () => void) {
  const names = pickerTeams
    .filter(team => pickerSelectedIds.value.includes(team.id))
    .map(team => team.name)
  const teamSummary = names.length > 0 ? names.join(', ') : 'None'
  const statusSummary = pickerActiveOnly.value ? 'active only' : 'all statuses'
  pickerAppliedSummary.value = `${teamSummary} · ${statusSummary}`
  logEvent('picker-apply', pickerAppliedSummary.value)
  hide()
}

function resetPicker(hide: () => void) {
  pickerSearch.value = ''
  pickerActiveOnly.value = false
  pickerSelectedIds.value = []
  pickerAppliedSummary.value = 'None · all statuses'
  logEvent('picker-reset')
  hide()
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
    @update-prop="setProp($event.key as keyof MenuProxyState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stage-stack">
      <MenuProxy
        v-model="isOpen"
        data-testid="demo-menu-proxy"
        :title="state.title || false"
        :breakpoint="state.breakpoint"
        :placement="state.placement"
        :position="state.position"
        :trigger="state.trigger"
        :no-arrow="state.noArrow"
        :persistent="state.persistent"
        :dense="state.dense"
        :no-close="state.noClose"
        @show="logEvent('show')"
        @hide="logEvent('hide')"
        @before-show="logEvent('beforeShow')"
        @before-hide="logEvent('beforeHide')"
        @update:placement="logEvent('update:placement', $event)"
      >
        <template #trigger="{ props: triggerProps }">
          <Btn
            data-testid="demo-menu-proxy-trigger"
            v-bind="triggerProps"
            :label="state.trigger === 'contextmenu' ? 'Right-click MenuProxy' : 'Open MenuProxy'"
            outlined
            no-uppercase
          />
        </template>

        <template #default="{ hide }">
          <div class="proxy-body">
            <p class="proxy-hint">
              Renders as a floating Menu above <strong>{{ state.breakpoint }}</strong> and falls back to a Dialog
              below it.
            </p>
            <div class="proxy-actions">
              <Btn
                v-for="action in proxyActions"
                :key="action.id"
                :label="action.label"
                :preset="action.preset"
                size="sm"
                no-uppercase
                align="left"
                @click="handleSelect(action.label, hide)"
              />
            </div>
          </div>
        </template>
      </MenuProxy>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        open: {{ isOpen }} · breakpoint: {{ state.breakpoint }} · selected: {{ lastSelected }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="rich-picker-content"
        title="Adaptive filter & action panel"
        description="Searchable multi-select panel inside MenuProxy that switches cleanly between floating popover and bottom Dialog."
      >
        <div class="picker-bar">
          <MenuProxy
            v-model="pickerOpen"
            title="Filter workspace teams"
            :breakpoint="pickerForceDialog ? 'inf' : 'sm'"
            placement="bottom-start"
            position="bottom"
          >
            <template #trigger="{ props: pickerTriggerProps }">
              <Btn
                v-bind="pickerTriggerProps"
                label="Filter teams"
                preset="FILTER"
                size="sm"
                outlined
                no-uppercase
              />
            </template>

            <template #default="{ hide, isCompact }">
              <div class="picker-panel">
                <div class="picker-mode-pill">
                  Rendering as: {{ isCompact ? 'Dialog (compact)' : 'Menu (popover)' }}
                </div>

                <TextInput
                  v-model="pickerSearch"
                  placeholder="Search teams…"
                  size="sm"
                />

                <Toggle
                  v-model="pickerActiveOnly"
                  label="Active teams only"
                  size="sm"
                />

                <div class="picker-list">
                  <button
                    v-for="team in filteredTeams"
                    :key="team.id"
                    type="button"
                    class="picker-item"
                    :class="{ 'is-selected': pickerSelectedIds.includes(team.id) }"
                    @click="togglePickerTeam(team.id)"
                  >
                    <span class="picker-item-name">
                      {{ team.name }}
                    </span>
                    <span class="picker-item-meta">
                      {{ team.members }} members{{ team.active ? '' : ' · paused' }}
                    </span>
                  </button>
                  <p
                    v-if="filteredTeams.length === 0"
                    class="picker-empty"
                  >
                    No matching teams.
                  </p>
                </div>

                <div class="picker-footer">
                  <Btn
                    label="Reset"
                    size="xs"
                    outlined
                    no-uppercase
                    @click="resetPicker(hide)"
                  />
                  <Btn
                    label="Apply"
                    preset="SAVE"
                    size="xs"
                    no-uppercase
                    @click="applyPicker(hide)"
                  />
                </div>
              </div>
            </template>
          </MenuProxy>

          <Toggle
            v-model="pickerForceDialog"
            label="Force Dialog mode (breakpoint='inf')"
            size="sm"
          />

          <span class="model-readout">
            Applied: {{ pickerAppliedSummary }}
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

.proxy-body {
  display: flex;
  min-width: 15rem;
  max-width: 22rem;
  flex-direction: column;
  gap: 0.75rem;
}

.proxy-hint {
  font-size: 0.8125rem;
  line-height: 1.45;
  color: var(--color-muted);
}

.proxy-actions {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.picker-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.25rem;
}

.picker-panel {
  display: flex;
  min-width: 17.5rem;
  flex-direction: column;
  gap: 0.625rem;
}

.picker-mode-pill {
  align-self: flex-start;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  color: var(--color-subtle);
}

.picker-list {
  display: flex;
  max-height: 11.5rem;
  flex-direction: column;
  gap: 0.25rem;
  overflow-y: auto;
}

.picker-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border: 1px solid transparent;
  border-radius: 0.375rem;
  background-color: transparent;
  padding: 0.4375rem 0.625rem;
  text-align: left;
  cursor: pointer;

  &:hover {
    background-color: var(--color-hover);
  }

  &.is-selected {
    border-color: var(--color-primary-ink);
    background-color: var(--color-surface-alt);
  }
}

.picker-item-name {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-ink);
}

.picker-item-meta {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.picker-empty {
  padding: 0.5rem;
  font-size: 0.8125rem;
  color: var(--color-muted);
}

.picker-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  border-top: 1px solid var(--color-line-soft);
  padding-top: 0.625rem;
}
</style>
