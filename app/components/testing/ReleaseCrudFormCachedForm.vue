<script setup lang="ts" vapor>
const emits = defineEmits<{
  (e: 'mounted'): void
}>()

// A form kept alive by `KeepAlive` while its tab is away
const isEditing = defineModel<boolean>('isEditing', { default: false })

// Lets the page tell a cached form from a mounted-again one
onMounted(() => emits('mounted'))
</script>

<template>
  <div data-testid="form-cached">
    <Form
      v-model:is-editing="isEditing"
      label="Submit cached"
      :submit-confirmation="false"
      :focus-first-input="false"
      :edit-controls="{ cancel: true, edit: true }"
    >
      <input aria-label="Field cached">
    </Form>
  </div>
</template>
