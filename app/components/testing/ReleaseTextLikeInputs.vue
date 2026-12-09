<script setup lang="ts" vapor>
const ready = ref(false)
const dateConfirmValue = ref<string | undefined>('2026-06-15')
const dateValue = ref<string | undefined>('2026-06-16')
const datetimeConfirmValue = ref<Datetime | undefined>('2026-06-15T14:30:00Z')
const datetimeValue = ref<Datetime | undefined>('2026-06-16T14:30:00Z')
const clears = reactive({ dateConfirm: 0, date: 0, datetimeConfirm: 0, datetime: 0 })

const durationValue = ref<number | null>(1860000)
const durationUpdates = ref<Array<number | null | undefined>>([])

function handleDurationUpdate(value?: number | null) {
  durationUpdates.value.push(value)
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3"
    data-testid="text-like-example"
    :data-ready="ready"
  >
    <DateInput
      v-model="dateConfirmValue"
      data-testid="clear-date-confirm"
      format="YYYY-MM-DD"
      label="Date with confirmation"
      clearable
      clear-confirmation="Clear date?"
      @clear="clears.dateConfirm++"
    />
    <DateTimeFullInput
      v-model="datetimeConfirmValue"
      data-testid="clear-datetime-confirm"
      label="Datetime with confirmation"
      clearable
      clear-confirmation="Clear datetime?"
      @clear="clears.datetimeConfirm++"
    />
    <DateInput
      v-model="dateValue"
      data-testid="clear-date"
      format="YYYY-MM-DD"
      label="Date"
      clearable
      @clear="clears.date++"
    />
    <DateTimeFullInput
      v-model="datetimeValue"
      data-testid="clear-datetime"
      label="Datetime"
      clearable
      @clear="clears.datetime++"
    />
    <div data-testid="duration-field">
      <DurationInput
        v-model="durationValue"
        :empty-value="null"
        :clearable="false"
        :allowed-units="['minute', 'hour']"
        initial-duration-unit="minute"
        label="Duration"
        @update:model-value="handleDurationUpdate"
      >
        <template #append="{ clear }">
          <button
            class="relative"
            data-example-control
            type="button"
            @click="clear()"
          >
            Slot clear
          </button>
        </template>
      </DurationInput>
    </div>
    <output
      data-example-output
      data-testid="duration-value"
    >{{ durationValue ?? 'empty' }}</output>
    <output
      data-example-output
      data-testid="duration-updates"
    >{{ JSON.stringify(durationUpdates) }}</output>
    <output
      data-example-output
      data-testid="clear-counts"
    >{{ JSON.stringify(clears) }}</output>
    <output
      data-example-output
      data-testid="clear-values"
    >{{ JSON.stringify([dateConfirmValue, dateValue, datetimeConfirmValue, datetimeValue]) }}</output>
  </section>
</template>
