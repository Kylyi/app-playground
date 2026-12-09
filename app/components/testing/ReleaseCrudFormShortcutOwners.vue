<script setup lang="ts" vapor>
// Edit-controls forms mounted after `ReleaseCrudFormShortcuts`, none of which may
// take E or Ctrl/Cmd+E from its last form (D) while it shows no edit or cancel
// button, is hidden, is cached by KeepAlive or sits in a closed dialog or drawer
const editing = reactive({
  noControls: false,
  noButtons: false,
  hidden: false,
  cached: false,
  native: false,
  dialog: false,
})

const cachedMounts = ref(0)
const isHiddenShown = ref(false)
const isCachedShown = ref(false)
const isDialogOpen = ref(false)
// A closed drawer keeps its form mounted, hidden by `visibility`
const isDrawerOpen = ref(false)
const isDrawerEditing = ref(false)
const nativeDialogEl = useTemplateRef<HTMLDialogElement>('nativeDialogEl')
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="crud-form-shortcut-owners"
  >
    <div data-testid="form-no-controls">
      <Form
        v-model:is-editing="editing.noControls"
        label="Submit without controls"
        :submit-confirmation="false"
        :focus-first-input="false"
        :has-controls="false"
        edit-controls
      >
        <input aria-label="Field without controls">
      </Form>
    </div>

    <div data-testid="form-no-buttons">
      <Form
        v-model:is-editing="editing.noButtons"
        label="Submit without buttons"
        :submit-confirmation="false"
        :focus-first-input="false"
        :edit-controls="{ cancel: false, edit: false }"
      >
        <input
          data-testid="field-no-buttons"
          aria-label="Field without buttons"
        >
      </Form>
      <button
        data-example-control
        type="button"
        @click="editing.noButtons = !editing.noButtons"
      >
        Toggle editing without buttons
      </button>
    </div>

    <div class="flex gap-2 flex-wrap">
      <button
        data-example-control
        type="button"
        @click="isHiddenShown = !isHiddenShown"
      >
        Toggle hidden form
      </button>
      <button
        data-example-control
        type="button"
        @click="isCachedShown = !isCachedShown"
      >
        Toggle cached form
      </button>
      <button
        data-example-control
        type="button"
        @click="nativeDialogEl?.showModal()"
      >
        Open native dialog
      </button>
      <button
        data-example-control
        type="button"
        @click="isDialogOpen = true"
      >
        Open shortcut dialog
      </button>
    </div>

    <div
      v-show="isHiddenShown"
      data-testid="form-hidden"
    >
      <Form
        v-model:is-editing="editing.hidden"
        label="Submit hidden"
        :submit-confirmation="false"
        :focus-first-input="false"
        :edit-controls="{ cancel: true, edit: true }"
      >
        <input aria-label="Field hidden">
      </Form>
    </div>

    <KeepAlive>
      <ReleaseCrudFormCachedForm
        v-if="isCachedShown"
        v-model:is-editing="editing.cached"
        @mounted="cachedMounts++"
      />
    </KeepAlive>

    <dialog
      ref="nativeDialogEl"
      data-testid="native-dialog"
    >
      <button
        data-example-control
        data-testid="native-dialog-action"
        type="button"
      >
        Native dialog action
      </button>
      <Form
        v-model:is-editing="editing.native"
        label="Submit native"
        :submit-confirmation="false"
        :focus-first-input="false"
        :edit-controls="{ cancel: true, edit: true }"
      >
        <input aria-label="Field native">
      </Form>
      <button
        data-example-control
        type="button"
        @click="nativeDialogEl?.close()"
      >
        Close native dialog
      </button>
    </dialog>

    <Dialog
      v-model="isDialogOpen"
      manual
      no-transition
      title="Shortcut dialog"
      data-testid="shortcut-dialog"
    >
      <div
        class="flex flex-col gap-3 p-4"
      >
        <button
          data-example-control
          data-testid="shortcut-dialog-action"
          type="button"
        >
          Dialog action
        </button>
        <Form
          v-model:is-editing="editing.dialog"
          label="Submit dialog"
          :submit-confirmation="false"
          :focus-first-input="false"
          :edit-controls="{ cancel: true, edit: true }"
        >
          <input aria-label="Field dialog">
        </Form>
        <button
          data-example-control
          type="button"
          @click="isDialogOpen = false"
        >
          Close shortcut dialog
        </button>
      </div>
    </Dialog>

    <Drawer
      v-model="isDrawerOpen"
      absolute
      title="Shortcut drawer"
      data-testid="shortcut-drawer"
    >
      <Form
        v-model:is-editing="isDrawerEditing"
        label="Submit drawer"
        :submit-confirmation="false"
        :focus-first-input="false"
        :edit-controls="{ cancel: true, edit: true }"
      >
        <input aria-label="Field drawer">
      </Form>
    </Drawer>

    <output
      data-example-output
      data-testid="drawer-editing-state"
    >{{ isDrawerEditing }}</output>
    <output
      data-example-output
      data-testid="owner-editing-state"
    >{{ editing.noControls }}:{{ editing.noButtons }}:{{ editing.hidden }}:{{ editing.cached }}:{{ editing.native }}:{{ editing.dialog }}</output>
    <output
      data-example-output
      data-testid="cached-mounts"
    >{{ cachedMounts }}</output>
  </section>
</template>
