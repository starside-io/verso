import type { Manifest, Slide } from '@starside-io/verso-schema'

// Slide-level and deck-level settings, as data. To expose a new schema field,
// add one line here: the inspector and the Deck properties dialog render
// whatever these lists contain. `path` may reach into an object
// (['footer', 'left']); emptying its last value removes the object.

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'list' // comma separated strings
  | 'toggle' // true or absent
  | 'paths' // subset of the deck's path ids
  | 'colors' // style_overrides

export interface FieldDef {
  path: [string, ...string[]]
  label: string
  kind: FieldKind
  placeholder?: string
  hint?: string
}

export const SLIDE_FIELDS: FieldDef[] = [
  { path: ['title'], label: 'Title', kind: 'text', placeholder: 'What the slide says' },
  { path: ['header'], label: 'Header', kind: 'text', placeholder: 'Short line above the title' },
]

/** Slide settings most slides never need. Shown under "More". */
export const SLIDE_MORE_FIELDS: FieldDef[] = [
  { path: ['tags'], label: 'Tags', kind: 'list', placeholder: 'pricing, draft' },
  { path: ['omit_from_agenda'], label: 'Leave out of the automatic agenda', kind: 'toggle' },
  {
    path: ['path_include'],
    label: 'Only in these paths',
    kind: 'paths',
    hint: 'None ticked means every path.',
  },
  { path: ['path_exclude'], label: 'Hidden from these paths', kind: 'paths' },
  { path: ['style_overrides'], label: 'Colors on this slide', kind: 'colors' },
]

export const DECK_FIELDS: FieldDef[] = [
  { path: ['title'], label: 'Title', kind: 'text' },
  {
    path: ['style_overrides'],
    label: 'Deck colors',
    kind: 'colors',
    hint: 'Replace theme colors on every slide.',
  },
]

type Bag = Record<string, unknown>

export const getField = (target: object, path: readonly string[]): unknown =>
  path.reduce<unknown>((value, key) => (value as Bag | undefined)?.[key], target)

const isEmpty = (v: unknown): boolean =>
  v === undefined ||
  v === '' ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'object' && v !== null && Object.keys(v).length === 0)

/** Copy of `target` with the field set. Empty values are removed, not stored. */
export const setField = <T extends Slide | Manifest>(
  target: T,
  path: readonly string[],
  value: unknown,
): T => {
  const write = (bag: Bag, [key, ...rest]: readonly string[]): Bag => {
    const { [key!]: old, ...others } = bag
    const next = rest.length > 0 ? write((old as Bag | undefined) ?? {}, rest) : value
    return isEmpty(next) ? others : { ...bag, [key!]: next }
  }
  return write(target as Bag, path) as T
}
