<script setup lang="ts" vapor>
const ready = ref(false)
const defaultDimensions = ref({ x: 420, y: 160, w: 200, h: 120 })
const explicitDimensions = ref({ x: 680, y: 160, w: 200, h: 120 })
const optOutDimensions = ref({ x: 940, y: 160, w: 200, h: 120 })
const menuOpen = ref(false)
const menuDimensions = ref({ x: 520, y: 360, w: 260, h: 180 })
onMounted(() => ready.value = true)
</script>

<template>
  <Menu
    v-model="menuOpen"
    v-model:virtual-dimensions="menuDimensions"
    title="Resizable menu"
    manual
    no-transition
    no-overlay
    no-uplift
    data-testid="release-resize-menu"
    :virtual-config="{ enabled: true, resizable: true }"
  >
    <template #trigger="{ props }">
      <section
        data-testid="release-movement-resize"
        :data-ready="ready"
        v-bind="props"
      >
        <p>
          ElementResize drží box v okně na obou osách, pokud constrain-to-page není false.
        </p>
        <button
          data-example-control
          @click="menuOpen = !menuOpen"
        >
          Toggle resizable menu
        </button>
        <output
          data-example-output
          aria-label="Default dimensions"
          data-testid="release-resize-default-dims"
        >{{ JSON.stringify(defaultDimensions) }}</output>
        <output
          data-example-output
          aria-label="Explicit dimensions"
          data-testid="release-resize-explicit-dims"
        >{{ JSON.stringify(explicitDimensions) }}</output>
        <output
          data-example-output
          aria-label="Opt-out dimensions"
          data-testid="release-resize-opt-out-dims"
        >{{ JSON.stringify(optOutDimensions) }}</output>
        <output
          data-example-output
          aria-label="Menu dimensions"
          data-testid="release-resize-menu-dims"
        >{{ JSON.stringify(menuDimensions) }}</output>

        <!-- No constrain-to-page prop: the documented default (true) must apply -->
        <div
          data-testid="release-resize-default"
          class="release-resize-box"
          :style="{
            left: `${defaultDimensions.x}px`,
            top: `${defaultDimensions.y}px`,
            width: `${defaultDimensions.w}px`,
            height: `${defaultDimensions.h}px`,
          }"
        >
          Default
          <ElementResize v-model:dimensions="defaultDimensions" />
        </div>

        <div
          data-testid="release-resize-explicit"
          class="release-resize-box"
          :style="{
            left: `${explicitDimensions.x}px`,
            top: `${explicitDimensions.y}px`,
            width: `${explicitDimensions.w}px`,
            height: `${explicitDimensions.h}px`,
          }"
        >
          Explicit
          <ElementResize
            v-model:dimensions="explicitDimensions"
            constrain-to-page
          />
        </div>

        <div
          data-testid="release-resize-opt-out"
          class="release-resize-box"
          :style="{
            left: `${optOutDimensions.x}px`,
            top: `${optOutDimensions.y}px`,
            width: `${optOutDimensions.w}px`,
            height: `${optOutDimensions.h}px`,
          }"
        >
          Opt-out
          <ElementResize
            v-model:dimensions="optOutDimensions"
            :constrain-to-page="false"
          />
        </div>
      </section>
    </template>

    Resize the menu from its edges.
  </Menu>
</template>

<style scoped>
/* Borderless so the handle layer's rect equals the model dimensions. */
.release-resize-box {
  position: fixed;
  background-color: oklch(93.2% 0.032 255.585);
  outline-style: solid;
  outline-width: 1px;
  outline-color: oklch(62.3% 0.214 259.815);
}
</style>
