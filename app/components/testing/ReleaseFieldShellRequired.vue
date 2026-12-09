<script setup lang="ts" vapor>
import { type } from 'arktype'

// The label asterisk comes from the ArkType schema: optional keys inside a
// nested object or an array item must not be marked required.
const scope = 'release-field-shell-required'

const model = ref({
  name: '',
  address: { street: '', zip: '' },
  tags: [{ label: '', note: '' }],
})

const schema = type({
  'name': 'string',
  'address?': { 'street': 'string', 'zip?': 'string' },
  'tags': type({ 'label': 'string', 'note?': 'string' }).array(),
})

useArk({
  state: model,
  schema,
  scope,
  name: 'ReleaseFieldShellRequired',
})

const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="field-shell-required-example"
    :data-ready="ready"
  >
    <div data-testid="field-shell-required-name">
      <TextInput
        v-model="model.name"
        label="Name"
        :validation-path="{ scope, path: 'name' }"
      />
    </div>
    <div data-testid="field-shell-required-street">
      <TextInput
        v-model="model.address.street"
        label="Street"
        :validation-path="{ scope, path: 'address.street' }"
      />
    </div>
    <div data-testid="field-shell-required-zip">
      <TextInput
        v-model="model.address.zip"
        label="Zip"
        :validation-path="{ scope, path: 'address.zip' }"
      />
    </div>
    <div data-testid="field-shell-required-tag-label">
      <TextInput
        v-model="model.tags[0]!.label"
        label="Tag label"
        :validation-path="{ scope, path: 'tags.0.label' }"
      />
    </div>
    <div data-testid="field-shell-required-tag-note">
      <TextInput
        v-model="model.tags[0]!.note"
        label="Tag note"
        :validation-path="{ scope, path: 'tags.0.note' }"
      />
    </div>
  </section>
</template>
