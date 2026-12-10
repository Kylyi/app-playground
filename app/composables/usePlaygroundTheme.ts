export type PlaygroundThemePreset = {
  id: string
  label: string
  primary: string
}

export type PlaygroundRadiusOption = {
  id: string
  label: string
  value: string
}

export const PLAYGROUND_COLOR_PRESETS: PlaygroundThemePreset[] = [
  { id: 'default', label: 'Default', primary: '#075985' },
  { id: 'indigo', label: 'Indigo', primary: '#4F46E5' },
  { id: 'emerald', label: 'Emerald', primary: '#059669' },
  { id: 'rose', label: 'Rose', primary: '#E11D48' },
  { id: 'amber', label: 'Amber', primary: '#D97706' },
  { id: 'violet', label: 'Violet', primary: '#7C3AED' },
]

export const PLAYGROUND_RADIUS_OPTIONS: PlaygroundRadiusOption[] = [
  { id: 'none', label: '0', value: '0rem' },
  { id: 'sm', label: 'SM', value: '0.25rem' },
  { id: 'md', label: 'MD', value: '0.5rem' },
  { id: 'lg', label: 'LG', value: '0.75rem' },
  { id: 'xl', label: 'XL', value: '1rem' },
]

function hexToRgbChannels(hex: string): string | null {
  const normalized = hex.replace('#', '').trim()
  if (normalized.length !== 6) {
    return null
  }

  const r = Number.parseInt(normalized.slice(0, 2), 16)
  const g = Number.parseInt(normalized.slice(2, 4), 16)
  const b = Number.parseInt(normalized.slice(4, 6), 16)

  if ([r, g, b].some(Number.isNaN)) {
    return null
  }

  return `${r} ${g} ${b}`
}

function usePlaygroundThemeState() {
  const primaryHex = ref(PLAYGROUND_COLOR_PRESETS[0]!.primary)
  const radius = ref('0.5rem')

  function applyThemeVars() {
    if (!import.meta.client) {
      return
    }

    const root = document.documentElement
    const isDefaultPrimary = primaryHex.value.toLowerCase() === PLAYGROUND_COLOR_PRESETS[0]!.primary.toLowerCase()

    if (isDefaultPrimary) {
      root.style.removeProperty('--color-primary')
      root.style.removeProperty('--color-primary-rgb')
      root.removeAttribute('data-theme-scope')
    } else {
      const rgb = hexToRgbChannels(primaryHex.value)
      root.style.setProperty('--color-primary', primaryHex.value)
      if (rgb) {
        root.style.setProperty('--color-primary-rgb', rgb)
      }
      root.setAttribute('data-theme-scope', 'primary')
    }

    if (radius.value === '0.5rem') {
      root.style.removeProperty('--radius-custom')
    } else {
      root.style.setProperty('--radius-custom', radius.value)
    }
  }

  watch([primaryHex, radius], applyThemeVars)

  onMounted(applyThemeVars)

  function setPrimary(hex: string) {
    primaryHex.value = hex
  }

  function setRadius(value: string) {
    radius.value = value
  }

  function resetTheme() {
    primaryHex.value = PLAYGROUND_COLOR_PRESETS[0]!.primary
    radius.value = '0.5rem'
  }

  return {
    primaryHex,
    radius,
    setPrimary,
    setRadius,
    resetTheme,
  }
}

export const usePlaygroundTheme = createSharedComposable(usePlaygroundThemeState)
