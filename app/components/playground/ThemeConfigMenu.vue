<script setup lang="ts">
const { isDark, toggleDark } = useTheme()
const {
  primaryHex,
  radius,
  setPrimary,
  setRadius,
  resetTheme,
} = usePlaygroundTheme()

const radiusButtons = PLAYGROUND_RADIUS_OPTIONS.map(opt => ({
  label: opt.label,
  value: opt.value,
  size: 'xs' as const,
}))
</script>

<template>
  <Menu
    :no-arrow="false"
    no-uplift
  >
    <template #trigger="{ props }">
      <Btn
        data-testid="theme-config-trigger"
        icon="i-material-symbols:palette-outline"
        size="sm"
        round
        no-uppercase
        :tooltip="{ label: 'Theme settings' }"
        v-bind="props"
      />
    </template>

    <div
      class="theme-menu"
      data-testid="theme-config-menu"
    >
      <div class="theme-menu-head">
        <span class="theme-menu-title">Theme</span>
        <Btn
          label="Reset"
          size="xs"
          no-uppercase
          @click="resetTheme"
        />
      </div>

      <div class="theme-menu-group">
        <span class="theme-menu-label">Primary color</span>
        <div class="theme-swatch-row">
          <button
            v-for="preset in PLAYGROUND_COLOR_PRESETS"
            :key="preset.id"
            type="button"
            class="theme-swatch"
            :class="{ 'is-active': primaryHex.toLowerCase() === preset.primary.toLowerCase() }"
            :style="{ backgroundColor: preset.primary }"
            :title="preset.label"
            :data-testid="`theme-color-${preset.id}`"
            @click="setPrimary(preset.primary)"
          />
        </div>
      </div>

      <div class="theme-menu-group">
        <span class="theme-menu-label">Radius (--radius-custom)</span>
        <ButtonGroup
          :model-value="radius"
          :buttons="radiusButtons"
          variant="segmented"
          @update:model-value="setRadius(String($event))"
        />
      </div>

      <div class="theme-menu-group">
        <span class="theme-menu-label">Appearance</span>
        <Btn
          :label="isDark ? 'Switch to light' : 'Switch to dark'"
          :icon="isDark ? 'i-material-symbols:light-mode-outline' : 'i-material-symbols:dark-mode-outline'"
          size="xs"
          outlined
          no-uppercase
          @click="toggleDark()"
        />
      </div>
    </div>
  </Menu>
</template>

<style scoped lang="scss">
.theme-menu {
  display: flex;
  width: 15rem;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.75rem;
}

.theme-menu-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.theme-menu-title {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  color: var(--color-ink);
}

.theme-menu-group {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.theme-menu-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-subtle);
}

.theme-swatch-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.theme-swatch {
  height: 1.5rem;
  width: 1.5rem;
  cursor: pointer;
  border-radius: 9999px;
  border: 2px solid transparent;
  transition:
    transform 0.15s ease,
    border-color 0.15s ease;

  &:hover {
    transform: scale(1.1);
  }

  &.is-active {
    transform: scale(1.1);
    border-color: var(--color-ink);
  }
}
</style>
