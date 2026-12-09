<script setup lang="ts" vapor>
const ready = ref(false)
const progress = ref(40)
onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-display-circle-progress"
    :data-ready="ready"
  >
    <p>
      CircleProgress bez velikosti používá výchozí velikost 48 px a výchozí barvu.
    </p>
    <button
      data-example-control
      @click="progress = 75"
    >
      Progress 75
    </button>
    <CircleProgress
      :progress
      data-testid="release-display-circle-default"
    />
    <CircleProgress
      :progress
      :size="64"
      color="stroke-red-400"
      data-testid="release-display-circle-sized"
    />
  </section>
</template>
