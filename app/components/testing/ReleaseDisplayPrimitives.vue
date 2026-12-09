<script setup lang="ts" vapor>
const ready = ref(false)
const owner = ref(true)
const loaderVariant = ref<'inline' | 'block'>('inline')
const separatorVertical = ref(false)
const skeletonVariant = ref<'wave' | 'pulse' | 'blink'>('wave')
const marqueeReverse = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="release-display-primitives"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        @click="owner = !owner"
      >
        Toggle primitives owner
      </button>
      <select
        v-model="loaderVariant"
        data-example-control
        aria-label="Attrs loader variant"
      >
        <option value="inline">
          inline
        </option>
        <option value="block">
          block
        </option>
      </select>
      <button
        data-example-control
        @click="separatorVertical = !separatorVertical"
      >
        Toggle separator orientation
      </button>
      <select
        v-model="skeletonVariant"
        data-example-control
        aria-label="Release skeleton variant"
      >
        <option value="wave">
          wave
        </option>
        <option value="pulse">
          pulse
        </option>
        <option value="blink">
          blink
        </option>
      </select>
      <button
        data-example-control
        @click="marqueeReverse = !marqueeReverse"
      >
        Toggle marquee direction
      </button>
    </div>

    <div
      v-if="owner"
      class="flex flex-col gap-4"
      data-testid="release-display-primitives-owner"
    >
      <!-- Loader: `size` and `color` reach the variant through $attrs -->
      <div class="flex flex-wrap gap-4 items-center">
        <Loader
          :variant="loaderVariant"
          size="sm"
          color="fill-danger"
          data-testid="release-loader-attrs"
        />
        <Loader data-testid="release-loader-default" />
        <LoaderInline
          :size="13"
          data-testid="release-loader-numeric"
        />
        <svg
          width="8"
          height="8"
          aria-hidden="true"
        >
          <circle
            data-testid="release-loader-color-reference"
            class="fill-danger"
            cx="4"
            cy="4"
            r="4"
          />
        </svg>
      </div>

      <!-- Separator -->
      <div
        class="flex items-stretch h-16 w-80"
        data-testid="release-separator-host"
      >
        <Separator
          :vertical="separatorVertical"
          spaced
          inset
          data-testid="release-separator"
        />
      </div>

      <!-- Skeleton -->
      <Skeleton
        :variant="skeletonVariant"
        :animation-speed="1200"
        data-testid="release-skeleton"
      />

      <!-- Heading -->
      <Heading
        highlighted
        data-testid="release-heading-highlighted"
      >
        Highlighted heading
      </Heading>
      <Heading
        filled
        highlighted
        data-testid="release-heading-filled"
      >
        Filled heading
      </Heading>

      <!-- Marquee -->
      <Marquee
        :reverse="marqueeReverse"
        :repeat="2"
        duration="9s"
        gap="5px"
        pause-on-hover
        data-testid="release-marquee"
      >
        <span>Marquee track</span>
      </Marquee>
    </div>
  </section>
</template>
