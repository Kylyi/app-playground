<script setup lang="ts" vapor>
const route = useRoute()
const runtimeConfig = useRuntimeConfig()
const ready = ref(false)

// `?utc=true` turns on the public runtime `useUtc` for this request only,
// before the inputs set up, so the inputs without a `utc` prop must follow it
// in the server HTML and after hydration.
const isRuntimeUtc = route.query.utc === 'true'
const initialUseUtc = runtimeConfig.public.useUtc

if (isRuntimeUtc) {
  runtimeConfig.public.useUtc = true
}

onUnmounted(() => {
  runtimeConfig.public.useUtc = initialUseUtc
})

// Days above 12 cannot be read as a month, days below 13 are read as one by
// an unpatterned parse.
const lowDay = ref<string | undefined>('10.03.2026')
const highDay = ref<string | undefined>('25.03.2026')

// An instant that is the 15th in UTC and the 16th in Prague summer time
const instant = '2026-06-15T23:30:00.000Z'
const utcDate = ref<Datetime>(instant)
const utcDateTime = ref<Datetime>(instant)
const utcPicker = ref<Datetime>(instant)

// Opens on today, which is another date in the server's zone than in a
// browser far enough east or west of it; the test picks such a zone
const emptyPicker = ref<Datetime>()

// The zone the server rendered in, so a test can tell which day the server
// marks; the state carries it to the browser unchanged
const serverTimeZone = useState('release-date-time-server-zone', () => {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone
})

// `?instants=true` adds pickers whose events and day rules are instants at
// 23:30 UTC, so each is on another day in the server's zone than in a browser
// on the other side of the date line from it. The picker opens on June 2026.
const hasInstantRules = route.query.instants === 'true'
const instantRulesPicker = ref<Datetime>('2026-06-20T12:00:00.000Z')
const instantEvents: DayEvent[] = [{ date: '2026-06-15T23:30:00.000Z', color: 'instant-event bg-red-500' }]

// An app may pass the instant strings it received from its API
const instantDisabledDays = ['2026-06-10T23:30:00.000Z']
const instantAllowedDays = ['2026-06-05T23:30:00.000Z']

function formatPicked(value: Datetime) {
  if (isPlainDate(value)) {
    return value.toString()
  }

  const instant = toInstant(value)

  return instant ? new Date(instant.epochMilliseconds).toISOString() : ''
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3"
    data-testid="release-date-time-example"
    :data-ready="ready"
    :data-runtime-utc="String(runtimeConfig.public.useUtc)"
    :data-server-time-zone="serverTimeZone"
  >
    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        type="button"
        @click="lowDay = '05.11.2026'"
      >
        Replace low day
      </button>
    </div>

    <DateInput
      v-model="lowDay"
      data-testid="format-low-field"
      format="DD.MM.YYYY"
      label="Low day"
      auto-close
    />
    <output
      data-example-output
      data-testid="format-low-value"
    >{{ lowDay ?? 'empty' }}</output>

    <DateInput
      v-model="highDay"
      data-testid="format-high-field"
      format="DD.MM.YYYY"
      label="High day"
      auto-close
    />
    <output
      data-example-output
      data-testid="format-high-value"
    >{{ highDay ?? 'empty' }}</output>

    <DateInput
      v-model="utcDate"
      data-testid="runtime-utc-date-field"
      label="Runtime UTC date"
    />
    <output
      data-example-output
      data-testid="runtime-utc-date-value"
    >{{ formatPicked(utcDate) }}</output>

    <DateTimeFullInput
      v-model="utcDateTime"
      data-testid="runtime-utc-datetime-field"
      label="Runtime UTC date and time"
    />

    <div data-testid="runtime-utc-picker">
      <DatePicker v-model="utcPicker" />
    </div>
    <output
      data-example-output
      data-testid="runtime-utc-picker-value"
    >{{ formatPicked(utcPicker) }}</output>

    <div data-testid="empty-picker">
      <DatePicker v-model="emptyPicker" />
    </div>
    <output
      data-example-output
      data-testid="empty-picker-value"
    >{{ emptyPicker ? formatPicked(emptyPicker) : 'empty' }}</output>

    <template v-if="hasInstantRules">
      <div data-testid="instant-rules-picker">
        <DatePicker
          v-model="instantRulesPicker"
          :events="instantEvents"
          :disabled-days="instantDisabledDays"
        />
      </div>

      <div data-testid="instant-allowed-picker">
        <DatePicker
          v-model="instantRulesPicker"
          :allowed-days="instantAllowedDays"
        />
      </div>
    </template>
  </section>
</template>
