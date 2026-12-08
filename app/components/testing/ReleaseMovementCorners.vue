<script setup lang="ts" vapor>
const route = useRoute()
const ready = ref(false)
function initialCorners(): Record<string, number> {
  return route.query.variant === 'lone-right'
    ? { ne: 0, e: 10, se: 0 }
    : { n: 20, e: 20, w: 20 }
}
const corners = ref(initialCorners())
// Navigation links only change the query, which keeps this page mounted.
watch(() => route.query.variant, () => corners.value = initialCorners())
const step = ref(5)
const eMax = ref(60)
const invertedE = ref(false)
const limits = computed(() => ({
  n: { min: 0, max: 60 },
  e: { min: 0, max: eMax.value },
  w: { min: 0, max: 60 },
}))
const inverted = computed(() => ({ e: invertedE.value }))
onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-movement-corners"
    :data-ready="ready"
  >
    <p>
      CornerResize čte krok, limity a obrácení při každém tahu. Pravé úchyty jsou vždy vpravo.
    </p>
    <button
      data-example-control
      @click="step = 10"
    >
      Step 10
    </button>
    <button
      data-example-control
      @click="eMax = 40"
    >
      Limit e to 40
    </button>
    <button
      data-example-control
      @click="invertedE = true"
    >
      Invert e
    </button>
    <output
      data-example-output
      aria-label="Corner options"
      data-testid="release-corner-options"
    >{{ JSON.stringify({ step, eMax, invertedE }) }}</output>
    <output
      data-example-output
      aria-label="Corner values"
      data-testid="release-corner-values"
    >{{ JSON.stringify(corners) }}</output>
    <div
      data-testid="release-corner-preview"
      class="release-corner-preview"
    >
      <CornerResize
        v-model="corners"
        :step
        :inverted
        :limits
      />
      Hodnoty hran
    </div>
  </section>
</template>

<style scoped>
.release-corner-preview {
  @apply relative w-80 h-40 m-8 p-8 bg-blue-100 border border-blue-500;
}
</style>
