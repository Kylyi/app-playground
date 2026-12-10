<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type DrawerState = {
  title: string
  side: 'left' | 'right'
  mode: 'fixed' | 'relative'
  width: number
  fullHeight: boolean
  absolute: boolean
  resizable: boolean
  closeOnClickOutside: boolean
  noTransition: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'drawer')!

useHead({ title: meta.name })

const isOpen = ref(false)

const defaults: DrawerState = {
  title: 'Inspector panel',
  side: 'right',
  mode: 'fixed',
  width: 360,
  fullHeight: false,
  absolute: false,
  resizable: true,
  closeOnClickOutside: true,
  noTransition: false,
}

const presets: PlaygroundPreset<DrawerState>[] = [
  {
    id: 'fixed-right',
    label: 'Fixed · Right',
    props: {
      title: 'Inspector panel',
      side: 'right',
      mode: 'fixed',
      width: 360,
      absolute: false,
      fullHeight: false,
      resizable: true,
      closeOnClickOutside: true,
      noTransition: false,
    },
  },
  {
    id: 'relative',
    label: 'Relative inline',
    props: {
      title: 'Details pane',
      side: 'right',
      mode: 'relative',
      width: 280,
      absolute: false,
      fullHeight: false,
      resizable: true,
      closeOnClickOutside: false,
      noTransition: false,
    },
  },
  {
    id: 'absolute-left',
    label: 'Absolute · Left',
    props: {
      title: 'Navigation sheet',
      side: 'left',
      mode: 'fixed',
      width: 300,
      absolute: true,
      fullHeight: false,
      resizable: false,
      closeOnClickOutside: true,
      noTransition: false,
    },
  },
  {
    id: 'full-height',
    label: 'Full height',
    props: {
      title: 'Full-height drawer',
      side: 'right',
      mode: 'fixed',
      width: 420,
      absolute: false,
      fullHeight: true,
      resizable: true,
      closeOnClickOutside: true,
      noTransition: false,
    },
  },
]

const controls: PlaygroundControl<DrawerState>[] = [
  { key: 'title', type: 'text', placeholder: 'Drawer title (empty hides header)' },
  {
    key: 'side',
    type: 'select',
    options: [
      { label: 'left', value: 'left' },
      { label: 'right', value: 'right' },
    ],
  },
  {
    key: 'mode',
    type: 'select',
    options: [
      { label: 'fixed', value: 'fixed' },
      { label: 'relative', value: 'relative' },
    ],
  },
  { key: 'width', type: 'number', min: 200, max: 600, step: 20 },
  { key: 'fullHeight', type: 'boolean' },
  { key: 'absolute', type: 'boolean' },
  { key: 'resizable', type: 'boolean' },
  { key: 'closeOnClickOutside', type: 'boolean' },
  { key: 'noTransition', type: 'boolean' },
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
  tag: 'Drawer',
  defaults,
  presets,
  controls,
})

const drawerWidth = ref(state.width)

watch(() => state.width, width => {
  drawerWidth.value = width
})

const demoIgnoreClickOutside = ['[data-testid="demo-drawer-trigger"]']
const workspaceIgnoreClickOutside = ['[data-testid="workspace-drawer-trigger"]']

function handleToggle(next: boolean) {
  isOpen.value = next
  logEvent('update:modelValue', next)
}

function handleWidthUpdate(width: number | undefined) {
  if (typeof width === 'number') {
    logEvent('update:width', width)
  }
}

// Section: Resizable workspace drawer with nested overlays
const workspaceOpen = ref(false)
const workspaceWidth = ref(380)
const workspaceTask = reactive({
  title: 'Audit overlay keyboard navigation',
  assignee: 'clara',
  priority: 'high',
  notifyWatchers: true,
})
const workspaceSavedSummary = ref('Audit overlay keyboard navigation · Clara Novak (High)')
const workspaceMenuStatus = ref('None')

const assigneeOptions = [
  { id: 'clara', label: 'Clara Novak' },
  { id: 'tomas', label: 'Tomas Dvorak' },
  { id: 'mina', label: 'Mina Park' },
]

const priorityOptions = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
]

function handleWorkspaceMenuAction(action: string, hide: () => void) {
  workspaceMenuStatus.value = action
  if (action === 'Reset draft') {
    workspaceTask.title = 'Audit overlay keyboard navigation'
    workspaceTask.assignee = 'clara'
    workspaceTask.priority = 'high'
    workspaceTask.notifyWatchers = true
  }
  logEvent('workspace-menu', action)
  hide()
}

function handleWorkspaceSave() {
  const assigneeLabel = assigneeOptions.find(opt => opt.id === workspaceTask.assignee)?.label ?? workspaceTask.assignee
  const priorityLabel = priorityOptions.find(opt => opt.id === workspaceTask.priority)?.label ?? workspaceTask.priority
  workspaceSavedSummary.value = `${workspaceTask.title || 'Untitled task'} · ${assigneeLabel} (${priorityLabel})`
  workspaceOpen.value = false
  logEvent('workspace-save', workspaceTask.title)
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
    @update-prop="setProp($event.key as keyof DrawerState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div
      class="drawer-stage"
      :class="{ 'is-left': state.side === 'left' }"
      :style="{ '--navHeight': isIsolated ? '0px' : '3.25rem' }"
    >
      <div class="drawer-canvas">
        <Btn
          data-testid="demo-drawer-trigger"
          :label="isOpen ? 'Close Drawer' : 'Open Drawer'"
          preset="LAUNCH"
          outlined
          no-uppercase
          @click="handleToggle(!isOpen)"
        />
        <span
          class="model-readout"
          data-testid="model-value"
        >
          open: {{ isOpen }} · width: {{ drawerWidth }}px
        </span>
      </div>

      <Drawer
        v-model="isOpen"
        v-model:width="drawerWidth"
        data-testid="demo-drawer"
        :title="state.title || false"
        :side="state.side"
        :mode="state.mode"
        :full-height="state.fullHeight"
        :absolute="state.absolute"
        :resizable-config="{ enabled: state.resizable }"
        :close-on-click-outside="state.closeOnClickOutside"
        :ignore-click-outside="demoIgnoreClickOutside"
        :no-transition="state.noTransition"
        @update:model-value="logEvent('update:modelValue', $event)"
        @update:width="handleWidthUpdate"
        @before-show="logEvent('before-show')"
        @show="logEvent('show')"
        @before-hide="logEvent('before-hide')"
        @hide="logEvent('hide')"
      >
        <div class="drawer-body">
          <p class="drawer-copy">
            Slide-over content rendered inside Gentl UI's Drawer component. Drag the edge handle when resizable is
            enabled, or switch between fixed, relative, and absolute positioning.
          </p>
          <div class="drawer-actions">
            <Btn
              label="Close"
              size="sm"
              outlined
              no-uppercase
              @click="handleToggle(false)"
            />
          </div>
        </div>
      </Drawer>
    </div>

    <template #sections>
      <PlaygroundSection
        id="nested-workspace"
        title="Resizable workspace with nested overlays"
        description="Drag the drawer edge to resize while testing Selector dropdowns and an inner Menu stacked over the drawer."
      >
        <div class="workspace-summary-bar">
          <Btn
            data-testid="workspace-drawer-trigger"
            :label="workspaceOpen ? 'Close workspace drawer' : 'Open workspace drawer'"
            preset="EDIT"
            size="sm"
            outlined
            no-uppercase
            @click="workspaceOpen = !workspaceOpen"
          />
          <div class="workspace-meta">
            <span class="model-readout">
              Saved: {{ workspaceSavedSummary }}
            </span>
            <span class="model-readout">
              width: {{ workspaceWidth }}px · last menu action: {{ workspaceMenuStatus }}
            </span>
          </div>
        </div>

        <Drawer
          v-model="workspaceOpen"
          v-model:width="workspaceWidth"
          title="Task inspector"
          side="right"
          mode="fixed"
          :resizable-config="{ enabled: true }"
          close-on-click-outside
          :ignore-click-outside="workspaceIgnoreClickOutside"
        >
          <div class="workspace-drawer-body">
            <div class="workspace-toolbar">
              <span class="workspace-badge">
                TASK-418
              </span>

              <Menu
                title="Task actions"
                placement="bottom-end"
              >
                <template #trigger="{ props: taskMenuTrigger }">
                  <Btn
                    v-bind="taskMenuTrigger"
                    label="More"
                    icon="i-material-symbols:more-horiz"
                    size="xs"
                    outlined
                    no-uppercase
                  />
                </template>

                <template #default="{ hide }">
                  <div class="workspace-menu-list">
                    <Btn
                      label="Duplicate task"
                      preset="ADD"
                      size="sm"
                      align="left"
                      no-uppercase
                      @click="handleWorkspaceMenuAction('Duplicate task', hide)"
                    />
                    <Btn
                      label="Copy share link"
                      preset="LAUNCH"
                      size="sm"
                      align="left"
                      no-uppercase
                      @click="handleWorkspaceMenuAction('Copy share link', hide)"
                    />
                    <Btn
                      label="Reset draft"
                      preset="RESTORE"
                      size="sm"
                      align="left"
                      no-uppercase
                      @click="handleWorkspaceMenuAction('Reset draft', hide)"
                    />
                  </div>
                </template>
              </Menu>
            </div>

            <TextInput
              v-model="workspaceTask.title"
              label="Task title"
              size="sm"
            />

            <Selector
              v-model="workspaceTask.assignee"
              label="Assignee"
              :options="assigneeOptions"
              option-key="id"
              option-label="label"
              emit-key
              no-search
              size="sm"
            />

            <Selector
              v-model="workspaceTask.priority"
              label="Priority"
              :options="priorityOptions"
              option-key="id"
              option-label="label"
              emit-key
              no-search
              size="sm"
            />

            <Toggle
              v-model="workspaceTask.notifyWatchers"
              label="Notify watchers on save"
              size="sm"
            />

            <div class="drawer-actions">
              <Btn
                label="Cancel"
                size="sm"
                outlined
                no-uppercase
                @click="workspaceOpen = false"
              />
              <Btn
                label="Save task"
                preset="SAVE"
                size="sm"
                no-uppercase
                @click="handleWorkspaceSave"
              />
            </div>
          </div>
        </Drawer>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.drawer-stage {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 18rem;
  overflow: hidden;
  border: 1px dashed var(--color-line-soft);
  border-radius: var(--radius-custom, 0.5rem);
  background-color: var(--color-surface);
}

.drawer-stage.is-left {
  flex-direction: row-reverse;
}

.drawer-canvas {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 1.5rem;
}

.drawer-body {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1rem;
}

.drawer-copy {
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--color-muted);
}

.drawer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.workspace-summary-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1rem;
}

.workspace-meta {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.workspace-drawer-body {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  padding: 1rem;
}

.workspace-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.workspace-badge {
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}

.workspace-menu-list {
  display: flex;
  min-width: 11.5rem;
  flex-direction: column;
  gap: 0.25rem;
}
</style>
