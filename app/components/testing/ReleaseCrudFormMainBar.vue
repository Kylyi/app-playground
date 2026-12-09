<script setup lang="ts" vapor>
const counts = reactive({
  save: 0,
  delete: 0,
  archive: 0,
  restore: 0,
})
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="crud-form-main-bar"
  >
    <MainBar
      title="Record actions"
      no-breadcrumbs
      :actions="{ save: true, delete: true, archive: true }"
      data-testid="main-bar-actions"
      @save="counts.save++"
      @delete="counts.delete++"
      @archive="counts.archive++"
      @restore="counts.restore++"
    />

    <MainBar
      title="Archived record"
      no-breadcrumbs
      :actions="{ restore: true }"
      data-testid="main-bar-restore"
      @save="counts.save++"
      @delete="counts.delete++"
      @archive="counts.archive++"
      @restore="counts.restore++"
    />

    <output
      data-example-output
      data-testid="main-bar-counts"
    >{{ counts.save }}:{{ counts.delete }}:{{ counts.archive }}:{{ counts.restore }}</output>
  </section>
</template>
