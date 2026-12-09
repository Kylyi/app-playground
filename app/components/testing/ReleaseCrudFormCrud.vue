<script setup lang="ts" vapor>
const counts = reactive({ save: 0, cancel: 0 })
const confirmationVisible = ref(false)
const confirmationCloses = ref(0)
const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="crud-form-crud"
    :data-ready="ready"
  >
    <CrudBtns
      data-testid="crud-add-group"
      labels
      :actions="{ add: true, save: true }"
      @save="counts.save++"
    />
    <CrudBtns
      data-testid="crud-icon-group"
      :actions="{ add: true, save: true, delete: true, archive: true }"
    />
    <CrudBtns
      data-testid="crud-icon-restore-group"
      :actions="{ restore: true }"
    />

    <div data-testid="crud-cancel">
      <CrudBtnCancel
        disabled
        @cancel="counts.cancel++"
      />
    </div>

    <output
      data-example-output
      data-testid="crud-counts"
    >{{ counts.save }}:{{ counts.cancel }}</output>

    <button
      data-example-control
      type="button"
      @click="confirmationVisible = true"
    >
      Show default confirmation
    </button>
    <div data-testid="default-confirmation">
      <Confirmation
        v-model:visible="confirmationVisible"
        confirmation-text="Záznam byl uložen"
        @close="confirmationCloses++"
      />
    </div>
    <output
      data-example-output
      data-testid="default-confirmation-state"
    >{{ confirmationVisible }}:{{ confirmationCloses }}</output>
  </section>
</template>
