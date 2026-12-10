<script setup lang="ts">
import type { PropType } from 'vue'
import type { INotification } from '#layers/ui/app/components/Notification/types/notification.type'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { useNotificationStore } from '#layers/ui/app/components/Notification/stores/notification.store'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type NotificationsPlacement
  = | 'top-left'
    | 'top'
    | 'top-right'
    | 'left'
    | 'right'
    | 'bottom-left'
    | 'bottom'
    | 'bottom-right'

type NotificationKind = 'primary' | 'secondary' | 'positive' | 'warning' | 'negative' | 'info'

type NotificationsState = {
  placement: NotificationsPlacement
  type: NotificationKind
  title: string
  subtitle: string
  timeout: number
  removeNotificationsAfterSuccess: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'notifications')!

useHead({ title: meta.name })

const notificationStore = useNotificationStore()
const { notifications } = storeToRefs(notificationStore)

onBeforeUnmount(() => {
  notificationStore.removeAllNotifications()
})

const defaults: NotificationsState = {
  placement: 'top-right',
  type: 'positive',
  title: 'Deployment complete',
  subtitle: 'Version 2.4.0 is live across all regions.',
  timeout: 3000,
  removeNotificationsAfterSuccess: false,
}

const presets: PlaygroundPreset<NotificationsState>[] = [
  {
    id: 'positive-top-right',
    label: 'Success · Top right',
    props: {
      placement: 'top-right',
      type: 'positive',
      title: 'Deployment complete',
      subtitle: 'Version 2.4.0 is live across all regions.',
      timeout: 3000,
      removeNotificationsAfterSuccess: false,
    },
  },
  {
    id: 'warning-top',
    label: 'Warning · Top',
    props: {
      placement: 'top',
      type: 'warning',
      title: 'Rate limit approaching',
      subtitle: '85% of hourly quota consumed.',
      timeout: 5000,
      removeNotificationsAfterSuccess: false,
    },
  },
  {
    id: 'negative-bottom-right',
    label: 'Error · Sticky',
    props: {
      placement: 'bottom-right',
      type: 'negative',
      title: 'Webhook delivery failed',
      subtitle: 'Endpoint returned HTTP 503.',
      timeout: 0,
      removeNotificationsAfterSuccess: false,
    },
  },
  {
    id: 'info-bottom-left',
    label: 'Info · Bottom left',
    props: {
      placement: 'bottom-left',
      type: 'info',
      title: 'Background sync queued',
      subtitle: 'Estimated completion: 12 seconds.',
      timeout: 3000,
      removeNotificationsAfterSuccess: false,
    },
  },
]

const controls: PlaygroundControl<NotificationsState>[] = [
  {
    key: 'placement',
    type: 'select',
    options: [
      { label: 'top-left', value: 'top-left' },
      { label: 'top', value: 'top' },
      { label: 'top-right', value: 'top-right' },
      { label: 'left', value: 'left' },
      { label: 'right', value: 'right' },
      { label: 'bottom-left', value: 'bottom-left' },
      { label: 'bottom', value: 'bottom' },
      { label: 'bottom-right', value: 'bottom-right' },
    ],
  },
  {
    key: 'type',
    type: 'select',
    options: [
      { label: 'positive', value: 'positive' },
      { label: 'info', value: 'info' },
      { label: 'warning', value: 'warning' },
      { label: 'negative', value: 'negative' },
      { label: 'primary', value: 'primary' },
      { label: 'secondary', value: 'secondary' },
    ],
  },
  { key: 'title', type: 'text' },
  { key: 'subtitle', type: 'text' },
  { key: 'timeout', type: 'number', min: 0, max: 15000, step: 500 },
  { key: 'removeNotificationsAfterSuccess', type: 'boolean' },
]

const callbackLog = ref<{ id: number, text: string }[]>([])
let callbackSeq = 0
let burstRound = 0

function pushCallbackLog(text: string) {
  callbackSeq += 1
  callbackLog.value = [{ id: callbackSeq, text }, ...callbackLog.value].slice(0, 6)
}

const ToastActionBar = markRaw(defineComponent({
  name: 'ToastActionBar',
  props: {
    notification: {
      type: Object as PropType<INotification>,
      required: true,
    },
    onApprove: {
      type: Function as PropType<(id: INotification['id']) => void>,
      required: true,
    },
    onDismiss: {
      type: Function as PropType<(id: INotification['id']) => void>,
      required: true,
    },
  },
  setup(props) {
    return () => h('div', {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        paddingTop: '0.375rem',
      },
    }, [
      h('button', {
        type: 'button',
        style: {
          borderRadius: '0.375rem',
          border: '1px solid currentColor',
          background: 'transparent',
          color: 'inherit',
          padding: '0.2rem 0.6rem',
          fontSize: '0.75rem',
          fontWeight: '600',
          cursor: 'pointer',
        },
        onClick: () => props.onApprove(props.notification.id),
      }, 'Approve rollout'),
      h('button', {
        type: 'button',
        style: {
          borderRadius: '0.375rem',
          border: 'none',
          background: 'transparent',
          color: 'inherit',
          opacity: '0.8',
          padding: '0.2rem 0.45rem',
          fontSize: '0.75rem',
          cursor: 'pointer',
        },
        onClick: () => props.onDismiss(props.notification.id),
      }, 'Dismiss'),
    ])
  },
}))

const {
  state,
  activePresetId,
  isIsolated,
  events,
  syncedUrl,
  applyPreset,
  setProp,
  reset,
  toggleIsolated,
  logEvent,
  clearEvents,
} = usePlaygroundState({
  tag: 'Notifications',
  defaults,
  presets,
  controls,
})

const customCodeSnippet = computed(() => {
  const payloadLines = [
    `  title: '${state.title || 'Notification'}',`,
    ...(state.subtitle ? [`  subtitle: '${state.subtitle}',`] : []),
    `  type: '${state.type}',`,
    `  timeout: ${state.timeout},`,
    ...(state.removeNotificationsAfterSuccess ? ['  removeNotificationsAfterSuccess: true,'] : []),
  ]

  return [
    `<Notifications placement="${state.placement}" />`,
    '',
    'notify({',
    ...payloadLines,
    '})',
  ].join('\n')
})

function sendConfiguredNotification() {
  const title = state.title || 'Notification'

  notify({
    title,
    subtitle: state.subtitle || undefined,
    type: state.type,
    timeout: state.timeout,
    removeNotificationsAfterSuccess: state.removeNotificationsAfterSuccess,
  })
  logEvent('notify', { type: state.type, title })
}

function triggerBurstQueue() {
  burstRound += 1
  const batch = [
    {
      title: `Build #${410 + burstRound} started`,
      subtitle: 'Compiling client and server bundles.',
      type: 'info' as const,
      timeout: Math.max(state.timeout, 3500),
    },
    {
      title: `Slow query detected (#${burstRound})`,
      subtitle: 'p95 exceeded 450ms on reports-worker.',
      type: 'warning' as const,
      timeout: Math.max(state.timeout, 4500),
    },
    {
      title: `Migrations applied (#${burstRound})`,
      subtitle: '3 pending scripts completed cleanly.',
      type: 'positive' as const,
      timeout: Math.max(state.timeout, 5500),
    },
  ]

  for (const item of batch) {
    notify(item)
  }

  logEvent('burst-queue', batch.length)
}

function triggerDuplicateBurst() {
  for (let i = 0; i < 3; i += 1) {
    notify({
      title: 'Autosave synced',
      subtitle: 'Identical toasts coalesce into a single counter badge.',
      type: 'info',
      timeout: Math.max(state.timeout, 4000),
    })
  }

  logEvent('dedupe-burst', 3)
}

function triggerActionableNotification() {
  const releaseTag = `v2.${4 + callbackSeq}.0`

  notify({
    title: `Approval needed: ${releaseTag}`,
    subtitle: 'Sticky toast (timeout: 0) with embedded componentBelow actions.',
    type: 'warning',
    timeout: 0,
    componentBelow: {
      component: ToastActionBar,
      props: {
        onApprove: (id: INotification['id']) => {
          notificationStore.removeNotification(id)
          pushCallbackLog(`Approved ${releaseTag}`)
          logEvent('toast-approve', releaseTag)
        },
        onDismiss: (id: INotification['id']) => {
          notificationStore.removeNotification(id)
          pushCallbackLog(`Dismissed ${releaseTag}`)
          logEvent('toast-dismiss', releaseTag)
        },
      },
    },
  })

  logEvent('notify-actionable', releaseTag)
}

function clearAll() {
  notificationStore.removeAllNotifications()
  logEvent('clear')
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
    :code-snippet="customCodeSnippet"
    :synced-url
    :events
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof NotificationsState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stage-stack">
      <div class="trigger-row">
        <Btn
          data-testid="demo-notifications-trigger"
          label="Send notification"
          preset="ADD"
          no-uppercase
          @click="sendConfiguredNotification"
        />
        <Btn
          data-testid="demo-notifications-clear"
          label="Clear all"
          size="sm"
          outlined
          no-uppercase
          :disabled="notifications.length === 0"
          @click="clearAll"
        />
      </div>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        Active: {{ notifications.length }} · placement: {{ state.placement }}
      </span>

      <Notifications
        data-testid="demo-notifications"
        :placement="state.placement"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="queue-and-actions"
        title="Burst queue & actionable notifications"
        description="Stack multiple toasts at once, test duplicate counter coalescing, and embed interactive action callbacks via componentBelow."
      >
        <div class="queue-layout">
          <div class="queue-controls">
            <Btn
              label="Trigger 3-toast burst"
              preset="ADD"
              size="sm"
              outlined
              no-uppercase
              @click="triggerBurstQueue"
            />
            <Btn
              label="Trigger duplicate ×3"
              icon="i-material-symbols:layers-outline-rounded"
              size="sm"
              outlined
              no-uppercase
              @click="triggerDuplicateBurst"
            />
            <Btn
              label="Send actionable sticky toast"
              preset="LAUNCH"
              size="sm"
              outlined
              no-uppercase
              @click="triggerActionableNotification"
            />
          </div>

          <div class="callback-log">
            <div class="callback-log-head">
              <span class="callback-log-title">Action callback log</span>
              <Btn
                v-if="callbackLog.length > 0"
                label="Clear log"
                size="xs"
                no-uppercase
                @click="callbackLog = []"
              />
            </div>

            <p
              v-if="callbackLog.length === 0"
              class="callback-log-empty"
            >
              Send an actionable sticky toast and click Approve or Dismiss inside the notification to record callbacks here.
            </p>

            <ul
              v-else
              class="callback-log-list"
            >
              <li
                v-for="entry in callbackLog"
                :key="entry.id"
                class="callback-log-item"
              >
                #{{ entry.id }} · {{ entry.text }}
              </li>
            </ul>
          </div>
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

.trigger-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.625rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.queue-layout {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.queue-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.625rem;
}

.callback-log {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border: 1px solid var(--color-line-soft);
  border-radius: 0.5rem;
  background-color: var(--color-surface-alt);
  padding: 0.75rem 0.875rem;
}

.callback-log-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.callback-log-title {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-subtle);
}

.callback-log-empty {
  font-size: 0.8125rem;
  color: var(--color-muted);
}

.callback-log-list {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin: 0;
  padding-left: 1rem;
}

.callback-log-item {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-ink);
}
</style>
