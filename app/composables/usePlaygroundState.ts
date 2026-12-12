import { kebabCase } from 'change-case'
import type { LocationQuery, LocationQueryValue } from 'vue-router'
import type {
  PlaygroundControl,
  PlaygroundEventEntry,
  PlaygroundPreset,
} from '~/types/playground.type'

type UsePlaygroundStateOptions<T extends Record<string, unknown>> = {
  tag: string
  defaults: T
  presets: PlaygroundPreset<T>[]
  controls: PlaygroundControl<T>[]
}

function getQueryString(value: LocationQueryValue | LocationQueryValue[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0] ?? undefined
  }

  return isNil(value) ? undefined : String(value)
}

function parseControlValue<T extends Record<string, unknown>>(
  raw: string,
  control: PlaygroundControl<T>,
): unknown {
  if (control.type === 'boolean') {
    return raw === 'true' || raw === '1'
  }

  if (control.type === 'number') {
    const parsed = Number(raw)

    return Number.isNaN(parsed) ? undefined : parsed
  }

  // A value that is not one of the options is left out: the `preset` query key names a playground preset, and on a
  // page whose component has a `preset` prop it is read here too
  if (control.type === 'select' && control.options) {
    const matched = control.options.find(opt => String(opt.value ?? '') === raw)

    return matched?.value
  }

  if (control.type === 'text') {
    return raw
  }

  return raw === '' ? undefined : raw
}

export function usePlaygroundState<T extends Record<string, unknown>>(
  options: UsePlaygroundStateOptions<T>,
) {
  const route = useRoute()
  const router = useRouter()

  const state = reactive<Record<string, unknown>>({ ...options.defaults }) as T
  const activePresetId = ref<string | undefined>(options.presets[0]?.id)
  const events = ref<PlaygroundEventEntry[]>([])
  let nextEventId = 1
  let isSyncingToUrl = false

  const isIsolated = computed(() => getQueryString(route.query.isolated) === 'true')

  function hydrateFromQuery(query: LocationQuery) {
    const nextState: Record<string, unknown> = { ...options.defaults }
    const presetParam = getQueryString(query.preset)
    const matchedPreset = !isNil(presetParam)
      ? options.presets.find(p => p.id === presetParam)
      : undefined

    if (matchedPreset) {
      Object.assign(nextState, matchedPreset.props)
      activePresetId.value = matchedPreset.id
    } else {
      activePresetId.value = isNil(presetParam) ? options.presets[0]?.id : undefined
      if (isNil(presetParam) && options.presets[0]) {
        Object.assign(nextState, options.presets[0].props)
      }
    }

    let hasManualOverride = false
    for (const control of options.controls) {
      const raw = getQueryString(query[control.key])
      const value = isNil(raw)
        ? undefined
        : parseControlValue(raw, control)

      if (value !== undefined) {
        nextState[control.key] = value
        hasManualOverride = true
      }
    }

    if (hasManualOverride) {
      activePresetId.value = undefined
    }

    for (const key of Object.keys(state)) {
      if (!(key in nextState)) {
        delete (state as Record<string, unknown>)[key]
      }
    }
    Object.assign(state, nextState)
  }

  hydrateFromQuery(route.query)

  watch(
    () => route.query,
    query => {
      if (isSyncingToUrl) {
        return
      }
      hydrateFromQuery(query)
    },
  )

  async function syncQuery(nextQuery: Record<string, string | undefined>) {
    isSyncingToUrl = true
    try {
      const cleaned: Record<string, string> = {}
      for (const [key, val] of Object.entries(nextQuery)) {
        if (!isNil(val)) {
          cleaned[key] = val
        }
      }
      if (isIsolated.value && !('isolated' in nextQuery)) {
        cleaned.isolated = 'true'
      }

      await router.replace({ query: cleaned })
    } finally {
      isSyncingToUrl = false
    }
  }

  function applyPreset(presetId: string) {
    const preset = options.presets.find(p => p.id === presetId)
    if (!preset) {
      return
    }

    Object.assign(state, { ...options.defaults, ...preset.props })
    activePresetId.value = preset.id

    void syncQuery({
      preset: preset.id,
      isolated: isIsolated.value ? 'true' : undefined,
    })
  }

  function setProp<K extends keyof T & string>(key: K, value: T[K]) {
    state[key] = value
    activePresetId.value = undefined

    const nextQuery: Record<string, string | undefined> = {
      isolated: isIsolated.value ? 'true' : undefined,
    }
    for (const control of options.controls) {
      const current = state[control.key]
      const initial = options.defaults[control.key]
      if (current !== initial && !isNil(current)) {
        nextQuery[control.key] = String(current)
      }
    }

    void syncQuery(nextQuery)
  }

  function reset() {
    events.value = []
    if (options.presets[0]) {
      applyPreset(options.presets[0].id)

      return
    }

    Object.assign(state, { ...options.defaults })
    activePresetId.value = undefined
    void syncQuery({
      isolated: isIsolated.value ? 'true' : undefined,
    })
  }

  function toggleIsolated() {
    const nextIsolated = !isIsolated.value
    const currentQuery: Record<string, string | undefined> = {}
    for (const [key, val] of Object.entries(route.query)) {
      currentQuery[key] = getQueryString(val)
    }
    currentQuery.isolated = nextIsolated ? 'true' : undefined
    void syncQuery(currentQuery)
  }

  function logEvent(name: string, payload?: unknown) {
    const formatted = isNil(payload)
      ? undefined
      : typeof payload === 'string'
        ? payload
        : JSON.stringify(payload)

    events.value = [
      { id: nextEventId++, name, payload: formatted },
      ...events.value.slice(0, 7),
    ]
  }

  function clearEvents() {
    events.value = []
  }

  const codeSnippet = computed(() => {
    const attrs: string[] = []
    for (const control of options.controls) {
      const value = state[control.key]
      const initial = options.defaults[control.key]
      if (isNil(value) || value === '') {
        continue
      }
      if (value === initial && control.type !== 'text') {
        continue
      }

      const attrName = kebabCase(control.key)
      if (value === true) {
        attrs.push(control.snippetAttribute ?? attrName)
      } else if (value === false || typeof value === 'number') {
        attrs.push(`:${attrName}="${value}"`)
      } else {
        const escaped = String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
        attrs.push(`${attrName}="${escaped}"`)
      }
    }

    return attrs.length > 0
      ? `<${options.tag} ${attrs.join(' ')} />`
      : `<${options.tag} />`
  })

  const syncedUrl = computed(() => {
    const params = new URLSearchParams()
    for (const [key, val] of Object.entries(route.query)) {
      const str = getQueryString(val)
      if (!isNil(str)) {
        params.set(key, str)
      }
    }
    const qs = params.toString()

    return `${route.path}${qs ? `?${qs}` : ''}`
  })

  return {
    state,
    activePresetId,
    isIsolated,
    events,
    codeSnippet,
    syncedUrl,
    applyPreset,
    setProp,
    reset,
    toggleIsolated,
    logEvent,
    clearEvents,
  }
}
