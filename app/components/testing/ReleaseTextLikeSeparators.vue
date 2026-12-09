<script setup lang="ts" vapor>
// Locales whose default grouping leaves 4-digit numbers ungrouped (`minimumGroupingDigits` 2)
const locales = ['pl', 'es', 'pt-PT', 'cs-CZ', 'en-US']
const ready = ref(false)

const rows = locales.map(localeIso => {
  const { separators, formatNumber, parseNumber } = useNumber({ localeIso })

  return {
    localeIso,
    decimal: separators.value.decimalSeparator,
    group: separators.value.thousandSeparator,
    roundTrip: parseNumber(formatNumber(12345.6, { localeIso })),
  }
})

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-2"
    data-testid="separators-example"
    :data-ready="ready"
  >
    <output
      v-for="row in rows"
      :key="row.localeIso"
      data-example-output
      :data-testid="`separators-${row.localeIso}`"
    >{{ JSON.stringify([row.decimal, row.group, row.roundTrip]) }}</output>
  </section>
</template>
