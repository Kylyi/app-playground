<script setup lang="ts" vapor>
// InputWrapper shell: the layout prop picks the shell, the label targets the
// auto-generated input id, parent errors are escaped and wired to aria.
// Every initial state comes from the query so server HTML can be checked
// without JavaScript: ?mode=inline|label-inside, ?errors=1, ?hintSlot=1.
type ILayout = 'regular' | 'inline' | 'label-inside'

const LAYOUTS: ILayout[] = ['regular', 'inline', 'label-inside']
const ERRORS = ['Too long', '<b>bold</b>', '<img src=x onerror=window.__xss=1>']

const route = useRoute()

const layout = ref<ILayout>(
  LAYOUTS.find(mode => mode === route.query.mode) ?? 'regular',
)
const errorsOn = ref(route.query.errors === '1')
const hintSlot = ref(route.query.hintSlot === '1')
const visible = ref(true)
const model = ref('')
const ready = ref(false)

const errors = computed(() => errorsOn.value ? ERRORS : [])

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="field-shell-wrapper-example"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-2">
      <select
        v-model="layout"
        data-example-control
        aria-label="Shell layout"
      >
        <option
          v-for="mode in LAYOUTS"
          :key="mode"
          :value="mode"
        >
          {{ mode }}
        </option>
      </select>
      <button
        data-example-control
        type="button"
        @click="errorsOn = !errorsOn"
      >
        Toggle errors
      </button>
      <button
        data-example-control
        type="button"
        @click="hintSlot = !hintSlot"
      >
        Toggle hint slot
      </button>
      <button
        data-example-control
        type="button"
        @click="visible = !visible"
      >
        Toggle owner
      </button>
    </div>

    <output data-testid="field-shell-wrapper-state">{{ layout }} / {{ errorsOn }} / {{ hintSlot }}</output>

    <!-- No id and the default ui: the auto id and the default label behaviour are under test -->
    <TextInput
      v-if="visible"
      v-model="model"
      data-testid="shell-field"
      :layout
      label="Shell label"
      hint="Shell hint"
      :errors
    />

    <TextInput
      v-model="model"
      data-testid="shell-slot-hint-field"
      :layout
      label="Slot hint label"
      hint="Slot hint"
      :errors
    >
      <template
        v-if="hintSlot"
        #hint
      >
        <span data-testid="shell-custom-hint">Custom slot hint</span>
      </template>
    </TextInput>

    <!-- Reference for the negative token colour -->
    <span
      data-testid="shell-negative-reference"
      class="border-solid border-1 border-danger"
    >Negative reference</span>
  </section>
</template>
