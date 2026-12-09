<script setup lang="ts" vapor>
import { notify } from '#imports'

const route = useRoute()
const ready = ref(false)
const isCorner = computed(() => route.query.variant === 'corner')

function notifyHtmlTitle() {
  notify({ title: '<img src=x onerror="window.__releaseOverlaysXss=1">', timeout: 0 })
}

function notifyList() {
  // A new subtitle array on every call, as real callers build it
  notify({ title: 'Duplicate list', type: 'warning', subtitle: ['First line', 'Second line'], timeout: 0 })
}

function notifySticky() {
  notify({ title: 'Sticky notification', timeout: 0 })
}

function notifyTimed() {
  notify({ title: 'Timed notification', timeout: 1000 })
}

function notifyWide() {
  notify({ title: 'Corner notification', type: 'positive', timeout: 0 })
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="p-4"
    data-testid="release-overlays-notifications"
    :data-ready="ready"
  >
    <p>
      Notifikace: titulek jako text, slučování podle hodnoty, timeout 0, automatické zavření a šířka u okraje
      obrazovky.
    </p>
    <button
      data-example-control
      @click="notifyHtmlTitle"
    >
      Notify HTML title
    </button>
    <button
      data-example-control
      @click="notifyList"
    >
      Notify list subtitle
    </button>
    <button
      data-example-control
      @click="notifySticky"
    >
      Notify sticky
    </button>
    <button
      data-example-control
      @click="notifyTimed"
    >
      Notify timed
    </button>
    <button
      data-example-control
      @click="notifyWide"
    >
      Notify corner
    </button>

    <!-- A second host in a corner placement, next to the automatic top host -->
    <Notifications
      v-if="isCorner"
      placement="bottom-right"
      data-testid="release-corner-notifications"
    />
  </section>
</template>
