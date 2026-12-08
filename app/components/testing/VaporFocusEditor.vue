<script setup lang="ts" vapor>
// Table passes these to every cell editor; declare them to keep them off <input>.
defineProps<{ size?: string, noBorder?: boolean, grow?: boolean }>()
const model = defineModel<string>()
const input = useTemplateRef<HTMLInputElement>('input')
defineExpose({
  focus: () => input.value?.focus(),
  select: () => {
    input.value?.focus()
    input.value?.select()
  },
})
</script>

<template>
  <input
    ref="input"
    v-model="model"
    data-example-control
    aria-label="Vapor editor"
  >
</template>
