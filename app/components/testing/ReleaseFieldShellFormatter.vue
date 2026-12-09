<script setup lang="ts" vapor>
// ValueFormatter: typed values follow the current locale, also after a live
// switch, and FieldWithFormatter renders its label beside the formatted value.
// No slot overrides: the attrs reach the default span.
const ready = ref(false)
const { localesByCode, currentLocaleCode, handleSetLocale } = useLocale()

const VALUES = [
  { testId: 'formatter-number', dataType: 'number', value: 1234.5 },
  { testId: 'formatter-currency', dataType: 'currency', value: 1234.5 },
  { testId: 'formatter-boolean', dataType: 'boolean', value: true },
  { testId: 'formatter-date', dataType: 'date', value: '2026-11-20T23:30:00Z' },
  { testId: 'formatter-datetime', dataType: 'datetime', value: '2026-11-20T23:30:00Z' },
] as const

function switchTo(code: string) {
  const locale = localesByCode.value[code]

  if (locale) {
    handleSetLocale(locale)
  }
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3"
    data-testid="field-shell-formatter-example"
    :data-ready="ready"
    :data-locale="currentLocaleCode"
  >
    <div class="flex gap-2">
      <button
        data-example-control
        type="button"
        @click="switchTo('en-US')"
      >
        Formatter to English
      </button>
      <button
        data-example-control
        type="button"
        @click="switchTo('cs-CZ')"
      >
        Formatter to Czech
      </button>
    </div>

    <div
      v-for="item in VALUES"
      :key="item.testId"
      :data-testid="`${item.testId}-row`"
    >
      <span>{{ item.dataType }}: </span>
      <ValueFormatter
        :data-testid="item.testId"
        :value="item.value"
        :data-type="item.dataType"
      />
    </div>

    <FieldWithFormatter
      data-testid="formatter-field"
      label="Formatted field"
      :model-value="1234.5"
      data-type="number"
    />
  </section>
</template>
