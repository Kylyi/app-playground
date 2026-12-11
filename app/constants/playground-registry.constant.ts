import type { PlaygroundCategoryMeta, PlaygroundComponentMeta } from '~/types/playground.type'
import { ACTIONS_COMPONENTS } from './registry/actions.constant'
import { INPUTS_COMPONENTS } from './registry/inputs.constant'
import { DATA_DISPLAY_COMPONENTS } from './registry/data-display.constant'
import { OVERLAYS_COMPONENTS } from './registry/overlays.constant'
import { LAYOUT_COMPONENTS } from './registry/layout.constant'
import { FEEDBACK_COMPONENTS } from './registry/feedback.constant'
import { UTILITIES_COMPONENTS } from './registry/utilities.constant'
import { EXTENDED_COMPONENTS } from './registry/extended.constant'

export const PLAYGROUND_CATEGORIES: PlaygroundCategoryMeta[] = [
  { id: 'actions', label: 'Actions', order: 1 },
  { id: 'inputs', label: 'Inputs & Forms', order: 2 },
  { id: 'data-display', label: 'Data Display', order: 3 },
  { id: 'overlays', label: 'Overlays', order: 4 },
  { id: 'layout', label: 'Layout & Navigation', order: 5 },
  { id: 'feedback', label: 'Feedback & Status', order: 6 },
  { id: 'utilities', label: 'Utilities & Pickers', order: 7 },
  { id: 'extended', label: 'Extended UI', order: 8 },
]

export const PLAYGROUND_COMPONENTS: PlaygroundComponentMeta[] = [
  ...ACTIONS_COMPONENTS,
  ...INPUTS_COMPONENTS,
  ...DATA_DISPLAY_COMPONENTS,
  ...OVERLAYS_COMPONENTS,
  ...LAYOUT_COMPONENTS,
  ...FEEDBACK_COMPONENTS,
  ...UTILITIES_COMPONENTS,
  ...EXTENDED_COMPONENTS,
]

export function getPlaygroundComponentByPath(path: string): PlaygroundComponentMeta | undefined {
  const normalized = path.replace(/\/+$/, '')

  return PLAYGROUND_COMPONENTS.find(item => normalized.endsWith(item.path))
}
