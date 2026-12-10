<script setup lang="ts">
import {
  PLAYGROUND_CATEGORIES,
  PLAYGROUND_COMPONENTS,
} from '~/constants/playground-registry.constant'

const localePath = useLocalePath()

useHead({
  title: 'Components',
})

const groupedCategories = computed(() =>
  PLAYGROUND_CATEGORIES
    .map(category => ({
      ...category,
      components: PLAYGROUND_COMPONENTS.filter(c => c.category === category.id),
    }))
    .filter(group => group.components.length > 0),
)
</script>

<template>
  <div
    class="catalog-home"
    data-testid="playground-home"
  >
    <header class="catalog-hero">
      <h1 class="catalog-title">
        Component Playground
      </h1>
      <p class="catalog-subtitle">
        Interactive playground for Gentl UI components. Pick a component from the sidebar or below to test presets, props, themes, and isolated E2E states.
      </p>
    </header>

    <section
      v-for="group in groupedCategories"
      :key="group.id"
      class="catalog-group"
    >
      <div class="catalog-group-head">
        <h2 class="catalog-group-title">
          {{ group.label }}
        </h2>
        <span class="catalog-group-count">{{ group.components.length }}</span>
      </div>

      <div class="catalog-grid">
        <NuxtLink
          v-for="item in group.components"
          :key="item.id"
          :to="localePath({ path: item.path })"
          class="catalog-card"
          :data-testid="`catalog-card-${item.id}`"
        >
          <div class="catalog-card-top">
            <span
              class="catalog-card-icon"
              :class="item.icon"
            />
            <span class="catalog-card-name">{{ item.name }}</span>
            <span class="catalog-card-tag">{{ item.tag }}</span>
          </div>
          <p class="catalog-card-desc">
            {{ item.description }}
          </p>
        </NuxtLink>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.catalog-home {
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

.catalog-hero {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.catalog-title {
  font-size: 1.5rem;
  line-height: 2rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-ink);
}

.catalog-subtitle {
  max-width: 42rem;
  font-size: 0.875rem;
  color: var(--color-muted);
}

.catalog-group {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.catalog-group-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.catalog-group-title {
  font-size: 0.875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-subtle);
}

.catalog-group-count {
  border-radius: 9999px;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-subtle);
}

.catalog-grid {
  display: grid;
  gap: 0.75rem;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
}

.catalog-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border-radius: 0.75rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 1rem;
  text-decoration: none;
  transition: border-color 0.15s ease;

  &:hover {
    border-color: var(--color-primary-line);
  }
}

.catalog-card-top {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.catalog-card-icon {
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
  color: var(--color-primary-ink);
}

.catalog-card-name {
  font-weight: 600;
  color: var(--color-ink);
}

.catalog-card-tag {
  margin-left: auto;
  border-radius: 0.25rem;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.375rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  color: var(--color-subtle);
}

.catalog-card-desc {
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--color-muted);
}
</style>
