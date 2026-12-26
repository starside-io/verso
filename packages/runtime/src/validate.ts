import { type BlockPath, formatBlockPath } from '@starside-io/verso-core'
import { type ContentBlock, type Manifest, type Slide, slideIdsOf } from '@starside-io/verso-schema'
import { mapContentToSlots } from './slots.js'
import type { LayoutDef, LayoutSlotDef, ResolvedRegistry } from './types.js'

export interface DeckIssue {
  severity: 'error' | 'warning'
  /** Stable machine-readable id, e.g. `unknown-slot`. */
  code: string
  slideId?: string
  /**
   * Where in the slide: a block address (`2.0`, `left:0.1`) for block issues,
   * otherwise a field (`layout`, `content`, `slots.left`).
   */
  path?: string
  message: string
  hint?: string
}

// The renderer degrades gracefully for these (fallback layout, placeholder
// block) and some hosts cannot see user-registered layouts, so they are
// reported as errors but must not stop a deck from loading or saving.
const RENDERABLE_CODES = new Set(['unknown-layout', 'unknown-block-type', 'missing-slide'])

/** True for issues that should stop a host from saving, serving or exporting a slide. */
export const isBlockingIssue = (issue: DeckIssue): boolean =>
  issue.severity === 'error' && !RENDERABLE_CODES.has(issue.code)

/** One line per issue: the message followed by its hint. */
export const formatIssues = (issues: readonly DeckIssue[]): string =>
  issues.map((i) => (i.hint ? `${i.message} ${i.hint}` : i.message)).join('\n')

const plural = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`
const quoteList = (names: readonly string[]): string => names.map((n) => `"${n}"`).join(', ')

const editDistance = (a: string, b: string): number => {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      const substitution = row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, substitution))
    }
    row = next
  }
  return row[b.length]!
}

// Names that contain the input (or the reverse) rank first, then edit distance.
const closest = (input: string, names: Iterable<string>, count = 3): string[] => {
  const score = (name: string): number =>
    editDistance(input, name) - (name.includes(input) || input.includes(name) ? 100 : 0)
  return [...names].sort((a, b) => score(a) - score(b)).slice(0, count)
}

const childrenOf = (block: ContentBlock): ContentBlock[] => {
  const content = (block as { content?: unknown }).content
  return Array.isArray(content) ? (content as ContentBlock[]) : []
}

const walkBlocks = (slide: Slide, visit: (block: ContentBlock, path: BlockPath) => void): void => {
  const walk = (blocks: readonly ContentBlock[], parent: BlockPath): void => {
    blocks.forEach((block, i) => {
      const path: BlockPath = [...parent, i]
      visit(block, path)
      walk(childrenOf(block), path)
    })
  }
  walk(slide.content, [])
  for (const [name, blocks] of Object.entries(slide.slots ?? {})) walk(blocks, [name])
}

const checkSlot = (slide: Slide, slot: LayoutSlotDef): DeckIssue[] => {
  const issues: DeckIssue[] = []
  const blocks = slide.slots?.[slot.name] ?? []
  const base = { severity: 'error' as const, slideId: slide.id, path: `slots.${slot.name}` }
  const where = `Slide "${slide.id}" (layout "${slide.layout}")`
  const accepts = slot.accepts ? ` Accepted block types: ${slot.accepts.join(', ')}.` : ''

  if (slot.min !== undefined && blocks.length < slot.min) {
    issues.push({
      ...base,
      code: 'slot-too-few-blocks',
      message: `${where} has ${plural(blocks.length, 'block')} in slot "${slot.name}" but needs at least ${slot.min}.`,
      hint: `Add to slots.${slot.name}: ${slot.description}${accepts}`,
    })
  }
  if (slot.max !== undefined && blocks.length > slot.max) {
    issues.push({
      ...base,
      code: 'slot-too-many-blocks',
      message: `${where} has ${plural(blocks.length, 'block')} in slot "${slot.name}" but fits at most ${slot.max}.`,
      hint: 'Remove or merge blocks, move some to another slot, or split the slide in two.',
    })
  }
  if (slot.accepts) {
    blocks.forEach((block, i) => {
      if (slot.accepts!.includes(block.type)) return
      issues.push({
        ...base,
        path: formatBlockPath([slot.name, i]),
        code: 'slot-wrong-block-type',
        message: `${where} has a "${block.type}" block in slot "${slot.name}", which does not accept it.`,
        hint: `Use one of: ${slot.accepts!.join(', ')}. Or move the block to another slot.`,
      })
    })
  }
  return issues
}

const checkSlots = (slide: Slide, layout: LayoutDef): DeckIssue[] => {
  // Without metadata there is nothing to check the names against.
  if (!layout.meta || !slide.slots) return []
  const declared = layout.meta.slots.map((s) => s.name)
  const unknown = Object.keys(slide.slots)
    .filter((name) => !declared.includes(name))
    .map((name): DeckIssue => {
      const [suggestion] = closest(name, declared, 1)
      return {
        severity: 'error',
        code: 'unknown-slot',
        slideId: slide.id,
        path: `slots.${name}`,
        message: `Slide "${slide.id}" fills slot "${name}", but layout "${slide.layout}" has no such slot.`,
        hint: suggestion
          ? `Did you mean "${suggestion}"? Slots of "${slide.layout}": ${quoteList(declared)}.`
          : `"${slide.layout}" takes no blocks. Remove the slot or pick a layout with a body.`,
      }
    })
  return [...unknown, ...layout.meta.slots.flatMap((slot) => checkSlot(slide, slot))]
}

// Rules for positional `content`, where a wrong count or a missing block lands
// blocks in the wrong place instead of failing visibly.
const checkLegacyContent = (slide: Slide, layout: LayoutDef): DeckIssue[] => {
  const rules = layout.legacyContent
  if (!rules) return []
  const count = slide.content.length
  const intro = `Slide "${slide.id}" uses layout "${slide.layout}"`
  const issue = (code: string, message: string): DeckIssue => ({
    severity: 'error',
    code,
    slideId: slide.id,
    path: 'content',
    message,
  })

  if (rules.minBlocks !== undefined && count < rules.minBlocks) {
    const hint = rules.minBlocksHint ? ` (${rules.minBlocksHint})` : ''
    // The checks below would only add noise on top of this one.
    return [
      issue(
        'content-too-few-blocks',
        `${intro} but has only ${plural(count, 'block')}. The ${slide.layout} layout needs at least ${plural(rules.minBlocks, 'block')}${hint}.`,
      ),
    ]
  }

  const issues: DeckIssue[] = []
  if (rules.multipleOf && count % rules.multipleOf !== 0) {
    issues.push(
      issue(
        'content-uneven-blocks',
        `${intro} but has ${count} blocks. The ${slide.layout} layout splits content evenly across ${rules.multipleOf} columns, so the block count must be a multiple of ${rules.multipleOf}. Add or remove a block, or switch to a different layout.`,
      ),
    )
  }
  if (rules.needsImage && !slide.content.some((b) => b.type === 'image')) {
    issues.push(
      issue(
        'content-missing-image',
        `${intro} but has no image block. Add a block with type "image" or switch to a different layout.`,
      ),
    )
  }
  if (rules.minHeadings) {
    const headings = slide.content.filter((b) => b.type === 'heading').length
    if (headings < rules.minHeadings) {
      issues.push(
        issue(
          'content-missing-headings',
          `${intro} but has only ${plural(headings, 'heading block')}. The ${slide.layout} layout uses headings to split content into sides; add at least ${rules.minHeadings} heading blocks (one per side).`,
        ),
      )
    }
  }
  return issues
}

// Blocks that are in the file but never reach the slide.
const checkHiddenContent = (slide: Slide, layout: LayoutDef): DeckIssue[] => {
  if (slide.content.length === 0) return []
  const base = {
    severity: 'warning' as const,
    code: 'content-not-rendered',
    slideId: slide.id,
    path: 'content',
  }
  if (slide.slots) {
    return [
      {
        ...base,
        message: `Slide "${slide.id}" has both "slots" and "content". Only the slots are shown.`,
        hint: 'Move the content blocks into a slot or delete them.',
      },
    ]
  }
  if (!layout.legacyContent && !layout.meta) return []
  const shown = Object.values(mapContentToSlots(layout, slide.content)).flat().length
  const hidden = slide.content.length - shown
  if (hidden <= 0) return []
  return [
    {
      ...base,
      message: `Slide "${slide.id}" has ${plural(hidden, 'block')} that layout "${slide.layout}" does not show.`,
      hint: 'Remove the extra blocks or switch to a layout with room for them.',
    },
  ]
}

/** Check one slide against the layouts and components in the registry. */
export const validateSlide = (slide: Slide, registry: ResolvedRegistry): DeckIssue[] => {
  const issues: DeckIssue[] = []

  const layout = registry.layouts.get(slide.layout)
  if (layout) {
    issues.push(
      ...(slide.slots ? checkSlots(slide, layout) : checkLegacyContent(slide, layout)),
      ...checkHiddenContent(slide, layout),
    )
  } else {
    issues.push({
      severity: 'error',
      code: 'unknown-layout',
      slideId: slide.id,
      path: 'layout',
      message: `Slide "${slide.id}" uses layout "${slide.layout}", which does not exist.`,
      hint: `Closest names: ${quoteList(closest(slide.layout, registry.layouts.keys()))}.`,
    })
  }

  walkBlocks(slide, (block, path) => {
    if (registry.components.has(block.type)) return
    issues.push({
      severity: 'error',
      code: 'unknown-block-type',
      slideId: slide.id,
      path: formatBlockPath(path),
      message: `Slide "${slide.id}" has a block of type "${block.type}", which does not exist.`,
      hint: `Closest types: ${quoteList(closest(block.type, registry.components.keys()))}.`,
    })
  })

  return issues
}

const checkPathIds = (slide: Slide, manifest: Manifest): DeckIssue[] => {
  const declared = Object.keys(manifest.paths)
  // A manifest without paths renders as the implicit "full" path.
  const known = declared.length > 0 ? declared : ['full']
  const issues: DeckIssue[] = []
  const check = (
    owner: Pick<Slide, 'path_include' | 'path_exclude'>,
    subject: string,
    prefix: string,
  ): void => {
    for (const field of ['path_include', 'path_exclude'] as const) {
      for (const id of owner[field] ?? []) {
        if (known.includes(id)) continue
        issues.push({
          severity: 'warning',
          code: 'unknown-path',
          slideId: slide.id,
          path: prefix || field,
          message: `${subject} lists path "${id}" in ${field}, but deck.json does not define it.`,
          hint: `Defined paths: ${quoteList(known)}. Fix the id or add it to "paths".`,
        })
      }
    }
  }
  check(slide, `Slide "${slide.id}"`, '')
  walkBlocks(slide, (block, path) => {
    const address = formatBlockPath(path)
    check(block, `Block ${address} of slide "${slide.id}"`, address)
  })
  return issues
}

export interface ValidateDeckInput {
  manifest: Manifest
  slides: Map<string, Slide>
  registry: ResolvedRegistry
}

/** Check a whole deck: every slide, plus slide_order and path references. */
export const validateDeck = ({ manifest, slides, registry }: ValidateDeckInput): DeckIssue[] => {
  const issues: DeckIssue[] = []
  const ordered = new Set(slideIdsOf(manifest.slide_order))

  for (const id of ordered) {
    if (slides.has(id)) continue
    const names = closest(id, slides.keys(), 1)
    issues.push({
      severity: 'error',
      code: 'missing-slide',
      slideId: id,
      path: 'slide_order',
      message: `slide_order lists "${id}", but there is no slide with that id.`,
      hint: `Create slides/${id}.json or remove the entry from deck.json.${names[0] ? ` Closest existing id: "${names[0]}".` : ''}`,
    })
  }

  for (const [id, slide] of slides) {
    if (!ordered.has(id)) {
      issues.push({
        severity: 'warning',
        code: 'orphan-slide',
        slideId: id,
        message: `Slide "${id}" is not in slide_order, so it is never shown.`,
        hint: 'Add its id to slide_order in deck.json or delete the file.',
      })
    }
    issues.push(...validateSlide(slide, registry), ...checkPathIds(slide, manifest))
  }

  return issues
}
