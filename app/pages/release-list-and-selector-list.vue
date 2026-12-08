<script setup lang="ts">
// `?keys=swap`: a List whose itemKey and itemLabel change at runtime
const isKeySwap = useRoute().query.keys === 'swap'
</script>

<template>
  <ReleaseListKeySwap v-if="isKeySwap" />
  <ReleaseListAndSelectorList v-else />
</template>
