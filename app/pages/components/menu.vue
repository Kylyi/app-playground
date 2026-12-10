<script setup lang="ts">
import type { PopupPlacement } from '#layers/ui/app/composables/usePopupPosition'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type MenuState = {
  title: string
  placement: PopupPlacement
  trigger: 'click' | 'contextmenu'
  noArrow: boolean
  noOverlay: boolean
  persistent: boolean
  noClose: boolean
  matchWidth: boolean
  dense: boolean
  fit: boolean
  cover: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'menu')!

useHead({ title: meta.name })

const isOpen = ref(false)
const lastSelected = ref('None')
const virtualOpen = ref(false)
const virtualDims = ref<{
  x: number | null
  y: number | null
  w: number | null
  h: number | null
}>({
  x: null,
  y: null,
  w: 280,
  h: 180,
})

const sectionLinks = [
  { id: 'virtual-window', title: 'Virtual window' },
  { id: 'context-and-nested', title: 'Context & nested submenu' },
  { id: 'filter-popover', title: 'Filter popover' },
]

// Section 2: Context menu & nested submenu
const contextAction = ref('Right-click inside the canvas')
const nestedMenuOpen = ref(false)
const nestedAction = ref('No folder selected')

const contextMenuActions = [
  { id: 'rename', label: 'Rename file', preset: 'EDIT' as const },
  { id: 'duplicate', label: 'Duplicate copy', preset: 'ADD' as const },
  { id: 'export', label: 'Export snapshot', preset: 'LAUNCH' as const },
  { id: 'delete', label: 'Move to trash', preset: 'TRASH' as const },
]

const nestedFolders = ['Inbox', 'Q4 Roadmap', 'Design Reviews', 'Archive']

// Section 3: Interactive filter popover
const filterMenuOpen = ref(false)
const filterDraft = reactive({
  query: '',
  status: 'all',
  assignedToMe: false,
  urgentOnly: false,
})
const appliedFilter = reactive({
  query: '',
  status: 'all',
  assignedToMe: false,
  urgentOnly: false,
})

const filterStatusOptions = [
  { id: 'all', label: 'All statuses' },
  { id: 'open', label: 'Open' },
  { id: 'review', label: 'In review' },
  { id: 'closed', label: 'Closed' },
]

const activeFilterSummary = computed(() => {
  const parts: string[] = []

  const trimmedQuery = (appliedFilter.query ?? '').trim()
  if (trimmedQuery) {
    parts.push(`query: "${trimmedQuery}"`)
  }
  if (appliedFilter.status !== 'all') {
    parts.push(`status: ${appliedFilter.status}`)
  }
  if (appliedFilter.assignedToMe) {
    parts.push('assigned to me')
  }
  if (appliedFilter.urgentOnly) {
    parts.push('urgent only')
  }

  return parts.length > 0 ? parts.join(' · ') : 'No active filters'
})

const menuActions = [
  { id: 'edit', label: 'Edit item', preset: 'EDIT' as const },
  { id: 'duplicate', label: 'Duplicate', preset: 'ADD' as const },
  { id: 'archive', label: 'Archive', preset: 'ARCHIVE' as const },
]

const defaults: MenuState = {
  title: 'Actions',
  placement: 'bottom-start',
  trigger: 'click',
  noArrow: false,
  noOverlay: true,
  persistent: false,
  noClose: false,
  matchWidth: false,
  dense: false,
  fit: true,
  cover: false,
}

const presets: PlaygroundPreset<MenuState>[] = [
  {
    id: 'default',
    label: 'Default popover',
    props: {
      title: 'Actions',
      placement: 'bottom-start',
      trigger: 'click',
      noArrow: false,
      noOverlay: true,
      persistent: false,
      noClose: false,
      matchWidth: false,
      dense: false,
      fit: true,
      cover: false,
    },
  },
  {
    id: 'context',
    label: 'Context menu',
    props: {
      title: 'Context actions',
      placement: 'bottom-start',
      trigger: 'contextmenu',
      noArrow: true,
      noOverlay: true,
      persistent: false,
      noClose: false,
      matchWidth: false,
      dense: false,
      fit: true,
      cover: false,
    },
  },
  {
    id: 'persistent',
    label: 'Persistent + backdrop',
    props: {
      title: 'Unsaved filter',
      placement: 'bottom',
      trigger: 'click',
      noArrow: false,
      noOverlay: false,
      persistent: true,
      noClose: false,
      matchWidth: false,
      dense: false,
      fit: true,
      cover: false,
    },
  },
  {
    id: 'cover',
    label: 'Cover · Match width',
    props: {
      title: 'Matched menu',
      placement: 'bottom',
      trigger: 'click',
      noArrow: true,
      noOverlay: true,
      persistent: false,
      noClose: false,
      matchWidth: true,
      dense: true,
      fit: true,
      cover: true,
    },
  },
]

const controls: PlaygroundControl<MenuState>[] = [
  { key: 'title', type: 'text', placeholder: 'Header title (empty hides header)' },
  {
    key: 'placement',
    type: 'select',
    options: [
      { label: 'bottom-start', value: 'bottom-start' },
      { label: 'bottom', value: 'bottom' },
      { label: 'bottom-end', value: 'bottom-end' },
      { label: 'top-start', value: 'top-start' },
      { label: 'top', value: 'top' },
      { label: 'top-end', value: 'top-end' },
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
  { key: 'noOverlay', type: 'boolean' },
  { key: 'persistent', type: 'boolean' },
  { key: 'noClose', type: 'boolean' },
  { key: 'matchWidth', type: 'boolean' },
  { key: 'dense', type: 'boolean' },
  { key: 'fit', type: 'boolean' },
  { key: 'cover', type: 'boolean' },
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
  tag: 'Menu',
  defaults,
  presets,
  controls,
})

function handleSelect(label: string, hide: () => void) {
  lastSelected.value = label
  logEvent('select', label)
  hide()
}

function handleContextAction(label: string, hide: () => void) {
  contextAction.value = label
  logEvent('context-action', label)
  hide()
}

function handleNestedSelect(folder: string, hideSubmenu: () => void, hideParent: () => void) {
  nestedAction.value = `Moved to ${folder}`
  logEvent('nested-select', folder)
  hideSubmenu()
  hideParent()
}

function handleApplyFilter(hide: () => void) {
  appliedFilter.query = filterDraft.query
  appliedFilter.status = filterDraft.status
  appliedFilter.assignedToMe = filterDraft.assignedToMe
  appliedFilter.urgentOnly = filterDraft.urgentOnly
  logEvent('filter-apply', activeFilterSummary.value)
  hide()
}

function handleResetFilter(hide: () => void) {
  filterDraft.query = ''
  filterDraft.status = 'all'
  filterDraft.assignedToMe = false
  filterDraft.urgentOnly = false
  appliedFilter.query = ''
  appliedFilter.status = 'all'
  appliedFilter.assignedToMe = false
  appliedFilter.urgentOnly = false
  logEvent('filter-reset')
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
    :sections="sectionLinks"
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof MenuState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stage-stack">
      <Menu
        v-model="isOpen"
        data-testid="demo-menu"
        :title="state.title || false"
        :placement="state.placement"
        :trigger="state.trigger"
        :no-arrow="state.noArrow"
        :no-overlay="state.noOverlay"
        :persistent="state.persistent"
        :no-close="state.noClose"
        :match-width="state.matchWidth"
        :dense="state.dense"
        :fit="state.fit"
        :cover="state.cover"
        @show="logEvent('show')"
        @hide="logEvent('hide')"
        @before-show="logEvent('beforeShow')"
        @before-hide="logEvent('beforeHide')"
        @update:placement="logEvent('update:placement', $event)"
      >
        <template #trigger="{ props: triggerProps }">
          <Btn
            data-testid="demo-menu-trigger"
            v-bind="triggerProps"
            :label="state.trigger === 'contextmenu' ? 'Right-click to open Menu' : 'Open Menu'"
            outlined
            no-uppercase
          />
        </template>

        <template #default="{ hide }">
          <div class="menu-list">
            <Btn
              v-for="action in menuActions"
              :key="action.id"
              :label="action.label"
              :preset="action.preset"
              size="sm"
              no-uppercase
              align="left"
              @click="handleSelect(action.label, hide)"
            />
          </div>
        </template>
      </Menu>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        open: {{ isOpen }} · selected: {{ lastSelected }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="virtual-window"
        title="Movable & resizable virtual menu"
        description="Configure virtualConfig with movable and resizable enabled to drag by header or resize corners."
      >
        <Menu
          v-model="virtualOpen"
          v-model:virtual-dimensions="virtualDims"
          title="Floating inspector"
          :virtual-config="{ enabled: true, movable: true, resizable: true }"
          no-arrow
        >
          <template #trigger="{ props: virtualTriggerProps }">
            <Btn
              v-bind="virtualTriggerProps"
              label="Open virtual window"
              size="sm"
              outlined
              no-uppercase
            />
          </template>

          <template #default="{ hide }">
            <div class="virtual-body">
              <p class="virtual-copy">
                Drag the title bar to reposition or resize from the edges.
              </p>
              <Btn
                label="Dismiss"
                size="xs"
                outlined
                no-uppercase
                @click="hide()"
              />
            </div>
          </template>
        </Menu>
      </PlaygroundSection>

      <PlaygroundSection
        id="context-and-nested"
        title="Context menu & nested submenu"
        description="Right-click inside the interactive area for a context menu, or open a nested submenu inside an active popover."
      >
        <div class="dual-demo-grid">
          <div class="demo-panel">
            <Menu
              title="Canvas actions"
              trigger="contextmenu"
              no-arrow
            >
              <template #trigger="{ props: contextTriggerProps }">
                <div
                  v-bind="contextTriggerProps"
                  class="context-zone"
                  tabindex="0"
                >
                  <span class="context-zone-title">Right-click anywhere in this zone</span>
                  <span class="model-readout">Last action: {{ contextAction }}</span>
                </div>
              </template>

              <template #default="{ hide }">
                <div class="menu-list">
                  <Btn
                    v-for="item in contextMenuActions"
                    :key="item.id"
                    :label="item.label"
                    :preset="item.preset"
                    size="sm"
                    align="left"
                    no-uppercase
                    @click="handleContextAction(item.label, hide)"
                  />
                </div>
              </template>
            </Menu>
          </div>

          <div class="demo-panel">
            <div class="nested-demo-stack">
              <Menu
                v-model="nestedMenuOpen"
                title="Document options"
                placement="bottom-start"
              >
                <template #trigger="{ props: parentTriggerProps }">
                  <Btn
                    v-bind="parentTriggerProps"
                    label="Open menu with submenu"
                    icon="i-material-symbols:menu-open-rounded"
                    size="sm"
                    outlined
                    no-uppercase
                  />
                </template>

                <template #default="{ hide: hideParent }">
                  <div class="menu-list">
                    <Btn
                      label="Rename document"
                      preset="EDIT"
                      size="sm"
                      align="left"
                      no-uppercase
                      @click="nestedAction = 'Renamed document'; hideParent()"
                    />

                    <Menu
                      title="Select folder"
                      placement="right-start"
                      no-arrow
                    >
                      <template #trigger="{ props: subTriggerProps }">
                        <Btn
                          v-bind="subTriggerProps"
                          label="Move to folder →"
                          icon="i-material-symbols:folder-outline-rounded"
                          size="sm"
                          align="left"
                          no-uppercase
                        />
                      </template>

                      <template #default="{ hide: hideSubmenu }">
                        <div class="menu-list">
                          <Btn
                            v-for="folder in nestedFolders"
                            :key="folder"
                            :label="folder"
                            size="sm"
                            align="left"
                            no-uppercase
                            @click="handleNestedSelect(folder, hideSubmenu, hideParent)"
                          />
                        </div>
                      </template>
                    </Menu>

                    <Btn
                      label="Archive document"
                      preset="ARCHIVE"
                      size="sm"
                      align="left"
                      no-uppercase
                      @click="nestedAction = 'Archived document'; hideParent()"
                    />
                  </div>
                </template>
              </Menu>

              <span class="model-readout">
                Result: {{ nestedAction }}
              </span>
            </div>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="filter-popover"
        title="Interactive filter popover"
        description="Embed form inputs, selectors, and toggles inside a Menu with explicit Reset and Apply footer actions."
      >
        <div class="filter-bar">
          <Menu
            v-model="filterMenuOpen"
            title="Filter issues"
            placement="bottom-start"
          >
            <template #trigger="{ props: filterTriggerProps }">
              <Btn
                v-bind="filterTriggerProps"
                label="Filters"
                preset="FILTER"
                size="sm"
                outlined
                no-uppercase
              />
            </template>

            <template #default="{ hide }">
              <div class="filter-popover-body">
                <TextInput
                  v-model="filterDraft.query"
                  label="Keyword"
                  placeholder="Search title or ID…"
                  size="sm"
                />

                <Selector
                  v-model="filterDraft.status"
                  label="Status"
                  :options="filterStatusOptions"
                  option-key="id"
                  option-label="label"
                  emit-key
                  no-search
                  size="sm"
                />

                <div class="filter-toggles">
                  <Toggle
                    v-model="filterDraft.assignedToMe"
                    label="Assigned to me"
                    size="sm"
                  />
                  <Toggle
                    v-model="filterDraft.urgentOnly"
                    label="Only urgent items"
                    size="sm"
                  />
                </div>

                <div class="filter-footer">
                  <Btn
                    label="Reset"
                    size="xs"
                    outlined
                    no-uppercase
                    @click="handleResetFilter(hide)"
                  />
                  <Btn
                    label="Apply filters"
                    preset="SAVE"
                    size="xs"
                    no-uppercase
                    @click="handleApplyFilter(hide)"
                  />
                </div>
              </div>
            </template>
          </Menu>

          <span class="model-readout">
            Applied: {{ activeFilterSummary }}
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

.menu-list {
  display: flex;
  min-width: 12rem;
  flex-direction: column;
  gap: 0.25rem;
}

.virtual-body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.25rem;
}

.virtual-copy {
  font-size: 0.8125rem;
  line-height: 1.45;
  color: var(--color-muted);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.dual-demo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 1rem;
}

.demo-panel {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.context-zone {
  display: flex;
  min-height: 7.5rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  border: 1px dashed var(--color-line);
  border-radius: 0.5rem;
  background-color: var(--color-surface-alt);
  padding: 1rem;
  text-align: center;
  cursor: context-menu;
  user-select: none;
}

.context-zone-title {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-ink);
}

.nested-demo-stack {
  display: flex;
  min-height: 7.5rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.625rem;
  border: 1px solid var(--color-line-soft);
  border-radius: 0.5rem;
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
}

.filter-popover-body {
  display: flex;
  width: 17rem;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.25rem;
}

.filter-toggles {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.filter-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  border-top: 1px solid var(--color-line-soft);
  padding-top: 0.625rem;
}
</style>
