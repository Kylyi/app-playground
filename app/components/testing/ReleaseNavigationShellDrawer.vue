<script setup lang="ts" vapor>
const ready = ref(false)
const drawerOpen = ref(true)
const collapseOpen = ref(false)
const menuOpen = ref(false)
const emitted = ref<string[]>([])

const scrollOpen = ref(true)
const scrollWidth = ref(320)

const relativeOpen = ref(true)
const relativeEmitted = ref<string[]>([])

function record(name: string) {
  emitted.value = [...emitted.value, name]
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-navigation-shell-drawer"
    :data-ready="ready"
  >
    <p>
      A Drawer reports its own slide only, leaves an open menu to close first and keeps its
      resizer on the edge.
    </p>

    <div
      class="release-shell-drawer-controls flex flex-wrap gap-2 items-center"
    >
      <button
        data-example-control
        @click="drawerOpen = !drawerOpen"
      >
        Toggle drawer
      </button>
      <button
        data-example-control
        @click="relativeOpen = !relativeOpen"
      >
        Toggle relative drawer
      </button>
      <output
        data-example-output
        aria-label="Relative drawer emits"
        data-testid="release-shell-relative-emits"
      >{{ relativeEmitted.join(',') }}</output>
      <output
        data-example-output
        aria-label="Drawer emits"
        data-testid="release-shell-drawer-emits"
      >{{ emitted.join(',') }}</output>
      <output
        data-example-output
        aria-label="Drawer state"
        data-testid="release-shell-drawer-open"
      >{{ JSON.stringify({ drawerOpen, menuOpen }) }}</output>
    </div>

    <div
      class="relative overflow-hidden"
      data-testid="release-shell-drawer-host"
      style="height: 360px"
    >
      <Drawer
        v-model="drawerOpen"
        absolute
        close-on-click-outside
        :ignore-click-outside="['.release-shell-drawer-controls']"
        title="Emitting drawer"
        :width="320"
        data-testid="release-shell-drawer"
        @before-show="record('before-show')"
        @show="record('show')"
        @before-hide="record('before-hide')"
        @hide="record('hide')"
      >
        <Collapse
          v-model="collapseOpen"
          title="Drawer section"
          data-testid="release-shell-drawer-collapse"
        >
          <span>Section content</span>
        </Collapse>

        <Menu
          v-model="menuOpen"
          no-uplift
          no-transition
          data-testid="release-shell-drawer-menu"
        >
          <template #trigger="{ props }">
            <button
              data-example-control
              data-testid="release-shell-drawer-menu-trigger"
              v-bind="props"
            >
              Drawer menu
            </button>
          </template>

          <span data-testid="release-shell-drawer-menu-content">Drawer menu content</span>
        </Menu>
      </Drawer>
    </div>

    <p data-testid="release-shell-drawer-outside">
      Outside the drawer
    </p>

    <div
      class="relative overflow-hidden"
      data-testid="release-shell-scroll-host"
      style="height: 240px"
    >
      <Drawer
        v-model="scrollOpen"
        v-model:width="scrollWidth"
        absolute
        side="left"
        title="Scrolling drawer"
        :resizable-config="{ enabled: true }"
        data-testid="release-shell-scroll-drawer"
      >
        <p
          v-for="line in 40"
          :key="line"
        >
          Scrolling line {{ line }}
        </p>
      </Drawer>
    </div>

    <div
      class="flex overflow-hidden"
      data-testid="release-shell-relative-host"
      style="height: 200px"
    >
      <div class="flex-1">
        Relative main
      </div>
      <Drawer
        v-model="relativeOpen"
        mode="relative"
        side="right"
        title="Relative drawer"
        :width="280"
        :resizable-config="{ enabled: true }"
        data-testid="release-shell-relative-drawer"
        @show="relativeEmitted = [...relativeEmitted, 'show']"
        @hide="relativeEmitted = [...relativeEmitted, 'hide']"
      >
        <span>Relative content</span>
      </Drawer>
    </div>
  </section>
</template>
