<script setup lang="ts" vapor>
const route = useRoute()
const ready = ref(false)

// Menu with the default transition: evidence is recorded by the emits themselves
const transitionOpen = ref(false)
const transitionLog = ref({
  beforeHide: 0,
  hide: 0,
  menusAtBeforeHide: [] as number[],
  leavingAtNextFrame: [] as string[],
  stateAtNextFrame: [] as (string | null)[],
  menusAtHide: [] as number[],
})

function countTransitionMenus() {
  return document.querySelectorAll('.release-transition-menu').length
}

function onTransitionBeforeHide() {
  transitionLog.value.beforeHide++
  transitionLog.value.menusAtBeforeHide.push(countTransitionMenus())
  // One frame into the leave the menu is still rendered and runs the leave transition
  requestAnimationFrame(() => {
    const leaving = document.querySelector('.release-transition-menu.v-leave-active')
    transitionLog.value.leavingAtNextFrame.push(leaving ? 'leaving' : 'none')
    transitionLog.value.stateAtNextFrame.push(leaving?.getAttribute('data-state') ?? null)
  })
}

function onTransitionHide() {
  transitionLog.value.hide++
  transitionLog.value.menusAtHide.push(countTransitionMenus())
}

// Dialog > outer menu > inner menu, opened by their own triggers
const stackDialog = ref(false)
const stackOuter = ref(false)
const stackInner = ref(false)

// Manual menu: its reference is not a trigger
const manualOpen = ref(false)

// Dialog with the default backdrop and transition
const backdropOpen = ref(false)
const backdropHides = ref(0)

// Dialog whose own close paths are vetoed by `beforeHideFnc`
const guardedOpen = ref(false)
const guardedAllow = ref(false)
const guardedCalls = ref(0)

function guardDialog() {
  guardedCalls.value++

  return guardedAllow.value
}

// Scroll lock: a declarative dialog and programmatic dialogs (which mount open)
const lockOpen = ref(false)
const { dialogs, createDialog } = useDialog()

function openProgrammatic() {
  createDialog({ 'title': 'Programmatic lock dialog', 'data-testid': 'release-layers-programmatic-dialog' })
}

// Overlays open at the first (server) render: ?open=true (the dialog), ?open=menu or ?open=all
const initialDialog = ref(['true', 'all'].includes(String(route.query.open)))
const initialMenu = ref(['menu', 'all'].includes(String(route.query.open)))

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-overlays-layers"
    :data-ready="ready"
    p="4"
  >
    <p>
      Vrstvy overlayů: přechod Menu a jeho hide, Escape a klik mimo ve vnořeném zásobníku, backdrop Dialogu,
      strážce zavření a zámek scrollu.
    </p>

    <!-- Inert area for real clicks outside every layer (a click on <body> is ignored on purpose) -->
    <div
      data-testid="release-layers-outside"
      h="10"
      m="y-2"
      border="1 dashed ca"
    >
      Outside area
    </div>

    <!-- Default transition, with the overlay -->
    <div
      flex="~ gap-4 items-center"
      m="y-4"
    >
      <Menu
        v-model="transitionOpen"
        :no-overlay="false"
        class="release-transition-menu"
        data-testid="release-layers-transition-menu"
        @before-hide="onTransitionBeforeHide"
        @hide="onTransitionHide"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-layers-transition-trigger"
            v-bind="props"
          >
            Transition trigger
          </button>
        </template>

        <template #default="{ hide }">
          <button
            data-example-control
            @click="hide()"
          >
            Close transition menu
          </button>
        </template>
      </Menu>
      <output
        data-example-output
        aria-label="Transition log"
        data-testid="release-layers-transition-log"
      >{{ JSON.stringify(transitionLog) }}</output>
    </div>

    <!-- Nested stack -->
    <div
      flex="~ gap-4 items-center"
      m="y-4"
    >
      <button
        data-example-control
        @click="stackDialog = true"
      >
        Open stack dialog
      </button>
      <output
        data-example-output
        aria-label="Stack models"
        data-testid="release-layers-stack-models"
      >{{ stackDialog }}/{{ stackOuter }}/{{ stackInner }}</output>
      <Dialog
        v-model="stackDialog"
        manual
        title="Stack dialog"
        data-testid="release-layers-stack-dialog"
      >
        <p>Stack dialog content</p>
        <Menu
          v-model="stackOuter"
          data-testid="release-layers-outer-menu"
        >
          <template #trigger="{ props }">
            <button
              data-example-control
              data-testid="release-layers-outer-trigger"
              v-bind="props"
            >
              Open outer menu
            </button>
          </template>

          <p>Outer menu content</p>
          <Menu
            v-model="stackInner"
            data-testid="release-layers-inner-menu"
          >
            <template #trigger="{ props }">
              <button
                data-example-control
                data-testid="release-layers-inner-trigger"
                v-bind="props"
              >
                Open inner menu
              </button>
            </template>

            <p>Inner menu content</p>
          </Menu>
        </Menu>
      </Dialog>
    </div>

    <!-- Manual menu: a click on its reference or inside keeps it open -->
    <div
      flex="~ gap-4 items-center"
      m="y-4"
    >
      <Menu
        v-model="manualOpen"
        manual
        no-transition
        data-testid="release-layers-manual-menu"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-layers-manual-reference"
            v-bind="props"
          >
            Manual reference
          </button>
        </template>

        <p>Manual menu content</p>
      </Menu>
      <button
        data-example-control
        @click="manualOpen = true"
      >
        Open manual menu
      </button>
      <output
        data-example-output
        aria-label="Manual model"
        data-testid="release-layers-manual-model"
      >{{ manualOpen }}</output>
    </div>

    <!-- Default backdrop and transition -->
    <div
      flex="~ gap-4 items-center"
      m="y-4"
    >
      <button
        data-example-control
        @click="backdropOpen = true"
      >
        Open backdrop dialog
      </button>
      <output
        data-example-output
        aria-label="Backdrop dialog hides"
        data-testid="release-layers-backdrop-hides"
      >{{ backdropHides }}</output>
      <Dialog
        v-model="backdropOpen"
        manual
        title="Backdrop dialog"
        data-testid="release-layers-backdrop-dialog"
        @hide="backdropHides++"
      >
        <p>Backdrop dialog content</p>
      </Dialog>
    </div>

    <!-- Guarded dialog: close button, Escape and backdrop all ask `beforeHideFnc` -->
    <div
      flex="~ gap-4 items-center"
      m="y-4"
    >
      <button
        data-example-control
        @click="guardedOpen = true"
      >
        Open guarded dialog
      </button>
      <output
        data-example-output
        aria-label="Guarded dialog state"
        data-testid="release-layers-guarded-state"
      >{{ JSON.stringify({ open: guardedOpen, calls: guardedCalls }) }}</output>
      <Dialog
        v-model="guardedOpen"
        manual
        title="Guarded dialog"
        :before-hide-fnc="guardDialog"
        data-testid="release-layers-guarded-dialog"
      >
        <label>
          <input
            v-model="guardedAllow"
            type="checkbox"
          >
          Allow dialog close
        </label>
      </Dialog>
    </div>

    <!-- Scroll lock -->
    <div
      flex="~ gap-4 items-center"
      m="y-4"
    >
      <button
        data-example-control
        @click="lockOpen = true"
      >
        Open lock dialog
      </button>
      <button
        data-example-control
        @click="openProgrammatic"
      >
        Open programmatic dialog
      </button>
      <output
        data-example-output
        aria-label="Programmatic dialogs"
        data-testid="release-layers-programmatic-count"
      >{{ dialogs.length }}</output>
      <Dialog
        v-model="lockOpen"
        manual
        title="Lock dialog"
        data-testid="release-layers-lock-dialog"
      >
        <button
          data-example-control
          @click="openProgrammatic"
        >
          Open programmatic from dialog
        </button>
        <button
          data-example-control
          @click="lockOpen = false"
        >
          Close lock dialog
        </button>
      </Dialog>
      <DialogHost :dialogs>
        <template #default="{ hide }">
          <button
            data-example-control
            @click="hide()"
          >
            Close programmatic dialog
          </button>
        </template>
      </DialogHost>
    </div>

    <!-- Open at the first render (?open=true) -->
    <div
      flex="~ gap-4 items-center"
      m="y-4"
    >
      <Menu
        v-model="initialMenu"
        manual
        data-testid="release-layers-initial-menu"
      >
        <template #trigger="{ props }">
          <button
            data-example-control
            data-testid="release-layers-initial-reference"
            v-bind="props"
          >
            Initial menu reference
          </button>
        </template>

        <p>Initial menu content</p>
      </Menu>
      <output
        data-example-output
        aria-label="Initial models"
        data-testid="release-layers-initial-models"
      >{{ initialDialog }}/{{ initialMenu }}</output>
      <Dialog
        v-model="initialDialog"
        manual
        title="Initial dialog"
        data-testid="release-layers-initial-dialog"
      >
        <p>Initial dialog content</p>
        <button
          data-example-control
          @click="initialDialog = false"
        >
          Close initial dialog
        </button>
      </Dialog>
    </div>
  </section>
</template>
