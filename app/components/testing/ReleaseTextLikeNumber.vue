<script setup lang="ts" vapor>
type IUpdate = number | null | undefined

const ready = ref(false)

// Step bounds: each field starts on its bound
const numberMin = ref<number | null>(0)
const numberMax = ref<number | null>(10000)
const currencyMin = ref<number | null>(0)
const currencyMax = ref<number | null>(100)
const updates = reactive<Record<'numberMin' | 'numberMax' | 'currencyMin' | 'currencyMax', IUpdate[]>>({
  numberMin: [],
  numberMax: [],
  currencyMin: [],
  currencyMax: [],
})

// Currency editing and clearing
const currencyTyped = ref<number | null>(null)
const currencyConfirm = ref<number | null>(12.5)
const currencyClears = ref(0)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="grid grid-cols-2 gap-3"
    data-testid="text-like-number-example"
    :data-ready="ready"
  >
    <NumberInput
      v-model="numberMin"
      data-testid="number-min-field"
      label="Number min 0"
      :empty-value="null"
      :min="0"
      :max="10"
      :step="0.5"
      @update:model-value="updates.numberMin.push($event)"
    />
    <NumberInput
      v-model="numberMax"
      data-testid="number-max-field"
      label="Number max 10000"
      :empty-value="null"
      :min="0"
      :max="10000"
      step="auto"
      clearable
      @update:model-value="updates.numberMax.push($event)"
    />
    <CurrencyInput
      v-model="currencyMin"
      data-testid="currency-min-field"
      label="Currency min 0"
      :empty-value="null"
      :min="0"
      :max="100"
      :step="1"
      @update:model-value="updates.currencyMin.push($event)"
    />
    <CurrencyInput
      v-model="currencyMax"
      data-testid="currency-max-field"
      label="Currency max 100"
      :empty-value="null"
      :min="0"
      :max="100"
      :step="1"
      clearable
      @update:model-value="updates.currencyMax.push($event)"
    />
    <CurrencyInput
      v-model="currencyTyped"
      data-testid="currency-typed-field"
      label="Currency typed"
      :empty-value="null"
      :step="null"
    />
    <CurrencyInput
      v-model="currencyConfirm"
      data-testid="currency-confirm-field"
      label="Currency confirm"
      :empty-value="null"
      :step="null"
      clearable
      clear-confirmation="Clear amount?"
      @clear="currencyClears++"
    />
    <output
      data-example-output
      data-testid="number-bounds-values"
    >{{ JSON.stringify([numberMin, numberMax, currencyMin, currencyMax]) }}</output>
    <output
      data-example-output
      data-testid="number-bounds-updates"
    >{{ JSON.stringify(updates) }}</output>
    <output
      data-example-output
      data-testid="currency-typed-value"
    >{{ JSON.stringify(currencyTyped) }}</output>
    <output
      data-example-output
      data-testid="currency-confirm-value"
    >{{ JSON.stringify(currencyConfirm) }} / {{ currencyClears }}</output>
  </section>
</template>
