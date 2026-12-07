<script setup lang="ts">
// `useNumber()` consumers that are set up once: their numbers must follow a locale switch
const { currentLocaleCode } = useLocale()
const { formatNumber, parseNumber, formatBytes } = useNumber()

const amount = ref<number | null>(1234.5)
const chips = ref([1234.5, 2000])
</script>

<template>
  <div
    flex="~ col gap-4"
    p="4"
    max-w="120"
  >
    <span data-testid="locale">{{ currentLocaleCode }}</span>

    <dl
      grid="~ cols-2 gap-2"
      data-testid="formatted"
    >
      <dt>formatNumber(1234567.891)</dt>
      <dd data-testid="format-number">
        {{ formatNumber(1234567.891) }}
      </dd>
      <dt>parseNumber('1 234,5')</dt>
      <dd data-testid="parse-number">
        {{ parseNumber('1 234,5') }}
      </dd>
      <dt>formatBytes(1536)</dt>
      <dd data-testid="format-bytes">
        {{ formatBytes(1536) }}
      </dd>
    </dl>

    <NumberInput
      v-model="amount"
      label="NumberInput (paste a number)"
      :fraction-digits="2"
    />
    <span data-testid="amount">{{ amount }}</span>

    <ChipInput
      v-model="chips"
      label="ChipInput (numbers)"
      data-type="number"
    />

    <CircleProgress :progress="12.5" />
  </div>
</template>
