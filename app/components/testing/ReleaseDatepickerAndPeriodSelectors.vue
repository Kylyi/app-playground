<script setup lang="ts" vapor>
const ready = ref(false)

const year = ref<Datetime>('2024-06-15T12:00:00.000Z')
const yearSelector = useTemplateRef('yearSelector')

// The test calls the exposed sync() while the menu is open. A button cannot:
// any outside click closes the menu, which syncs through before-hide anyway.
useEventListener(() => import.meta.client ? window : undefined, 'release-year-sync', () => yearSelector.value?.sync())

const month = ref<Datetime>('2024-06-15T12:00:00.000Z')

// A mid-month local instant, so a year change that keeps the day and time
// cannot pass for the start of the month
const timestamp = ref<Datetime>(toZonedDateTime('2024-06-15T12:34:00')!.epochMilliseconds)

const emptyGrid = ref<Datetime>()
const nullGrid = ref<Datetime>(null)
// `?utc=true`: a UTC grid with an empty model. Kept off the default page, whose
// tests fake only the browser's clock, so a UTC month there could differ from the server's
const showsUtcGrid = useRoute().query.utc === 'true'
const nullUtcGrid = ref<Datetime>(null)
const otherYearGrid = ref<Datetime>(toZonedDateTime('2020-03-10T12:00:00')!.epochMilliseconds)

// A `null` model shows and steps from today, like an `undefined` one
const nullYear = ref<Datetime>(null)
const nullMonth = ref<Datetime>(null)
const nullPeriod = ref<Datetime>(null)

// The start of June in Prague is still May in New York. Literal instants, so
// the server and the browser hold the same value
const zoneMonthStart = '2026-05-31T22:00:00.000Z'
const zoneMonth = ref<Datetime>(zoneMonthStart)
const zonePeriod = ref<Datetime>(Date.parse(zoneMonthStart))

// The New Year in Prague is still the old year in New York
const zoneYear = ref<Datetime>('2026-12-31T23:30:00Z')

const uncontrolledValue = ref('empty')
const clearCount = ref(0)

function formatInstant(value: Datetime, format = 'YYYY-MM-DD HH:mm:ss') {
  if (isNil(value) || value === '') {
    return 'empty'
  }

  const parsed = toZonedDateTime(value)

  return parsed ? formatDatePattern(parsed, format) : 'empty'
}

function handleUncontrolledUpdate(value: unknown) {
  uncontrolledValue.value = isNil(value) ? 'empty' : String(value)
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-period-example"
    :data-ready="ready"
  >
    <h2>YearSelector</h2>
    <button
      data-example-control
      data-testid="before-year"
    >
      Before year
    </button>
    <YearSelector
      ref="yearSelector"
      v-model="year"
      data-testid="year-selector"
      :ui="{
        containerStyle: () => ({ width: '220px' }),
        menuContainerClass: ({ defaults }) => [defaults.all, 'year-options'],
      }"
    />
    <output
      data-example-output
      data-testid="year-value"
    >{{ formatInstant(year, 'YYYY-MM-DD') }}</output>

    <h2>MonthSelector</h2>
    <button
      data-example-control
      data-testid="before-month"
    >
      Before month
    </button>
    <MonthSelector
      v-model="month"
      data-testid="month-selector"
    />
    <output
      data-example-output
      data-testid="month-value"
    >{{ formatInstant(month, 'YYYY-MM') }}</output>

    <h2>YearMonthSelector</h2>
    <YearMonthSelector
      v-model="timestamp"
      label="Timestamp period"
      data-testid="timestamp-field"
    />
    <output
      data-example-output
      data-testid="timestamp-value"
    >{{ formatInstant(timestamp) }}</output>

    <YearMonthSelector
      label="Uncontrolled period"
      value-format="year-month"
      clearable
      data-testid="uncontrolled-field"
      @update:model-value="handleUncontrolledUpdate"
      @clear="clearCount++"
    />
    <output
      data-example-output
      data-testid="uncontrolled-value"
    >{{ uncontrolledValue }}</output>
    <output
      data-example-output
      data-testid="clear-count"
    >{{ clearCount }}</output>

    <h2>MonthSelectorGrid</h2>
    <MonthSelectorGrid
      v-model="emptyGrid"
      data-testid="empty-grid"
    />
    <MonthSelectorGrid
      v-model="nullGrid"
      data-testid="null-grid"
    />
    <output
      data-example-output
      data-testid="null-grid-value"
    >{{ formatInstant(nullGrid, 'YYYY-MM-DD HH:mm') }}</output>
    <MonthSelectorGrid
      v-model="otherYearGrid"
      data-testid="other-year-grid"
    />
    <MonthSelectorGrid
      v-if="showsUtcGrid"
      v-model="nullUtcGrid"
      utc
      data-testid="null-utc-grid"
    />

    <h2>Null models</h2>
    <YearSelector
      v-model="nullYear"
      data-testid="null-year-selector"
      :ui="{ containerStyle: () => ({ width: '220px' }) }"
    />
    <output
      data-example-output
      data-testid="null-year-value"
    >{{ formatInstant(nullYear, 'YYYY') }}</output>
    <MonthSelector
      v-model="nullMonth"
      data-testid="null-month-selector"
    />
    <output
      data-example-output
      data-testid="null-month-value"
    >{{ formatInstant(nullMonth, 'YYYY-MM') }}</output>
    <YearMonthSelector
      v-model="nullPeriod"
      label="Null period"
      data-testid="null-period-field"
    />
    <output
      data-example-output
      data-testid="null-period-value"
    >{{ formatInstant(nullPeriod, 'YYYY-MM-DD HH:mm') }}</output>

    <h2>Display zone</h2>
    <MonthSelector
      v-model="zoneMonth"
      data-testid="zone-month-selector"
    />
    <YearMonthSelector
      v-model="zonePeriod"
      label="Zone period"
      data-testid="zone-period-field"
    />
    <DatePickerNavigation
      :model-value="zoneMonth"
      data-testid="zone-navigation"
    />
    <MonthSelectorGrid
      :model-value="zoneMonth"
      data-testid="zone-month-grid"
    />
    <YearSelector
      v-model="zoneYear"
      data-testid="zone-year-selector"
      :ui="{ containerStyle: () => ({ width: '220px' }) }"
    />
  </section>
</template>
