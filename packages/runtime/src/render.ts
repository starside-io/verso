import {
  type BlockPath,
  colorsToCssVars,
  fontFaceCss,
  formatBlockPath,
  resolveBlockColors,
  resolvePath,
  resolveSlideColors,
  resolveThemeRef,
} from '@starside-io/verso-core'
import type { ContentBlock, Manifest, Slide, Theme } from '@starside-io/verso-schema'
import { isSectionMarker } from '@starside-io/verso-schema'
import { bottomRow, hasFooter, sourceLine } from './chrome.js'
import { slideDensity } from './density.js'
import { html, raw, renderToString } from './html.js'
import { inlineToPlainText } from './inline.js'
import { resolveSlideBlocks } from './slots.js'
import { cssVarString, themeVarString } from './style-attr.js'
import type {
  ComponentDef,
  DeckOutlineEntry,
  LayoutContext,
  MountOptions,
  RenderContext,
  RenderResult,
  ResolvedRegistry,
} from './types.js'
import { typographicChart } from './typography.js'
import { buildVariableMap, interpolate } from './variables.js'

const slidesAsMap = (slides: MountOptions['slides']): Map<string, Slide> =>
  slides instanceof Map ? slides : new Map(Object.entries(slides))

/** A slide's name for places that list slides, without inline markers. */
export const plainTitle = (slide: Slide): string =>
  inlineToPlainText(slide.title ?? slide.header) || slide.id

export interface RenderDeckOptions {
  manifest: Manifest
  slides: Map<string, Slide> | Record<string, Slide>
  registry: ResolvedRegistry
  pathId: string
}

export interface RenderedDeck {
  pathId: string
  theme: Theme
  /** `@font-face` rules for fonts the theme ships. Empty when it ships none. */
  fontCss: string
  slides: Array<{ slide: Slide; html: string }>
}

const resolveTheme = (manifest: Manifest, registry: ResolvedRegistry): Theme =>
  resolveThemeRef({ manifest, registry: registry.themes })

const rowCount = (block: ContentBlock): Record<string, string> => {
  const { items, rows, workstreams } = block as {
    items?: unknown
    rows?: unknown
    workstreams?: unknown
  }
  if (block.type === 'bullets' && Array.isArray(items)) return { '--items': String(items.length) }
  if (block.type === 'table' && Array.isArray(rows)) return { '--items': String(rows.length + 1) }
  if (block.type === 'gantt' && Array.isArray(workstreams)) {
    const count = workstreams.reduce((sum, w) => sum + (w?.rows?.length ?? 0), 1)
    return { '--items': String(count) }
  }
  return {}
}

interface SourcedChart {
  type: 'chart'
  source: string
}

const chartsIn = (blocks: readonly unknown[]): ContentBlock[] =>
  blocks.flatMap((b) => {
    if (typeof b !== 'object' || b === null) return []
    const block = b as ContentBlock & { content?: unknown }
    if (block.type === 'chart') return [block]
    return Array.isArray(block.content) ? chartsIn(block.content) : []
  })

/**
 * Charts with a `label_width` whose next block is a table with their categories
 * as column labels. The names would stand there twice, one line apart.
 */
const chartsNamedBelow = (blocks: readonly unknown[]): Set<unknown> => {
  const found = new Set<unknown>()
  const visit = (list: readonly unknown[]): void => {
    list.forEach((entry, i) => {
      if (typeof entry !== 'object' || entry === null) return
      const block = entry as Record<string, unknown>
      if (Array.isArray(block.content)) visit(block.content)
      const next = list[i + 1] as Record<string, unknown> | undefined
      if (block.type !== 'chart' || !block.label_width || next?.type !== 'table') return
      if (!Array.isArray(block.categories) || !Array.isArray(next.columns)) return
      const labels = next.columns.map((c) =>
        inlineToPlainText(String(typeof c === 'object' ? (c?.label ?? '') : c)).trim(),
      )
      const categories = block.categories.map((c) => String(c).trim())
      if (JSON.stringify(labels.slice(1)) === JSON.stringify(categories)) found.add(entry)
    })
  }
  visit(blocks)
  return found
}

/**
 * The one chart whose source can stand for the slide. Its line then moves to
 * where the `source` of a slide goes, so sources do not change place from slide
 * to slide. Several sourced charts keep theirs, each under its own drawing.
 */
const chartWithSlideSource = (slide: Slide, shown: readonly ContentBlock[]) => {
  if (slide.source?.trim()) return undefined
  const sourced = chartsIn(shown).filter((c) => {
    const { source } = c as Partial<SourcedChart>
    return typeof source === 'string' && source.trim() !== ''
  })
  return sourced.length === 1 ? (sourced[0] as ContentBlock & SourcedChart) : undefined
}

const renderBlockWithColors = (
  block: ContentBlock,
  registry: ResolvedRegistry,
  baseCtx: Omit<RenderContext, 'colors' | 'currentPath'>,
  blockColors: ReturnType<typeof resolveBlockColors>,
  path: BlockPath = [],
  chart?: RenderContext['chart'],
): RenderResult => {
  const component = registry.components.get(block.type) as ComponentDef<unknown> | undefined
  if (!component) {
    return html`<div class="verso-unknown-block" data-type="${block.type}"></div>`
  }
  const ctx: RenderContext = { ...baseCtx, colors: blockColors, currentPath: path, chart }
  const inner = component.render(block.type === 'chart' ? typographicChart(block) : block, ctx)
  // Colors inherit from the slide, so only a block with its own overrides
  // restates them. That also lets a layout recolor a region in plain CSS.
  // `--items` is the number of rows a list or table needs, which lets it claim
  // height in proportion to its length.
  const vars = {
    ...(block.style_overrides ? colorsToCssVars(blockColors) : {}),
    ...rowCount(block),
  }
  const style = Object.keys(vars).length > 0 ? html` style="${cssVarString(vars)}"` : ''
  return html`<div class="verso-block" data-block="${block.type}" data-block-path="${formatBlockPath(path)}"${style}>${inner}</div>`
}

export const renderDeck = ({
  manifest,
  slides,
  registry,
  pathId,
}: RenderDeckOptions): RenderedDeck => {
  const theme = resolveTheme(manifest, registry)
  const slideMap = slidesAsMap(slides)
  const ordered = resolvePath({ manifest, slides: slideMap, pathId })
  const variables = buildVariableMap(manifest, pathId)

  // Path-filtered outline. Walks the manifest's slide_order so section markers
  // keep their position relative to the slides around them. Slides are only
  // included if they survived the path filter AND don't opt out via
  // `omit_from_agenda`. Layouts read this through `LayoutContext.deckOutline`.
  const orderedIds = new Set(ordered.map((s) => s.id))
  const deckOutline: DeckOutlineEntry[] = []
  const sectionOf = new Map<string, string>()
  let section: string | undefined
  for (const entry of manifest.slide_order) {
    if (isSectionMarker(entry)) {
      section = inlineToPlainText(entry.title)
      deckOutline.push({ kind: 'section', id: entry.id, title: section })
      continue
    }
    if (!orderedIds.has(entry)) continue
    if (section) sectionOf.set(entry, section)
    const s = slideMap.get(entry)
    if (!s || s.omit_from_agenda) continue
    deckOutline.push({
      kind: 'slide',
      id: s.id,
      title: plainTitle(s),
    })
  }

  const rendered = ordered.map((slide, i) => {
    const layout = registry.layouts.get(slide.layout) ?? registry.layouts.get('title-only')
    if (!layout) {
      throw new Error(`Layout "${slide.layout}" not found and no fallback "title-only" registered.`)
    }

    const slideColors = resolveSlideColors(theme, manifest, slide)
    const { blocks, slots } = resolveSlideBlocks(slide, layout, pathId)

    // Only what the layout draws counts towards density. Layouts without slots
    // are taken to draw every block.
    const shown = layout.meta?.slots.length
      ? Object.values(slots).flatMap((entries) => entries.map((e) => e.block))
      : blocks
    const sourced = chartWithSlideSource(slide, shown)
    const charts = chartsIn(shown)
    const named = chartsNamedBelow(
      Object.values(slots).map((s) => ({ content: s.map((e) => e.block) })),
    )
    const chartSetting = (b: ContentBlock): RenderContext['chart'] =>
      b.type === 'chart'
        ? {
            peers: charts.filter((c) => c !== b).map((c) => typographicChart(c)),
            namedBelow: named.has(b),
          }
        : undefined

    const baseRenderCtx: Omit<RenderContext, 'colors' | 'currentPath'> = {
      pathId,
      bodyFont: theme.typography?.body,
      block: (b: ContentBlock, path?: BlockPath) =>
        renderBlockWithColors(
          b === sourced ? ({ ...b, source: undefined } as ContentBlock) : b,
          registry,
          baseRenderCtx,
          resolveBlockColors(theme, manifest, slide, b),
          path,
          chartSetting(b),
        ),
      component: <P>(c: ComponentDef<P>, props: P) =>
        c.render(props, { ...baseRenderCtx, colors: slideColors } as RenderContext),
    }

    const layoutCtx: LayoutContext = {
      ...baseRenderCtx,
      colors: slideColors,
      blocks,
      slots,
      deckOutline,
    }

    const inner = layout.render(slide, layoutCtx)
    const footer = hasFooter(manifest, slide, layout)
    const position = { page: i + 1, total: ordered.length, section: sectionOf.get(slide.id) }
    // An explicit slide background is a decision; do not flood over it.
    const surface = slide.style_overrides?.background ? undefined : layout.frame?.surface
    const attrs = [
      `data-density="${slideDensity(shown)}"`,
      surface ? `data-surface="${surface}"` : '',
      layout.frame?.bleed ? 'data-bleed' : '',
      footer ? 'data-footer' : '',
    ]
    const sectionHtml = html`<section
      class="verso-slide"
      data-slide-id="${slide.id}"
      data-layout="${slide.layout}"
      ${raw(attrs.filter(Boolean).join(' '))}
      style="${themeVarString(theme, slideColors)}"
    >${inner}${sourceLine(slide.source?.trim() || sourced?.source)}${bottomRow(manifest, footer, position)}</section>`

    return { slide, html: interpolate(renderToString(sectionHtml), variables) }
  })

  return { pathId, theme, fontCss: fontFaceCss(theme.fonts), slides: rendered }
}
