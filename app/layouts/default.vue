<script setup lang="ts">
const { toggleDark } = useTheme()
const { localesByCode, currentLocaleCode, handleSetLocale } = useLocale()
</script>

<template>
  <div class="layout layout--default">
    <div flex="~ gap-4 items-center">
      <NuxtLink to="/">
        Home
      </NuxtLink>
      <NuxtLink to="/zz">
        ZZ
      </NuxtLink>
      <NuxtLink to="/number-locale">
        Numbers after a locale switch
      </NuxtLink>

      <Btn
        label="Toggle dark"
        @click="toggleDark()"
      />

      <div
        flex="~ gap-1"
        m="l-auto"
        data-testid="locale-switch"
      >
        <Btn
          v-for="locale in localesByCode"
          :key="locale.code"
          :label="locale.code"
          :outlined="locale.code !== currentLocaleCode"
          size="sm"
          no-uppercase
          @click="handleSetLocale(locale)"
        />
      </div>
    </div>

    <slot />
  </div>
</template>

<style scoped lang="scss">
.layout--default {
  @apply flex flex-col;
}
</style>
