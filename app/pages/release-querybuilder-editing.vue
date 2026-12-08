<script setup lang="ts">
const route = useRoute()
</script>

<template>
  <ReleaseQueryBuilderEditing :key="route.fullPath" />
</template>
