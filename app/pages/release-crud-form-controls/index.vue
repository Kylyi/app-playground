<script setup lang="ts">
// One fixture per mode, so the E shortcut and the confirmation menu have a
// single owner on the page
const route = useRoute()
const mode = computed(() => route.query.mode ?? 'states')
</script>

<template>
  <main
    class="flex flex-col gap-6 p-6"
    data-testid="release-crud-form-controls"
  >
    <h1>Release · ovládání formuláře</h1>
    <ReleaseCrudFormEnter v-if="mode === 'enter'" />
    <ReleaseCrudFormEdit v-else-if="mode === 'edit'" />
    <ReleaseCrudFormConfirm v-else-if="mode === 'confirm'" />
    <ReleaseCrudFormList v-else-if="mode === 'list'" />
    <ReleaseCrudFormCrud v-else-if="mode === 'crud'" />
    <ReleaseCrudFormStates
      v-else
      :initial-disabled="route.query.disabled === 'true'"
      :initial-loading="route.query.loading === 'true'"
    />
  </main>
</template>
