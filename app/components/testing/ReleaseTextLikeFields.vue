<script setup lang="ts" vapor>
const route = useRoute()
const ready = ref(false)

// Caret: the parent echoes every accepted value, at once or after a store round trip
const DIGITS_MASK = { mask: /^\d*$/ }
const syncValue = ref<string | null>('1234')
const syncEchoes = ref(0)
const delayedValue = ref<string | null>('1234')
const delayedEchoes = ref(0)

function handleSyncUpdate(value?: string | null) {
  syncValue.value = value ?? null
  syncEchoes.value++
}

function handleDelayedUpdate(value?: string | null) {
  setTimeout(() => {
    delayedValue.value = value ?? null
    delayedEchoes.value++
  }, 50)
}

// Field states
const stateValue = ref<string | null>('secret')
const readonlyMode = ref(false)
const disabledMode = ref(false)
const passwordMode = ref(false)
const stateClears = ref(0)
const areaValue = ref<string | null>('area')
const autogrowMode = ref(false)

// Feedback: a parent error that carries markup must render as text
const errorMode = ref(false)
const errors = computed(() => errorMode.value ? ['<b>Bold</b> & <img src="x">'] : [])

// An app renders InputClearBtn itself and names it with its own aria-label
const appClearMode = route.query.clear === 'aria'
const appClears = ref(0)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3"
    data-testid="text-like-fields-example"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        type="button"
        @click="readonlyMode = !readonlyMode"
      >
        Toggle readonly
      </button>
      <button
        data-example-control
        type="button"
        @click="disabledMode = !disabledMode"
      >
        Toggle disabled
      </button>
      <button
        data-example-control
        type="button"
        @click="passwordMode = !passwordMode"
      >
        Toggle password
      </button>
      <button
        data-example-control
        type="button"
        @click="stateValue = 'replacement'"
      >
        Replace model
      </button>
      <button
        data-example-control
        type="button"
        @click="autogrowMode = !autogrowMode"
      >
        Toggle autogrow
      </button>
      <button
        data-example-control
        type="button"
        @click="errorMode = !errorMode"
      >
        Toggle error
      </button>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <TextInput
        :model-value="syncValue"
        data-testid="caret-sync-field"
        label="Digits echoed at once"
        :mask="DIGITS_MASK"
        :empty-value="null"
        @update:model-value="handleSyncUpdate"
      />
      <TextInput
        :model-value="delayedValue"
        data-testid="caret-delayed-field"
        label="Digits echoed later"
        :mask="DIGITS_MASK"
        :empty-value="null"
        @update:model-value="handleDelayedUpdate"
      />
      <TextInput
        v-model="stateValue"
        data-testid="state-field"
        label="State field"
        :type="passwordMode ? 'password' : 'text'"
        :readonly="readonlyMode"
        :disabled="disabledMode"
        :empty-value="null"
        clearable
        @clear="stateClears++"
      />
      <button
        data-example-control
        data-testid="state-next"
        type="button"
      >
        After state field
      </button>
      <TextArea
        v-model="areaValue"
        data-testid="area-field"
        label="Area field"
        :rows="2"
        :autogrow="autogrowMode"
        :readonly="readonlyMode"
        :empty-value="null"
        clearable
      />
      <TextInput
        model-value="feedback"
        data-testid="feedback-field"
        label="Feedback field"
        hint="Feedback hint"
        :errors
      />
      <TextInput
        model-value="feedback"
        data-testid="feedback-slot-field"
        label="Feedback slot field"
        hint="Replaced hint"
        :errors
      >
        <template #hint>
          <span data-testid="feedback-slot-hint">Slot hint</span>
        </template>
      </TextInput>
    </div>
    <div
      v-if="appClearMode"
      class="flex gap-2 items-center"
      data-testid="app-clear-example"
    >
      <InputClearBtn
        aria-label="Smazat filtr"
        data-testid="app-clear-btn"
        @clear="appClears++"
      />
      <output
        data-example-output
        data-testid="app-clears"
      >{{ appClears }}</output>
    </div>
    <output
      data-example-output
      data-testid="caret-values"
    >{{ JSON.stringify([syncValue, syncEchoes, delayedValue, delayedEchoes]) }}</output>
    <output
      data-example-output
      data-testid="state-value"
    >{{ JSON.stringify(stateValue) }} / {{ stateClears }}</output>
  </section>
</template>
