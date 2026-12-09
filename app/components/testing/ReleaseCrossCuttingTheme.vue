<script setup lang="ts" vapor>
import Tooltip from '#layers/ui/app/components/Tooltip/Tooltip.vue'

const ready = ref(false)
const { isDark, toggleDark } = useTheme()
const localePath = useLocalePath()

// Dark mode read at render time
const text = ref('Theme text')
const darkMenuOpen = ref(false)

// The border colour depends on the theme the input renders in
const inputUi = {
  base: '[--input-border:light-dark(rgb(250,251,252),rgb(1,2,3))]',
}

// Theme scopes
const outerScope = {
  style: { '--color-primary-rgb': '10 20 30', '--radius-custom': '7px' },
  class: 'release-scope-outer',
}

const innerScope = {
  style: { '--color-primary-rgb': '200 100 50' },
  class: 'release-scope-inner',
}

const outerMenuOpen = ref(false)
const innerMenuOpen = ref(false)
const scopedDialogOpen = ref(false)
const scopedTooltipOpen = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="p-4 flex flex-col gap-6"
    data-testid="release-cross-cutting-theme"
    :data-ready="ready"
  >
    <p>Tmavý režim při SSR a hydrataci, přepínání mezi záložkami a theme scope přes teleport.</p>

    <!-- Dark mode -->
    <div
      class="flex flex-col gap-3"
      data-testid="release-theme-dark"
    >
      <div class="flex gap-3 items-center">
        <button
          data-example-control
          type="button"
          @click="toggleDark()"
        >
          Toggle theme
        </button>
        <NuxtLink
          data-example-control
          :to="localePath({ path: '/release-cross-cutting-escape' })"
        >
          Go to escape page
        </NuxtLink>
        <!-- The server cannot know the OS preference: report the theme once mounted -->
        <output
          data-example-output
          data-testid="release-theme-state"
        >{{ ready ? (isDark ? 'dark' : 'light') : 'pending' }}</output>
      </div>

      <TextInput
        v-model="text"
        data-testid="release-theme-input"
        label="Themed border"
        layout="regular"
        :debounce="0"
        :ui="inputUi"
      />

      <MiniCard
        label="Themed card"
        value="Card value"
        data-testid="release-theme-card"
      />

      <Menu
        v-model="darkMenuOpen"
        manual
        no-transition
        data-testid="release-theme-menu"
      >
        <template #trigger="{ props }">
          <span
            class="inline-block p-2"
            data-testid="release-theme-menu-trigger"
            v-bind="props"
          >
            <button
              data-example-control
              type="button"
              @click="darkMenuOpen = !darkMenuOpen"
            >
              Toggle dark menu
            </button>
          </span>
        </template>

        <p>Dark menu content</p>
      </Menu>
    </div>

    <!-- Theme scopes -->
    <ReleaseCrossCuttingThemeScope
      :scope="outerScope"
      data-testid="release-theme-outer-scope"
    >
      <div class="flex gap-3 flex-wrap items-center">
        <Menu
          v-model="outerMenuOpen"
          no-overlay
          no-uplift
          no-transition
          data-testid="release-scope-outer-menu"
        >
          <template #trigger="{ props }">
            <button
              data-example-control
              type="button"
              data-testid="release-scope-outer-menu-trigger"
              v-bind="props"
            >
              Outer menu
            </button>
          </template>

          <p>Outer menu content</p>
        </Menu>

        <button
          data-example-control
          type="button"
          @click="scopedDialogOpen = true"
        >
          Open scoped dialog
        </button>
        <Dialog
          v-model="scopedDialogOpen"
          manual
          no-transition
          title="Scoped dialog"
          data-testid="release-scope-dialog"
        >
          <button
            data-example-control
            type="button"
            @click="scopedDialogOpen = false"
          >
            Close scoped dialog
          </button>
        </Dialog>

        <Tooltip
          v-model="scopedTooltipOpen"
          manual
          :content="{ title: 'Scoped tooltip' }"
          data-testid="release-scope-tooltip"
        >
          <template #trigger="{ props }">
            <button
              data-example-control
              type="button"
              v-bind="props"
              @click="scopedTooltipOpen = !scopedTooltipOpen"
            >
              Toggle scoped tooltip
            </button>
          </template>
        </Tooltip>
      </div>

      <ReleaseCrossCuttingThemeScope :scope="innerScope">
        <Menu
          v-model="innerMenuOpen"
          no-overlay
          no-uplift
          no-transition
          data-testid="release-scope-inner-menu"
        >
          <template #trigger="{ props }">
            <button
              data-example-control
              type="button"
              data-testid="release-scope-inner-menu-trigger"
              v-bind="props"
            >
              Inner menu
            </button>
          </template>

          <p>Inner menu content</p>
        </Menu>
      </ReleaseCrossCuttingThemeScope>
    </ReleaseCrossCuttingThemeScope>
  </section>
</template>
