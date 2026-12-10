<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type TreeState = {
  connectors: boolean
  searchable: boolean
  actionsEnabled: boolean
  multiSelect: boolean
  clearable: boolean
  dndEnabled: boolean
  expandedLevelOnInit: number
  loading: boolean
}

type DemoTreeNode = {
  id: string
  label: string
  children?: DemoTreeNode[]
}

type ProjectTreeNode = {
  id: string
  label: string
  kind: 'folder' | 'file'
  size?: string
  pinned?: boolean
  children?: ProjectTreeNode[]
}

type RegionTreeNode = {
  id: string
  label: string
  depth: number
  hasChildren?: boolean
  children?: RegionTreeNode[]
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'tree')!

useHead({ title: meta.name })

const sectionLinks = [
  { id: 'selection-and-dnd', title: 'Multi-select, drag-and-drop & tree controls' },
  { id: 'custom-search-and-lazy', title: 'External search, lazy loading & custom nodes' },
]

function createInitialTreeData(): DemoTreeNode[] {
  return [
    {
      id: 'eng',
      label: 'Engineering',
      children: [
        {
          id: 'fe',
          label: 'Frontend',
          children: [
            { id: 'fe-nuxt', label: 'Nuxt Playground' },
            { id: 'fe-tokens', label: 'Design Tokens' },
            { id: 'fe-vapor', label: 'Vapor Components' },
          ],
        },
        {
          id: 'be',
          label: 'Backend',
          children: [
            { id: 'be-api', label: 'REST Gateway' },
            { id: 'be-auth', label: 'Session Service' },
          ],
        },
      ],
    },
    {
      id: 'design',
      label: 'Design System',
      children: [
        { id: 'ds-icons', label: 'Iconography' },
        { id: 'ds-typography', label: 'Typography Scale' },
      ],
    },
    {
      id: 'ops',
      label: 'Operations',
      children: [
        { id: 'ops-ci', label: 'CI Pipelines' },
        { id: 'ops-e2e', label: 'Playwright Suite' },
      ],
    },
  ]
}

const defaults: TreeState = {
  connectors: true,
  searchable: true,
  actionsEnabled: true,
  multiSelect: false,
  clearable: true,
  dndEnabled: false,
  expandedLevelOnInit: 1,
  loading: false,
}

const presets: PlaygroundPreset<TreeState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      connectors: true,
      searchable: true,
      actionsEnabled: true,
      multiSelect: false,
      clearable: true,
      dndEnabled: false,
      expandedLevelOnInit: 1,
      loading: false,
    },
  },
  {
    id: 'multi-select',
    label: 'Multi-select',
    props: {
      connectors: true,
      searchable: true,
      actionsEnabled: true,
      multiSelect: true,
      clearable: true,
      dndEnabled: false,
      expandedLevelOnInit: 2,
      loading: false,
    },
  },
  {
    id: 'dnd',
    label: 'Drag & Drop',
    props: {
      connectors: true,
      searchable: false,
      actionsEnabled: true,
      multiSelect: false,
      clearable: true,
      dndEnabled: true,
      expandedLevelOnInit: 2,
      loading: false,
    },
  },
  {
    id: 'loading',
    label: 'Loading',
    props: {
      loading: true,
      searchable: true,
      actionsEnabled: false,
    },
  },
]

const controls: PlaygroundControl<TreeState>[] = [
  { key: 'connectors', type: 'boolean' },
  { key: 'searchable', type: 'boolean' },
  { key: 'actionsEnabled', type: 'boolean' },
  { key: 'multiSelect', type: 'boolean' },
  { key: 'clearable', type: 'boolean' },
  { key: 'dndEnabled', type: 'boolean' },
  { key: 'expandedLevelOnInit', type: 'number', min: 0, max: 3, step: 1 },
  { key: 'loading', type: 'boolean' },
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
  tag: 'Tree',
  defaults,
  presets,
  controls,
})

const treeData = ref<DemoTreeNode[]>(createInitialTreeData())
const selection = ref<string | string[] | undefined>('fe-nuxt')
const search = ref('')

watch(
  () => state.multiSelect,
  isMulti => {
    if (isMulti && !Array.isArray(selection.value)) {
      selection.value = selection.value ? [selection.value] : ['fe-nuxt', 'ds-icons']
    } else if (!isMulti && Array.isArray(selection.value)) {
      selection.value = selection.value[0]
    }
  },
)

function handleNodeMoved(payload: { node: { id: string | number } }) {
  logEvent('dnd:moved', payload.node.id)
}

function handleReset() {
  treeData.value = createInitialTreeData()
  search.value = ''
  selection.value = 'fe-nuxt'
  reset()
}

// Section 1: Multi-select, DnD & imperative controls
function createProjectTree(): ProjectTreeNode[] {
  return [
    {
      id: 'src',
      label: 'src',
      kind: 'folder',
      children: [
        {
          id: 'components',
          label: 'components',
          kind: 'folder',
          children: [
            { id: 'btn-vue', label: 'Btn.vue', kind: 'file', size: '4.2 KB' },
            { id: 'tree-vue', label: 'Tree.vue', kind: 'file', size: '6.8 KB' },
          ],
        },
        {
          id: 'composables',
          label: 'composables',
          kind: 'folder',
          children: [
            { id: 'use-filtering', label: 'useFiltering.ts', kind: 'file', size: '3.1 KB' },
          ],
        },
        { id: 'app-vue', label: 'app.vue', kind: 'file', size: '1.4 KB' },
      ],
    },
    {
      id: 'docs',
      label: 'docs',
      kind: 'folder',
      children: [
        { id: 'guide-md', label: 'architecture.md', kind: 'file', size: '8.9 KB' },
      ],
    },
    { id: 'readme', label: 'README.md (pinned)', kind: 'file', size: '2.5 KB', pinned: true },
  ]
}

type TreeExposed = {
  expandAll: (payload: { getStore: () => unknown }) => Promise<void> | void
  collapseAll: (payload: { getStore: () => unknown }) => void
  store: () => unknown
}

const dndTreeRef = useTemplateRef<TreeExposed>('dndTreeRef')
const dndTreeData = ref<ProjectTreeNode[]>(createProjectTree())
const dndSelection = ref<string[]>(['btn-vue', 'guide-md'])
const dndDropMode = ref<'parent' | 'place'>('parent')
const dndEventLog = ref<string[]>(['Drag any non-pinned node into a folder, or toggle drop mode.'])

function pushDndLog(message: string) {
  dndEventLog.value = [message, ...dndEventLog.value].slice(0, 7)
}

function hasProjectChildren(node: ProjectTreeNode): boolean {
  return node.kind === 'folder'
}

function hasCustomChildren(node: ProjectTreeNode): boolean {
  return Boolean(node.children?.length)
}

function hasRegionChildren(node: RegionTreeNode): boolean {
  return node.hasChildren !== false
}

function canDragProjectNode(payload: { node: ITreeNode<ProjectTreeNode> }): boolean {
  return !payload.node.ref.pinned
}

function canDropProjectNode(payload: { targetNode?: ITreeNode<ProjectTreeNode> }): boolean {
  if (dndDropMode.value === 'place') {
    return true
  }

  return !payload.targetNode || payload.targetNode.ref.kind === 'folder'
}

function handleProjectMoved(payload: {
  node: ITreeNode<ProjectTreeNode>
  target?: ITreeNode<ProjectTreeNode> | null
  targetParent?: ITreeNode<ProjectTreeNode> | null
  placement?: 'above' | 'below'
}) {
  const destination = payload.targetParent?.label ?? payload.target?.label ?? 'root'
  const placementText = payload.placement ? ` (${payload.placement})` : ''
  pushDndLog(`Moved "${payload.node.label}" -> ${destination}${placementText}`)
}

function expandDndTree() {
  if (!dndTreeRef.value) {
    return
  }

  dndTreeRef.value.expandAll({ getStore: () => dndTreeRef.value!.store() })
  pushDndLog('Expanded all nodes')
}

function collapseDndTree() {
  if (!dndTreeRef.value) {
    return
  }

  dndTreeRef.value.collapseAll({ getStore: () => dndTreeRef.value!.store() })
  pushDndLog('Collapsed all nodes')
}

function resetDndTree() {
  dndTreeData.value = createProjectTree()
  dndSelection.value = ['btn-vue', 'guide-md']
  dndEventLog.value = ['Reset project tree to initial structure.']
}

// Section 2: Custom search toolbar, #node actions & lazy async children
const customTreeData = ref<ProjectTreeNode[]>(createProjectTree())
const customTreeSearch = ref('')
const starredIds = ref<string[]>(['tree-vue', 'guide-md'])
const filterKind = ref<'all' | 'starred' | 'files'>('all')

function toggleStar(id: string) {
  if (starredIds.value.includes(id)) {
    starredIds.value = starredIds.value.filter(entry => entry !== id)
  } else {
    starredIds.value = [...starredIds.value, id]
  }
}

function filterTreeByKind(nodes: ProjectTreeNode[]): ProjectTreeNode[] {
  if (filterKind.value === 'all') {
    return nodes
  }

  const walk = (entries: ProjectTreeNode[]): ProjectTreeNode[] => {
    const result: ProjectTreeNode[] = []

    for (const entry of entries) {
      const nextChildren = entry.children ? walk(entry.children) : undefined
      const matchesSelf = filterKind.value === 'starred'
        ? starredIds.value.includes(entry.id)
        : entry.kind === 'file'

      if (matchesSelf || (nextChildren && nextChildren.length > 0)) {
        result.push({ ...entry, children: nextChildren })
      }
    }

    return result
  }

  return walk(nodes)
}

const filteredCustomTree = computed(() => filterTreeByKind(customTreeData.value))

// Lazy async children tree
const lazyTreeKey = ref(0)
const lazyLoadLog = ref<string[]>([])

function createInitialRegions(): RegionTreeNode[] {
  return [
    { id: 'eu', label: 'Europe', depth: 0, hasChildren: true },
    { id: 'na', label: 'North America', depth: 0, hasChildren: true },
    { id: 'apac', label: 'Asia-Pacific', depth: 0, hasChildren: true },
  ]
}

const lazyRegions = ref<RegionTreeNode[]>(createInitialRegions())

const lazyChildrenCatalog: Record<string, string[]> = {
  eu: ['Prague Hub', 'Frankfurt Edge', 'Dublin Core'],
  na: ['Virginia East', 'Oregon West', 'Toronto Edge'],
  apac: ['Tokyo Core', 'Singapore Hub', 'Sydney Edge'],
}

async function loadRegionChildren(node: ITreeNode<RegionTreeNode>): Promise<RegionTreeNode[]> {
  await new Promise(resolve => setTimeout(resolve, 350))

  const nextDepth = node.ref.depth + 1
  const named = lazyChildrenCatalog[String(node.id)]
  const labels = named ?? [`${node.label} · Cluster A`, `${node.label} · Cluster B`]
  const children: RegionTreeNode[] = labels.map((label, idx) => ({
    id: `${node.id}-${idx + 1}`,
    label,
    depth: nextDepth,
    hasChildren: nextDepth < 2,
  }))

  lazyLoadLog.value = [`Loaded ${children.length} children for "${node.label}"`, ...lazyLoadLog.value].slice(0, 5)

  return children
}

function resetLazyTree() {
  lazyRegions.value = createInitialRegions()
  lazyLoadLog.value = []
  lazyTreeKey.value += 1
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
    @update-prop="setProp($event.key as keyof TreeState, $event.value as never)"
    @reset="handleReset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="tree-stage">
      <div class="tree-frame">
        <Tree
          :key="`tree-${state.expandedLevelOnInit}`"
          v-model="treeData"
          v-model:search="search"
          v-model:selection="selection"
          data-testid="demo-tree"
          aria-label="Organization tree"
          :connectors="state.connectors"
          :loading="state.loading"
          :search-config="{
            enabled: state.searchable,
            keepParents: true,
            includeInSearch: true,
            inputProps: { autofocus: false, placeholder: 'Search nodes...' },
          }"
          :actions-config="{ enabled: state.actionsEnabled }"
          :collapse-config="{ expandedLevelOnInit: state.expandedLevelOnInit }"
          :selection-config="{
            enabled: true,
            emitKey: true,
            multi: state.multiSelect,
            clearable: state.clearable,
          }"
          :dnd-config="{
            enabled: state.dndEnabled,
            dropMode: 'parent',
            onMoved: handleNodeMoved,
          }"
          @click:node="logEvent('click:node', $event.node.id)"
          @select:node="logEvent('select:node', $event.node.id)"
          @unselect:node="logEvent('unselect:node', $event.node.id)"
        />
      </div>
      <span
        class="model-readout"
        data-testid="model-value"
      >
        selection: {{ JSON.stringify(selection) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="selection-and-dnd"
        title="Multi-select, drag-and-drop & tree controls"
        description="Combine multi-select checkboxes, constrained DnD reparenting (pinned files cannot drag; files refuse drops in parent mode), and imperative expandAll / collapseAll calls."
      >
        <div class="section-toolbar">
          <div class="toolbar-group">
            <Btn
              size="xs"
              outlined
              no-uppercase
              icon="i-lucide:unfold-vertical"
              label="Expand all"
              @click="expandDndTree"
            />
            <Btn
              size="xs"
              outlined
              no-uppercase
              icon="i-lucide:fold-vertical"
              label="Collapse all"
              @click="collapseDndTree"
            />
            <Btn
              size="xs"
              outlined
              no-uppercase
              label="Reset tree"
              @click="resetDndTree"
            />
          </div>

          <div class="toolbar-group">
            <span class="toolbar-caption">Drop mode:</span>
            <Btn
              size="xs"
              :outlined="dndDropMode !== 'parent'"
              no-uppercase
              label="parent"
              @click="dndDropMode = 'parent'"
            />
            <Btn
              size="xs"
              :outlined="dndDropMode !== 'place'"
              no-uppercase
              label="place"
              @click="dndDropMode = 'place'"
            />
          </div>
        </div>

        <div class="split-layout">
          <div class="tree-frame tree-frame--section">
            <Tree
              ref="dndTreeRef"
              v-model="dndTreeData"
              v-model:selection="dndSelection"
              aria-label="Project hierarchy with drag and drop"
              :search-config="{
                enabled: false,
                inputProps: { autofocus: false },
              }"
              :actions-config="{ enabled: false }"
              :collapse-config="{
                expandedLevelOnInit: 2,
                hasChildrenFnc: hasProjectChildren,
              }"
              :selection-config="{
                enabled: true,
                multi: true,
                emitKey: true,
                clearable: true,
              }"
              :dnd-config="{
                enabled: true,
                dropMode: dndDropMode,
                canBeDragged: canDragProjectNode,
                canBeDropped: canDropProjectNode,
                onMoved: handleProjectMoved,
              }"
              @select:node="pushDndLog(`Selected: ${$event.node.label}`)"
              @unselect:node="pushDndLog(`Unselected: ${$event.node.label}`)"
            >
              <template #node="{ node }">
                <div class="project-node">
                  <span
                    class="node-icon"
                    :class="node.ref.kind === 'folder' ? 'i-lucide:folder' : 'i-lucide:file-code-2'"
                    aria-hidden="true"
                  />
                  <span class="node-label">{{ node.label }}</span>
                  <span
                    v-if="node.ref.pinned"
                    class="node-badge"
                  >
                    pinned
                  </span>
                </div>
              </template>
            </Tree>
          </div>

          <div class="side-panel">
            <div class="side-panel-block">
              <span class="side-panel-title">Selected IDs ({{ dndSelection.length }})</span>
              <span class="model-readout">{{ JSON.stringify(dndSelection) }}</span>
            </div>

            <div class="side-panel-block">
              <span class="side-panel-title">Activity log</span>
              <ul class="log-list">
                <li
                  v-for="(entry, idx) in dndEventLog"
                  :key="idx"
                  class="log-item"
                >
                  {{ entry }}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="custom-search-and-lazy"
        title="External search, lazy loading & custom nodes"
        description="Compose a custom #search toolbar with filters and interactive #node actions on the left, and load async children on demand with loadChildrenConfig on the right."
      >
        <div class="split-layout">
          <div class="demo-column">
            <span class="demo-label">Custom #search toolbar & interactive #node actions</span>
            <div class="tree-frame tree-frame--section">
              <Tree
                v-model:search="customTreeSearch"
                :model-value="filteredCustomTree"
                aria-label="Custom search and node actions tree"
                :search-config="{
                  enabled: true,
                  keepParents: true,
                  includeInSearch: true,
                  inputProps: { autofocus: false },
                }"
                :collapse-config="{
                  expandedLevelOnInit: 2,
                  hasChildrenFnc: hasCustomChildren,
                }"
              >
                <template #search>
                  <div class="custom-search-bar">
                    <div class="custom-search-input">
                      <TextInput
                        v-model="customTreeSearch"
                        size="xs"
                        placeholder="Filter tree nodes..."
                        clearable
                      />
                    </div>
                    <div class="toolbar-group">
                      <Btn
                        v-for="kind in (['all', 'starred', 'files'] as const)"
                        :key="kind"
                        size="xs"
                        :outlined="filterKind !== kind"
                        no-uppercase
                        :label="kind"
                        @click="filterKind = kind"
                      />
                    </div>
                  </div>
                </template>

                <template #node="{ node }">
                  <div class="project-node">
                    <span
                      class="node-icon"
                      :class="node.ref.kind === 'folder' ? 'i-lucide:folder' : 'i-lucide:file-text'"
                      aria-hidden="true"
                    />
                    <span class="node-label">{{ node.label }}</span>
                    <span
                      v-if="node.ref.size"
                      class="node-meta"
                    >
                      {{ node.ref.size }}
                    </span>
                    <Btn
                      v-if="node.ref.kind === 'file'"
                      size="xs"
                      round
                      :icon="starredIds.includes(String(node.id)) ? 'i-material-symbols:star-rounded' : 'i-material-symbols:star-outline-rounded'"
                      :aria-label="`Toggle favorite for ${node.label}`"
                      @click.stop="toggleStar(String(node.id))"
                    />
                  </div>
                </template>
              </Tree>
            </div>
            <span class="model-readout">
              starred: {{ JSON.stringify(starredIds) }}
            </span>
          </div>

          <div class="demo-column">
            <div class="demo-column-head">
              <span class="demo-label">Lazy async children (350ms fetch, 3 levels)</span>
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Reset"
                @click="resetLazyTree"
              />
            </div>

            <div class="tree-frame tree-frame--section">
              <Tree
                :key="lazyTreeKey"
                v-model="lazyRegions"
                aria-label="Lazy loaded infrastructure regions"
                :search-config="{
                  enabled: false,
                  inputProps: { autofocus: false },
                }"
                :collapse-config="{
                  expandedLevelOnInit: 0,
                  hasChildrenFnc: hasRegionChildren,
                }"
                :load-children-config="{ fnc: loadRegionChildren }"
              >
                <template #node="{ node }">
                  <div class="project-node">
                    <span
                      class="node-icon"
                      :class="node.ref.depth === 0 ? 'i-lucide:globe' : node.ref.depth === 1 ? 'i-lucide:server' : 'i-lucide:cpu'"
                      aria-hidden="true"
                    />
                    <span class="node-label">{{ node.label }}</span>
                    <span class="node-meta">L{{ node.ref.depth }}</span>
                  </div>
                </template>
              </Tree>
            </div>

            <span class="model-readout">
              {{ lazyLoadLog[0] ?? 'Expand any region to fetch its hubs asynchronously.' }}
            </span>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.tree-stage {
  display: flex;
  width: 100%;
  max-width: 28rem;
  flex-direction: column;
  gap: 0.75rem;
}

.tree-frame {
  display: flex;
  height: 22rem;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.tree-frame--section {
  height: 20rem;
}

.tree-frame :deep(.tree) {
  height: 100%;
}

.section-toolbar {
  margin-bottom: 0.875rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.625rem;
}

.toolbar-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.toolbar-caption {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.split-layout {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
  gap: 1.25rem;
  align-items: start;
}

.demo-column {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.demo-column-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.demo-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.side-panel {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-muted);
  padding: 1rem;
}

.side-panel-block {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.side-panel-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.log-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0;
  list-style: none;
}

.log-item {
  border-radius: 0.375rem;
  background-color: var(--color-surface);
  padding: 0.3125rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.custom-search-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  border-bottom: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-muted);
  padding: 0.5rem;
}

.custom-search-input {
  min-width: 10rem;
  flex: 1;
}

.project-node {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 0.4375rem;
}

.node-icon {
  flex-shrink: 0;
  font-size: 0.875rem;
  color: var(--color-subtle);
}

.node-label {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.node-meta {
  flex-shrink: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  color: var(--color-subtle);
}

.node-badge {
  flex-shrink: 0;
  border-radius: 9999px;
  border: 1px solid var(--color-line-soft);
  padding: 0.0625rem 0.4375rem;
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
