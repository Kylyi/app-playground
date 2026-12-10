<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type TabsState = {
  variant: 'underline' | 'segmented' | 'pills'
  size: 'sm' | 'md'
  noNav: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'tabs')!

useHead({ title: meta.name })

const activeTab = ref<string>('overview')

const defaults: TabsState = {
  variant: 'underline',
  size: 'md',
  noNav: false,
}

const presets: PlaygroundPreset<TabsState>[] = [
  { id: 'default', label: 'Underline', props: { variant: 'underline', size: 'md', noNav: false } },
  { id: 'segmented', label: 'Segmented', props: { variant: 'segmented', size: 'sm', noNav: false } },
  { id: 'pills', label: 'Pills', props: { variant: 'pills', size: 'md', noNav: false } },
  { id: 'no-nav', label: 'Hidden nav', props: { noNav: true } },
]

const controls: PlaygroundControl<TabsState>[] = [
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'underline', value: 'underline' },
      { label: 'segmented', value: 'segmented' },
      { label: 'pills', value: 'pills' },
    ],
  },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'md', value: 'md' },
      { label: 'sm', value: 'sm' },
    ],
  },
  { key: 'noNav', type: 'boolean' },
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
  tag: 'Tabs',
  defaults,
  presets,
  controls,
})

type DynamicTabItem = {
  name: string
  label: string
  icon: string
  badge?: string
  closable: boolean
  disabled?: boolean
  summary: string
}

type OverflowTabItem = {
  name: string
  label: string
  category: string
  summary: string
}

const sectionLinks = [
  { id: 'dynamic-tabs', title: 'Dynamic & disabled tabs' },
  { id: 'overflow-tabs', title: 'Overflowing tab strip' },
]

function createInitialDynamicTabs(): DynamicTabItem[] {
  return [
    {
      name: 'inbox',
      label: 'Inbox',
      icon: 'i-lucide:inbox',
      badge: '4',
      closable: false,
      summary: 'Unread notifications, approval requests, and triage threads.',
    },
    {
      name: 'drafts',
      label: 'Drafts',
      icon: 'i-lucide:file-edit',
      badge: '2',
      closable: true,
      summary: 'Unpublished release notes and work-in-progress announcements.',
    },
    {
      name: 'archive',
      label: 'Archive (locked)',
      icon: 'i-lucide:lock',
      closable: false,
      disabled: true,
      summary: 'Locked audit archive cannot be selected while disabled.',
    },
  ]
}

const dynamicTabs = ref<DynamicTabItem[]>(createInitialDynamicTabs())
const dynamicActive = ref<string>('inbox')
let nextDynamicTabNumber = 1

function addDynamicTab() {
  const index = nextDynamicTabNumber++
  const name = `custom-${index}`

  dynamicTabs.value = [
    ...dynamicTabs.value,
    {
      name,
      label: `View #${index}`,
      icon: 'i-lucide:sparkles',
      badge: 'NEW',
      closable: true,
      summary: `Dynamically added tab panel #${index}. Close it from the tab strip to test fallback selection.`,
    },
  ]
  dynamicActive.value = name
}

function closeDynamicTab(name: string) {
  const index = dynamicTabs.value.findIndex(tab => tab.name === name)
  if (index === -1) {
    return
  }

  const nextList = dynamicTabs.value.filter(tab => tab.name !== name)
  dynamicTabs.value = nextList

  if (dynamicActive.value === name) {
    const candidates = [...nextList.slice(0, index).reverse(), ...nextList.slice(index)]
    const fallback = candidates.find(tab => !tab.disabled)
    dynamicActive.value = fallback?.name ?? ''
  }
}

function resetDynamicTabs() {
  dynamicTabs.value = createInitialDynamicTabs()
  dynamicActive.value = 'inbox'
  nextDynamicTabNumber = 1
}

const overflowTabs: OverflowTabItem[] = [
  { name: 'tab-1', label: '01 Overview', category: 'Core', summary: 'Primary workspace dashboard and quick KPIs.' },
  { name: 'tab-2', label: '02 Activity', category: 'Core', summary: 'Chronological audit trail of recent updates.' },
  { name: 'tab-3', label: '03 Members', category: 'Access', summary: 'Directory of team members and invitations.' },
  { name: 'tab-4', label: '04 Roles', category: 'Access', summary: 'Role-based permission policies and scopes.' },
  { name: 'tab-5', label: '05 API Keys', category: 'Developer', summary: 'Scoped service tokens and rotation schedules.' },
  { name: 'tab-6', label: '06 Webhooks', category: 'Developer', summary: 'Outbound event subscriptions and retries.' },
  { name: 'tab-7', label: '07 Billing', category: 'Finance', summary: 'Subscription tier, seats, and usage caps.' },
  { name: 'tab-8', label: '08 Invoices', category: 'Finance', summary: 'Monthly billing statements and PDF exports.' },
  { name: 'tab-9', label: '09 Domains', category: 'Infrastructure', summary: 'Custom domains and TLS certificate status.' },
  { name: 'tab-10', label: '10 Storage', category: 'Infrastructure', summary: 'Blob buckets, retention, and quotas.' },
  { name: 'tab-11', label: '11 Security', category: 'Compliance', summary: 'SSO, SAML metadata, and session timeouts.' },
  { name: 'tab-12', label: '12 Compliance', category: 'Compliance', summary: 'Data residency and export controls.' },
  { name: 'tab-13', label: '13 Integrations', category: 'Ecosystem', summary: 'Connected third-party apps and sync state.' },
  { name: 'tab-14', label: '14 Diagnostics', category: 'Operations', summary: 'Latency metrics, health probes, and logs.' },
]

const overflowActive = ref<string>('tab-1')

function handleUpdate(val: string | number | undefined) {
  activeTab.value = String(val ?? 'overview')
  logEvent('update:modelValue', activeTab.value)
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
    @update-prop="setProp($event.key as keyof TabsState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="tabs-stage">
      <Tabs
        data-testid="demo-tabs"
        :model-value="activeTab"
        :variant="state.variant"
        :size="state.size"
        :no-nav="state.noNav"
        @update:model-value="handleUpdate"
      >
        <Tab
          name="overview"
          label="Overview"
        >
          <div class="tab-panel">
            General configuration and workspace metadata.
          </div>
        </Tab>
        <Tab
          name="members"
          label="Members"
        >
          <div class="tab-panel">
            Manage roles, invitations, and permissions.
          </div>
        </Tab>
        <Tab
          name="billing"
          label="Billing"
        >
          <div class="tab-panel">
            Invoices, payment methods, and usage limits.
          </div>
        </Tab>
      </Tabs>
      <span
        class="model-readout"
        data-testid="model-value"
      >
        active tab: "{{ activeTab }}"
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="dynamic-tabs"
        title="Dynamic & disabled tabs"
        description="Add or close tabs at runtime, lock individual tabs via btnProps, and customize triggers with icons and badges."
      >
        <div class="section-stack">
          <div class="section-toolbar">
            <Btn
              label="Add tab"
              icon="i-lucide:plus"
              size="xs"
              outlined
              no-uppercase
              @click="addDynamicTab"
            />
            <Btn
              label="Reset tabs"
              icon="i-lucide:rotate-ccw"
              size="xs"
              outlined
              no-uppercase
              @click="resetDynamicTabs"
            />
            <span class="model-readout">
              open: {{ dynamicTabs.length }} · active: "{{ dynamicActive }}"
            </span>
          </div>

          <Tabs
            v-model="dynamicActive"
            :variant="state.variant"
            :size="state.size"
          >
            <template #navigation="{ ui, tabs }">
              <TabsNavigation
                v-model="dynamicActive"
                :tabs
                :ui
                label="Dynamic workspace tabs"
              >
                <template
                  v-for="item in dynamicTabs"
                  :key="item.name"
                  #[`${item.name}-label`]="{ btnProps, btnClass }"
                >
                  <div class="dynamic-tab-trigger">
                    <Btn
                      :icon="item.icon"
                      :label="item.label"
                      :class="btnClass"
                      v-bind="btnProps"
                    >
                      <Badge
                        v-if="item.badge"
                        inline
                        :color="item.badge === 'NEW' ? 'positive' : 'primary'"
                      >
                        {{ item.badge }}
                      </Badge>
                    </Btn>
                    <Btn
                      v-if="item.closable"
                      icon="i-lucide:x"
                      size="xs"
                      round
                      :aria-label="`Close ${item.label}`"
                      @click.stop="closeDynamicTab(item.name)"
                    />
                  </div>
                </template>
              </TabsNavigation>
            </template>

            <Tab
              v-for="item in dynamicTabs"
              :key="item.name"
              :name="item.name"
              :label="item.label"
              :icon="item.icon"
              :btn-props="() => ({ disabled: item.disabled })"
            >
              <div class="tab-panel">
                {{ item.summary }}
              </div>
            </Tab>
          </Tabs>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="overflow-tabs"
        title="Overflowing tab strip"
        description="14 tabs in a constrained container exercising TabsNavigation's built-in HorizontalScroller arrow controls."
      >
        <div class="section-stack">
          <div class="section-toolbar">
            <Btn
              label="First (#1)"
              size="xs"
              outlined
              no-uppercase
              @click="overflowActive = 'tab-1'"
            />
            <Btn
              label="Middle (#7)"
              size="xs"
              outlined
              no-uppercase
              @click="overflowActive = 'tab-7'"
            />
            <Btn
              label="Last (#14)"
              size="xs"
              outlined
              no-uppercase
              @click="overflowActive = 'tab-14'"
            />
            <span class="model-readout">
              selected: "{{ overflowActive }}"
            </span>
          </div>

          <div class="overflow-frame">
            <Tabs
              v-model="overflowActive"
              :variant="state.variant"
              :size="state.size"
            >
              <Tab
                v-for="item in overflowTabs"
                :key="item.name"
                :name="item.name"
                :label="item.label"
              >
                <div class="tab-panel">
                  <strong>{{ item.category }}:</strong> {{ item.summary }}
                </div>
              </Tab>
            </Tabs>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.tabs-stage {
  display: flex;
  width: 100%;
  max-width: 32rem;
  flex-direction: column;
  gap: 0.75rem;
}

.section-stack {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.section-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.dynamic-tab-trigger {
  display: inline-flex;
  align-items: center;
  gap: 0.125rem;
}

.overflow-frame {
  width: 100%;
  max-width: 36rem;
}

.tab-panel {
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--color-muted);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
