<script setup lang="ts" vapor>
const route = useRoute()
const ready = ref(false)

// `?mode=cell` renders table cells, which always commit on blur or Enter;
// without it the fields opt into `emitOnBlur`
const isCell = route.query.mode === 'cell'
const variant = isCell ? 'cell' : undefined

const dateValue = ref<string | undefined>('2026-06-15')
const timeValue = ref<string | undefined>('14:30')
const dateTimeValue = ref<Datetime | undefined>('2026-06-15T14:30:00Z')
const updates = reactive({ date: 0, time: 0, datetime: 0 })
const shortcuts = [{ label: 'Morning', value: '09:15' }, { label: 'Evening', value: '18:45' }]

// The values the time and datetime fields emitted, in order
const emittedTimes = ref<string[]>([])
const emittedDateTimes = ref<string[]>([])

function onTimeUpdate(value?: string) {
  updates.time++
  emittedTimes.value.push(String(value))
}

function onDateTimeUpdate(value?: Datetime) {
  updates.datetime++
  const instant = isNil(value) ? undefined : toInstant(value)
  emittedDateTimes.value.push(instant ? new Date(instant.epochMilliseconds).toISOString() : String(value))
}

function showDateTime(value?: Datetime) {
  const zdt = isNil(value) ? undefined : toZonedDateTime(value, { utc: true })

  return zdt ? formatDatePattern(zdt, 'YYYY-MM-DDTHH:mm[Z]') : 'empty'
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3"
    data-testid="release-date-time-commit"
    :data-ready="ready"
    :data-variant="variant ?? 'emit-on-blur'"
  >
    <button
      data-example-control
      data-testid="commit-outside"
      type="button"
    >
      Outside
    </button>

    <div data-testid="commit-date">
      <DateInput
        v-model="dateValue"
        format="YYYY-MM-DD"
        label="Commit date"
        :emit-on-blur="!isCell"
        :variant
        @update:model-value="updates.date++"
      />
    </div>
    <output
      data-example-output
      data-testid="commit-date-value"
    >{{ dateValue ?? 'empty' }}</output>

    <div data-testid="commit-time">
      <TimeInput
        v-model="timeValue"
        label="Commit time"
        :shortcuts
        :emit-on-blur="!isCell"
        :variant
        @update:model-value="onTimeUpdate"
      />
    </div>
    <output
      data-example-output
      data-testid="commit-time-value"
    >{{ timeValue ?? 'empty' }}</output>

    <div data-testid="commit-datetime">
      <DateTimeFullInput
        v-model="dateTimeValue"
        label="Commit datetime"
        utc
        :emit-on-blur="!isCell"
        :variant
        @update:model-value="onDateTimeUpdate"
      />
    </div>
    <output
      data-example-output
      data-testid="commit-datetime-value"
    >{{ showDateTime(dateTimeValue) }}</output>

    <output
      data-example-output
      data-testid="commit-time-emitted"
    >{{ JSON.stringify(emittedTimes) }}</output>

    <output
      data-example-output
      data-testid="commit-datetime-emitted"
    >{{ JSON.stringify(emittedDateTimes) }}</output>

    <output
      data-example-output
      data-testid="commit-updates"
    >{{ JSON.stringify(updates) }}</output>
  </section>
</template>
