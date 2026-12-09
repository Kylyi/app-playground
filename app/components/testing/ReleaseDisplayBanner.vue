<script setup lang="ts" vapor>
// Mirrors FormErrors: a dismissable Banner list whose parent drops an item on
// `dismiss`, plus a `no-transition` Banner controlled through v-model.
const ready = ref(false)
const errors = ref(['first', 'second'])
const dismissed = ref<string[]>([])
const attachedOnDismiss = ref<string[]>([])
const instantVisible = ref(true)
const instantDismissals = ref(0)

function handleDismiss(error: string) {
  // `dismiss` is emitted on after-leave, so the banner is already detached.
  if (document.querySelector(`[data-testid="release-banner-${error}"]`)) {
    attachedOnDismiss.value = [...attachedOnDismiss.value, error]
  }

  dismissed.value = [...dismissed.value, error]
  errors.value = errors.value.filter(item => item !== error)
}

function restoreErrors() {
  errors.value = ['first', 'second']
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-2"
    data-testid="release-display-banner"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        @click="restoreErrors"
      >
        Restore banners
      </button>
      <button
        data-example-control
        @click="instantVisible = true"
      >
        Show instant banner
      </button>
    </div>

    <Banner
      v-for="error in errors"
      :key="error"
      variant="error"
      dismissable
      icon-center
      :label="`Banner ${error}`"
      :data-testid="`release-banner-${error}`"
      @dismiss="handleDismiss(error)"
    />

    <Banner
      v-model="instantVisible"
      variant="info"
      dismissable
      no-transition
      label="Instant banner"
      data-testid="release-banner-instant"
      @dismiss="instantDismissals++"
    />

    <output data-testid="release-banner-dismissed">{{ dismissed.join(',') }}</output>
    <output data-testid="release-banner-attached-on-dismiss">{{ attachedOnDismiss.join(',') }}</output>
    <output data-testid="release-banner-instant-dismissals">{{ instantDismissals }}</output>
  </section>
</template>
