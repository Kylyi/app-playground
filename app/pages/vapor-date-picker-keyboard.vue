<script setup lang="ts">
import { DayEnum } from '#layers/utilities/app/enums/day.enum'

// The calendar grid's keys: a plain picker, one without weekends and a multi picker
const single = ref<Datetime>('2026-06-15')
const workdays = ref<Datetime>('2026-06-12')
const multi = ref<Datetime[]>(['2026-06-15'])
const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="date-picker-keyboard"
    :data-ready="ready"
    class="flex flex-wrap gap-4 p-4"
  >
    <div class="flex flex-col gap-2">
      <DatePicker
        v-model="single"
        data-testid="single-picker"
      />
      <output data-testid="single-value">{{ $date(single).format('YYYY-MM-DD') }}</output>
    </div>

    <div class="flex flex-col gap-2">
      <DatePicker
        v-model="workdays"
        :excluded-days="[DayEnum.SATURDAY, DayEnum.SUNDAY]"
        data-testid="workdays-picker"
      />
    </div>

    <div class="flex flex-col gap-2">
      <DatePicker
        v-model="multi"
        multi
        data-testid="multi-picker"
      />
      <output data-testid="multi-value">{{ multi.map(date => $date(date).format('YYYY-MM-DD')).join(',') }}</output>
    </div>
  </section>
</template>
