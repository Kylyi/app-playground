<script setup lang="ts" vapor>
const ready = ref(false)

// Compact RGBA, as typed by a user or bound by an app, has no spaces
const inputModel = ref<string | undefined>('rgba(1,2,3,0.5)')
const paletteModel = ref<string | undefined>('rgba(4,5,6,0.07)')

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3"
    data-testid="release-color-example"
    :data-ready="ready"
  >
    <ColorInput
      v-model="inputModel"
      data-testid="release-color-field"
      rgba
      :debounce="0"
      label="Compact color"
      layout="regular"
    />
    <output
      data-example-output
      data-testid="release-color-value"
    >{{ inputModel ?? 'empty' }}</output>

    <div data-testid="release-color-palette">
      <ColorPicker
        v-model="paletteModel"
        rgba
      />
    </div>
    <output
      data-example-output
      data-testid="release-color-palette-value"
    >{{ paletteModel ?? 'empty' }}</output>
  </section>
</template>
