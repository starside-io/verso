import type { LayoutCatalogEntry } from '@starside-io/verso-layouts'
import type { LayoutSlotDef } from '@starside-io/verso-runtime'

// Wireframes for the layout picker: which zones a layout has and roughly where.
// Zones are rectangles on a 160 x 90 slide. The arrangement of each built-in
// layout is one line below; anything else is drawn from its slot definitions.

export type ZoneKind =
  | 'title' // slide title, drawn as a heavy bar
  | 'text' // lines of copy
  | 'card' // boxed copy
  | 'image'
  | 'number' // large figure
  | 'quote'
  | 'band' // filled strip behind text
  | 'rule' // thin line
  | 'dot' // marker

export interface Zone {
  kind: ZoneKind
  x: number
  y: number
  w: number
  h: number
  /** Center the lines of a text or title zone. */
  center?: boolean
  /** Drawn on top of a picture or a filled band. */
  inverse?: boolean
  /** A picture with text over its lower part. */
  backdrop?: boolean
}

export const SKETCH_WIDTH = 160
export const SKETCH_HEIGHT = 90

type Shape = Pick<LayoutCatalogEntry, 'name' | 'slots' | 'usesTitle'>

const LEFT = 11
const WIDTH = 138
const TOP = 27
const HEIGHT = 53
const GAP = 7

const zone = (kind: ZoneKind, x: number, y: number, w: number, h: number, extra = {}): Zone => ({
  kind,
  x,
  y,
  w,
  h,
  ...extra,
})

const title = (w = 92): Zone => zone('title', LEFT, 11, w, 7)
const centered = (kind: ZoneKind, y: number, w: number, h: number): Zone =>
  zone(kind, (SKETCH_WIDTH - w) / 2, y, w, h, { center: true })

/** Side by side zones; `weights` are relative widths. */
const columns = (kinds: ZoneKind[], weights = kinds.map(() => 1), y = TOP, h = HEIGHT): Zone[] => {
  const unit = (WIDTH - GAP * (kinds.length - 1)) / weights.reduce((a, b) => a + b, 0)
  let x = LEFT
  return kinds.map((kind, i) => {
    const w = unit * weights[i]!
    const z = zone(kind, x, y, w, h)
    x += w + GAP
    return z
  })
}

const grid = (kind: ZoneKind, cols: number, rows: number): Zone[] => {
  const h = (HEIGHT - GAP * (rows - 1)) / rows
  return Array.from({ length: rows }, (_, r) =>
    columns(Array(cols).fill(kind), undefined, TOP + r * (h + GAP), h),
  ).flat()
}

const ARRANGEMENTS: Record<string, () => Zone[]> = {
  content: () => [title(), zone('text', LEFT, TOP, WIDTH, HEIGHT)],
  'two-col': () => [title(), ...columns(['text', 'text'])],
  'three-col': () => [title(), ...columns(['text', 'text', 'text'])],
  'image-left': () => [title(), ...columns(['image', 'text'])],
  'image-right': () => [title(), ...columns(['text', 'image'])],
  hero: () => [centered('title', 33, 84, 10), centered('text', 51, 66, 8)],
  'full-image': () => [
    zone('image', 6, 6, 148, 78, { backdrop: true }),
    zone('title', 14, 58, 76, 7, { inverse: true }),
    zone('text', 14, 70, 60, 8, { inverse: true }),
  ],
  cover: () => [
    centered('rule', 27, 30, 1),
    centered('title', 34, 104, 12),
    centered('text', 54, 50, 8),
  ],
  section: () => [
    zone('title', LEFT, 32, 96, 12),
    zone('rule', LEFT, 50, 16, 1),
    zone('text', LEFT, 57, 62, 8),
  ],
  chapter: () => [
    zone('number', LEFT, 20, 20, 12),
    zone('title', LEFT, 39, 110, 11),
    zone('text', LEFT, 58, 80, 14),
  ],
  closing: () => [centered('title', 34, 90, 11), centered('text', 53, 60, 14)],
  author: () => [
    zone('dot', 26, 29, 34, 34),
    zone('title', 74, 28, 56, 8),
    zone('text', 74, 43, 66, 24),
  ],
  'title-only': () => [centered('title', 32, 122, 10), centered('title', 48, 70, 10)],
  agenda: () => [
    title(60),
    ...[0, 1, 2, 3].flatMap((i) => [
      zone('dot', LEFT, TOP + 1 + i * 14, 7, 7),
      zone('rule', LEFT + 14, TOP + 3.5 + i * 14, 84 - (i % 2) * 18, 2),
    ]),
  ],
  compare: () => [
    title(),
    ...columns(['rule', 'rule'], undefined, TOP, 2),
    ...columns(['text', 'text'], undefined, TOP + 8, HEIGHT - 8),
    zone('rule', 79.5, TOP, 1, HEIGHT),
  ],
  stats: () => [
    centered('title', 11, 92, 7),
    ...columns(['number', 'number', 'number'], undefined, 40, 14).map((z) => ({
      ...z,
      center: true,
    })),
    ...columns(['text', 'text', 'text'], undefined, 60, 6).map((z) => ({ ...z, center: true })),
  ],
  'big-number': () => [
    centered('title', 13, 84, 6),
    centered('number', 28, 64, 27),
    centered('text', 64, 72, 13),
  ],
  quote: () => [zone('quote', 28, 24, 104, 32), centered('rule', 67, 34, 2)],
  timeline: () => [
    title(),
    zone('rule', LEFT, 37.5, WIDTH, 1),
    ...columns(['text', 'text', 'text', 'text'], undefined, 47, 26).flatMap((z) => [
      zone('dot', z.x, 34.5, 7, 7),
      z,
    ]),
  ],
  roadmap: () => [title(), ...columns(['card', 'card', 'card', 'card'])],
  'q-and-a': () => [
    title(),
    zone('dot', LEFT, 27, 12, 12),
    zone('text', LEFT + 19, 29, 100, 8),
    zone('dot', LEFT, 46, 12, 12),
    zone('text', LEFT + 19, 48, 112, 8),
    zone('text', LEFT, 68, 80, 8),
  ],
  'one-third-left': () => [title(), ...columns(['text', 'text'], [1, 2])],
  'one-third-right': () => [title(), ...columns(['text', 'text'], [2, 1])],
  'split-vertical': () => [
    title(),
    zone('text', LEFT, 26, WIDTH, 22),
    zone('rule', LEFT, 53, WIDTH, 1),
    zone('text', LEFT, 60, WIDTH, 22),
  ],
  quad: () => [title(), ...grid('card', 2, 2)],
  swot: () => [title(), ...grid('card', 2, 2)],
  'icon-grid': () => [
    title(),
    ...grid('card', 3, 2).flatMap((z) => [z, zone('dot', z.x + 5, z.y + 2.5, 5, 5)]),
  ],
  'kpi-band': () => [
    title(),
    ...columns(Array(4).fill('number'), undefined, 27, 14),
    zone('text', LEFT, 52, WIDTH, 28),
  ],
  bento: () => {
    const [hero, side] = columns(['card', 'card']) as [Zone, Zone]
    const half = (side.w - GAP) / 2
    const h = (HEIGHT - GAP) / 2
    return [
      title(),
      hero,
      zone('card', side.x, TOP, half, h),
      zone('card', side.x + half + GAP, TOP, half, h),
      zone('card', side.x, TOP + h + GAP, side.w, h),
    ]
  },
  'picture-fill': () => [
    zone('image', 0, 0, SKETCH_WIDTH, SKETCH_HEIGHT, { backdrop: true }),
    zone('title', LEFT, 62, 100, 9, { inverse: true }),
    zone('text', LEFT, 77, 70, 4, { inverse: true }),
  ],
  'picture-with-caption': () => [title(), ...columns(['image', 'text'], [3, 2])],
  process: () => [
    title(),
    ...columns(['card', 'card', 'card', 'card']).flatMap((z) => [
      { ...z, h: 40, y: 34 },
      zone('dot', z.x + z.w / 2 - 4, 25, 8, 8),
    ]),
  ],
  'title-band': () => [
    zone('band', LEFT, 9, 149, 17),
    zone('title', LEFT + 7, 14, 92, 7, { inverse: true }),
    zone('text', LEFT, 36, WIDTH, 44),
  ],
  'callout-banner': () => [
    zone('band', LEFT, 24, WIDTH, 26),
    zone('title', LEFT + 9, 31, 96, 6, { inverse: true }),
    zone('text', LEFT + 9, 42, 70, 4, { inverse: true }),
    zone('text', LEFT, 60, 90, 16),
  ],
}

const kindOf = ({ accepts, min = 0 }: LayoutSlotDef): ZoneKind => {
  if (accepts?.length === 1 && accepts[0] === 'image') return 'image'
  if (accepts?.length === 1 && accepts[0] === 'quote') return 'quote'
  return min > 2 ? 'card' : 'text'
}

/** Equal columns, one per slot. A single slot that needs many blocks is a grid. */
const fromSlots = ({ slots, usesTitle }: Shape): Zone[] => {
  const head = usesTitle ? [title()] : []
  const [only] = slots
  if (!only) return [centered('title', 38, 110, 11)]
  if (slots.length === 1) {
    const kind = kindOf(only)
    return [
      ...head,
      ...(kind === 'card' ? grid('card', 2, 2) : [zone(kind, LEFT, TOP, WIDTH, HEIGHT)]),
    ]
  }
  return [...head, ...columns(slots.map(kindOf))]
}

export const sketchLayout = (layout: Shape): Zone[] =>
  (ARRANGEMENTS[layout.name] ?? (() => fromSlots(layout)))()
