<script setup lang="ts" vapor>
const ready = ref(false)

const dateValue = ref<string | undefined>('2026-06-15')
const timeValue = ref<string | undefined>('14:30')
const dateTimeValue = ref<Datetime | undefined>('2026-06-15T14:30:00Z')
const confirmDate = ref<string | undefined>('2026-06-15')
const confirmTime = ref<string | undefined>('14:30')
const confirmDateTime = ref<Datetime | undefined>('2026-06-15T14:30:00Z')
const duration = ref<number | null>(7200000)
// The 16th in Prague summer time and the 15th in New York
const zoneDate = ref<Datetime | undefined>('2026-06-15T23:30:00.000Z')

// Instants on one day: the parent moves the time, and the shown day stays
const SAME_DAY_MORNING = '2026-06-15T08:00:00.000Z'
const SAME_DAY_NOON = '2026-06-15T12:00:00.000Z'
const sameDay = ref<Datetime>(SAME_DAY_MORNING)
const sameDayDraft = ref<Datetime>(SAME_DAY_MORNING)

function moveSameDayTime() {
  sameDay.value = SAME_DAY_NOON
  sameDayDraft.value = SAME_DAY_NOON
}

// Every field counts its emits, so "not emitted" and "emitted once" are
// observable and not only the final value
const events = reactive({
  date: { update: 0, clear: 0 },
  time: { update: 0, clear: 0 },
  datetime: { update: 0, clear: 0 },
  confirmDate: { update: 0, clear: 0 },
  confirmTime: { update: 0, clear: 0 },
  confirmDatetime: { update: 0, clear: 0 },
  duration: { update: 0 },
  zone: { update: 0 },
})

// The values each emit carried, in order
const emitted = reactive({
  time: [] as string[],
  datetime: [] as string[],
  zone: [] as string[],
  sameDay: [] as string[],
  sameDayDraft: [] as string[],
})

function formatIso(value?: Datetime) {
  if (isNil(value)) {
    return String(value)
  }

  const instant = toInstant(value)

  return instant ? new Date(instant.epochMilliseconds).toISOString() : String(value)
}

function showInstant(value?: Datetime) {
  return formatIso(value)
}

function onZoneUpdate(value?: Datetime) {
  events.zone.update++
  emitted.zone.push(formatIso(value))
}

function onTimeUpdate(value?: string) {
  events.time.update++
  emitted.time.push(String(value))
}

function onDateTimeUpdate(value?: Datetime) {
  events.datetime.update++
  emitted.datetime.push(isNil(value) ? String(value) : `${typeof value}:${formatIso(value)}`)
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
    data-testid="release-date-time-editing"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        type="button"
        @click="dateValue = undefined"
      >
        Empty date
      </button>
      <button
        data-example-control
        type="button"
        @click="dateTimeValue = undefined"
      >
        Empty datetime
      </button>
      <button
        data-example-control
        type="button"
        @click="duration = 100000"
      >
        Set 100000
      </button>
      <button
        data-example-control
        type="button"
        @click="duration = 5400000"
      >
        Set 5400000
      </button>
    </div>

    <!-- Immediate commit, built-in clear -->
    <DateInput
      v-model="dateValue"
      data-testid="edit-date"
      format="YYYY-MM-DD"
      label="Edit date"
      clearable
      auto-close
      @update:model-value="events.date.update++"
      @clear="events.date.clear++"
    />
    <output
      data-example-output
      data-testid="edit-date-value"
    >{{ dateValue ?? 'empty' }}</output>
    <output
      data-example-output
      data-testid="edit-date-events"
    >{{ JSON.stringify(events.date) }}</output>

    <TimeInput
      v-model="timeValue"
      data-testid="edit-time"
      label="Edit time"
      clearable
      @update:model-value="onTimeUpdate"
      @clear="events.time.clear++"
    />
    <output
      data-example-output
      data-testid="edit-time-value"
    >{{ timeValue ?? 'empty' }}</output>
    <output
      data-example-output
      data-testid="edit-time-events"
    >{{ JSON.stringify(events.time) }}</output>
    <output
      data-example-output
      data-testid="edit-time-emitted"
    >{{ JSON.stringify(emitted.time) }}</output>

    <DateTimeFullInput
      v-model="dateTimeValue"
      data-testid="edit-datetime"
      label="Edit datetime"
      utc
      clearable
      @update:model-value="onDateTimeUpdate"
      @clear="events.datetime.clear++"
    />
    <output
      data-example-output
      data-testid="edit-datetime-value"
    >{{ showDateTime(dateTimeValue) }}</output>
    <output
      data-example-output
      data-testid="edit-datetime-events"
    >{{ JSON.stringify(events.datetime) }}</output>
    <output
      data-example-output
      data-testid="edit-datetime-emitted"
    >{{ JSON.stringify(emitted.datetime) }}</output>

    <!-- A local instant, shown in the server zone and then the browser zone -->
    <DateInput
      v-model="zoneDate"
      data-testid="zone-date"
      label="Zone date"
      :utc="false"
      @update:model-value="onZoneUpdate"
    />
    <output
      data-example-output
      data-testid="zone-date-emitted"
    >{{ JSON.stringify(emitted.zone) }}</output>

    <!-- The parent changes the bound instant without changing its day -->
    <button
      data-example-control
      type="button"
      @click="moveSameDayTime"
    >
      Move same-day time
    </button>
    <DateInput
      v-model="sameDay"
      data-testid="same-day-date"
      label="Same-day date"
      :utc="false"
      @update:model-value="emitted.sameDay.push(showInstant($event))"
    />
    <output
      data-example-output
      data-testid="same-day-date-value"
    >{{ showInstant(sameDay) }}</output>
    <output
      data-example-output
      data-testid="same-day-date-emitted"
    >{{ JSON.stringify(emitted.sameDay) }}</output>
    <DateInput
      v-model="sameDayDraft"
      data-testid="same-day-draft"
      label="Same-day draft"
      :utc="false"
      emit-on-blur
      @update:model-value="emitted.sameDayDraft.push(showInstant($event))"
    />
    <output
      data-example-output
      data-testid="same-day-draft-value"
    >{{ showInstant(sameDayDraft) }}</output>
    <output
      data-example-output
      data-testid="same-day-draft-emitted"
    >{{ JSON.stringify(emitted.sameDayDraft) }}</output>

    <!-- Clear confirmation -->
    <DateInput
      v-model="confirmDate"
      data-testid="confirm-date"
      format="YYYY-MM-DD"
      label="Confirm date"
      clearable
      clear-confirmation="Clear date?"
      @update:model-value="events.confirmDate.update++"
      @clear="events.confirmDate.clear++"
    />
    <output
      data-example-output
      data-testid="confirm-date-value"
    >{{ confirmDate ?? 'empty' }}</output>
    <output
      data-example-output
      data-testid="confirm-date-events"
    >{{ JSON.stringify(events.confirmDate) }}</output>

    <TimeInput
      v-model="confirmTime"
      data-testid="confirm-time"
      label="Confirm time"
      clearable
      clear-confirmation="Clear time?"
      @update:model-value="events.confirmTime.update++"
      @clear="events.confirmTime.clear++"
    />
    <output
      data-example-output
      data-testid="confirm-time-value"
    >{{ confirmTime ?? 'empty' }}</output>
    <output
      data-example-output
      data-testid="confirm-time-events"
    >{{ JSON.stringify(events.confirmTime) }}</output>

    <DateTimeFullInput
      v-model="confirmDateTime"
      data-testid="confirm-datetime"
      label="Confirm datetime"
      utc
      clearable
      clear-confirmation="Clear datetime?"
      @update:model-value="events.confirmDatetime.update++"
      @clear="events.confirmDatetime.clear++"
    />
    <output
      data-example-output
      data-testid="confirm-datetime-value"
    >{{ showDateTime(confirmDateTime) }}</output>
    <output
      data-example-output
      data-testid="confirm-datetime-events"
    >{{ JSON.stringify(events.confirmDatetime) }}</output>

    <!-- Duration in a unit that cannot show the milliseconds exactly -->
    <div data-testid="edit-duration">
      <DurationInput
        v-model="duration"
        :empty-value="null"
        :clearable="false"
        :step="0"
        :has-copy-btn="false"
        :allowed-units="['minute', 'hour']"
        initial-duration-unit="hour"
        layout="regular"
        label="Edit duration"
        @update:model-value="events.duration.update++"
      />
    </div>
    <output
      data-example-output
      data-testid="edit-duration-value"
    >{{ duration ?? 'empty' }}</output>
    <output
      data-example-output
      data-testid="edit-duration-events"
    >{{ JSON.stringify(events.duration) }}</output>
  </section>
</template>
