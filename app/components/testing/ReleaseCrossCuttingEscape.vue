<script setup lang="ts" vapor>
import { notify } from '#imports'

const ready = ref(false)
const dialogOpen = ref(false)
const menuOpen = ref(false)
const dialogText = ref('Committed')
const pageText = ref('Page committed')
const cellNumber = ref<number | null>(10)
const dialogNumber = ref<number | null>(12)

function notifySticky() {
  notify({ title: 'Escape notification', timeout: 0 })
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3 p-4"
    data-testid="release-cross-cutting-escape"
    :data-ready="ready"
  >
    <p>Globální Escape: notifikace, menu v dialogu a zahození rozepsané hodnoty.</p>

    <div class="flex gap-2">
      <button
        data-example-control
        type="button"
        @click="notifySticky"
      >
        Notify sticky
      </button>
      <button
        data-example-control
        type="button"
        @click="dialogOpen = true"
      >
        Open escape dialog
      </button>
    </div>

    <TextInput
      v-model="pageText"
      data-testid="release-escape-page-input"
      label="Page draft"
      layout="regular"
      emit-on-blur
    />
    <NumberInput
      v-model="cellNumber"
      data-testid="release-escape-cell-input"
      label="Cell draft"
      variant="cell"
      size="xs"
    />
    <output
      data-example-output
      data-testid="release-escape-state"
    >{{ JSON.stringify({ dialog: dialogOpen, menu: menuOpen, dialogText, pageText, cellNumber, dialogNumber }) }}</output>

    <Dialog
      v-model="dialogOpen"
      manual
      no-transition
      title="Escape dialog"
      data-testid="release-escape-dialog"
    >
      <div
        class="flex flex-col gap-3 p-4"
      >
        <Menu
          v-model="menuOpen"
          no-transition
          data-testid="release-escape-menu"
        >
          <template #trigger="{ props }">
            <button
              data-example-control
              type="button"
              data-testid="release-escape-menu-trigger"
              v-bind="props"
            >
              Open inner menu
            </button>
          </template>

          <button
            data-example-control
            type="button"
          >
            Inside inner menu
          </button>
        </Menu>

        <TextInput
          v-model="dialogText"
          data-testid="release-escape-dialog-input"
          label="Dialog draft"
          layout="regular"
          emit-on-blur
        />
        <NumberInput
          v-model="dialogNumber"
          data-testid="release-escape-dialog-cell-input"
          label="Dialog cell draft"
          variant="cell"
          size="xs"
        />
      </div>
    </Dialog>
  </section>
</template>
