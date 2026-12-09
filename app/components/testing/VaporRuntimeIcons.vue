<script setup lang="ts" vapor>
import IconRenderer from '#layers/ui/app/components/Icon/IconRenderer.vue'
import { onVaporServerPrefetch } from '#layers/ui/app/functions/on-vapor-server-prefetch'

const { data: names } = useFetch('/api/playground/runtime-icons')
// useFetch is a useId() boundary on the server only; mark it here too.
onVaporServerPrefetch()
const slowMode = useRoute().query.mode === 'slow'
const ready = ref(false)
const mounted = ref(true)
const alternate = ref(false)
const slow = ref(slowMode)
const failed = ref(false)
const active = computed(() => failed.value ? names.value?.failed : slow.value ? names.value?.slow : alternate.value ? names.value?.alternate : names.value?.mask)
const legacy = computed(() => [names.value?.legacy, 'rotate-90', 'runtime-icon-size'])
onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="runtime-icons"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        @click="failed = false; slow = false; alternate = !alternate"
      >
        Change runtime icon
      </button>
      <button
        data-example-control
        @click="failed = true"
      >
        Fail runtime icon provider
      </button>
      <button
        data-example-control
        @click="slow = true"
      >
        Start slow runtime icon
      </button>
      <button
        data-example-control
        @click="mounted = !mounted"
      >
        Toggle icon owner
      </button>
    </div>
    <div
      v-if="mounted && names"
      data-testid="icon-owner"
      class="icon-samples"
    >
      <div class="sample">
        <span>Runtime mask</span>
        <IconRenderer
          v-if="active"
          :name="active"
          data-testid="runtime-mask"
        />
      </div>
      <div class="sample">
        <span>Multicolor SVG</span>
        <IconRenderer
          :name="names.background"
          data-testid="runtime-background"
        />
      </div>
      <div class="sample">
        <span>Custom SVG</span>
        <IconRenderer
          :name="names.custom"
          data-testid="runtime-custom"
        />
      </div>
      <div class="sample">
        <span>Alias</span>
        <IconRenderer
          :name="names.alias"
          data-testid="runtime-alias"
        />
      </div>
      <div class="sample">
        <span>Static hashed asset</span>
        <IconRenderer
          name="lucide:check"
          data-testid="static-icon"
        />
      </div>
      <div class="sample">
        <span>Missing icon fallback</span>
        <IconRenderer
          :name="names.missing"
          data-testid="missing-icon"
        />
      </div>
      <Btn
        label="Runtime button"
        :icon="active"
        data-testid="runtime-button"
      />
      <Chip
        label="Runtime legacy chip"
        :icon="legacy"
        data-testid="runtime-chip"
      />
    </div>
  </section>
</template>

<style scoped>
.icon-samples {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}
.sample {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-radius: var(--radius-custom);
  border-style: solid;
  border-width: 1px;
  border-color: light-dark(rgb(var(--color-border-rgb, 212 212 212)), rgb(var(--color-border-rgb, 82 82 82)));
  padding: 1rem;
}
.sample :deep([data-icon]) {
  height: 2rem;
  width: 2rem;
  color: var(--color-primary);
}
:deep(.runtime-icon-size) {
  height: 1rem;
  width: 1rem;
}
</style>
