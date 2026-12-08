<script setup lang="ts" vapor>
import type { IUIThemeScope } from '#layers/ui/app/composables/useUIThemeScope'

// A consumer's themed subtree: its own element carries the variables, and
// whatever teleports out of it must carry them on its own root
const props = defineProps<{ scope: IUIThemeScope }>()

provideUIThemeScope(() => props.scope)
</script>

<template>
  <div
    :class="scope.class"
    :style="scope.style"
  >
    <slot />
  </div>
</template>
