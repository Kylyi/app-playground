<script setup lang="ts" vapor>
const ready = ref(false)
const pickerValue = ref<Datetime | undefined>('2026-05-20')
const pickerDisabledDays = ref<Temporal.PlainDate[]>([])
const updates = ref(0)

function showPicker(value?: Datetime) {
  return isNil(value) ? 'empty' : toPlainDate(value)?.toString() ?? 'empty'
}

function disablePickerDay() {
  pickerDisabledDays.value = [Temporal.PlainDate.from('2027-06-20')]
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3"
    data-testid="release-date-time-picker"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-2">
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
