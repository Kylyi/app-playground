<script setup lang="ts" vapor>
const ready = ref(false)
const allowClose = ref(false)
const guardedOpen = ref(false)
const guardCalls = ref(0)
const persistentOpen = ref(false)
const dialogOpen = ref(false)
const confirmations = ref(0)

function guardClose() {
  guardCalls.value++

  return allowClose.value
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="p-4"
    data-testid="release-overlays-menus"
    :data-ready="ready"
  >
    <p>
      Menu, MenuConfirmation a Dialog: strážce zavření, persistent, cover, vh výška, no-close a přeposílané props.
    </p>

    <!-- Guarded menu: the trigger and Escape must go through `beforeHideFnc` -->
    <div
      class="flex gap-4 items-center my-4"
    >
      <Menu
        v-model="guardedOpen"
        :before-hide-fnc="guardClose"
        no-overlay
        no-uplift
        no-transition
        data-testid="release-guarded-menu"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-guarded-trigger"
            v-bind="props"
          >
            Guarded trigger
          </button>
        </template>

        <button
          data-example-control
          data-testid="release-guarded-inside"
        >
          Inside guarded
        </button>
      </Menu>
      <label>
        <input
          v-model="allowClose"
          type="checkbox"
        >
        Allow close
      </label>
      <output
        data-example-output
        aria-label="Guarded state"
        data-testid="release-guarded-state"
      >{{ JSON.stringify({ open: guardedOpen, calls: guardCalls }) }}</output>
    </div>

    <!-- Persistent menu -->
    <div
      class="flex gap-4 items-center my-4"
    >
      <Menu
        v-model="persistentOpen"
        persistent
        no-overlay
        no-uplift
        no-transition
        data-testid="release-persistent-menu"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-persistent-trigger"
            v-bind="props"
          >
            Persistent trigger
          </button>
        </template>

        <button
          data-example-control
          data-testid="release-persistent-inside"
        >
          Inside persistent
        </button>
      </Menu>
      <output
        data-example-output
        aria-label="Persistent state"
        data-testid="release-persistent-state"
      >{{ persistentOpen }}</output>
    </div>

    <!-- vh max height: 50vh must cap the menu below the available height -->
    <div class="my-4">
      <Menu
        max-height="50vh"
        no-overlay
        no-uplift
        no-transition
        data-testid="release-vh-menu"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-vh-trigger"
            v-bind="props"
          >
            Vh trigger
          </button>
        </template>

        <div class="h-[1500px]">
          Tall content
        </div>
      </Menu>
    </div>

    <!-- Menu with a title and no-close: no close button in its header -->
    <div class="my-4">
      <Menu
        title="No-close menu"
        no-close
        no-overlay
        no-uplift
        no-transition
        data-testid="release-no-close-menu"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-no-close-trigger"
            v-bind="props"
          >
            No-close trigger
          </button>
        </template>

        <p>No close button</p>
      </Menu>
      <Menu
        title="Closable menu"
        no-overlay
        no-uplift
        no-transition
        data-testid="release-closable-menu"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-closable-trigger"
            v-bind="props"
          >
            Closable trigger
          </button>
        </template>

        <p>Header close button</p>
      </Menu>
    </div>

    <!-- MenuConfirmation forwards declared Menu props (trigger, noClose) -->
    <div
      class="flex gap-4 items-center my-4"
    >
      <MenuConfirmation
        trigger="contextmenu"
        no-close
        no-transition
        no-uplift
        confirmation-text="Confirm from context menu"
        data-testid="release-confirmation-menu"
        @ok="confirmations++"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-confirmation-trigger"
            v-bind="props"
          >
            Context confirmation
          </button>
        </template>
      </MenuConfirmation>
      <output
        data-example-output
        aria-label="Confirmations"
        data-testid="release-confirmation-count"
      >{{ confirmations }}</output>
    </div>

    <!-- Persistent dialog: bouncing must not stack animationend listeners -->
    <div class="my-4">
      <button
        data-example-control
        @click="dialogOpen = true"
      >
        Open persistent dialog
      </button>
      <Dialog
        v-model="dialogOpen"
        manual
        persistent
        no-transition
        title="Persistent dialog"
        data-testid="release-persistent-dialog"
      >
        <button
          data-example-control
          @click="dialogOpen = false"
        >
          Close persistent dialog
        </button>
      </Dialog>
    </div>

    <!-- Cover with an explicit top placement, far from the viewport edges -->
    <div
      class="flex justify-center py-60"
    >
      <Menu
        cover
        placement="top"
        no-arrow
        no-overlay
        no-uplift
        no-transition
        data-testid="release-cover-menu"
      >
        <template #trigger="{ props }">
          <button
            class="h-10 w-40"
            data-example-control
            data-testid="release-cover-trigger"
            v-bind="props"
          >
            Cover trigger
          </button>
        </template>

        <div class="h-20">
          Cover content
        </div>
      </Menu>
    </div>
  </section>
</template>
