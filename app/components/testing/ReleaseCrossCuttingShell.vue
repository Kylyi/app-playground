<script setup lang="ts" vapor>
import { notify } from '#imports'

const ready = ref(false)

// The UI hosts wrap the consumer's App: the error page replaces the App, not them
function notifyAndFail() {
  notify({ title: 'Shell notification', timeout: 0 })
  showError({ statusCode: 418, statusMessage: 'Release shell error' })
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="p-4 flex flex-col gap-3"
    data-testid="release-cross-cutting-shell"
    :data-ready="ready"
  >
    <p>Obal aplikace: hostitelé UI vrstvy (tooltip, notifikace) přežijí chybovou stránku.</p>

    <button
      data-example-control
      type="button"
      @click="notifyAndFail"
    >
      Notify and show error
    </button>
  </section>
</template>
