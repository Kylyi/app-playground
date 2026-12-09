<script setup lang="ts" vapor>
// A List inside a real Form, inline and in a Selector menu (teleported out of
// the form): Ctrl/Cmd+Enter on an item submits the Form exactly once
const submits = ref(0)
const choice = ref<number>()
const options = [{ id: 1, label: 'Alpha' }, { id: 2, label: 'Beta' }]
const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="crud-form-list"
    :data-ready="ready"
  >
    <div data-testid="form-list">
      <Form
        label="Odeslat výběr"
        :submit-confirmation="false"
        :focus-first-input="false"
        @submit="submits++"
      >
        <List
          :items="options"
          :search-config="{ enabled: false }"
        >
          <template #item="{ row }">
            <button
              data-example-control
              type="button"
            >
              {{ row.label }}
            </button>
          </template>
        </List>
        <div data-testid="form-list-selector">
          <Selector
            v-model="choice"
            :options
            emit-key
            label="Výběr v menu"
          />
        </div>
      </Form>
    </div>

    <output
      data-example-output
      data-testid="list-form-submits"
    >{{ submits }}</output>
  </section>
</template>
