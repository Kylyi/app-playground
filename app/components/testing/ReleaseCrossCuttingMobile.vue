<script setup lang="ts" vapor>
const ready = ref(false)
const dialogOpen = ref(false)
const nestedOpen = ref(false)
const choice = ref<number | undefined>()
const text = ref('Mobile text')
const dialogText = ref('Dialog text')

const options = [
  { id: 1, label: 'Alpha' },
  { id: 2, label: 'Bravo' },
  { id: 3, label: 'Charlie' },
]

const rows = Array.from({ length: 40 }, (_, index) => `Dialog row ${index + 1}`)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-cross-cutting-mobile"
    :data-ready="ready"
    p="4"
    flex="~ col gap-3"
  >
    <p>Mobilní a iOS cesty: držák fokusu klávesnice, zámek scrollu pod dialogem a visual viewport.</p>

    <button
      data-example-control
      type="button"
      @click="dialogOpen = true"
    >
      Open mobile dialog
    </button>

    <TextInput
      v-model="text"
      data-testid="release-mobile-text"
      label="Mobile text"
      layout="regular"
      :debounce="0"
    />

    <output
      data-example-output
      data-testid="release-mobile-state"
    >{{ JSON.stringify({ dialog: dialogOpen, nested: nestedOpen, choice: choice ?? null }) }}</output>

    <!-- The page must be scrollable for the background lock to matter -->
    <div
      data-testid="release-mobile-background"
      h="[2400px]"
      bg="gray-100 dark:gray-800"
    >
      Background
    </div>

    <Dialog
      v-model="dialogOpen"
      manual
      no-transition
      title="Mobile dialog"
      data-testid="release-mobile-dialog"
    >
      <div
        flex="~ col gap-3"
        p="4"
      >
        <Selector
          v-model="choice"
          :options
          emit-key
          label="Mobile choice"
          data-testid="release-mobile-selector"
        />
        <!-- A focused field: iOS pans the visual viewport, so the lock scrolls the list itself -->
        <TextInput
          v-model="dialogText"
          data-testid="release-mobile-dialog-text"
          label="Dialog text"
          layout="regular"
          :debounce="0"
        />
        <button
          data-example-control
          type="button"
          @click="nestedOpen = true"
        >
          Open nested dialog
        </button>
        <button
          data-example-control
          type="button"
          @click="dialogOpen = false"
        >
          Close mobile dialog
        </button>
        <div
          data-testid="release-mobile-dialog-scroller"
          h="40"
          overflow="auto"
        >
          <p
            v-for="row in rows"
            :key="row"
          >
            {{ row }}
          </p>
        </div>
      </div>
    </Dialog>

    <Dialog
      v-model="nestedOpen"
      manual
      no-transition
      title="Nested dialog"
    >
      <button
        data-example-control
        type="button"
        @click="nestedOpen = false"
      >
        Close nested dialog
      </button>
    </Dialog>
  </section>
</template>
