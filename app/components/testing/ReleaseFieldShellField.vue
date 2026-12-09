<script setup lang="ts" vapor>
// Field: the control shell of Selector and FileInputSimple, which pass
// has-content like this fixture does. The focusable
// span.control emits focus and blur, a click anywhere on the wrapper reaches
// the consumer once, and parent errors reach the control's aria attributes.
// ?errors=1 starts with errors so server HTML can be checked without JavaScript.
const route = useRoute()

const errorsOn = ref(route.query.errors === '1')
const value = ref<string | undefined>()
const readonlyMode = ref(false)
const disabledMode = ref(false)
const counts = reactive({ focus: 0, blur: 0, click: 0 })
const ready = ref(false)

const errors = computed(() => errorsOn.value ? ['Field error'] : [])

function reset() {
  counts.focus = 0
  counts.blur = 0
  counts.click = 0
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="field-shell-field-example"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        type="button"
        @click="errorsOn = !errorsOn"
      >
        Toggle field errors
      </button>
      <button
        data-example-control
        type="button"
        @click="value = value ? undefined : 'Picked value'"
      >
        Toggle field value
      </button>
      <button
        data-example-control
        type="button"
        @click="readonlyMode = !readonlyMode"
      >
        Toggle field readonly
      </button>
      <button
        data-example-control
        type="button"
        @click="disabledMode = !disabledMode"
      >
        Toggle field disabled
      </button>
      <button
        data-example-control
        type="button"
        @click="reset"
      >
        Reset counts
      </button>
    </div>

    <button
      data-example-control
      data-testid="field-shell-before"
      type="button"
    >
      Before field
    </button>

    <Field
      data-testid="shell-plain-field"
      label="Field label"
      hint="Field hint"
      placeholder="Field placeholder"
      :model-value="value"
      :has-content="!!value"
      :errors
      :readonly="readonlyMode"
      :disabled="disabledMode"
      @focus="counts.focus++"
      @blur="counts.blur++"
      @click="counts.click++"
    >
      <span
        v-if="value"
        data-testid="shell-plain-field-value"
      >{{ value }}</span>
    </Field>

    <button
      data-example-control
      data-testid="field-shell-after"
      type="button"
    >
      After field
    </button>

    <output data-testid="field-shell-field-counts">{{ counts.focus }} / {{ counts.blur }} / {{ counts.click }}</output>
  </section>
</template>
