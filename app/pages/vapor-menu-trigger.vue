<script setup lang="ts" vapor>
// The `#trigger` slot: the menu's trigger is an element the consumer renders,
// not the menu's DOM parent
const dialog = ref(false)
const persistent = ref(false)
const picks = ref(0)
const ready = ref(false)
onMounted(() => ready.value = true)
</script>

<template>
  <main
    :data-ready="ready"
    data-testid="menu-trigger-page"
    class="flex flex-col gap-4 p-4"
  >
    <p class="example-intro">
      Each menu gets its trigger through the trigger slot. Open one, then close it with Escape,
      a press outside, or a choice inside it.
    </p>

    <section class="flex gap-2 items-center">
      <Menu>
        <template #trigger="{ props }">
          <Btn
            v-bind="props"
            label="Plain menu"
            data-testid="plain-trigger"
          />
        </template>

        <div
          class="p-2"
          data-testid="plain-menu"
        >
          <Btn label="Inside plain menu" />
        </div>
      </Menu>

      <Menu :persistent>
        <template #trigger="{ props }">
          <Btn
            v-bind="props"
            label="Persistent menu"
            data-testid="persistent-trigger"
          />
        </template>

        <div
          class="p-2"
          data-testid="persistent-menu"
        >
          Stays open after a press outside
        </div>
      </Menu>

      <label class="flex gap-1 items-center">
        <input
          v-model="persistent"
          type="checkbox"
          data-testid="persistent-toggle"
        >
        persistent
      </label>

      <Btn
        label="Open dialog"
        data-testid="dialog-open"
        @click="dialog = true"
      />
    </section>

    <Dialog
      v-model="dialog"
      manual
      title="Dialog with a menu"
    >
      <div
        class="p-4"
        data-testid="dialog-body"
      >
        <Menu>
          <template #trigger="{ props }">
            <Btn
              v-bind="props"
              label="Menu in dialog"
              data-testid="dialog-menu-trigger"
            />
          </template>

          <div
            class="p-2"
            data-testid="dialog-menu"
          >
            <Btn
              label="Pick"
              data-testid="dialog-menu-pick"
              @click="picks++"
            />
          </div>
        </Menu>

        <output data-testid="dialog-picks">{{ picks }}</output>
      </div>
    </Dialog>
  </main>
</template>
