<script setup lang="ts" vapor>
const props = defineProps<{ initialDisabled?: boolean, initialLoading?: boolean }>()

// The query sets the first state, so the server renders it without JavaScript
const submitDisabled = ref(props.initialDisabled ?? false)
const loading = ref(props.initialLoading ?? false)
const value = ref('Draft')
const submits = ref(0)
const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="crud-form-states"
    :data-ready="ready"
  >
    <label>
      <input
        v-model="submitDisabled"
        data-example-control
        data-testid="toggle-disabled"
        type="checkbox"
      >
      submitDisabled
    </label>
    <label>
      <input
        v-model="loading"
        data-example-control
        data-testid="toggle-loading"
        type="checkbox"
      >
      loading
    </label>

    <div data-testid="form-states">
      <Form
        label="Odeslat stav"
        :submit-confirmation="false"
        :focus-first-input="false"
        :submit-disabled
        :loading
        @submit="submits++"
      >
        <TextInput
          v-model="value"
          label="Stavové pole"
        />
      </Form>
    </div>

    <output
      data-example-output
      data-testid="states-submits"
    >{{ submits }}</output>
  </section>
</template>
