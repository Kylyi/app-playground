<script setup lang="ts" vapor>
const value = ref('Order 42')
const submits = ref(0)
const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="crud-form-confirm"
    :data-ready="ready"
  >
    <div data-testid="form-confirm">
      <Form
        label="Odeslat objednávku"
        submit-confirmation
        submit-confirmation-text="Opravdu odeslat objednávku?"
        :focus-first-input="false"
        @submit="submits++"
      >
        <TextInput
          v-model="value"
          label="Objednávka"
        />
      </Form>
    </div>

    <output
      data-example-output
      data-testid="confirm-submits"
    >{{ submits }}</output>
  </section>
</template>
