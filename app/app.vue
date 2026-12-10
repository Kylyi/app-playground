<script setup lang="ts">
useHead({
  titleTemplate: title => (title ? `${title} · Gentl UI` : 'Gentl UI Playground'),
})
</script>

<template>
  <NuxtLayout>
    <NuxtRouteAnnouncer />
    <NuxtLoadingIndicator />

    <NuxtPage />
  </NuxtLayout>
</template>
