<script setup lang="ts" vapor>
const localePath = useLocalePath()
const ready = ref(false)
const pillValue = ref('left')
const groupDisabled = ref(false)
const iconClicks = ref(0)
const pillButtons = [
  { label: 'Left', value: 'left' },
  { label: 'Middle', value: 'middle', disabled: true },
  { label: 'Right', value: 'right' },
]
const segmentedButtons = [
  { label: 'Alpha', value: 'alpha' },
  { label: 'Beta', value: 'beta' },
]
onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="release-actions-controls"
    :data-ready="ready"
  >
    <p>
      ButtonGroup, KeyboardShortcut, zakázaný UILink a kopírování.
    </p>
    <button
      data-example-control
      type="button"
      @click="groupDisabled = !groupDisabled"
    >
      Toggle group disabled
    </button>

    <ButtonGroup
      v-model="pillValue"
      :buttons="pillButtons"
      :disabled="groupDisabled"
      data-testid="release-actions-pill"
    >
      <template #right>
        <span data-testid="release-actions-pill-slot">slot:right</span>
      </template>
    </ButtonGroup>
    <output
      data-example-output
      data-testid="release-actions-pill-value"
    >{{ pillValue }}</output>

    <ButtonGroup
      variant="segmented"
      :buttons="segmentedButtons"
      :ui="{ active: 'outline-2 outline-solid outline-[#f00]' }"
      data-testid="release-actions-segmented"
    />

    <div class="flex items-center gap-4">
      <KeyboardShortcut
        char="K"
        with-ctrl
        with-alt
        with-shift
        force-visibility
        data-testid="release-actions-shortcut-all"
      />
      <KeyboardShortcut
        char="S"
        with-ctrl
        no-plus
        force-visibility
        data-testid="release-actions-shortcut-no-plus"
      />
      <KeyboardShortcut
        char="Q"
        data-testid="release-actions-shortcut-hidden"
      />
    </div>

    <Form
      label="Save shortcut form"
      :submit-confirmation="false"
      :focus-first-input="false"
      data-testid="release-actions-shortcut-form"
    >
      <input
        aria-label="Shortcut field"
        data-testid="release-actions-shortcut-field"
      >
    </Form>

    <UILink
      :to="localePath({ path: '/release-actions', query: { visited: 'true' } })"
      disabled
      data-testid="release-actions-disabled-link"
    >
      Disabled link
    </UILink>

    <div
      class="flex items-center gap-6 px-24"
    >
      <CopyBtn
        data-testid="release-actions-copy-disabled"
        model-value="Disabled copy value"
        label="Copy disabled"
        disabled
      />
      <Btn
        icon="i-material-symbols:download"
        data-testid="release-actions-icon-only"
        @click="iconClicks++"
      />
      <Btn
        icon="i-material-symbols:download"
        label=""
        :tooltip="{ label: 'Tooltip name' }"
        data-testid="release-actions-icon-tooltip"
      />
      <Btn
        label="Visible label"
        aria-label="Consumer name"
        data-testid="release-actions-consumer-name"
      />
      <CopyBtn
        model-value="Unlabelled copy value"
        name="copy-field"
        data-testid="release-actions-copy-unlabelled"
      />
      <Chip
        label="Removable chip"
        has-remove
        data-testid="release-actions-chip-removable"
      />
      <Chip
        label="Chip with tooltip"
        data-testid="release-actions-chip"
      >
        <template #tooltip>
          <span data-testid="release-actions-chip-tooltip">Chip tooltip body</span>
        </template>
      </Chip>
      <Chip
        label="Chip with label tooltip"
        :tooltip="{ label: 'Label tooltip text' }"
        data-testid="release-actions-chip-label"
      />
    </div>

    <!-- Own row: more controls in the row above would push it out of the viewport -->
    <div class="flex items-center gap-6">
      <CopyBtn
        model-value="Tooltip copy value"
        :tooltip="{ label: 'Copy tooltip name' }"
        data-testid="release-actions-copy-tooltip"
      />
      <Chip
        label="Tooltip remove chip"
        has-remove
        :remove-btn="{ tooltip: { label: 'Remove tooltip name' } }"
        data-testid="release-actions-chip-remove-tooltip"
      />
      <!-- `name` is a form field name: it never names the button -->
      <Btn
        icon="i-material-symbols:download"
        name="submit"
        data-testid="release-actions-name-only"
      />
      <Btn
        icon="i-material-symbols:download"
        name="submit"
        :tooltip="{ label: 'Send tooltip' }"
        data-testid="release-actions-name-tooltip"
      />
      <Btn
        label="Send label"
        name="submit"
        data-testid="release-actions-name-label"
      />
      <Btn
        :tooltip="{ label: 'Slot tooltip' }"
        data-testid="release-actions-slot-label-tooltip"
      >
        <template #label>
          <span>Slot label</span>
        </template>
      </Btn>
    </div>
  </section>
</template>
