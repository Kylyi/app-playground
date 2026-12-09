<script setup lang="ts" vapor>
// vertical: the navigation sits beside the panels
const orientation = useRoute().query.mode === 'vertical' ? 'vertical' : 'horizontal'

const ready = ref(false)
const step = ref('one')
const stepper = useTemplateRef<{
  next: () => void
  prev: () => void
  hasNext: boolean
  hasPrev: boolean
}>('stepper')

const steps = [
  { name: 'one', label: 'One', description: 'First step' },
  { name: 'two', label: 'Two', description: 'Disabled step', disabled: true },
  { name: 'three', label: 'Three', description: 'Third step' },
  { name: 'four', label: 'Four', description: 'Last step' },
]

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-navigation-shell-stepper"
    :data-ready="ready"
  >
    <p>
      A non-linear Stepper lets any enabled step be picked; next and previous skip disabled steps.
    </p>

    <div class="flex flex-wrap gap-2 items-center">
      <button
        data-example-control
        @click="stepper?.next()"
      >
        Next step
      </button>
      <button
        data-example-control
        @click="stepper?.prev()"
      >
        Previous step
      </button>
      <output
        data-example-output
        aria-label="Stepper state"
        data-testid="release-shell-stepper-state"
      >{{ JSON.stringify({ step, hasNext: stepper?.hasNext, hasPrev: stepper?.hasPrev }) }}</output>
    </div>

    <Stepper
      ref="stepper"
      v-model="step"
      :orientation
      data-testid="release-shell-stepper"
    >
      <Step
        v-for="item in steps"
        :key="item.name"
        v-bind="item"
      >
        <span :data-testid="`release-shell-step-${item.name}`">{{ item.label }} content</span>
      </Step>

      <template #indicator="{ idx, status }">
        <span data-testid="release-shell-step-indicator">{{ idx + 1 }}:{{ status }}</span>
      </template>

      <template #label="{ step: slotStep }">
        <span data-testid="release-shell-step-label">Label {{ slotStep.label }}</span>
      </template>

      <template #description="{ step: slotStep, status }">
        <span data-testid="release-shell-step-description">{{ slotStep.description }} ({{ status }})</span>
      </template>
    </Stepper>
  </section>
</template>
