<script setup lang="ts" vapor>
const model = ref<number | null>(12.5)
const radix = ref(',')
const accepted = ref(0)
const visible = ref(true)
const inputVisible = ref(true)
const number = ref<number | null>(12.5)
const currency = ref<number | null>(0)
const currencyUpdates = ref(0)
const emptyNumber = ref<number | null>(null)
const emptyPattern = ref<string | null>(null)
const patternMask = { mask: '00:00', lazy: false }
const date = ref('2026-05-20')
</script>

<template>
  <section class="flex flex-col gap-3">
    <VaporMaskedInput
      v-if="visible"
      v-model="model"
      :radix
      :input-visible
      :on-accepted="() => accepted++"
    />
    <output
      data-example-output
      aria-label="Mask accepted"
      data-testid="mask-accepted"
    >{{ accepted }}</output>
    <output
      data-example-output
      aria-label="Mask model"
      data-testid="mask-model"
    >{{ model ?? 'empty' }}</output>
    <div class="flex gap-3 flex-wrap">
      <button
        data-example-control
        @click="model = 0"
      >
        Set zero
      </button>
      <button
        data-example-control
        @click="model = null"
      >
        Clear model
      </button>
      <button
        data-example-control
        @click="radix = radix === ',' ? '.' : ','"
      >
        Change radix
      </button>
      <button
        data-example-control
        @click="inputVisible = !inputVisible"
      >
        Toggle input
      </button>
      <button
        data-example-control
        @click="visible = !visible"
      >
        Toggle owner
      </button>
    </div>
    <div data-testid="mask-number">
      <NumberInput v-model="number" />
      <output
        data-example-output
        aria-label="Value"
      >{{ number ?? 'empty' }}</output>
    </div>
    <div data-testid="mask-currency">
      <CurrencyInput
        v-model="currency"
        @update:model-value="currencyUpdates++"
      />
      <output
        data-example-output
        aria-label="Value"
      >{{ currency ?? 'empty' }}</output>
    </div>
    <div class="flex gap-3 flex-wrap">
      <output
        data-example-output
        aria-label="Currency updates"
        data-testid="mask-currency-updates"
      >{{ currencyUpdates }}</output>
      <button
        data-example-control
        @click="currency = 0"
      >
        Currency zero
      </button>
      <button
        data-example-control
        @click="currency = null"
      >
        Currency empty
      </button>
    </div>
    <div data-testid="mask-number-empty">
      <NumberInput v-model="emptyNumber" />
      <output
        data-example-output
        aria-label="Value"
      >{{ emptyNumber ?? 'empty' }}</output>
    </div>
    <div data-testid="mask-pattern-empty">
      <TextInput
        v-model="emptyPattern"
        :mask="patternMask"
      />
      <output
        data-example-output
        aria-label="Value"
      >{{ emptyPattern ?? 'empty' }}</output>
    </div>
    <div data-testid="mask-date">
      <DateInput
        v-model="date"
        format="YYYY-MM-DD"
      />
      <output
        data-example-output
        aria-label="Value"
      >{{ date }}</output>
    </div>
  </section>
</template>
