<script setup lang="ts" vapor>
const visible = ref(true)
const ready = ref(false)
const corners = ref({ n: 20, e: 20, w: 20 })
onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="corner-resize"
    :data-ready="ready"
  >
    <button
      data-example-control
      @click="visible = !visible"
    >
      Toggle corners
    </button>
    <p>Táhni za horní nebo boční hrany. Krok je 5, rozsah 0–60. Pravá hrana má obrácený směr.</p>
    <output
      data-example-output
      aria-label="Corner values"
      data-testid="corner-values"
    >{{ JSON.stringify(corners) }}</output>
    <div
      v-if="visible"
      class="corner-preview"
    >
      <CornerResize
        v-model="corners"
        :step="5"
        :inverted="{ e: true }"
        :limits="{ n: { min: 0, max: 60 }, e: { min: 0, max: 60 }, w: { min: 0, max: 60 } }"
      />
      Hodnoty hran
    </div>
  </section>
</template>

<style scoped>
.corner-preview {
  position: relative;
  margin: 2rem;
  height: 10rem;
  width: 20rem;
  border-style: solid;
  border-width: 1px;
  border-color: oklch(62.3% 0.214 259.815);
  background-color: oklch(93.2% 0.032 255.585);
  padding: 2rem;
}
</style>
