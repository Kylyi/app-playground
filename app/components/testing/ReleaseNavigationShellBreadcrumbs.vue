<script setup lang="ts" vapor>
const route = useRoute()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const head = injectHead()

const ready = ref(false)
const showCrumbs = ref(true)
const revision = ref(1)
const headEntries = ref<number>()

// custom: an explicit title, empty: no title, vdom: an explicit title set by a
// VDOM owner, parent: this section shares the breadcrumbs read-only
const mode = route.query.mode
const titleMode = { custom: 'explicit', vdom: 'explicit', empty: 'off' }[String(mode)] as
  'explicit' | 'off' | undefined ?? 'last'

if (mode === 'parent') {
  useBreadcrumbs()
}

const owner = useTemplateRef<{ refresh: () => void }>('owner')

const staticBreadcrumbs = [
  { label: 'Static parent', to: '/release-navigation-shell-drawer' },
  { label: 'Static current' },
]

// Read on demand only: the server has no client head entries to match
function countHeadEntries() {
  headEntries.value = head.entries.size
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-navigation-shell-breadcrumbs"
    :data-ready="ready"
  >
    <p>
      useBreadcrumbs registers one head entry per owner; the title follows the last crumb and
      leaves with its page.
    </p>

    <div class="flex flex-wrap gap-2 items-center">
      <button
        data-example-control
        @click="showCrumbs = !showCrumbs"
      >
        Toggle crumbs owner
      </button>
      <button
        data-example-control
        @click="revision++"
      >
        Next revision
      </button>
      <button
        data-example-control
        @click="owner?.refresh()"
      >
        Refresh crumbs
      </button>
      <button
        data-example-control
        @click="countHeadEntries"
      >
        Count head entries
      </button>
      <output
        data-example-output
        aria-label="Head entries"
        data-testid="release-shell-head-entries"
      >{{ headEntries ?? '' }}</output>
      <NuxtLink
        :to="switchLocalePath('en-US')"
        data-testid="release-shell-locale-link"
      >
        Switch to en-US
      </NuxtLink>
      <NuxtLink
        :to="localePath({ path: '/release-navigation-shell-page' })"
        data-testid="release-shell-leave-link"
      >
        Leave to page example
      </NuxtLink>
    </div>

    <template v-if="showCrumbs">
      <ReleaseNavigationShellCrumbsOwnerVdom
        v-if="mode === 'vdom'"
        ref="owner"
        :revision
        :title-mode
      />
      <ReleaseNavigationShellCrumbsOwner
        v-else
        ref="owner"
        :revision
        :title-mode
      />
    </template>

    <Breadcrumbs
      :breadcrumbs="staticBreadcrumbs"
      home-path="/release-navigation-shell-page"
      data-testid="release-shell-static-breadcrumbs"
    />
  </section>
</template>
