<script setup lang="ts" vapor>
import { type } from 'arktype'

// One registration whose schema changes: the first requires the name, the
// second makes it optional but asks for at least five characters
const schemas = {
  required: type({ name: 'string >= 2' }),
  optional: type({ 'name?': 'string >= 5' }),
}
const schema = shallowRef<typeof schemas[keyof typeof schemas]>(schemas.required)
const model = ref({ name: 'Jan' })
const { validate, reset, validation } = useArk({
  state: model,
  schema,
  name: 'VaporArkDynamicSchemaForm',
})
// useArk's own metadata, which keeps only the errors of the current schema
const meta = computed(() => {
  const { isRequired, errors } = validation.getMeta('name')

  return JSON.stringify({ required: isRequired, errors: errors.length })
})
const submissions = ref(0)

function submit() {
  if (!validate().isValid) {
    return
  }
  submissions.value++
}
</script>

<template>
  <section
    class="flex flex-col gap-4 border-1 border-ca rounded p-4"
    data-testid="form-dynamic"
  >
    <h2>Měnitelné schéma · scope: base</h2>
    <div class="flex gap-2 flex-wrap">
      <Btn
        outlined
        label="Povinné jméno"
        type="button"
        @click="schema = schemas.required"
      />
      <Btn
        outlined
        label="Volitelné jméno, alespoň 5 znaků"
        type="button"
        @click="schema = schemas.optional"
      />
      <Btn
        outlined
        label="Skrýt chyby"
        type="button"
        @click="reset"
      />
    </div>
    <Form
      label="Uložit"
      :submit-confirmation="false"
      no-shortcuts
      no-edit-controls
      @submit="submit"
    >
      <div data-testid="name-field">
        <TextInput
          v-model="model.name"
          label="Jméno"
          validation-path="name"
          error-takes-space
        />
      </div>
    </Form>
    <p>
      Metadata: <output
        data-example-output
        aria-label="Name metadata"
        data-testid="name-meta"
      >{{ meta }}</output>
    </p>
    <p>
      Úspěšná odeslání: <output
        data-example-output
        aria-label="Submissions"
        data-testid="submissions"
      >{{ submissions }}</output>
    </p>
  </section>
</template>
