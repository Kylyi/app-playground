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
    class="p-4"
    data-testid="release-overlays-tooltips"
    :data-ready="ready"
  >
    <p>
      Tooltip: hover režim přežije klik, click režim se přepíná klikem a klávesnice ho neschová; Escape zavře jen
      tooltip, ne dialog pod ním.
    </p>

    <div
      class="flex gap-8 items-center my-8"
    >
      <!-- Keyboard starting point for a real Tab to the triggers -->
      <input
        aria-label="Tooltip start field"
        data-testid="release-tooltips-start"
      >

      <Tooltip
        v-model="hoverOpen"
        :content="{ title: 'Hover help text' }"
        placement="bottom"
        data-testid="release-tooltips-hover-bubble"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-tooltips-hover-trigger"
            v-bind="props"
          >
            Hover help
          </button>
        </template>
      </Tooltip>

      <Tooltip
        v-model="clickOpen"
        mode="click"
        :content="{ title: 'Click help text' }"
        placement="bottom"
        data-testid="release-tooltips-click-bubble"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-tooltips-click-trigger"
            v-bind="props"
          >
            Click help
          </button>
        </template>
      </Tooltip>

      <output
        data-example-output
        aria-label="Tooltip models"
        data-testid="release-tooltips-models"
      >{{ hoverOpen }}/{{ clickOpen }}</output>
    </div>

    <!-- Click tooltip inside a dialog: its Escape must not reach the dialog -->
    <div class="my-8">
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
        <Tooltip
          v-model="dialogTooltipOpen"
          mode="click"
          :content="{ title: 'Dialog help text' }"
          placement="bottom"
          data-testid="release-tooltips-dialog-bubble"
        >
          <template #trigger="{ props }">
            <button
              data-example-control
              data-testid="release-tooltips-dialog-trigger"
              v-bind="props"
            >
              Dialog help
            </button>
          </template>
        </Tooltip>
      </Dialog>
    </div>
  </section>
</template>
