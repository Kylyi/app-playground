<script setup lang="ts" vapor>
import type { ExtendedDataType } from '$dataType'

const route = useRoute()
const ready = ref(false)

// RangeInput
const rangeValue = ref(40)
const rangeEmits = ref<string[]>([])
const rangeDisabled = ref(false)

function onRange(value: unknown) {
  rangeEmits.value.push(typeof value)
}

// DynamicInput: `?type=` picks the first editor, so the server renders each type
const TYPES: ExtendedDataType[] = ['string', 'number', 'boolean']
const initialType = TYPES.find(type => type === route.query.type) ?? 'string'
const dynamicType = ref<ExtendedDataType>(initialType)
const dynamicModel = ref<unknown>(initialType === 'number' ? 7 : initialType === 'boolean' ? true : 'Seven')
const dynamicEmits = ref(0)

function switchType(type: ExtendedDataType, value: unknown) {
  dynamicType.value = type
  dynamicModel.value = value
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4 p-4"
    data-testid="release-cross-cutting-components"
    :data-ready="ready"
  >
    <p>Komponenty bez vlastní skupiny: RangeInput, DynamicInput (změna typu za běhu) a MiniCard.</p>

    <!-- RangeInput -->
    <div class="flex flex-col gap-2">
      <label class="flex items-center gap-2">
        <input
          v-model="rangeDisabled"
          type="checkbox"
        >
        Disable range
      </label>
      <RangeInput
        v-model="rangeValue"
        data-testid="release-range"
        aria-label="Release range"
        :min="0"
        :max="50"
        :step="10"
        :disabled="rangeDisabled"
        @update:model-value="onRange"
      />
      <output
        data-example-output
        data-testid="release-range-state"
      >{{ JSON.stringify({ range: rangeValue, emits: rangeEmits }) }}</output>
    </div>

    <!-- DynamicInput -->
    <div class="flex flex-col gap-2">
      <div class="flex flex-wrap gap-2">
        <button
          data-example-control
          type="button"
          @click="switchType('string', 'Seven')"
        >
          Use text editor
        </button>
        <button
          data-example-control
          type="button"
          @click="switchType('number', 7)"
        >
          Use number editor
        </button>
        <button
          data-example-control
          type="button"
          @click="switchType('boolean', true)"
        >
          Use boolean editor
        </button>
      </div>
      <div data-testid="release-dynamic">
        <DynamicInput
          v-model="dynamicModel"
          :data-type="dynamicType"
          label="Dynamic value"
          layout="regular"
          :debounce="0"
          @update:model-value="dynamicEmits++"
        />
      </div>
      <output
        data-example-output
        data-testid="release-dynamic-state"
      >{{ JSON.stringify({ type: dynamicType, value: dynamicModel ?? null, emits: dynamicEmits }) }}</output>
    </div>

    <!-- MiniCard -->
    <MiniCard
      label="Release card"
      :value="1234.5"
      data-type="number"
      :original-value="1000"
      data-testid="release-mini-card"
    />
  </section>
</template>
