<script setup lang="ts" vapor>
import { ComparatorEnum } from '$comparatorEnum'
import { FilterItem } from '#layers/utilities/app/models/filter-item.model'
import type { ITableFetchPayload } from '#layers/ui/app/components/Table/types/table-fetch-payload.type'
import type { TableExpose } from '#layers/ui/app/components/Table/functions/table-get-exposed'
import type { TableFeature } from '#layers/ui/app/components/Table/types/table-feature.type'
import { TableColumn } from '#layers/ui/app/components/Table/models/table-column.model'

type IRequest = { skip: number, take: number, search: string, at: number }

const route = useRoute()
const localePath = useLocalePath()
const table = useTemplateRef<TableExpose>('table')
const ready = ref(false)

const isStatic = route.query.static === 'true'
// Ready during setup with a saved state ~ `?saved=true`: parent rows, a loadData that waits for a change
const isSaved = route.query.saved === 'true'
const isEmpty = route.query.empty === 'true'
const noHeader = route.query.noHeader === 'true'
const isZone = route.query.zone === 'true'
// A custom URL reader ~ `?customExtract=true`: the page comes from `page`, not from `skip`
function extractPaginationFromUrl(params: URLSearchParams) {
  const page = params.get('page')

  return page ? { skip: (Number(page) - 1) * 10, take: 10 } : { skip: undefined, take: undefined }
}

const modifiers = {
  useUrl: route.query.url === 'true',
  autoSaveSchema: isSaved,
  ...(route.query.customExtract === 'true' && { extractPaginationFromUrl }),
}
const features: TableFeature[] = route.query.exportOnly === 'true'
  ? ['export']
  : isZone ? ['search', 'export', 'filterChips'] : ['search', 'export']
const paginationConfig = isStatic || route.query.infinite === 'true'
  ? { enabled: false, pageSize: 10 }
  : { enabled: true, pageSize: 10, options: [10, 25] }

const ALL_ROWS = Array.from({ length: 83 }, (_, id) => ({ id, name: `Item ${id}`, group: `Group ${id % 3}` }))
const columns = [
  new TableColumn({ field: 'name', label: 'Name', dataType: 'string', width: '240px', searchable: true }),
  new TableColumn({ field: 'group', label: 'Group', dataType: 'string', width: '240px' }),
]

// Exposed `applyQueryParams` ~ `?applyQuery=true`: a hidden column it shows again
// on replace, and a hidden non-interactive one it must leave hidden
const isApplyQuery = route.query.applyQuery === 'true'

if (isApplyQuery) {
  columns.push(
    new TableColumn({ field: 'id', label: 'Id', dataType: 'number', width: '80px', hidden: true }),
    new TableColumn({ field: 'secret', label: 'Secret', dataType: 'string', width: '80px', hidden: true, nonInteractive: true }),
  )
}

const CREATED_AT = '2026-11-20T23:30:00Z'

// An instant column ~ `?zone=true`: the server formats it in its zone, a browser elsewhere in its own once mounted.
// Its filter chip and total format the same instant, so each must follow the display zone too.
if (isZone) {
  columns.push(new TableColumn({
    field: 'created',
    label: 'Created',
    dataType: 'datetime',
    width: '160px',
    filters: [new FilterItem({ id: 'created-from', field: 'created', comparator: ComparatorEnum.GREATER_THAN_OR_EQUAL, dataType: 'datetime', value: CREATED_AT })],
  }))
}

const totals = isZone
  ? [{ field: 'created', label: 'Latest', dataType: 'datetime' as const, value: CREATED_AT }]
  : undefined

const staticRows = ALL_ROWS.slice(0, 20).map(row => ({ ...row, created: CREATED_AT }))

// Recorder ~ every request with its payload and the page time it started at
const requests = ref<IRequest[]>([])
// The query params of the last request, which carry the query builder (`qb`)
const lastQueryParams = ref('')
const aborted = ref(0)
const pending = ref(0)
const lastInputAt = ref(0)
// A parent may start with its own search ~ `?initialSearch=`
const search = ref(String(route.query.initialSearch ?? ''))
const holdNext = ref(route.query.holdInitial === 'true')
const releasers: Array<() => void> = []
let settledCount = 0

// Incremented when the server calls `loadData` ~ the payload carries it to the client
const serverCalls = useState('release-table-core-server-calls', () => 0)

const store = computed(() => table.value?.store())
const loadedIds = computed(() => store.value?.rows.value.map(row => row.id) ?? [])
const currentPage = computed(() => store.value?.currentPage.value ?? '')

const loadData = {
  payloadKey: 'data',
  fnc: async ({ tableData, queryParams }: ITableFetchPayload, context?: { signal?: AbortSignal }) => {
    if (import.meta.server) {
      serverCalls.value++

      return { count: 0, data: [] }
    }

    const { skip, take } = tableData.pagination
    const query = tableData.search ?? ''
    lastQueryParams.value = queryParams?.toString() ?? ''
    requests.value.push({ skip, take, search: query, at: Math.round(performance.now()) })
    // Counts the requests aborted while they ran (a settled request's signal may abort later)
    let isSettled = false
    context?.signal?.addEventListener('abort', () => {
      if (!isSettled) {
        aborted.value++
      }
    })
    pending.value++

    // Holds are client-only, nothing may stay pending on the server
    if (holdNext.value) {
      holdNext.value = false
      await new Promise<void>(resolve => releasers.push(resolve))
    }

    await new Promise(resolve => setTimeout(resolve, 50))
    pending.value--
    isSettled = true
    // On `window`, so a request released after this page was left is still observable
    settledCount++
    Object.assign(window, { __tableCoreSettled: settledCount })

    const matching = isEmpty
      ? []
      : ALL_ROWS.filter(row => row.name.toLowerCase().includes(query.toLowerCase()))

    return { count: matching.length, data: matching.slice(skip, skip + take) }
  },
}

const tableRows = isStatic ? staticRows : isSaved ? ALL_ROWS : undefined
const tableLoadData = isStatic ? undefined : isSaved ? { ...loadData, immediate: false } : loadData

function release() {
  releasers.shift()?.()
}

onMounted(() => {
  // The test releases a held request after this page was left, too
  Object.assign(window, { __releaseTableCoreRequest: release })
  document.addEventListener('input', () => lastInputAt.value = Math.round(performance.now()), true)
  ready.value = true
})
</script>

<template>
  <section
    id="rows"
    data-testid="table-core"
    :data-ready="ready"
  >
    <div flex="~ gap-2 items-center wrap">
      <button
        data-example-control
        @click="holdNext = true"
      >
        Hold next request
      </button>
      <button
        data-example-control
        :disabled="!pending"
        @click="release"
      >
        Release pending request
      </button>
      <button
        data-example-control
        @click="search = 'Item 7'"
      >
        Set search Item 7
      </button>
      <button
        data-example-control
        @click="search = ''"
      >
        Clear search
      </button>
      <NuxtLink
        data-example-control
        :to="localePath({ path: '/vapor-button' })"
      >
        Leave table page
      </NuxtLink>
      <template v-if="isApplyQuery">
        <button
          data-example-control
          @click="table?.applyQueryParams({ params: 'search=Item' })"
        >
          Apply replaced query
        </button>
        <button
          data-example-control
          @click="table?.applyQueryParams({ params: 'take=20&skip=60' })"
        >
          Apply page query
        </button>
        <button
          data-example-control
          @click="table?.applyQueryParams({ params: 'search=Item 2&skip=0', extend: true })"
        >
          Apply extended query
        </button>
      </template>
    </div>
    <output
      data-example-output
      aria-label="Loaded ids"
      data-testid="loaded-ids"
    >{{ JSON.stringify(loadedIds) }}</output>
    <output
      data-example-output
      aria-label="Requests"
      data-testid="requests"
    >{{ JSON.stringify(requests) }}</output>
    <output
      data-example-output
      aria-label="Search model"
      data-testid="search-model"
    >{{ JSON.stringify(search) }}</output>
    <output
      data-example-output
      aria-label="Pending"
      data-testid="pending"
    >{{ pending }}</output>
    <output
      data-example-output
      aria-label="Current page"
      data-testid="current-page"
    >{{ currentPage }}</output>
    <output
      v-if="isApplyQuery"
      data-example-output
      aria-label="Last query params"
      data-testid="last-query-params"
    >{{ lastQueryParams }}</output>
    <output
      data-example-output
      aria-label="Aborted"
      data-testid="aborted"
    >{{ aborted }}</output>
    <output
      data-example-output
      aria-label="Last input at"
      data-testid="last-input-at"
    >{{ lastInputAt }}</output>
    <!-- Shown after mount, so the server and the hydrating client render the same text -->
    <output
      data-example-output
      aria-label="Server calls"
      data-testid="server-calls"
    >{{ ready ? serverCalls : '' }}</output>
    <Table
      ref="table"
      v-model:search="search"
      data-testid="table"
      :columns
      :rows="tableRows"
      :load-data="tableLoadData"
      :totals
      :storage-key="isSaved ? 'ReleaseTableCoreSaved' : null"
      :features
      :no-header
      :breakpoint="1"
      :split-rows="[]"
      :auto-fit="{ onInit: false }"
      :pagination-config
      :modifiers
      :scroller-config="{ rowHeight: 32 }"
      :ui="{ containerClass: ({ defaults }) => [defaults.all, 'w-600px h-300px'] }"
    >
      <template
        v-if="isEmpty"
        #empty
      >
        <p data-testid="custom-empty">
          Nothing matches
        </p>
      </template>
    </Table>
    <!-- After the table, so the server HTML shows a search the table pushed to its model during setup -->
    <output
      data-example-output
      aria-label="Search model after the table"
      data-testid="search-model-after"
    >{{ JSON.stringify(search) }}</output>
  </section>
</template>
