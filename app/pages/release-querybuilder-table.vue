<script setup lang="ts">
const route = useRoute()
</script>

<template>
  <ReleaseQueryBuilderTable :key="route.fullPath" />
</template>
