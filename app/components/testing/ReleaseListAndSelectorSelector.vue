<script setup lang="ts" vapor>
import type { IListFetchFnc } from '#layers/ui/app/components/List/types/list-fetch.type'

const ready = ref(false)

const options = [
  { id: 1, label: 'Alpha' },
  { id: 2, label: 'Beta' },
  { id: 3, label: 'Gamma' },
]
const multiOptions = [
  ...options,
  { id: 4, label: 'Delta' },
  { id: 5, label: 'Echo' },
]

// Clearable
const clearableValue = ref<number | null>()
const clears = ref(0)
const lockedValue = ref(2)

// Not clearable: picking the selected option again keeps it
const pinnedValue = ref<number>()

// Multi
const multiValue = ref<number[]>([])

// Search, keyboard, opening and closing
const searchValue = ref<{ id: number, label: string }>()
const search = ref('')

// Async options: every request waits for a resolve button
type IPendingRequest = {
  id: number
  search: string
  resolve: (payload: { data: Array<{ id: string, label: string }>, count: number }) => void
}

const pending = ref<IPendingRequest[]>([])
const requests = ref<Array<{ id: number, search: string }>>([])
const asyncValue = ref<string>()

const loadData: { fnc: IListFetchFnc } = {
  fnc: ({ search: term }) => new Promise(resolve => {
    const request = { id: requests.value.length + 1, search: term ?? '' }
    requests.value = [...requests.value, request]
    pending.value = [...pending.value, { ...request, resolve }]
  }),
}

// Row labels name their request and contain the search, so the local filter keeps them
function resolveRequest(which: 'newest' | 'oldest') {
  const request = which === 'newest' ? pending.value.at(-1) : pending.value[0]

  if (!request) {
    return
  }

  pending.value = pending.value.filter(item => item !== request)
  const prefix = request.search ? `${request.search} ` : ''
  const data = [1, 2, 3].map(index => ({
    id: `${request.id}-${index}`,
    label: `${prefix}row ${index} of request ${request.id}`,
  }))
  request.resolve({ data, count: data.length })
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-6 p-4"
    data-testid="release-selector"
    :data-ready="ready"
  >
    <h1 data-testid="selector-heading">
      Selector: clearing, multi selection, search, keyboard, states and async options
    </h1>

    <div
      class="w-[280px]"
      data-testid="clearable"
    >
      <p>Clearable single Selector with empty-value null: the clear button writes null and emits clear.</p>
      <Selector
        v-model="clearableValue"
        :options
        :empty-value="null"
        emit-key
        clearable
        label="Clearable"
        data-testid="clearable-selector"
        @clear="clears++"
      />
      <output data-testid="clearable-value">{{ clearableValue === undefined ? 'undefined' : JSON.stringify(clearableValue) }}</output>
      <output data-testid="clearable-clears">{{ clears }}</output>
    </div>

    <div
      class="w-[280px]"
      data-testid="pinned"
    >
      <p>Single Selector without clearable: picking the selected option again keeps it and closes the menu.</p>
      <Selector
        v-model="pinnedValue"
        :options
        emit-key
        label="Not clearable"
        data-testid="pinned-selector"
      />
      <output data-testid="pinned-value">{{ pinnedValue === undefined ? 'undefined' : JSON.stringify(pinnedValue) }}</output>
    </div>

    <div
      class="w-[320px]"
      data-testid="multi"
    >
      <p>Multi Selector: the menu stays open while picking, and every pick becomes a chip.</p>
      <Selector
        v-model="multiValue"
        :options="multiOptions"
        multi
        emit-key
        no-sort
        label="Multi"
        data-testid="multi-selector"
      />
      <output data-testid="multi-value">{{ JSON.stringify(multiValue) }}</output>
    </div>

    <div
      class="w-[280px]"
      data-testid="search"
    >
      <p>Searchable Selector, also used for the keyboard, opening and closing.</p>
      <button
        type="button"
        data-testid="before-search"
      >
        Before the Selector
      </button>
      <Selector
        v-model="searchValue"
        v-model:search="search"
        :options
        label="Search"
        data-testid="search-selector"
      />
      <button
        type="button"
        data-testid="after-search"
      >
        After the Selector
      </button>
      <output data-testid="search-value">{{ searchValue === undefined ? 'undefined' : JSON.stringify(searchValue) }}</output>
      <output data-testid="search-term">{{ search }}</output>
    </div>

    <div
      class="flex flex-col gap-2 w-[280px]"
      data-testid="states"
    >
      <p>Disabled and readonly Selectors with a value: they never open, and show no dropdown or clear button.</p>
      <Selector
        v-model="lockedValue"
        :options
        emit-key
        clearable
        disabled
        label="Disabled"
        data-testid="disabled-selector"
      />
      <Selector
        v-model="lockedValue"
        :options
        emit-key
        clearable
        readonly
        label="Readonly"
        data-testid="readonly-selector"
      />
      <Selector
        v-model="lockedValue"
        :options
        emit-key
        clearable
        label="Editable twin"
        data-testid="editable-selector"
      />
    </div>

    <div
      class="w-[320px]"
      data-testid="async"
    >
      <p>Selector with loadData: requests wait for the buttons below.</p>
      <Selector
        v-model="asyncValue"
        :options="[]"
        :load-data
        emit-key
        label="Async options"
        data-testid="async-selector"
      >
        <!-- Inside the menu, so resolving does not count as a click outside -->
        <template #menu-below>
          <div
            class="flex gap-2 p-2"
          >
            <button
              type="button"
              data-testid="resolve-newest"
              @click="resolveRequest('newest')"
            >
              Resolve newest
            </button>
            <button
              type="button"
              data-testid="resolve-oldest"
              @click="resolveRequest('oldest')"
            >
              Resolve oldest
            </button>
          </div>
        </template>
      </Selector>
      <output data-testid="async-requests">{{ JSON.stringify(requests) }}</output>
      <output data-testid="async-pending">{{ pending.length }}</output>
      <output data-testid="async-value">{{ asyncValue ?? 'none' }}</output>
    </div>
  </section>
</template>
