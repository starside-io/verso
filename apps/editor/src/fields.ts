import type { Manifest } from '@starside-io/verso-schema'

// Slide-level and deck-level settings, as data. To expose a new schema field,
// add one line here: the inspector and the Deck properties dialog render
// whatever these lists contain. `path` may reach into an object
// (['footer', 'left']); emptying its last value removes the object.

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'list' // comma separated strings
  | 'toggle' // true or absent
  | 'select' // one of `options`
  | 'number'
  | 'paths' // subset of the deck's path ids
  | 'colors' // style_overrides

export interface FieldDef {
  path: [string, ...string[]]
  label: string
  kind: FieldKind
  placeholder?: string
  hint?: string
  /** toggle: on by default as soon as the object that holds it exists. */
  implied?: boolean
  /** select: value and label. An empty value removes the field. */
  options?: [value: string, label: string][]
  /** number */
  min?: number
  max?: number
  step?: number
}

export const SLIDE_FIELDS: FieldDef[] = [
  { path: ['title'], label: 'Title', kind: 'text', placeholder: 'What the slide says' },
  { path: ['header'], label: 'Header', kind: 'text', placeholder: 'Short line above the title' },
  {
    path: ['source'],
    label: 'Source',
    kind: 'text',
    placeholder: 'Annual report 2025',
    hint: 'Small line at the bottom, for where the facts come from.',
  },
  { path: ['hide_footer'], label: 'Hide the deck footer on this slide', kind: 'toggle' },
]

/** Slide settings most slides never need. Shown under "More". */
export const SLIDE_MORE_FIELDS: FieldDef[] = [
  { path: ['tags'], label: 'Tags', kind: 'list', placeholder: 'pricing, draft' },
  { path: ['omit_from_agenda'], label: 'Leave out of the automatic agenda', kind: 'toggle' },
  {
    path: ['agenda_current'],
    label: 'Current topic (agenda slides)',
    kind: 'text',
    placeholder: '2',
    hint: 'Position in the list, or the id of the section. The other topics step back.',
  },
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

/** The deck footer. Setting any of these turns it on. */
export const FOOTER_FIELDS: FieldDef[] = [
  { path: ['footer', 'page_number'], label: 'Page numbers', kind: 'toggle', implied: true },
  {
    path: ['footer', 'page_format'],
    label: 'Page number format',
    kind: 'select',
    options: [
      ['', '3'],
      ['n / total', '3 / 12'],
    ],
  },
  {
    path: ['footer', 'text'],
    label: 'Text',
    kind: 'text',
    placeholder: '{{deckTitle}}, confidential',
  },
  {
    path: ['footer', 'logo'],
    label: 'Logo',
    kind: 'text',
    placeholder: 'assets/logo.svg or a URL',
  },
  { path: ['footer', 'section'], label: 'Name of the current section', kind: 'toggle' },
]

export const THEME_FIELDS: FieldDef[] = [
  {
    path: ['typography', 'heading'],
    label: 'Heading font',
    kind: 'text',
    placeholder: 'Same as body',
  },
  {
    path: ['typography', 'body'],
    label: 'Body font',
    kind: 'text',
    placeholder: 'Inter',
    hint: 'A font family every reader has, or one the theme file ships under "fonts".',
  },
  {
    path: ['typography', 'heading_weight'],
    label: 'Heading weight',
    kind: 'number',
    placeholder: '620',
    min: 100,
    max: 900,
    step: 10,
  },
  {
    path: ['typography', 'scale'],
    label: 'Type scale',
    kind: 'number',
    placeholder: '1',
    min: 0.8,
    max: 1.25,
    step: 0.01,
  },
  {
    path: ['radius'],
    label: 'Corner radius',
    kind: 'number',
    placeholder: '8',
    min: 0,
    max: 48,
    step: 1,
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
export const setField = <T extends object>(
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

/** Whether a toggle shows as on, counting what the renderer does by default. */
export const isOn = (target: object, def: FieldDef): boolean => {
  const value = getField(target, def.path)
  if (!def.implied || value !== undefined) return value === true
  return getField(target, def.path.slice(0, -1)) !== undefined
}

/** Drop a footer with everything switched off, so that no empty row is drawn. */
export const cleanFooter = (m: Manifest): Manifest => {
  const { footer, ...rest } = m
  const { page_number = true, text, logo, section } = footer ?? {}
  return footer && !page_number && !text && !logo && !section ? rest : m
}
