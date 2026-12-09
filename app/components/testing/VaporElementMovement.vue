<script setup lang="ts" vapor>
const route = useRoute()
const menuOpen = ref(false)
const menuDimensions = ref({ x: 680, y: 220, w: 240, h: 160 })
const visible = ref(true)
const ready = ref(false)
const movable = ref(true)
const dimensions = ref({ x: 360, y: 220, w: 240, h: 160 })
onMounted(() => ready.value = true)
</script>

<template>
  <Menu
    v-model="menuOpen"
    v-model:virtual-dimensions="menuDimensions"
    title="Movable menu"
    manual
    no-transition
    no-overlay
    no-uplift
    :virtual-config="{ enabled: true, movable }"
  >
    <template #trigger="{ props }">
      <section
        data-testid="element-movement"
        :data-ready="ready"
        v-bind="props"
      >
        <button
          data-example-control
          @click="visible = !visible"
        >
          Toggle movement
        </button>
        <button
          data-example-control
          @click="menuOpen = !menuOpen"
        >
          Toggle movable menu
        </button>
        <button
          data-example-control
          @click="movable = !movable"
        >
          Toggle movable
        </button>
        <output
          data-example-output
          aria-label="Menu dimensions"
          data-testid="menu-dimensions"
        >{{ JSON.stringify(menuDimensions) }}</output>
        <output
          data-example-output
          aria-label="Dimensions"
          data-testid="dimensions"
        >{{ JSON.stringify(dimensions) }}</output>
        <div
          v-if="visible"
          data-testid="moving-box"
          class="moving-box"
          :style="{
            left: `${dimensions.x}px`,
            top: `${dimensions.y}px`,
            width: `${dimensions.w}px`,
            height: `${dimensions.h}px`,
          }"
        >
          <ElementMove v-model:dimensions="dimensions">
            <div
              class="cursor-move p-4"
              data-testid="move-handle"
            >
              Drag here
            </div>
          </ElementMove>
          <p class="p-4">
            Resize using the edges.
          </p>
          <ElementResize
            v-model:dimensions="dimensions"
            :limits="{ minW: 160, minH: 100 }"
          />
        </div>
      </section>
    </template>

    <template
      v-if="route.query.header"
      #header="{ mousedown, pointerdown }"
    >
      <div
        data-testid="custom-menu-header"
        class="p-4 cursor-move touch-none"
        @mousedown="route.query.header === 'mouse' && mousedown($event)"
        @pointerdown="route.query.header === 'pointer' && pointerdown($event)"
      >
        Custom movable header
      </div>
    </template>
    Drag the menu header.
  </Menu>
</template>

<style scoped>
.moving-box {
  position: fixed;
  border-style: solid;
  border-width: 1px;
  border-color: oklch(62.3% 0.214 259.815);
  background-color: oklch(93.2% 0.032 255.585);
}
</style>
