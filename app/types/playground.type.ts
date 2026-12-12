export type PlaygroundCategoryId
  = | 'actions'
    | 'inputs'
    | 'data-display'
    | 'overlays'
    | 'layout'
    | 'feedback'
    | 'utilities'
    | 'extended'

export type PlaygroundCategoryMeta = {
  id: PlaygroundCategoryId
  label: string
  order: number
}

export type PlaygroundComponentMeta = {
  id: string
  name: string
  tag: string
  category: PlaygroundCategoryId
  categoryLabel: string
  path: string
  description: string
  icon: string
  keywords?: string[]
  related?: string[]
}

export type PlaygroundSelectOption = {
  label: string
  value: string | number | undefined
}

export type PlaygroundControl<T extends Record<string, unknown>> = {
  key: keyof T & string
  label?: string
  type: 'text' | 'number' | 'boolean' | 'select'
  options?: PlaygroundSelectOption[]
  /** Attribute emitted for a demo toggle that configures a nested prop. */
  snippetAttribute?: string
  placeholder?: string
  min?: number
  max?: number
  step?: number
}

export type PlaygroundPreset<T extends Record<string, unknown>> = {
  id: string
  label: string
  props: Partial<T>
}

export type PlaygroundEventEntry = {
  id: number
  name: string
  payload?: string
}
