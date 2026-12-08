<script setup lang="ts" vapor>
// plain: the page makes room by its margins instead of moving
const moveContent = useRoute().query.mode !== 'plain'

const ready = ref(false)
const leftOpen = ref(false)
const leftMini = ref(false)
const rightOpen = ref(true)
const rightMini = ref(false)
const rightWidth = ref(240)
const rightMenuOpen = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-navigation-shell-page"
    :data-ready="ready"
  >
    <p>
      A move-content page moves away from each open drawer: right of the left one, left of the
      right one.
    </p>

    <div
      class="release-shell-page-controls"
      flex="~ wrap gap-2 items-center"
    >
      <button
        data-example-control
        @click="leftOpen = !leftOpen"
      >
        Toggle left drawer
      </button>
      <button
        data-example-control
        @click="rightOpen = !rightOpen"
      >
        Toggle right drawer
      </button>
      <output
        data-example-output
        aria-label="Drawer state"
        data-testid="release-shell-drawer-state"
      >{{ JSON.stringify({ leftOpen, leftMini, rightOpen, rightMini, rightMenuOpen }) }}</output>
    </div>

    <div
      relative
      overflow="hidden"
      data-testid="release-shell-page-host"
      style="width: 1000px; height: 320px"
    >
      <PageDrawer
        v-model="leftOpen"
        v-model:mini="leftMini"
        side="left"
        :width="200"
        :mini-width="48"
        :ui="{ containerStyle: () => ({ position: 'absolute' }) }"
        data-testid="release-shell-left-drawer"
      >
        <span>Left drawer</span>
      </PageDrawer>

      <PageDrawer
        v-model="rightOpen"
        v-model:mini="rightMini"
        v-model:width="rightWidth"
        side="right"
        :mini-width="56"
        close-on-click-outside
        :ignore-click-outside="['.release-shell-page-controls', '.page-drawer--left']"
        :ui="{ containerStyle: () => ({ position: 'absolute' }) }"
        data-testid="release-shell-right-drawer"
      >
        <span>Right drawer</span>
        <Menu
          v-model="rightMenuOpen"
          no-uplift
          no-transition
          data-testid="release-shell-right-menu"
        >
          <template #trigger="{ props }">
            <button
              data-example-control
              data-testid="release-shell-right-menu-trigger"
              v-bind="props"
            >
              Right drawer menu
            </button>
          </template>

          <span data-testid="release-shell-right-menu-content">Right menu content</span>
        </Menu>
      </PageDrawer>

      <PageWrapper
        :move-content
        :page-title-props="{ title: 'Moved page' }"
        data-testid="release-shell-page-wrapper"
      >
        <span data-testid="release-shell-page-content">Moved content</span>
      </PageWrapper>
    </div>

    <p data-testid="release-shell-page-outside">
      Outside the drawers
    </p>
  </section>
</template>
