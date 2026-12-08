<script setup lang="ts">
import type { ComponentInternalInstance } from 'vue'

// A VDOM owner with a fragment root: its vnode element is a text anchor, so
// `$hide({ instance })` has to climb from the anchor's parent to the overlay.
const emit = defineEmits<{ owner: [instance: ComponentInternalInstance | null] }>()
const instance = getCurrentInstance()

onMounted(() => emit('owner', instance))
onBeforeUnmount(() => emit('owner', null))
</script>

<template>
  <span>VDOM owner</span>
  <span data-testid="hide-vdom-owner">fragment root</span>
</template>
