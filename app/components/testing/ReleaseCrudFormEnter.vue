<script setup lang="ts" vapor>
// The first form keeps the default (plain Enter does not submit). The second
// opts out, which proves that the same key press can submit at all.
const counts = reactive({ guarded: 0, open: 0 })
const guarded = ref('Guarded')
const open = ref('Open')
const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="crud-form-enter"
    :data-ready="ready"
  >
    <div data-testid="form-guarded">
      <Form
        label="Odeslat chráněný"
        :submit-confirmation="false"
        :focus-first-input="false"
        @submit="counts.guarded++"
      >
        <TextInput
          v-model="guarded"
          label="Chráněné pole"
        />
      </Form>
    </div>

    <div data-testid="form-open">
      <Form
        label="Odeslat otevřený"
        :submit-confirmation="false"
        :focus-first-input="false"
        :prevent-submit-on-enter="false"
        @submit="counts.open++"
      >
        <TextInput
          v-model="open"
          label="Otevřené pole"
        />
      </Form>
    </div>

    <output
      data-example-output
      data-testid="enter-submits"
    >{{ counts.guarded }}:{{ counts.open }}</output>
  </section>
</template>
