<script setup lang="ts" vapor>
const ready = ref(false)
const files = ref<IFile[]>(Array.from({ length: 6 }, (_, idx) => ({
  name: `Long attachment name ${idx + 1}.txt`,
  path: `docs/attachment-${idx + 1}.txt`,
  type: 'text/plain',
  size: 64,
})))
const options = Array.from({ length: 8 }, (_, idx) => ({ id: idx, label: `Selected option ${idx + 1}` }))
const selection = ref(options.map(option => option.id))
const ancestorClicks = ref(0)
const horizontalX = ref(0)
const verticalY = ref(0)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="release-scrolling-arrows"
    :data-ready="ready"
  >
    <div style="width: 260px">
      <FileInputSimple
        v-model="files"
        data-testid="release-scrolling-file"
        use-scroller
        accept="text/plain"
        no-download-button
      />
    </div>

    <div style="width: 260px">
      <Selector
        v-model="selection"
        data-testid="release-scrolling-selector"
        :options
        use-scroller
        multi
        emit-key
      />
    </div>

    <!-- A plain ancestor listener stands in for any parent control -->
    <div
      data-testid="release-scrolling-ancestor"
      @click="ancestorClicks++"
    >
      <HorizontalScroller
        v-model:scroll-position="horizontalX"
        data-testid="release-scrolling-horizontal"
        arrows="inside"
        :ui="{ containerStyle: () => ({ width: '240px' }) }"
      >
        <div style="display: flex; gap: 12px; white-space: nowrap">
          <span
            v-for="n in 20"
            :key="n"
          >Item {{ n }}</span>
        </div>
      </HorizontalScroller>

      <VerticalScroller
        v-model:scroll-position="verticalY"
        data-testid="release-scrolling-vertical"
        arrows="inside"
        :ui="{ containerStyle: () => ({ height: '160px', width: '200px' }) }"
      >
        <div style="display: flex; flex-direction: column">
          <span
            v-for="n in 20"
            :key="n"
          >Row {{ n }}</span>
        </div>
      </VerticalScroller>
    </div>

    <output
      data-example-output
      data-testid="release-scrolling-ancestor-clicks"
    >{{ ancestorClicks }}</output>
    <output
      data-example-output
      data-testid="release-scrolling-horizontal-position"
    >{{ Math.round(horizontalX) }}</output>
    <output
      data-example-output
      data-testid="release-scrolling-vertical-position"
    >{{ Math.round(verticalY) }}</output>
  </section>
</template>
