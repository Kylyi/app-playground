<script setup lang="ts">
import { Markdown } from '@comark/vue'

defineProps<{ value: string }>()
</script>

<template>
  <div class="markdown-cell">
    <Suspense>
      <Markdown :value />
    </Suspense>
  </div>
</template>

<style scoped lang="scss">
.markdown-cell {
  width: 100%;
  min-width: 0px;
  padding-block: 0.5rem;
  line-height: 1.5rem;
  overflow-wrap: break-word;
  white-space: normal;

  :deep(p) {
    margin-block: 0.5rem;
  }
  :deep(ul) {
    margin-block: 0.5rem;
    list-style-type: disc;
    padding-left: 1.25rem;
  }
  :deep(blockquote) {
    margin-block: 0.5rem;
    border-left-style: solid;
    border-left-width: 3px;
    border-color: oklch(70.7% 0.165 254.624);
    padding-left: 0.75rem;
  }
  :deep(pre) {
    margin-block: 0.5rem;
    overflow: auto;
    border-radius: 0.25rem;
    background-color: oklch(96.8% 0.007 247.896);
    padding: 0.5rem;
    .dark & {
      background-color: oklch(27.9% 0.041 260.031);
    }
  }
}
</style>
