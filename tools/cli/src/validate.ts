import { existsSync, statSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { knownIconNames } from '@starside-io/verso-build'
import { builtInLayouts } from '@starside-io/verso-layouts'
import {
  type ResolvedRegistry,
  closestNames,
  parseBlockPath,
  scaffoldSlide,
  splitBlockPath,
  validateDeck,
} from '@starside-io/verso-runtime'
import * as schema from '@starside-io/verso-schema'
import {
  type ContentBlock,
  type Manifest,
  type Slide,
  slideIdsOf,
  z,
} from '@starside-io/verso-schema'
import { type DeckIssue, describeZodError } from './issues.js'
import { type LoadedProject, loadProject } from './project.js'

const MAX_TITLE_CHARS = 90
const MAX_BULLETS = 6
const MAX_BULLET_CHARS = 140
const LAYOUT_SHARE_MIN_SLIDES = 6
const FOOTER_MIN_SLIDES = 6
const LAYOUT_RUN_LENGTH = 3
const KICKER_MIN_SLIDES = 8
const KICKER_MAX_UNIQUE_SHARE = 0.7
const MIN_TITLE_WORDS = 3
const MIN_NUMERIC_BULLETS = 3
/** A longer item is a sentence that argues with a number, not a row of data. */
const MAX_NUMERIC_BULLET_CHARS = 80

/** Layouts that work with no blocks: their title, or the outline, is the content. */
const LAYOUTS_WITHOUT_BLOCKS = new Set([
  'cover',
  'section',
  'chapter',
  'closing',
  'title-only',
  'title-band',
  'agenda',
])

/** Dividers: they name a part of the deck, or open and close it. */
const DIVIDER_LAYOUTS = new Set(['cover', 'section', 'chapter', 'closing', 'agenda'])

/** Layouts where a word or a name can be the whole message. */
const SHORT_TITLE_LAYOUTS = new Set([
  ...DIVIDER_LAYOUTS,
  'author',
  'hero',
  'title-only',
  'quote',
  'full-image',
  'picture-fill',
])

type AnyBlock = ContentBlock & Record<string, unknown>

type Visit = (block: AnyBlock, path: string) => void

const walkList = (blocks: readonly ContentBlock[], visit: Visit, prefix: string): void => {
  blocks.forEach((b, i) => {
    const block = b as AnyBlock
    if (typeof block !== 'object' || block === null) return
    const path = `${prefix}[${i}]`
    visit(block, path)
    if (Array.isArray(block.content)) {
      walkList(block.content as ContentBlock[], visit, `${path}.content`)
    }
  })
}

/** Visit every block of `content` and of each slot, including nested ones. */
const walkBlocks = (slide: Slide, visit: Visit): void => {
  walkList(slide.content, visit, 'content')
  for (const [name, blocks] of Object.entries(slide.slots ?? {})) {
    walkList(blocks, visit, `slots.${name}`)
  }
}

/**
 * Block schemas by type, discovered from the schema package's `*Block` exports
 * so newly added block types are covered without touching this file.
 */
const blockSchemas: Map<string, z.ZodObject<z.ZodRawShape>> = new Map(
  Object.entries(schema as Record<string, unknown>).flatMap(([name, exported]) => {
    if (!name.endsWith('Block')) return []
    const def = exported instanceof z.ZodLazy ? exported.schema : exported
    if (!(def instanceof z.ZodObject)) return []
    const type = def.shape.type
    return type instanceof z.ZodLiteral ? [[String(type.value), def] as const] : []
  }),
)

/**
 * A known block with a missing or mistyped field still satisfies the catch-all
 * custom block schema, so Slide.parse accepts it and it breaks at render time.
 * Check known types against their own schema to surface that.
 */
const checkBlockSchemas = (project: LoadedProject): DeckIssue[] => {
  const overridden = new Set((project.userConfig.components ?? []).map((c) => c.name))
  const issues: DeckIssue[] = []
  for (const slide of project.slides.values()) {
    walkBlocks(slide, (block, path) => {
      const def = overridden.has(block.type) ? undefined : blockSchemas.get(block.type)
      if (!def) return
      // Children are visited on their own; blank them so errors aren't repeated.
      const own = Array.isArray(block.content) ? { ...block, content: [] } : block
      const parsed = def.safeParse(own)
      if (parsed.success) return
      for (const problem of describeZodError(parsed.error)) {
        const at = problem.path ? `${path}.${problem.path}` : path
        issues.push({
          severity: 'error',
          code: 'block-schema',
          slideId: slide.id,
          path: at,
          message: `Invalid ${block.type} block: ${at} ${problem.message}`,
        })
      }
    })
  }
  return issues
}

const checkOrderDuplicates = (manifest: Manifest): DeckIssue[] => {
  const seen = new Set<string>()
  return manifest.slide_order.flatMap((entry, i): DeckIssue[] => {
    if (typeof entry !== 'string') return []
    if (!seen.has(entry)) {
      seen.add(entry)
      return []
    }
    return [
      {
        severity: 'warning',
        code: 'slide-order-duplicate',
        slideId: entry,
        path: `slide_order[${i}]`,
        message: `Slide "${entry}" is listed more than once in slide_order.`,
      },
    ]
  })
}

const checkTheme = (manifest: Manifest, registry: ResolvedRegistry): DeckIssue[] => {
  if (typeof manifest.theme !== 'string' || registry.themes.has(manifest.theme)) return []
  return [
    {
      severity: 'error',
      code: 'theme-not-found',
      path: 'theme',
      message: `Theme "${manifest.theme}" does not exist.`,
      hint: `Available: ${[...registry.themes.keys()].join(', ')}.`,
    },
  ]
}

const isRemote = (src: string): boolean => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)

const checkAssets = (project: LoadedProject): DeckIssue[] => {
  const issues: DeckIssue[] = []
  const resolveAsset = (src: string): 'ok' | 'missing' | 'outside' => {
    const bare = src.replace(/[?#].*$/, '').replace(/^\/+/, '')
    const candidates = [bare]
    try {
      candidates.push(decodeURIComponent(bare))
    } catch {
      // Not percent-encoded; the literal name is the only candidate.
    }
    const files = candidates.map((c) => resolve(project.root, c))
    if (!files.every((f) => f.startsWith(project.root + sep))) return 'outside'
    return files.some((f) => existsSync(f) && statSync(f).isFile()) ? 'ok' : 'missing'
  }
  for (const slide of project.slides.values()) {
    walkBlocks(slide, (block, path) => {
      for (const key of ['src', 'fallback_src']) {
        const src = block[key]
        // `{{var}}` is only known at render time.
        if (typeof src !== 'string' || isRemote(src) || src.includes('{{')) continue
        const state = src.trim() ? resolveAsset(src) : 'missing'
        if (state === 'ok') continue
        issues.push({
          severity: 'error',
          code: state === 'missing' ? 'asset-missing' : 'asset-outside-project',
          slideId: slide.id,
          path: `${path}.${key}`,
          message: src.trim()
            ? state === 'missing'
              ? `${block.type} block points to "${src}", which does not exist in the project.`
              : `${block.type} block points to "${src}", which is outside the project folder.`
            : `${block.type} block has an empty ${key}.`,
          hint: 'Put the file in assets/ and reference it as "assets/<file>".',
        })
      }
    })
  }
  return issues
}

/** Chinese, Japanese, Thai and others put no spaces between words, so words cannot be counted. */
const UNSPACED_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u

/** "Risks" or "Next steps": a topic, unless it ends like a sentence ("We won."). */
const isTopicTitle = (title: string): boolean => {
  const plain = title.trim()
  if (!plain || plain.includes('{{') || UNSPACED_SCRIPT.test(plain) || /[.!?]$/.test(plain)) {
    return false
  }
  return plain.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length < MIN_TITLE_WORDS
}

/** Numbers that place something in time or order. They are not data. */
const NOT_A_FIGURE =
  /\b(?:19|20)\d{2}\b(?![.,]?\d|\s*%)|\b\d{1,2}:\d{2}\b|\b[QH]\d\b|\b(?:week|day|month|year|quarter|phase|wave|step|part|stage|version|level|tier|option)s?\s+\d+(?:\s*(?:to|-)\s*\d+)?/gi
const FIGURE = /\d[\d.,]*/g
const LABEL_THEN_FIGURE =
  /^[^:]{2,60}:\s*(?:(?:about|around|up to|over|under)\s+)?[~<>+-]?\s*\p{Sc}?\d/iu
const BOLD_FIGURE_FIRST = /^\*\*[~<>+-]?\s*\p{Sc}?\d[^*]*\*\*/u

/** One row of a table, or one tile of `stats`, written as a bullet. */
const isNumericBullet = (item: string): boolean => {
  if (item.length > MAX_NUMERIC_BULLET_CHARS) return false
  const text = item.trim().replace(NOT_A_FIGURE, '')
  return (
    LABEL_THEN_FIGURE.test(text.replace(/\*\*/g, '')) ||
    BOLD_FIGURE_FIRST.test(text) ||
    (text.match(FIGURE)?.length ?? 0) >= 2
  )
}

const itemText = (item: unknown): string | undefined => {
  const text = typeof item === 'string' ? item : (item as { text?: unknown } | null)?.text
  return typeof text === 'string' ? text : undefined
}

const checkText = (project: LoadedProject): DeckIssue[] => {
  const issues: DeckIssue[] = []
  for (const slide of project.slides.values()) {
    const warn = (issue: Omit<DeckIssue, 'severity' | 'slideId'>) =>
      issues.push({ severity: 'warning', slideId: slide.id, ...issue })

    const blockCount = [slide.content, ...Object.values(slide.slots ?? {})].flat().length
    if (blockCount === 0) {
      const titleCarries = LAYOUTS_WITHOUT_BLOCKS.has(slide.layout)
      const hasText = !!(slide.title || slide.header) || slide.layout === 'agenda'
      if (!titleCarries || !hasText) {
        warn({
          code: 'slide-empty',
          path: 'content',
          message: `Slide "${slide.id}" has no content blocks.`,
          hint: 'Add content, or use a title-led layout such as "section".',
        })
      }
    }
    if (slide.title && slide.title.length > MAX_TITLE_CHARS) {
      warn({
        code: 'title-too-long',
        path: 'title',
        message: `Title is ${slide.title.length} characters long (aim for ${MAX_TITLE_CHARS} or fewer).`,
        hint: 'State the takeaway in one short sentence and move detail to the body.',
      })
    }
    if (slide.title && !SHORT_TITLE_LAYOUTS.has(slide.layout) && isTopicTitle(slide.title)) {
      warn({
        code: 'title-not-sentence',
        path: 'title',
        message: `Title "${slide.title}" names a topic. It does not say what the slide shows.`,
        hint: 'Write the takeaway as a sentence, for example "Three risks could delay the launch".',
      })
    }
    walkBlocks(slide, (block, path) => {
      if (block.type !== 'bullets' || !Array.isArray(block.items)) return
      const items = block.items as unknown[]
      if (items.length > MAX_BULLETS) {
        warn({
          code: 'bullets-too-many',
          path: `${path}.items`,
          message: `Bullet list has ${items.length} items (aim for ${MAX_BULLETS} or fewer).`,
          hint: 'Split the slide or group the points into columns or cards.',
        })
      }
      const numeric = items.filter((item) => isNumericBullet(itemText(item) ?? '')).length
      if (items.length >= MIN_NUMERIC_BULLETS && numeric > items.length / 2) {
        warn({
          code: 'numbers-as-bullets',
          path: `${path}.items`,
          message: `${numeric} of ${items.length} bullets are figures with a label.`,
          hint: 'Show them as a "chart" or "table" block, or in the "stats" or "kpi-band" layout. Next to a chart, say what the numbers mean instead of repeating them.',
        })
      }
      items.forEach((item, i) => {
        const text = itemText(item)
        if (text === undefined || text.length <= MAX_BULLET_CHARS) return
        warn({
          code: 'bullet-too-long',
          path: `${path}.items[${i}]`,
          message: `Bullet is ${text.length} characters long (aim for ${MAX_BULLET_CHARS} or fewer).`,
        })
      })
    })
  }
  return issues
}

const exampleSlots = new Map(
  builtInLayouts.map((l) => [l.name, scaffoldSlide(l.name, l.name, l).slots]),
)

/** Slides scaffolded with `verso new slide` whose sample blocks nobody replaced. */
const checkSampleContent = (project: LoadedProject): DeckIssue[] =>
  [...project.slides.values()].flatMap((slide): DeckIssue[] => {
    const sample = exampleSlots.get(slide.layout)
    // A gallery shows the examples on purpose, under their own ids.
    if (!sample || slide.id === slide.layout || !isDeepStrictEqual(slide.slots, sample)) return []
    return [
      {
        severity: 'warning',
        code: 'sample-content',
        slideId: slide.id,
        path: 'slots',
        message: `Slide "${slide.id}" still shows the sample content of layout "${slide.layout}".`,
        hint: 'Replace every block with your own content.',
      },
    ]
  })

/** Icon names in a block's own fields, with their path. Children are visited on their own. */
const iconsOf = (block: AnyBlock, path: string): Array<{ name: string; path: string }> => {
  const found: Array<{ name: string; path: string }> = []
  const add = (name: unknown, at: string) => {
    if (typeof name === 'string' && name) found.push({ name, path: at })
  }
  const addItems = (items: unknown, at: string): void => {
    if (!Array.isArray(items)) return
    items.forEach((item, i) => {
      if (typeof item !== 'object' || item === null) return
      add(item.icon, `${at}[${i}].icon`)
      addItems(item.children, `${at}[${i}].children`)
    })
  }
  if (block.type === 'icon') add(block.name, `${path}.name`)
  if (block.type === 'card') add(block.icon, `${path}.icon`)
  if (block.type === 'bullets') addItems(block.items, `${path}.items`)
  return found
}

const checkIcons = (project: LoadedProject): DeckIssue[] => {
  const known = knownIconNames()
  if (!known) return []
  const overridden = new Set((project.userConfig.components ?? []).map((c) => c.name))
  const issues: DeckIssue[] = []
  for (const slide of project.slides.values()) {
    walkBlocks(slide, (block, at) => {
      if (overridden.has(block.type)) return
      for (const { name, path } of iconsOf(block, at)) {
        if (known.has(name)) continue
        issues.push({
          severity: 'warning',
          code: 'unknown-icon',
          slideId: slide.id,
          path,
          message: `Icon "${name}" does not exist, so a blank square is drawn.`,
          hint: `Closest names: ${closestNames(name, known).join(', ')}.`,
        })
      }
    })
  }
  return issues
}

/** Blocks that hold figures somebody will ask about. */
const DATA_BLOCKS = new Set(['chart', 'table', 'driver-tree'])

/** Slides that show data without saying where it comes from. */
const checkSources = (project: LoadedProject): DeckIssue[] =>
  [...project.slides.values()].flatMap((slide): DeckIssue[] => {
    let shows: string | undefined
    let hasSource = !!slide.source?.trim()
    walkBlocks(slide, (block) => {
      if (!DATA_BLOCKS.has(block.type)) return
      shows ??= block.type
      if (typeof block.source === 'string' && block.source.trim()) hasSource = true
    })
    if (!shows || hasSource) return []
    return [
      {
        severity: 'warning',
        code: 'source-missing',
        slideId: slide.id,
        path: 'source',
        message: `Slide "${slide.id}" has a ${shows} but does not say where the data comes from.`,
        hint: 'Add "source" to the slide, for example "Annual report 2025" or "Illustrative data".',
      },
    ]
  })

interface Amount {
  value: number
  /** Half of the last digit shown: what rounding may hide. */
  slack: number
  currency: string
  /** Whatever follows the number and its scale, such as "%". */
  unit: string
}

const AMOUNT =
  /^([+-]?)([$€£¥₹]?)([+-]?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s?(k|m|bn?)?(?![a-z])\s*(.*)$/i
const SCALES: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, bn: 1e9 }

/** "$4.32M" or "-14%" as a number. Undefined for anything that is not one plain figure. */
const parseAmount = (text: unknown): Amount | undefined => {
  if (typeof text !== 'string') return undefined
  const plain = text
    .replace(/\*\*|==/g, '')
    .replace(/\u2212/g, '-')
    .trim()
  const match = AMOUNT.exec(plain)
  if (!match) return undefined
  const [, before, currency = '', after, whole = '', decimals = '', suffix = '', unit = ''] = match
  // "3 to 5" and "$2M in 2027" are no plain figures.
  if (/\d/.test(unit)) return undefined
  const scale = SCALES[suffix.toLowerCase()] ?? 1
  const digits = Math.max(0, decimals.length - 1)
  const size = Number(whole.replace(/,/g, '') + decimals) * scale
  return {
    value: before === '-' || after === '-' ? -size : size,
    slack: (0.5 * scale) / 10 ** digits,
    currency,
    unit: unit.trim().toLowerCase(),
  }
}

/** Every text as an amount, when all of them are figures in one currency and unit. */
const parseAlike = (texts: readonly unknown[]): Amount[] | undefined => {
  const amounts = texts.map(parseAmount)
  const [first] = amounts
  const alike = amounts.every(
    (a) => a && first && a.currency === first.currency && a.unit === first.unit,
  )
  return alike ? (amounts as Amount[]) : undefined
}

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0)

/** Further apart than the rounding of the figures involved explains. */
const differs = (expected: number, shown: number, parts: readonly Amount[]): boolean =>
  Math.abs(expected - shown) > sum(parts.map((p) => p.slack)) * 1.001

interface TreeNode {
  label?: unknown
  value?: unknown
  operator?: unknown
  children?: TreeNode[]
}

/** Nodes whose children do not add up to them, with their path. */
const treeMismatches = (node: TreeNode, path: string): Array<{ path: string; label: string }> => {
  const children = Array.isArray(node.children) ? node.children : []
  const below = children.flatMap((c, i) => treeMismatches(c, `${path}.children[${i}]`))
  // Products and quotients often hide a change of unit, so only sums are checked.
  if (children.length < 2 || (node.operator !== '+' && node.operator !== '-')) return below
  const amounts = parseAlike([node.value, ...children.map((c) => c.value)])
  if (!amounts) return below
  const [parent, ...parts] = amounts as [Amount, ...Amount[]]
  const [first = 0, ...others] = parts.map((p) => p.value)
  const expected = first + (node.operator === '+' ? 1 : -1) * sum(others)
  if (!differs(expected, parent.value, amounts)) return below
  return [{ path, label: String(node.label) }, ...below]
}

const TOTAL_LABEL = /^(?:grand\s+)?total\b/i
const PARTIAL_LABEL = /total|of which/i

/** Columns of money whose total row is not the sum of the rows above it. */
const totalMismatches = (block: AnyBlock): number[] => {
  const rows = Array.isArray(block.rows) ? (block.rows as unknown[][]) : []
  if (!block.total_row || rows.length < 3 || !rows.every(Array.isArray)) return []
  const label = (row: unknown[]) =>
    String(row[0] ?? '')
      .replace(/\*\*|==/g, '')
      .trim()
  const items = rows.slice(0, -1)
  const total = rows[rows.length - 1] as unknown[]
  if (!TOTAL_LABEL.test(label(total)) || items.some((r) => PARTIAL_LABEL.test(label(r)))) return []
  return total.flatMap((cell, col) => {
    const amounts = col > 0 ? parseAlike([...items.map((r) => r[col]), cell]) : undefined
    if (!amounts?.[0]?.currency) return []
    const shown = (amounts[amounts.length - 1] as Amount).value
    const parts = amounts.slice(0, -1).map((a) => a.value)
    // A "total" within the range of its rows is an average, such as a unit cost.
    const isAverage = shown >= Math.min(...parts) && shown <= Math.max(...parts)
    return !isAverage && differs(sum(parts), shown, amounts) ? [col] : []
  })
}

/** Figures on one slide that have to add up and do not. */
const checkSums = (project: LoadedProject): DeckIssue[] => {
  const issues: DeckIssue[] = []
  for (const slide of project.slides.values()) {
    const warn = (issue: Omit<DeckIssue, 'severity' | 'slideId'>) =>
      issues.push({ severity: 'warning', slideId: slide.id, ...issue })
    walkBlocks(slide, (block, path) => {
      if (block.type === 'driver-tree' && typeof block.root === 'object' && block.root) {
        for (const node of treeMismatches(block.root as TreeNode, `${path}.root`)) {
          warn({
            code: 'driver-tree-mismatch',
            path: `${node.path}.value`,
            message: `The children of "${node.label}" do not add up to its value.`,
            hint: 'Correct the figures, or leave out "operator" when the children are not all of its parts.',
          })
        }
      }
      if (block.type === 'table') {
        for (const col of totalMismatches(block)) {
          const last = (block.rows as unknown[]).length - 1
          warn({
            code: 'table-total-mismatch',
            path: `${path}.rows[${last}][${col}]`,
            message: `The total in column ${col + 1} is not the sum of the rows above it.`,
            hint: 'Correct the figures, or name the row for what it is, for example "Average".',
          })
        }
      }
      if (block.type === 'chart' && block.kind === 'donut' && block.unit === '%') {
        const [series] = Array.isArray(block.series) ? block.series : []
        const values: unknown[] = Array.isArray(series?.values) ? series.values : []
        const amounts = parseAlike(values.map(String))
        if (amounts && differs(sum(amounts.map((a) => a.value)), 100, amounts)) {
          warn({
            code: 'donut-not-whole',
            path: `${path}.series[0].values`,
            message: `The slices add up to ${Number(sum(amounts.map((a) => a.value)).toFixed(2))}%, not to 100%.`,
            hint: 'Add the missing slice ("Other"). If people could give several answers, use a "bar" chart.',
          })
        }
      }
    })
  }
  return issues
}

const checkFooter = (manifest: Manifest): DeckIssue[] =>
  manifest.footer || new Set(slideIdsOf(manifest.slide_order)).size < FOOTER_MIN_SLIDES
    ? []
    : [
        {
          severity: 'warning',
          code: 'footer-missing',
          path: 'footer',
          message: 'The deck has no footer, so its slides have no page numbers.',
          hint: 'Add "footer": {} to deck.json. It also takes "text", "logo" and "section".',
        },
      ]

/** `header` tracks the part of the deck, so it has to repeat within a part. */
const checkKickers = (project: LoadedProject, manifest: Manifest): DeckIssue[] => {
  const kickers = [...new Set(slideIdsOf(manifest.slide_order))].flatMap((id) => {
    const slide = project.slides.get(id)
    // In a gallery, where slides are named after their layout, there are no parts.
    if (!slide || DIVIDER_LAYOUTS.has(slide.layout) || slide.id === slide.layout) return []
    return slide.header?.trim().toLowerCase() || []
  })
  const unique = new Set(kickers).size
  if (kickers.length < KICKER_MIN_SLIDES || unique / kickers.length <= KICKER_MAX_UNIQUE_SHARE) {
    return []
  }
  return [
    {
      severity: 'warning',
      code: 'kicker-inconsistent',
      path: 'slide_order',
      message: `${kickers.length} slides carry ${unique} different "header" texts, so the kicker does not show which part of the deck a slide belongs to.`,
      hint: 'Name three to five parts and repeat the same words on every slide of a part.',
    },
  ]
}

const NUMBER_WORDS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
/**
 * "Four questions", "3 open topics". Only nouns that name the entries of the list:
 * "three decisions" may well stand over five topics.
 */
const PROMISED_COUNT = new RegExp(
  `(?<!\\bof\\s)\\b(${NUMBER_WORDS.join('|')}|[2-9]|1\\d)\\s+(?:(?!${NUMBER_WORDS.join('|')}|of\\b|to\\b|or\\b|and\\b)[a-z]+\\s+)?(?:questions|topics|items|parts|points|sections|chapters)\\b`,
  'gi',
)

/** How many entries an agenda shows, or undefined when that depends on the audience. */
const agendaLength = (slide: Slide, manifest: Manifest): number | undefined => {
  const blocks = [...slide.content, ...Object.values(slide.slots ?? {}).flat()] as AnyBlock[]
  if (blocks.some((b) => b.path_include || b.path_exclude)) return undefined
  // The same order of preference as in the layout.
  const bullets = blocks.find((b) => b.type === 'bullets')
  if (bullets) return Array.isArray(bullets.items) ? bullets.items.length : undefined
  const headings = blocks.filter((b) => b.type === 'heading').length
  if (headings || Object.keys(manifest.paths).length > 1) return headings || undefined
  return manifest.slide_order.filter((e) => typeof e !== 'string').length || undefined
}

/** An agenda titled "Four questions" that lists three. */
const checkAgendaCount = (project: LoadedProject, manifest: Manifest): DeckIssue[] =>
  [...project.slides.values()].flatMap((slide): DeckIssue[] => {
    if (slide.layout !== 'agenda' || !slide.title) return []
    const promises = [...slide.title.matchAll(PROMISED_COUNT)]
    const shown = agendaLength(slide, manifest)
    // Two numbers in one title ("two questions and three topics") may add up.
    if (promises.length !== 1 || shown === undefined) return []
    const [text, number = ''] = promises[0] as RegExpMatchArray
    const word = NUMBER_WORDS.indexOf(number.toLowerCase())
    const promised = word < 0 ? Number(number) : word + 2
    if (promised === shown) return []
    return [
      {
        severity: 'warning',
        code: 'agenda-count-mismatch',
        slideId: slide.id,
        path: 'title',
        message: `The title promises "${text}", but the agenda lists ${shown}.`,
        hint: 'Correct the number, or add or merge items.',
      },
    ]
  })

const checkLayoutVariety = (project: LoadedProject, manifest: Manifest): DeckIssue[] => {
  const issues: DeckIssue[] = []
  const deck = [...new Set(slideIdsOf(manifest.slide_order))].flatMap(
    (id) => project.slides.get(id) ?? [],
  )

  if (deck.length >= LAYOUT_SHARE_MIN_SLIDES) {
    const counts = new Map<string, number>()
    for (const s of deck) counts.set(s.layout, (counts.get(s.layout) ?? 0) + 1)
    for (const [layout, count] of counts) {
      if (count / deck.length <= 0.5) continue
      issues.push({
        severity: 'warning',
        code: 'layout-overused',
        path: 'slide_order',
        message: `Layout "${layout}" is used for ${count} of ${deck.length} slides.`,
        hint: 'Vary the layouts so each one fits what its slide has to say.',
      })
    }
  }

  // Runs are judged per path, because that is the sequence an audience sees.
  const pathIds = Object.keys(manifest.paths)
  const reported = new Set<string>()
  for (const pathId of pathIds.length ? pathIds : ['full']) {
    const sequence = deck.filter(
      (s) =>
        !s.path_exclude?.includes(pathId) &&
        (!s.path_include?.length || s.path_include.includes(pathId)),
    )
    let start = 0
    for (let i = 1; i <= sequence.length; i++) {
      if (sequence[i]?.layout === sequence[start]!.layout) continue
      const run = sequence.slice(start, i)
      const first = run[0]!
      start = i
      if (run.length < LAYOUT_RUN_LENGTH || reported.has(first.id)) continue
      reported.add(first.id)
      issues.push({
        severity: 'warning',
        code: 'layout-repeated',
        slideId: first.id,
        path: 'layout',
        message: `${run.length} slides in a row use layout "${first.layout}": ${run.map((s) => s.id).join(', ')}.`,
        hint: 'Break up the run with a different layout.',
      })
    }
  }
  return issues
}

/** Runtime checks that hold even when the project's own layouts are unknown. */
const REGISTRY_FREE_CODES = new Set(['missing-slide', 'orphan-slide', 'unknown-path'])

const BLOCK_ADDRESS = /^(?:.+:)?\d+(?:\.\d+)*$/

/** Runtime block addresses (`left:0.1`) as the JSON paths this CLI reports. */
const toJsonPath = (path: string): string => {
  if (!BLOCK_ADDRESS.test(path)) return path
  const { slot, indices } = splitBlockPath(parseBlockPath(path))
  const root = slot === undefined ? 'content' : `slots.${slot}`
  return `${root}${indices.map((n) => `[${n}]`).join('.content')}`
}

/** The runtime's checks: layouts, slots, block types, slide_order and path ids. */
const checkWithRuntime = (project: LoadedProject, manifest: Manifest): DeckIssue[] =>
  validateDeck({ manifest, slides: project.slides, registry: project.registry })
    .filter(
      (i) =>
        // The file exists but did not load, which is already reported.
        !(i.code === 'missing-slide' && i.slideId && project.knownIds.has(i.slideId)) &&
        (project.configLoaded || REGISTRY_FREE_CODES.has(i.code)),
    )
    .map((i) => (i.path ? { ...i, path: toJsonPath(i.path) } : i))

/** Every issue in an already loaded project. */
export const validateProject = (project: LoadedProject): DeckIssue[] => {
  const { manifest, registry } = project
  const fromRuntime = manifest ? checkWithRuntime(project, manifest) : []
  // "Needs at least 2 blocks" already says that an empty slide is empty.
  const tooFew = new Set(
    fromRuntime.filter((i) => i.code.endsWith('-too-few-blocks')).map((i) => i.slideId),
  )
  return [
    ...project.issues,
    ...checkBlockSchemas(project),
    ...checkAssets(project),
    ...checkSampleContent(project),
    ...checkIcons(project),
    ...checkSources(project),
    ...checkSums(project),
    ...checkText(project).filter((i) => i.code !== 'slide-empty' || !tooFew.has(i.slideId)),
    ...(manifest
      ? [
          ...checkOrderDuplicates(manifest),
          // A config that failed to load may have been the one defining the theme.
          ...(project.configLoaded ? checkTheme(manifest, registry) : []),
          ...checkFooter(manifest),
          ...checkKickers(project, manifest),
          ...checkAgendaCount(project, manifest),
          ...checkLayoutVariety(project, manifest),
        ]
      : []),
    ...fromRuntime,
  ]
}

export const validateRoot = async (root: string): Promise<DeckIssue[]> =>
  validateProject(await loadProject(root))
