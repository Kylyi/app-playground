<script setup lang="ts" vapor>
const INITIAL = { x: 400, y: 240, w: 240, h: 160 }
const INITIAL_BORDERED = { x: 760, y: 240, w: 200, h: 120 }

const ready = ref(false)
const dimensions = ref({ ...INITIAL })
const borderedDimensions = ref({ ...INITIAL_BORDERED })

function reset() {
  dimensions.value = { ...INITIAL }
  borderedDimensions.value = { ...INITIAL_BORDERED }
}

function boxStyle(box: { x: number, y: number, w: number, h: number }) {
  return {
    left: `${box.x}px`,
    top: `${box.y}px`,
    width: `${box.w}px`,
    height: `${box.h}px`,
  }
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-movement-handles"
    :data-ready="ready"
  >
    <p>
      ElementMove posouvá box po obou osách; každý z 8 úchytů ElementResize mění správné hrany.
    </p>
    <button
      data-example-control
      @click="reset"
    >
      Reset dimensions
    </button>
    <output
      data-example-output
      aria-label="Dimensions"
      data-testid="release-handles-dims"
    >{{ JSON.stringify(dimensions) }}</output>
    <output
      data-example-output
      aria-label="Bordered dimensions"
      data-testid="release-handles-bordered-dims"
    >{{ JSON.stringify(borderedDimensions) }}</output>

    <!-- Outline instead of a border: the handle layer's rect equals the model -->
    <div
      data-testid="release-handles-box"
      class="release-handles-box outline outline-1 outline-blue-500"
      :style="boxStyle(dimensions)"
    >
      <ElementMove v-model:dimensions="dimensions">
        <div
          class="cursor-move p-4"
          data-testid="release-handles-move"
        >
          Drag here
        </div>
      </ElementMove>
      <ElementResize
        v-model:dimensions="dimensions"
        :limits="{ minW: 160, minH: 100, maxW: 320, maxH: 220 }"
      />
    </div>

    <div
      data-testid="release-handles-bordered"
      class="release-handles-box border-4 border-blue-500"
      :style="boxStyle(borderedDimensions)"
    >
      Bordered
      <ElementResize v-model:dimensions="borderedDimensions" />
    </div>
  </section>
</template>

<style scoped>
.release-handles-box {
  position: fixed;
  background-color: oklch(93.2% 0.032 255.585);
}
</style>
