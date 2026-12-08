<script setup lang="ts" vapor>
const ready = ref(false)
onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-movement-leaf"
    :data-ready="ready"
  >
    <p>
      MovementElement náhodně posune animaci až po připojení; RadioButton přijímá barvy výplně jako třídy.
    </p>
    <MovementElement data-testid="release-leaf-movement">
      <span>Attention</span>
    </MovementElement>
    <RadioButton
      checked
      outer-fill-color="fill-blue-500"
      inner-fill-color="fill-red-500"
      class="h-6 w-6"
      data-testid="release-leaf-radio"
    />
  </section>
</template>
