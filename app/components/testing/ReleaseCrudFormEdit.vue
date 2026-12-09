<script setup lang="ts" vapor>
const counts = reactive({ submit: 0, cancel: 0, reset: 0 })
const editing = ref(false)
const name = ref('Saved name')
const ready = ref(false)

function reset() {
  counts.reset++
  name.value = 'Saved name'
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="crud-form-edit"
    :data-ready="ready"
  >
    <div data-testid="form-edit">
      <Form
        v-model:is-editing="editing"
        label="Uložit záznam"
        :submit-confirmation="false"
        :edit-controls="{ cancel: true, edit: true }"
        :reset
        @submit="counts.submit++"
        @cancel="counts.cancel++"
      >
        <TextInput
          v-model="name"
          label="Název záznamu"
        />
      </Form>
    </div>

    <output
      data-example-output
      data-testid="edit-counts"
    >{{ counts.submit }}:{{ counts.cancel }}:{{ counts.reset }}</output>
    <output
      data-example-output
      data-testid="edit-state"
    >{{ editing }}</output>
    <output
      data-example-output
      data-testid="edit-name"
    >{{ name }}</output>
  </section>
</template>
