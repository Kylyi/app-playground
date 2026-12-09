<script setup lang="ts" vapor>
const route = useRoute()
const ready = ref(false)

// `?mode=opt-out` starts with the download link hidden so the server HTML
// shows the opt-out before any client code runs.
const noDownloadButton = ref(route.query.mode === 'opt-out')

const explicitFile: IFile = { name: 'Explicit link.txt', path: 'docs/explicit.txt', type: 'text/plain', size: 64 }
const generatedFile: IFile = { name: 'Generated link.txt', path: 'docs/generated.txt', type: 'text/plain', size: 128 }

// One file per mapped MIME type and extension: every mapped icon must resolve
// to generated icon CSS (a class missing the `i-` prefix renders blank).
const iconFiles: IFile[] = [
  { name: 'Report.pdf', type: 'application/pdf' },
  { name: 'Table.csv', type: 'text/csv' },
  { name: 'Sheet.xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  { name: 'Letter.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  { name: 'Deck.pptx', type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  { name: 'Sheet.xls', type: 'application/vnd.ms-excel' },
  { name: 'Letter.doc', type: 'application/msword' },
  { name: 'Deck.ppt', type: 'application/vnd.ms-powerpoint' },
  { name: 'Notes.txt', type: 'text/plain' },
  { name: 'Data.json', type: 'application/json' },
  { name: 'Archive.zip', type: 'application/zip' },
]

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="release-file-preview-fixture"
    :data-ready="ready"
  >
    <label>
      <input
        v-model="noDownloadButton"
        type="checkbox"
        data-testid="release-no-download-toggle"
      >
      noDownloadButton
    </label>

    <FilePreview2
      :file="explicitFile"
      download-url="/link-test.txt"
      :no-download-button="noDownloadButton"
      data-testid="release-preview-explicit"
    />

    <FilePreview2
      :file="generatedFile"
      :no-download-button="noDownloadButton"
      data-testid="release-preview-generated"
    />

    <div
      class="grid grid-cols-4 gap-2"
      data-testid="release-file-icons-by-type"
    >
      <FilePreview
        v-for="file in iconFiles"
        :key="file.name"
        :file
        no-download-button
        :data-file-type="file.type"
      />
    </div>

    <div
      class="grid grid-cols-4 gap-2"
      data-testid="release-file-icons-by-extension"
    >
      <FileStringPreview
        v-for="file in iconFiles"
        :key="file.name"
        :file
        :actions="{ download: false }"
        :data-file-name="file.name"
      />
    </div>
  </section>
</template>
