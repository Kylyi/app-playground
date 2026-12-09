<script setup lang="ts" vapor>
const ready = ref(false)

const binaryToggle = ref(false)
const binaryToggleChanges = ref(0)
const readonlyToggle = ref(false)
const disabledToggle = ref(false)
// Counts every model update of the readonly and disabled toggles: any update is a defect
const lockedToggleChanges = ref(0)
const stringToggle = ref<string>('true')

const plainCheckbox = ref(false)
const plainCheckboxChanges = ref(0)
const readonlyCheckbox = ref(false)
const disabledCheckbox = ref(true)
const lockedCheckboxChanges = ref(0)
const checkboxItems = ref<string[]>(['alpha'])

const radioValue = ref('first')
const radioChanges = ref(0)

const groupValue = ref<string>()
const groupChanges = ref(0)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="choice-controls"
    :data-ready="ready"
  >
    <div
      class="flex flex-wrap items-center gap-3"
      data-testid="choice-toggles"
    >
      <button
        data-example-control
        type="button"
      >
        Before toggles
      </button>
      <Toggle
        v-model="binaryToggle"
        data-testid="choice-toggle-binary"
        label="Binary toggle"
        @update:model-value="binaryToggleChanges++"
      />
      <Toggle
        v-model="disabledToggle"
        data-testid="choice-toggle-disabled"
        label="Disabled toggle"
        disabled
        @update:model-value="lockedToggleChanges++"
      />
      <button
        data-example-control
        type="button"
      >
        After toggles
      </button>
      <Toggle
        v-model="readonlyToggle"
        data-testid="choice-toggle-readonly"
        label="Readonly toggle"
        readonly
        @update:model-value="lockedToggleChanges++"
      />
      <Toggle
        v-model="stringToggle"
        data-testid="choice-toggle-string"
        :check-value="true"
        :uncheck-value="false"
        allow-string
        label="String toggle"
      />
    </div>
    <output
      data-example-output
      data-testid="choice-toggle-state"
    >{{ `${binaryToggle}:${binaryToggleChanges}` }}</output>
    <output
      data-example-output
      data-testid="choice-toggle-locked-state"
    >{{ `${readonlyToggle}:${disabledToggle}:${lockedToggleChanges}` }}</output>

    <div
      class="flex flex-wrap items-center gap-3"
      data-testid="choice-checkboxes"
    >
      <button
        data-example-control
        type="button"
      >
        Before checkboxes
      </button>
      <Checkbox
        v-model="plainCheckbox"
        data-testid="choice-checkbox-plain"
        label="Plain checkbox"
        name="choice-plain"
        @update:model-value="plainCheckboxChanges++"
      />
      <Checkbox
        v-model="disabledCheckbox"
        data-testid="choice-checkbox-disabled"
        label="Disabled checkbox"
        name="choice-disabled"
        disabled
        @update:model-value="lockedCheckboxChanges++"
      />
      <button
        data-example-control
        type="button"
      >
        After checkboxes
      </button>
      <Checkbox
        v-model="readonlyCheckbox"
        data-testid="choice-checkbox-readonly"
        label="Readonly checkbox"
        readonly
        @update:model-value="lockedCheckboxChanges++"
      />
      <Checkbox
        v-model="checkboxItems"
        data-testid="choice-checkbox-alpha"
        check-value="alpha"
        label="Alpha"
      />
      <Checkbox
        v-model="checkboxItems"
        data-testid="choice-checkbox-beta"
        check-value="beta"
        label="Beta"
      />
    </div>
    <output
      data-example-output
      data-testid="choice-checkbox-state"
    >{{ `${plainCheckbox}:${plainCheckboxChanges}` }}</output>
    <output
      data-example-output
      data-testid="choice-checkbox-locked-state"
    >{{ `${readonlyCheckbox}:${disabledCheckbox}:${lockedCheckboxChanges}` }}</output>
    <output
      data-example-output
      data-testid="choice-checkbox-items"
    >{{ checkboxItems.join(',') }}</output>

    <div
      class="flex flex-wrap items-center gap-3"
      data-testid="choice-radios"
    >
      <button
        data-example-control
        type="button"
      >
        Before radios
      </button>
      <Radio
        v-model="radioValue"
        val="first"
        label="First radio"
        name="choice-radio"
        data-testid="choice-radio-first"
        @update:model-value="radioChanges++"
      />
      <Radio
        v-model="radioValue"
        val="second"
        label="Second radio"
        name="choice-radio"
        data-testid="choice-radio-second"
        @update:model-value="radioChanges++"
      />
      <Radio
        v-model="radioValue"
        val="disabled"
        label="Disabled radio"
        name="choice-radio"
        disabled
        data-testid="choice-radio-disabled"
        @update:model-value="radioChanges++"
      />
      <button
        data-example-control
        type="button"
      >
        After radios
      </button>
    </div>
    <output
      data-example-output
      data-testid="choice-radio-state"
    >{{ `${radioValue}:${radioChanges}` }}</output>

    <div class="flex flex-wrap items-center gap-3">
      <button
        data-example-control
        type="button"
      >
        Before group
      </button>
      <RadioGroup
        v-model="groupValue"
        label="Plan"
        orientation="horizontal"
        data-testid="choice-radio-group"
        @update:model-value="groupChanges++"
      >
        <Radio
          val="basic"
          label="Basic"
        />
        <Radio
          val="skipped"
          label="Skipped"
          disabled
        />
        <Radio
          val="pro"
          label="Pro"
        />
        <Radio
          val="team"
          label="Team"
        />
      </RadioGroup>
      <button
        data-example-control
        type="button"
      >
        After group
      </button>
    </div>
    <output
      data-example-output
      data-testid="choice-radio-group-state"
    >{{ `${groupValue ?? 'none'}:${groupChanges}` }}</output>

    <!-- Makes the page scroll so a key that scrolls the page is visible -->
    <div
      aria-hidden="true"
      style="height: 150vh"
    />
  </section>
</template>
