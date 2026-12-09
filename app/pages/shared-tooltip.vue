<script setup lang="ts" vapor>
import { notify } from '#imports'
import Tooltip from '#layers/ui/app/components/Tooltip/Tooltip.vue'
import TooltipSlotContext from '../components/testing/TooltipSlotContext.vue'

provide('tooltip-test-context', 'Author context preserved')

const a = ref(false)
const b = ref(false)
const label = ref('Beta content')

const alternate = useTemplateRef<HTMLButtonElement>('alternate')
// (the declarations unmount and remount below, so their buttons are named targets, not #trigger elements)
const alpha = useTemplateRef<HTMLButtonElement>('alpha')
const beta = useTemplateRef<HTMLButtonElement>('beta')
const referenceTarget = shallowRef<HTMLElement | null>(null)

const mounted = ref(true)
const manual = ref(false)
const ready = ref(false)

onMounted(() => {
  ready.value = true
})
</script>

<template>
  <main
    class="p-8"
    data-testid="shared-tooltip-page"
    :data-ready="ready"
  >
    <h1>Shared tooltip</h1>

    <button
      data-example-control
      @click="notify({ title: 'Automatic notification host', timeout: 0 })"
    >
      Show notification
    </button>

    <div
      class="flex gap-32 my-12"
    >
      <button
        ref="alpha"
        data-example-control
        data-testid="tooltip-trigger-a"
      >
        Alpha

        <Tooltip
          v-if="mounted"
          v-model="a"
          :reference-target="alpha"
          :manual
          :delay="[400, 300]"
          :content="{ title: 'Alpha content' }"
          placement="bottom"
          data-testid="shared-bubble"
        />
      </button>

      <button
        ref="beta"
        data-example-control
        data-testid="tooltip-trigger-b"
      >
        Beta

        <Tooltip
          v-if="mounted"
          v-model="b"
          :reference-target="referenceTarget ?? beta"
          :manual
          :delay="[400, 300]"
          placement="bottom"
          data-testid="shared-bubble"
        >
          <template #default="{ contentClass }">
            <div :class="contentClass">
              <span>{{ label }}</span>
              <TooltipSlotContext />
            </div>
          </template>
        </Tooltip>
      </button>
    </div>

    <button
      ref="alternate"
      class="ml-100"
      data-example-control
      data-testid="alternate-target"
    >
      Alternate target
    </button>

    <button
      data-example-control
      @click="referenceTarget = alternate"
    >
      Move Beta target
    </button>

    <button
      data-example-control
      @click="referenceTarget = null"
    >
      Reset Beta target
    </button>

    <output
      data-example-output
      aria-label="Tooltip models"
      data-testid="tooltip-models"
    >{{ a }}/{{ b }}</output>

    <button
      data-example-control
      @click="label = 'Updated Beta'"
    >
      Update content
    </button>

    <button
      data-example-control
      @click="manual = !manual"
    >
      Toggle manual
    </button>

    <button
      data-example-control
      @click="a = true"
    >
      Open Alpha
    </button>

    <button
      data-example-control
      @click="b = true"
    >
      Open Beta
    </button>

    <button
      data-example-control
      @click="b = false"
    >
      Close Beta
    </button>

    <button
      data-example-control
      @click="mounted = !mounted"
    >
      Toggle declarations
    </button>
  </main>
</template>
