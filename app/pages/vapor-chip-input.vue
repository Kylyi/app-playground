<script setup lang="ts" vapor>
const texts = ref<Array<string | number>>(['Alpha'])
const numbers = ref<Array<string | number>>()
const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="chip-input-page"
    :data-ready="ready"
    class="flex max-w-120 flex-col gap-4 p-4"
  >
    <ChipInput
      v-model="texts"
      label="Texts"
      data-testid="chip-input-texts"
    />
    <output data-testid="chip-input-texts-model">{{ JSON.stringify(texts) }}</output>

    <ChipInput
      v-model="numbers"
      label="Numbers"
      data-type="number"
      data-testid="chip-input-numbers"
    />
    <output data-testid="chip-input-numbers-model">{{ JSON.stringify(numbers ?? null) }}</output>
  </section>
</template>
