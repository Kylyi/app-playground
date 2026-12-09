<script setup lang="ts">
import type { MarkdownDocument as MarkdownDocumentType } from 'comark'
import { MarkdownDocument } from '@comark/vue'

const props = defineProps<{ id: number, slow: boolean }>()
const document = defineModel<MarkdownDocumentType>('document')
const collapsed = ref(false)
const pending = ref(false)
const failed = ref(false)
let controller: AbortController | undefined

async function load() {
  controller?.abort()
  const request = new AbortController()
  controller = request
  pending.value = true
  failed.value = false
  try {
    // The endpoint returns Comark's JSON AST; avoid Nitro's recursive
    // SerializeObject expansion of its variadic node tuples.
    const result = await $fetch<{ document: MarkdownDocumentType }>('/api/playground/markdown', {
      query: { id: props.id, slow: props.slow },
      signal: request.signal,
    })
    if (!request.signal.aborted) {
      document.value = result.document
    }
  } catch {
    if (!request.signal.aborted) {
      failed.value = true
    }
  } finally {
    if (!request.signal.aborted) {
      pending.value = false
    }
  }
}

onMounted(() => {
  if (!document.value) {
    load()
  }
})
onScopeDispose(() => controller?.abort())
</script>

<template>
  <article
    class="markdown-row"
    :data-note="id"
    :data-loaded="!!document"
    :aria-busy="pending"
  >
    <header class="flex items-center justify-between gap-3">
      <strong>Poznámka {{ id + 1 }}</strong>
      <button
        v-if="document"
        data-example-control
        :aria-expanded="!collapsed"
        @click="collapsed = !collapsed"
      >
        {{ collapsed ? 'Rozbalit' : 'Sbalit' }}
      </button>
    </header>
    <div
      v-if="document && !collapsed"
      class="markdown-body"
    >
      <Suspense>
        <MarkdownDocument :value="document" />
        <template #fallback>
          <p>Vykresluji Markdown…</p>
        </template>
      </Suspense>
    </div>
    <p v-else-if="!document">
      Náhled poznámky {{ id + 1 }}. {{ failed ? 'Načtení se nezdařilo.' : 'Čekám na obsah…' }}
    </p>
    <button
      v-if="failed"
      data-example-control
      @click="load"
    >
      Zkusit znovu
    </button>
  </article>
</template>

<style scoped lang="scss">
.markdown-row {
  width: 100%;
  min-width: 0px;
  border-bottom-style: solid;
  border-bottom-width: 1px;
  border-color: oklch(92.9% 0.013 255.508);
  padding: 1.25rem;
}

.markdown-body {
  line-height: 1.75rem;
  overflow-wrap: break-word;

  :deep(h2) {
    margin-block: 0.75rem;
    font-size: 1.25rem;
    line-height: 1.75rem;
    font-weight: 600;
  }
  :deep(p) {
    margin-block: 0.75rem;
  }
  :deep(ul) {
    margin-block: 0.75rem;
    list-style-type: disc;
    padding-left: 1.5rem;
  }
  :deep(blockquote) {
    margin-block: 0.75rem;
    border-left-style: solid;
    border-left-width: 3px;
    border-color: oklch(70.7% 0.165 254.624);
    padding-left: 1rem;
    color: oklch(55.4% 0.046 257.417);
  }
  :deep(pre) {
    margin-block: 0.75rem;
    overflow: auto;
    border-radius: 0.25rem;
    background-color: oklch(96.8% 0.007 247.896);
    padding: 0.75rem;
    .dark & {
      background-color: oklch(27.9% 0.041 260.031);
    }
  }
  :deep(table) {
    margin-block: 0.75rem;
    width: 100%;
    border-collapse: collapse;
  }
  :deep(th),
  :deep(td) {
    border-style: solid;
    border-width: 1px;
    border-color: oklch(86.9% 0.022 252.894);
    padding: 0.5rem;
    text-align: left;
  }
}
</style>
