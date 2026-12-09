<script setup lang="ts" vapor>
const props = defineProps<{
  revision: number
  titleMode: 'last' | 'explicit' | 'off'
}>()

const { $i18n } = useNuxtApp()

// Plain labels: only the trigger and the locale watcher refresh them
const { breadcrumbs, pageTitle, refresh } = useBreadcrumbs(
  () => [
    { label: 'Navigation shell', to: '/release-navigation-shell-page' },
    { label: `${$i18n.locale.value} crumb ${props.revision}` },
  ],
  {
    trigger: () => props.revision,
    title: props.titleMode === 'explicit'
      ? () => `Explicit title ${props.revision}`
      : undefined,
    useLastBreadcrumbAsTitle: props.titleMode !== 'off',
  },
)

defineExpose({ refresh })
</script>

<template>
  <div
    data-testid="release-shell-crumbs-owner"
    data-renderer="vapor"
  >
    <output
      data-example-output
      aria-label="Page title"
      data-testid="release-shell-page-title"
    >{{ pageTitle ?? '' }}</output>
    <output
      data-example-output
      aria-label="Injected breadcrumbs"
      data-testid="release-shell-crumb-count"
    >{{ breadcrumbs.length }}</output>

    <div
      class="relative"
      data-testid="release-shell-crumbs-page"
    >
      <PageWrapper :page-title-props="{ title: 'Crumbs page' }">
        <span>Crumbs content</span>
      </PageWrapper>
    </div>
  </div>
</template>
