<script setup lang="ts" vapor>
const ready = ref(false)
const pickerValue = ref<Datetime | undefined>('2026-05-20')
const pickerDisabledDays = ref<DateValue[]>([])
const updates = ref(0)

function showPicker(value?: Datetime) {
  return isNil(value) ? 'empty' : $date(value).format('YYYY-MM-DD')
}

function disablePickerDay() {
  pickerDisabledDays.value = [$date('2027-06-20')]
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-date-time-picker"
    :data-ready="ready"
    flex="~ col gap-3"
  >
    <div flex="~ wrap gap-2">
      <button
        data-example-control
        type="button"
        @click="disablePickerDay"
      >
        Disable 2027-06-20
      </button>
    </div>

    <!-- Standalone picker views -->
    <div data-testid="edit-picker">
      <DatePicker
        v-model="pickerValue"
        :disabled-days="pickerDisabledDays"
        @update:model-value="updates++"
      />
    </div>
    <output
      data-example-output
      data-testid="edit-picker-value"
    >{{ showPicker(pickerValue) }}</output>
    <output
      data-example-output
      data-testid="edit-picker-events"
    >{{ JSON.stringify({ update: updates }) }}</output>
  </section>
</template>
