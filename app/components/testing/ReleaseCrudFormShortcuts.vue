<script setup lang="ts" vapor>
// Forms without edit controls (A, B) and forms with edit controls (C, D), in
// mount order. The counters show which form a shortcut reached.
const counts = reactive({
  submitA: 0,
  submitB: 0,
  cancelA: 0,
  cancelB: 0,
  resetA: 0,
  cancelC: 0,
  resetC: 0,
  cancelD: 0,
  resetD: 0,
})

const editingC = ref(false)
const editingD = ref(false)
const draftC = ref('Saved C')

function resetA() {
  counts.resetA++
}

function resetC() {
  counts.resetC++
  draftC.value = 'Saved C'
}

function resetD() {
  counts.resetD++
}

const errors = ref(['Error one', 'Error two'])
const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="crud-form-shortcuts"
    :data-ready="ready"
  >
    <button
      data-example-control
      data-testid="outside-focus"
      type="button"
    >
      Outside every form
    </button>

    <div data-testid="form-a">
      <Form
        label="Submit A"
        :submit-confirmation="false"
        :focus-first-input="false"
        :reset="resetA"
        @submit="counts.submitA++"
        @cancel="counts.cancelA++"
      >
        <input
          data-testid="field-a"
          aria-label="Field A"
        >
      </Form>
    </div>

    <div data-testid="form-b">
      <Form
        label="Submit B"
        :submit-confirmation="false"
        :focus-first-input="false"
        no-enter
        @submit="counts.submitB++"
        @cancel="counts.cancelB++"
      >
        <input
          data-testid="field-b"
          aria-label="Field B"
        >
      </Form>
    </div>

    <div data-testid="form-c">
      <Form
        v-model:is-editing="editingC"
        label="Submit C"
        :submit-confirmation="false"
        :edit-controls="{ cancel: true, edit: true }"
        :reset="resetC"
        @cancel="counts.cancelC++"
      >
        <TextInput
          v-model="draftC"
          label="Field C"
          data-testid="field-c"
        />
      </Form>
      <button
        data-example-control
        type="button"
        @click="editingC = false"
      >
        Finish C from parent
      </button>
    </div>

    <div data-testid="form-d">
      <Form
        v-model:is-editing="editingD"
        label="Submit D"
        :submit-confirmation="false"
        :focus-first-input="false"
        :edit-controls="{ cancel: true, edit: true }"
        :reset="resetD"
        @cancel="counts.cancelD++"
      >
        <input
          data-testid="field-d"
          aria-label="Field D"
        >
      </Form>
    </div>

    <output
      data-example-output
      data-testid="shortcut-counts"
    >{{ counts.submitA }}:{{ counts.submitB }}|{{ counts.cancelA }}:{{ counts.cancelB }}:{{ counts.resetA }}|{{ counts.cancelC }}:{{ counts.resetC }}|{{ counts.cancelD }}:{{ counts.resetD }}</output>
    <output
      data-example-output
      data-testid="editing-state"
    >{{ editingC }}:{{ editingD }}</output>
    <output
      data-example-output
      data-testid="draft-c"
    >{{ draftC }}</output>

    <div data-testid="form-errors">
      <Form
        v-model:errors="errors"
        label="Submit errors"
        :submit-confirmation="false"
        :focus-first-input="false"
        no-controls
      >
        Errors form
      </Form>
      <button
        data-example-control
        type="button"
        @click="errors = ['Error one', 'Error two']"
      >
        Set errors again
      </button>
      <output
        data-example-output
        data-testid="errors-model"
      >{{ errors.join('|') }}</output>
    </div>
  </section>
</template>
