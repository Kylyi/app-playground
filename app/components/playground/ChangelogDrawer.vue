<script setup lang="ts">
// The documents `/api/playground/changelog` renders
type ChangelogDocId = 'changes' | 'upgrade'

const model = defineModel<boolean>({ default: false })

const activeDoc = ref<ChangelogDocId>('changes')
const width = ref(520)
const contentEl = useTemplateRef<HTMLElement>('contentEl')

// Replaces PageDrawer's content classes (fixed white / black background,
// border on the left drawer only) with the theme surface and a left border
const contentClass = 'flex flex-col grow overflow-auto pointer-events-auto bg-elevated border-l border-line-soft shadow-popover'

// The docs are rendered on the server and fetched the first time the drawer opens
const { data, status, execute } = useFetch('/api/playground/changelog', {
  server: false,
  immediate: false,
})

watch(model, isOpen => {
  if (isOpen && status.value === 'idle') {
    void execute()
  }
}, { immediate: true })

// Links between the two documents look like `#upgrade:table`
async function handleContentClick(ev: MouseEvent) {
  const link = (ev.target as HTMLElement).closest('a')
  const match = link?.getAttribute('href')?.match(/^#(changes|upgrade):(.*)$/)

  if (!match) {
    return
  }

  ev.preventDefault()

  const [, docId, heading] = match as [string, ChangelogDocId, string]
  activeDoc.value = docId
  await nextTick()

  const target = heading
    ? contentEl.value?.querySelector(`[id="${docId}-${heading}"]`)
    : undefined

  ;(target ?? contentEl.value)?.scrollIntoView({ block: 'start' })
}
</script>

<template>
  <PageDrawer
    v-model="model"
    v-model:width="width"
    data-testid="changelog-drawer"
    side="right"
    no-bottom
    :resizable-config="{ enabled: true }"
    :ui="{ contentClass: () => contentClass }"
  >
    <div class="changelog-header">
      <span class="changelog-title">Changelog</span>
      <Btn
        data-testid="changelog-close"
        icon="i-material-symbols:close-rounded"
        size="sm"
        round
        aria-label="Close the changelog"
        @click="model = false"
      />
    </div>

    <Tabs
      v-model="activeDoc"
      variant="underline"
      size="sm"
      class="changelog-tabs"
    >
      <Tab
        name="changes"
        label="UI changelog"
      />
      <Tab
        name="upgrade"
        label="Upgrading to 3.0"
      />
    </Tabs>

    <div
      ref="contentEl"
      class="changelog-content"
      data-testid="changelog-content"
      @click="handleContentClick"
    >
      <Loader
        v-if="status === 'pending' || status === 'idle'"
        class="mx-auto my-8"
      />

      <Banner
        v-else-if="status === 'error'"
        variant="error"
        label="The changelog could not be loaded."
      />

      <!-- Rendered from the repository's own markdown on the server -->
      <article
        v-else
        :key="activeDoc"
        class="changelog-prose"
        v-html="data?.[activeDoc]"
      />
    </div>
  </PageDrawer>
</template>

<style scoped lang="scss">
.changelog-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem 0.25rem 1rem;
}

.changelog-title {
  font-size: 0.9375rem;
  font-weight: 600;
}

.changelog-tabs {
  position: sticky;
  top: 0;
  z-index: 1;
  flex-shrink: 0;
  background-color: var(--color-elevated);
  padding: 0 0.75rem;
}

.changelog-content {
  padding: 0.5rem 1rem 2rem;
}

.changelog-prose {
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--color-ink);

  :deep(h1) {
    margin: 0.5rem 0 1rem;
    font-size: 1.5rem;
    font-weight: 700;
    letter-spacing: -0.015em;
  }

  :deep(h2) {
    margin: 2rem 0 0.75rem;
    border-bottom: 1px solid var(--color-line-soft);
    padding-bottom: 0.25rem;
    font-size: 1.2rem;
    font-weight: 700;
  }

  :deep(h3) {
    margin: 1.5rem 0 0.5rem;
    font-size: 1rem;
    font-weight: 600;
  }

  :deep(h4) {
    margin: 1.25rem 0 0.5rem;
    font-weight: 600;
  }

  :deep(:is(h1, h2, h3, h4)) {
    scroll-margin-top: 3rem;
  }

  :deep(p),
  :deep(ul),
  :deep(ol),
  :deep(pre),
  :deep(blockquote) {
    margin: 0.5rem 0;
  }

  :deep(ul) {
    list-style: disc;
    padding-left: 1.25rem;
  }

  :deep(ol) {
    list-style: decimal;
    padding-left: 1.25rem;
  }

  :deep(li + li) {
    margin-top: 0.25rem;
  }

  :deep(a) {
    color: var(--color-primary);
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  :deep(code) {
    border-radius: 0.25rem;
    background-color: var(--color-surface-alt);
    padding: 0.05rem 0.3rem;
    font-size: 0.8em;
  }

  :deep(pre) {
    overflow-x: auto;
    border-radius: 0.375rem;
    background-color: var(--color-surface-alt);
    padding: 0.75rem;

    code {
      background: none;
      padding: 0;
    }
  }

  :deep(blockquote) {
    border-left: 3px solid var(--color-line-soft);
    padding-left: 0.75rem;
    color: var(--color-subtle);
  }

  // Wide tables scroll on their own instead of widening the drawer
  :deep(table) {
    display: block;
    overflow-x: auto;
    margin: 0.75rem 0;
    border-collapse: collapse;
    font-size: 0.8125rem;
  }

  :deep(th),
  :deep(td) {
    min-width: 10rem;
    border: 1px solid var(--color-line-soft);
    padding: 0.375rem 0.5rem;
    text-align: left;
    vertical-align: top;
  }

  :deep(th) {
    background-color: var(--color-surface-alt);
    font-weight: 600;
  }
}
</style>
