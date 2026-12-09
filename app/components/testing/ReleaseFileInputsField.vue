<script setup lang="ts" vapor>
const route = useRoute()
const multi = route.query.multi === 'true'
const ready = ref(false)

// `?mode=provided` seeds existing attachments (plain `IFile` records, as an
// edit form receives them) so the server HTML already renders their previews.
// The image path resolves to `public/api/files/testing/preview.svg`.
const model = ref<Array<IFile | FileModel>>(route.query.mode === 'provided'
  ? [
      { name: 'Preview image.svg', path: 'testing/preview.svg', type: 'image/svg+xml', size: 213 },
      { name: 'Notes.txt', path: 'testing/notes.txt', type: 'text/plain', size: 64 },
    ]
  : [])

const readonlyMode = ref(false)
const disabledMode = ref(false)
const addedCount = ref(0)
const removedCount = ref(0)
const removedNames = ref<string[]>([])

function handleRemoved(files: Array<IFile | FileModel>) {
  removedCount.value += files.length
  removedNames.value.push(...files.map(file => file.name ?? ''))
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3"
    data-testid="release-file-input-fixture"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-3">
      <label>
        <input
          v-model="readonlyMode"
          type="checkbox"
          data-testid="release-file-input-readonly"
        >
        readonly
      </label>
      <label>
        <input
          v-model="disabledMode"
          type="checkbox"
          data-testid="release-file-input-disabled"
        >
        disabled
      </label>
    </div>

    <FileInput
      v-model="model"
      data-testid="release-file-input-field"
      :multi
      :readonly="readonlyMode"
      :disabled="disabledMode"
      @files-added="addedCount += $event.length"
      @files-removed="handleRemoved"
    />

    <output
      data-example-output
      data-testid="release-file-input-names"
    >{{ model.map(file => file.name).join(',') || 'empty' }}</output>
    <output
      data-example-output
      data-testid="release-file-input-events"
    >{{ addedCount }}/{{ removedCount }}</output>
    <output
      data-example-output
      data-testid="release-file-input-removed"
    >{{ removedNames.join(',') || 'none' }}</output>
  </section>
</template>
