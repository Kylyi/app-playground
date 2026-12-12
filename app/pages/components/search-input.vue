<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type SearchInputState = {
  label: string
  placeholder: string
  hint: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  debounce: number
  clearable: boolean
  loading: boolean
  noBorder: boolean
  disabled: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'search-input')!

useHead({ title: meta.name })

const searchQuery = ref('gentl')

const defaults: SearchInputState = {
  label: '',
  placeholder: 'Search components...',
  hint: '',
  size: 'md',
  layout: 'regular',
  debounce: 0,
  clearable: true,
  loading: false,
  noBorder: false,
  disabled: false,
  readonly: false,
}

const presets: PlaygroundPreset<SearchInputState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      label: '',
      placeholder: 'Search components...',
      size: 'md',
      debounce: 0,
      loading: false,
      noBorder: false,
      disabled: false,
    },
  },
  {
    id: 'debounced',
    label: 'Debounced (300ms)',
    props: {
      label: 'Filter directory',
      placeholder: 'Type to search...',
      hint: 'Emits update:modelValue after 300ms of inactivity.',
      debounce: 300,
    },
  },
  {
    id: 'loading',
    label: 'Loading',
    props: {
      label: 'Live search',
      placeholder: 'Querying results...',
      loading: true,
    },
  },
  {
    id: 'compact-borderless',
    label: 'Compact borderless',
    props: {
      label: '',
      placeholder: 'Quick filter...',
      size: 'sm',
      noBorder: true,
    },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: {
      label: 'Search disabled',
      disabled: true,
    },
  },
]

const controls: PlaygroundControl<SearchInputState>[] = [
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
  { key: 'debounce', type: 'number', min: 0, step: 100 },
  { key: 'clearable', type: 'boolean' },
  { key: 'loading', type: 'boolean' },
  { key: 'noBorder', type: 'boolean' },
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
  tag: 'SearchInput',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: string | number | null | undefined) {
  searchQuery.value = String(val ?? '')
  logEvent('update:modelValue', searchQuery.value)
}

// Section: Live debounced catalog filter with simulated async lookup
type CatalogItem = {
  id: string
  name: string
  category: string
  status: 'Stable' | 'Beta'
  keywords: string
}

const CATALOG_ITEMS: CatalogItem[] = [
  { id: 'auth', name: 'SSO Identity Bridge', category: 'Security', status: 'Stable', keywords: 'saml oidc login' },
  { id: 'billing', name: 'Usage Metering Engine', category: 'Billing', status: 'Stable', keywords: 'invoice stripe currency' },
  { id: 'audit', name: 'Immutable Audit Stream', category: 'Security', status: 'Stable', keywords: 'compliance logs export' },
  { id: 'sync', name: 'Realtime Workspace Sync', category: 'Collaboration', status: 'Beta', keywords: 'websocket presence live' },
  { id: 'reports', name: 'Scheduled PDF Reports', category: 'Analytics', status: 'Stable', keywords: 'cron export dashboard' },
  { id: 'webhooks', name: 'Signed Webhook Relay', category: 'Integrations', status: 'Stable', keywords: 'hmac retry events' },
  { id: 'vapor', name: 'Vapor Renderer Bridge', category: 'Runtime', status: 'Beta', keywords: 'vue performance compiler' },
  { id: 'i18n', name: 'Locale Format Registry', category: 'Platform', status: 'Stable', keywords: 'temporal timezone currency' },
]

const catalogQuery = ref('')
const appliedQuery = ref('')
const isCatalogLoading = ref(false)
let loadingTimer: ReturnType<typeof setTimeout> | undefined

watch(catalogQuery, nextQuery => {
  if (loadingTimer) {
    clearTimeout(loadingTimer)
  }

  isCatalogLoading.value = true
  loadingTimer = setTimeout(() => {
    appliedQuery.value = (nextQuery ?? '').trim().toLowerCase()
    isCatalogLoading.value = false
  }, 180)
})

onScopeDispose(() => {
  if (loadingTimer) {
    clearTimeout(loadingTimer)
  }
})

const filteredCatalog = computed(() => {
  if (!appliedQuery.value) {
    return CATALOG_ITEMS
  }

  return CATALOG_ITEMS.filter(item =>
    `${item.name} ${item.category} ${item.status} ${item.keywords}`.toLowerCase().includes(appliedQuery.value),
  )
})

function clearCatalogFilter() {
  catalogQuery.value = ''
  appliedQuery.value = ''
  isCatalogLoading.value = false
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
    @update-prop="setProp($event.key as keyof SearchInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <SearchInput
        data-testid="demo-search-input"
        :model-value="searchQuery"
        :label="state.label || undefined"
        :placeholder="state.placeholder"
        :hint="state.hint || undefined"
        :size="state.size"
        :layout="state.layout"
        :debounce="state.debounce"
        :clearable="state.clearable"
        :loading="state.loading"
        :no-border="state.noBorder"
        :disabled="state.disabled"
        :readonly="state.readonly"
        @update:model-value="handleUpdate"
        @enter="logEvent('enter', searchQuery)"
        @clear="logEvent('clear')"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(searchQuery) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="live-debounced-filter"
        title="Live debounced catalog filter"
        description="Debounce queries by 250ms, display the built-in loading spinner during simulated lookups, and clear empty results in one click."
      >
        <div class="filter-workflow">
          <div class="filter-header">
            <SearchInput
              v-model="catalogQuery"
              placeholder="Filter modules by name, category, or keyword (e.g. security, beta, stripe)..."
              :debounce="250"
              :loading="isCatalogLoading"
              :autofocus="false"
            />
            <div class="filter-meta">
              <span class="model-readout">
                showing {{ filteredCatalog.length }} of {{ CATALOG_ITEMS.length }} modules
                <template v-if="isCatalogLoading"> · searching...</template>
              </span>
              <Btn
                v-if="catalogQuery || appliedQuery"
                label="Clear filter"
                size="xs"
                outlined
                no-uppercase
                @click="clearCatalogFilter"
              />
            </div>
          </div>

          <ul
            v-if="filteredCatalog.length"
            class="catalog-list"
          >
            <li
              v-for="item in filteredCatalog"
              :key="item.id"
              class="catalog-row"
            >
              <div class="catalog-main">
                <span class="catalog-name">{{ item.name }}</span>
                <span class="catalog-category">{{ item.category }}</span>
              </div>
              <span
                class="catalog-status"
                :class="item.status === 'Beta' ? 'is-beta' : 'is-stable'"
              >
                {{ item.status }}
              </span>
            </li>
          </ul>

          <div
            v-else
            class="catalog-empty"
          >
            <span>No modules match "{{ appliedQuery }}".</span>
            <Btn
              label="Clear filter"
              size="xs"
              outlined
              no-uppercase
              @click="clearCatalogFilter"
            />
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

.filter-workflow {
  display: flex;
  width: 100%;
  max-width: 38rem;
  flex-direction: column;
  gap: 0.75rem;
}

.filter-header {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.filter-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.catalog-list {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.catalog-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.5rem 0.75rem;
}

.catalog-main {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.5rem;
}

.catalog-name {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-ink);
}

.catalog-category {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.catalog-status {
  border-radius: 999px;
  padding: 0.125rem 0.5rem;
  font-size: 0.6875rem;
  font-weight: 600;

  &.is-stable {
    background-color: var(--color-surface-muted);
    color: var(--color-ink);
  }

  &.is-beta {
    background-color: color-mix(in srgb, var(--color-primary) 16%, transparent);
    color: var(--color-primary-ink);
  }
}

.catalog-empty {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-radius: 0.5rem;
  border: 1px dashed var(--color-line-soft);
  padding: 1rem;
  font-size: 0.8125rem;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
