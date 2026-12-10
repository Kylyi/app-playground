<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type UILinkState = {
  label: string
  to: string
  href: string
  external: boolean
  disabled: boolean
  exact: boolean
  noActiveLink: boolean
  target: '' | '_self' | '_blank'
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'ui-link')!

useHead({ title: meta.name })

const localePath = useLocalePath()

const defaults: UILinkState = {
  label: 'Go to Btn page',
  to: '/components/btn',
  href: '',
  external: false,
  disabled: false,
  exact: false,
  noActiveLink: false,
  target: '',
}

const presets: PlaygroundPreset<UILinkState>[] = [
  {
    id: 'internal',
    label: 'Internal route',
    props: {
      label: 'Go to Btn page',
      to: '/components/btn',
      href: '',
      external: false,
      disabled: false,
      exact: false,
      noActiveLink: false,
      target: '',
    },
  },
  {
    id: 'active',
    label: 'Active (current page)',
    props: {
      label: 'Current UILink page',
      to: '/components/ui-link',
      href: '',
      external: false,
      disabled: false,
      exact: true,
      noActiveLink: false,
      target: '',
    },
  },
  {
    id: 'external',
    label: 'External URL',
    props: {
      label: 'Nuxt Documentation',
      to: '',
      href: 'https://nuxt.com',
      external: true,
      disabled: false,
      exact: false,
      noActiveLink: false,
      target: '_blank',
    },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: {
      label: 'Disabled link',
      to: '/components/btn',
      href: '',
      external: false,
      disabled: true,
      exact: false,
      noActiveLink: false,
      target: '',
    },
  },
  {
    id: 'no-active',
    label: 'No active state',
    props: {
      label: 'Suppress active state',
      to: '/components/ui-link',
      href: '',
      external: false,
      disabled: false,
      exact: false,
      noActiveLink: true,
      target: '',
    },
  },
]

const controls: PlaygroundControl<UILinkState>[] = [
  { key: 'label', type: 'text' },
  { key: 'to', type: 'text', placeholder: '/components/btn' },
  { key: 'href', type: 'text', placeholder: 'https://...' },
  {
    key: 'target',
    type: 'select',
    options: [
      { label: 'Default', value: '' },
      { label: '_self', value: '_self' },
      { label: '_blank', value: '_blank' },
    ],
  },
  { key: 'external', type: 'boolean' },
  { key: 'disabled', type: 'boolean' },
  { key: 'exact', type: 'boolean' },
  { key: 'noActiveLink', type: 'boolean' },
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
  tag: 'UILink',
  defaults,
  presets,
  controls,
})

const resolvedTo = computed(() => {
  const raw = (state.to ?? '').trim()
  if (!raw) {
    return undefined
  }
  if (state.external || raw.startsWith('#') || /^[a-z][\w+.-]*:/i.test(raw)) {
    return raw
  }

  return localePath({ path: raw })
})

function handleLinkClick() {
  logEvent('click', state.to || state.href)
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
    @update-prop="setProp($event.key as keyof UILinkState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="ui-link-stage">
      <UILink
        v-slot="{ href, isActive, isExactActive }"
        data-testid="demo-ui-link"
        class="demo-ui-link"
        :to="resolvedTo"
        :href="state.href || undefined"
        :external="state.external"
        :disabled="state.disabled"
        :exact="state.exact"
        :no-active-link="state.noActiveLink"
        :target="state.target || undefined"
        @click="handleLinkClick"
      >
        <span>{{ state.label }}</span>
        <span
          class="model-readout"
          data-testid="model-value"
        >
          ({{ href ?? 'none' }} · active: {{ isActive }} · exact: {{ isExactActive }})
        </span>
      </UILink>
    </div>

    <template #sections>
      <PlaygroundSection
        id="states"
        title="Link states"
        description="Side-by-side comparison of localized active, suppressed-active, external, and disabled links."
      >
        <div class="link-states-row">
          <UILink
            class="demo-ui-link"
            :to="localePath({ path: '/components/ui-link' })"
            exact
          >
            Active exact link
          </UILink>
          <UILink
            class="demo-ui-link"
            :to="localePath({ path: '/components/ui-link' })"
            no-active-link
          >
            Active suppressed
          </UILink>
          <UILink
            class="demo-ui-link"
            href="https://nuxt.com"
            external
            target="_blank"
          >
            External link
          </UILink>
          <UILink
            class="demo-ui-link"
            :to="localePath({ path: '/components/btn' })"
            disabled
          >
            Disabled link
          </UILink>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.ui-link-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.demo-ui-link {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9375rem;
  font-weight: 500;
  color: var(--color-primary-ink);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;

  &[data-disabled='true'] {
    color: var(--color-subtle);
    text-decoration: none;
    cursor: not-allowed;
    pointer-events: none;
  }

  &.router-link-active {
    font-weight: 700;
  }
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--color-subtle);
  text-decoration: none;
}

.link-states-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.5rem;
}
</style>
