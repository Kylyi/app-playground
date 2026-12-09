<script setup lang="ts" vapor>
import type { INumberInputExpose } from '#layers/ui/app/components/Inputs/NumberInput/types/number-input-expose.type'

const ready = ref(false)
const route = useRoute()
const isCell = route.query.mode === 'cell'
const isExact = route.query.mode === 'exact'
// `local` renders inputs without an update listener (uncontrolled), and
// `rejecting` keeps the parent model while counting the requested updates.
const isLocal = route.query.mode === 'local'
const isRejecting = route.query.mode === 'rejecting'
const model = ref<number | null>(isExact ? 1e-21 : isRejecting ? 12 : 12.5)
const localModels = ref<{ empty?: number, initial?: number }>({ initial: 12 })
const updates = ref(0)
const slotsVisible = ref(false)
const visible = ref(true)
const readonlyMode = ref(false)
const input = ref<INumberInputExpose>()

function handleUpdate(value?: number | null) {
  updates.value++

  if (!isRejecting) {
    model.value = value ?? null
  }
}

function setLocalModels(value?: number) {
  localModels.value = { empty: value, initial: value }
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3"
    data-testid="number-input-example"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        type="button"
        @click="slotsVisible = !slotsVisible"
      >
        Toggle slots
      </button>
      <button
        data-example-control
        type="button"
        @click="input?.focus()"
      >
        Focus input
      </button>
      <button
        data-example-control
        type="button"
        @click="input?.select()"
      >
        Select input
      </button>
      <button
        data-example-control
        type="button"
        @mousedown.prevent
        @click="input?.blur()"
      >
        Blur input
      </button>
      <button
        data-example-control
        type="button"
        @click="model = 7.5"
      >
        Replace model
      </button>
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
        @click="visible = !visible"
      >
        Toggle owner
      </button>
      <button
        data-example-control
        type="button"
        @click="model = 0"
      >
        Set zero
      </button>
      <button
        data-example-control
        type="button"
        @click="model = null"
      >
        Set empty
      </button>
      <template v-if="isRejecting">
        <button
          data-example-control
          type="button"
          @click="model = 34"
        >
          Set 34
        </button>
        <button
          data-example-control
          type="button"
          @click="model = 56"
        >
          Set 56
        </button>
      </template>
      <template v-if="isLocal">
        <button
          data-example-control
          type="button"
          @click="setLocalModels(56)"
        >
          Set local 56
        </button>
        <button
          data-example-control
          type="button"
          @click="setLocalModels()"
        >
          Unset local
        </button>
      </template>
    </div>
    <template v-if="isLocal">
      <NumberInput
        data-testid="number-input-local-empty"
        :model-value="localModels.empty"
        :empty-value="null"
        label="Local without value"
      />
      <NumberInput
        data-testid="number-input-local-initial"
        :model-value="localModels.initial"
        :empty-value="null"
        label="Local with value"
      />
      <output data-testid="number-input-local-models">{{ JSON.stringify(localModels) }}</output>
    </template>
    <NumberInput
      v-if="visible"
      ref="input"
      :model-value="model"
      data-testid="number-input-field"
      :readonly="readonlyMode"
      :variant="isCell ? 'cell' : 'regular'"
      :size="isCell ? 'xs' : 'md'"
      :exact="isExact"
      :empty-value="null"
      :step="0.5"
      :fraction-digits="2"
      :debounce="0"
      no-grouping
      clearable
      label="Number"
      placeholder="Number value"
      layout="regular"
      @update:model-value="handleUpdate"
    >
      <template
        v-if="slotsVisible"
        #label="{ labelProps }"
      >
        <InputLabel
          v-bind="labelProps"
          :label="`Custom ${labelProps.label}`"
        />
      </template>
      <template
        v-if="slotsVisible"
        #prepend="{ focus }"
      >
        <button
          class="relative"
          data-example-control
          type="button"
          @click="focus()"
        >
          Slot focus
        </button>
      </template>
      <template
        v-if="slotsVisible"
        #append="{ clear }"
      >
        <button
          class="relative"
          data-example-control
          type="button"
          @click="clear()"
        >
          Slot clear
        </button>
      </template>
      <template
        v-if="slotsVisible"
        #hint
      >
        Custom number hint
      </template>
    </NumberInput>
    <output
      data-example-output
      data-testid="number-input-value"
    >{{ model ?? 'empty' }}</output>
    <output data-testid="number-input-updates">{{ updates }}</output>
  </section>
</template>
