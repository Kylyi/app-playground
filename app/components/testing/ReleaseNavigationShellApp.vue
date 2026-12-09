<script setup lang="ts" vapor>
// opt-out: the navigation stays shown while the page scrolls
const noHide = useRoute().query.mode === 'opt-out'

const ready = ref(false)
const navigationLines = ref(2)
const leftOpen = ref(true)
const leftMini = ref(false)
const leftWidth = ref(280)
const rightOpen = ref(false)
const rightMini = ref(false)
const moveContent = ref(false)
const drawerMenuOpen = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <!-- The app shell: the header, the drawers and the page are siblings, as in a consuming app -->
  <Navigation
    :no-hide
    data-testid="release-shell-app-navigation"
  >
    <div
      class="flex flex-col px-2"
      data-testid="release-shell-app-navigation-content"
    >
      <div class="flex flex-wrap gap-2 items-center">
        <strong>Navigation shell</strong>
        <button
          data-example-control
          data-testid="release-shell-app-menu-toggle"
          @click="leftOpen = !leftOpen"
        >
          Toggle left drawer
        </button>
        <button
          data-example-control
          @click="navigationLines++"
        >
          Add navigation line
        </button>
      </div>
      <span
        v-for="line in navigationLines - 1"
        :key="line"
      >Navigation line {{ line + 1 }}</span>
    </div>
  </Navigation>

  <PageDrawer
    v-model="leftOpen"
    v-model:mini="leftMini"
    v-model:width="leftWidth"
    side="left"
    :mini-width="64"
    :resizable-config="{ enabled: true }"
    data-testid="release-shell-app-left-drawer"
  >
    <a
      href="#left-drawer-link"
      data-testid="release-shell-app-left-link"
    >Left drawer link</a>
    <Menu
      v-model="drawerMenuOpen"
      no-uplift
      no-transition
    >
      <template #trigger="{ props }">
        <button
          data-example-control
          data-testid="release-shell-app-drawer-menu-trigger"
          v-bind="props"
        >
          Left drawer menu
        </button>
      </template>

      <span data-testid="release-shell-app-drawer-menu-content">Drawer menu content</span>
    </Menu>
  </PageDrawer>

  <PageDrawer
    v-model="rightOpen"
    v-model:mini="rightMini"
    side="right"
    :width="240"
    :mini-width="56"
    data-testid="release-shell-app-right-drawer"
  >
    <span>Right drawer</span>
  </PageDrawer>

  <PageWrapper
    :move-content
    :breadcrumbs="false"
    :page-title-props="{ title: 'App shell page' }"
    data-testid="release-shell-app-wrapper"
  >
    <section
      class="px-2"
      data-testid="release-navigation-shell-app"
      :data-ready="ready"
    >
      <p>
        A fixed header hides while the page scrolls down; open drawers make room beside the page.
      </p>

      <div class="flex flex-wrap gap-2 items-center">
        <button
          data-example-control
          data-testid="release-shell-app-first-control"
          @click="rightOpen = !rightOpen"
        >
          Toggle right drawer
        </button>
        <button
          data-example-control
          @click="moveContent = !moveContent"
        >
          Toggle move content
        </button>
        <output
          data-example-output
          aria-label="Shell state"
          data-testid="release-shell-app-state"
        >{{ JSON.stringify({ leftOpen, leftMini, leftWidth, rightOpen, rightMini, moveContent, drawerMenuOpen }) }}</output>
      </div>

      <!-- Tall enough for the window to scroll well past the header -->
      <div
        data-testid="release-shell-app-tall"
        style="height: 3000px"
      >
        Tall page content
      </div>
    </section>
  </PageWrapper>
</template>
