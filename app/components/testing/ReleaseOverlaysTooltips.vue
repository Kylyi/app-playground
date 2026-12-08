<script setup lang="ts" vapor>
const ready = ref(false)
const hoverOpen = ref(false)
const clickOpen = ref(false)
const dialogOpen = ref(false)
const dialogTooltipOpen = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-overlays-tooltips"
    :data-ready="ready"
    p="4"
  >
    <p>
      Tooltip: hover režim přežije klik, click režim se přepíná klikem a klávesnice ho neschová; Escape zavře jen
      tooltip, ne dialog pod ním.
    </p>

    <div
      flex="~ gap-8 items-center"
      m="y-8"
    >
      <!-- Keyboard starting point for a real Tab to the triggers -->
      <input
        aria-label="Tooltip start field"
        data-testid="release-tooltips-start"
      >

      <button
        data-example-control
        data-testid="release-tooltips-hover-trigger"
      >
        Hover help
        <Tooltip
          v-model="hoverOpen"
          :content="{ title: 'Hover help text' }"
          placement="bottom"
          data-testid="release-tooltips-hover-bubble"
        />
      </button>

      <button
        data-example-control
        data-testid="release-tooltips-click-trigger"
      >
        Click help
        <Tooltip
          v-model="clickOpen"
          mode="click"
          :content="{ title: 'Click help text' }"
          placement="bottom"
          data-testid="release-tooltips-click-bubble"
        />
      </button>

      <output
        data-example-output
        aria-label="Tooltip models"
        data-testid="release-tooltips-models"
      >{{ hoverOpen }}/{{ clickOpen }}</output>
    </div>

    <!-- Click tooltip inside a dialog: its Escape must not reach the dialog -->
    <div m="y-8">
      <button
        data-example-control
        @click="dialogOpen = true"
      >
        Open tooltip dialog
      </button>
      <output
        data-example-output
        aria-label="Dialog models"
        data-testid="release-tooltips-dialog-models"
      >{{ dialogOpen }}/{{ dialogTooltipOpen }}</output>
      <Dialog
        v-model="dialogOpen"
        manual
        title="Tooltip dialog"
        data-testid="release-tooltips-dialog"
      >
        <button
          data-example-control
          data-testid="release-tooltips-dialog-trigger"
        >
          Dialog help
          <Tooltip
            v-model="dialogTooltipOpen"
            mode="click"
            :content="{ title: 'Dialog help text' }"
            placement="bottom"
            data-testid="release-tooltips-dialog-bubble"
          />
        </button>
      </Dialog>
    </div>
  </section>
</template>
