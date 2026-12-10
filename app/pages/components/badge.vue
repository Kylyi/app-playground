<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type BadgeColor = 'primary' | 'secondary' | 'positive' | 'warning' | 'negative' | 'info' | 'neutral'

type BadgeState = {
  counter: string
  color: BadgeColor
  inline: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'badge')!

useHead({ title: meta.name })

const defaults: BadgeState = {
  counter: '5',
  color: 'negative',
  inline: false,
}

const presets: PlaygroundPreset<BadgeState>[] = [
  { id: 'count', label: 'Numeric', props: { counter: '5', color: 'negative', inline: false } },
  { id: 'overflow', label: '99+', props: { counter: '99+', color: 'primary', inline: false } },
  { id: 'text', label: 'Inline text', props: { counter: 'NEW', color: 'positive', inline: true } },
]

const controls: PlaygroundControl<BadgeState>[] = [
  { key: 'counter', type: 'text', placeholder: 'Counter value' },
  {
    key: 'color',
    type: 'select',
    options: [
      { label: 'primary', value: 'primary' },
      { label: 'secondary', value: 'secondary' },
      { label: 'positive', value: 'positive' },
      { label: 'warning', value: 'warning' },
      { label: 'negative', value: 'negative' },
      { label: 'info', value: 'info' },
      { label: 'neutral', value: 'neutral' },
    ],
  },
  { key: 'inline', type: 'boolean' },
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
  tag: 'Badge',
  defaults,
  presets,
  controls,
})

// Attached badges compositions
type PresenceStatus = 'online' | 'away' | 'offline'

const unreadCount = ref(3)
const presence = ref<PresenceStatus>('online')
const selectedNav = ref('issues')

const presenceMeta: Record<PresenceStatus, { label: string, color: 'positive' | 'warning' | 'neutral' }> = {
  online: { label: 'Online', color: 'positive' },
  away: { label: 'Away', color: 'warning' },
  offline: { label: 'Offline', color: 'neutral' },
}

const navItems = computed(() => [
  { id: 'inbox', label: 'Inbox', icon: 'i-lucide:inbox', count: unreadCount.value, color: 'primary' as const },
  { id: 'issues', label: 'Open issues', icon: 'i-lucide:circle-dot', count: 14, color: 'negative' as const },
  { id: 'prs', label: 'Pull requests', icon: 'i-lucide:git-pull-request', count: 5, color: 'info' as const },
  { id: 'releases', label: 'Releases', icon: 'i-lucide:tag', count: 'v2.4', color: 'positive' as const },
])

function incrementUnread() {
  unreadCount.value += 1
}

function clearUnread() {
  unreadCount.value = 0
}

function cyclePresence() {
  const order: PresenceStatus[] = ['online', 'away', 'offline']
  const nextIdx = (order.indexOf(presence.value) + 1) % order.length
  presence.value = order[nextIdx]!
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
    @update-prop="setProp($event.key as keyof BadgeState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="badge-anchor">
      <Btn
        label="Notifications"
        icon="i-material-symbols:notifications-outline"
        outlined
        no-uppercase
      >
        <Badge
          data-testid="demo-badge"
          :counter="state.counter"
          :color="state.color"
          :inline="state.inline"
        />
      </Btn>
    </div>

    <template #sections>
      <PlaygroundSection
        id="attached-badges"
        title="Attached badges in real compositions"
        description="Corner notification counters on action buttons, presence dots on avatars, and inline counts inside navigation lists."
      >
        <div class="attached-grid">
          <div class="composition-card">
            <span class="composition-label">Action button counter</span>
            <div class="composition-row">
              <div class="badge-anchor">
                <Btn
                  label="Inbox"
                  icon="i-lucide:mail"
                  outlined
                  no-uppercase
                  @click="clearUnread"
                >
                  <Badge
                    v-if="unreadCount > 0"
                    color="negative"
                    :counter="unreadCount > 99 ? '99+' : unreadCount"
                  />
                </Btn>
              </div>
              <Btn
                label="+1 unread"
                size="xs"
                outlined
                no-uppercase
                @click="incrementUnread"
              />
              <Btn
                label="Mark read"
                size="xs"
                outlined
                no-uppercase
                :disabled="unreadCount === 0"
                @click="clearUnread"
              />
            </div>
            <span class="model-readout">
              unread: {{ unreadCount }}
            </span>
          </div>

          <div class="composition-card">
            <span class="composition-label">Avatar presence dot</span>
            <div class="composition-row">
              <div class="avatar-shell">
                <span>AN</span>
                <Badge
                  :color="presenceMeta[presence].color"
                  :aria-label="presenceMeta[presence].label"
                  :ui="{ base: 'min-w-0 size-3 p-0 -top-0.5 -right-0.5 border-2 border-surface' }"
                />
              </div>
              <div class="avatar-meta">
                <span class="avatar-name">Alex Novak</span>
                <span class="avatar-status">{{ presenceMeta[presence].label }}</span>
              </div>
              <Btn
                label="Cycle status"
                size="xs"
                outlined
                no-uppercase
                @click="cyclePresence"
              />
            </div>
          </div>

          <div class="composition-card">
            <span class="composition-label">Navigation item counts</span>
            <div class="nav-list">
              <button
                v-for="item in navItems"
                :key="item.id"
                type="button"
                class="nav-item"
                :class="{ 'is-active': selectedNav === item.id }"
                @click="selectedNav = item.id"
              >
                <span class="nav-item-left">
                  <span
                    :class="item.icon"
                    class="nav-item-icon"
                    aria-hidden="true"
                  />
                  <span>{{ item.label }}</span>
                </span>
                <Badge
                  v-if="item.count !== 0"
                  inline
                  :color="item.color"
                  :counter="item.count"
                />
              </button>
            </div>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.badge-anchor {
  position: relative;
  display: inline-flex;
}

.attached-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
  gap: 1rem;
}

.composition-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.875rem;
}

.composition-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-subtle);
}

.composition-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.625rem;
}

.avatar-shell {
  position: relative;
  display: flex;
  width: 2.5rem;
  height: 2.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.avatar-meta {
  display: flex;
  flex: 1;
  flex-direction: column;
}

.avatar-name {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.avatar-status {
  font-size: 0.75rem;
  color: var(--color-muted);
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.nav-item {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border: 1px solid transparent;
  border-radius: 0.375rem;
  background-color: transparent;
  padding: 0.4375rem 0.625rem;
  font-size: 0.8125rem;
  color: var(--color-ink);
  cursor: pointer;
  transition: background-color 0.15s ease;

  &:hover {
    background-color: var(--color-hover);
  }

  &.is-active {
    border-color: var(--color-line-soft);
    background-color: var(--color-surface);
    font-weight: 600;
  }
}

.nav-item-left {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.nav-item-icon {
  width: 1rem;
  height: 1rem;
  color: var(--color-muted);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
