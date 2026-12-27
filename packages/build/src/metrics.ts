import type { Page } from 'puppeteer'

/** A block by its address on the slide, such as `left:1` or `2.0`. */
export interface BlockRef {
  type: string
  path: string
}

/** Below this height a wide chart is a strip: its marks hardly differ. */
export const MIN_CHART_HEIGHT = 240
/** Width to height from which on a low chart counts as flat and not as small. */
const FLAT_RATIO = 4

export interface FlatChart extends BlockRef {
  heightPx: number
}

export interface SlideMetrics {
  /** Pixels of content past the slide's top or bottom edge. 0 when it fits. */
  overflowPx: number
  /** The block that sticks out furthest, or null when nothing does (or it is the title). */
  overflowBlock: BlockRef | null
  /** Blocks that take up no visible space. */
  invisibleBlocks: BlockRef[]
  /** Pixels of text past the slide's left or right edge. 0 when it fits. */
  overflowXPx: number
  /** Share (0 to 1) of the content area covered by ink: text, pictures and marks. */
  fillRatio: number
  /** Lists whose one-line items stand further apart than twice their height. */
  stretchedLists: BlockRef[]
  /** Wide charts whose drawing got too little height to show a difference. */
  flatCharts: FlatChart[]
  /** Smallest rendered font size of visible text, or null without any text. */
  minFontPx: number | null
  /** Words in the title and the blocks. Kicker, source line and footer are left out. */
  wordCount: number
  /** `--fit-scale` the slide was shrunk to so its content fits. 1 when untouched. */
  fitScale: number
}

/**
 * Measure every slide on the page, in document order.
 *
 * `fillRatio` counts ink: the union of text line boxes, pictures, table cells
 * with content and the marks of drawings, as a share of the area inside the
 * slide's margins. Boxes are widened by `halo` px, so the space between the lines
 * of a paragraph counts and a void does not. The empty part of a card, a tile or
 * a stretched list row is not ink.
 */
export const measureSlides = (page: Page): Promise<SlideMetrics[]> =>
  page.evaluate(({ cell, halo, minHeight, flatRatio }) => {
    const MEDIA = new Set(['IMG', 'VIDEO', 'CANVAS', 'IFRAME'])
    // Drawings made of boxes. Their white space is part of the picture.
    const DRAWN = '.verso-matrix-plot, .verso-gantt-track, .verso-tree-node'
    return Array.from(document.querySelectorAll<HTMLElement>('.verso-slide')).map((slide) => {
      const box = slide.getBoundingClientRect()
      const style = getComputedStyle(slide)
      const areaTop = box.top + Number.parseFloat(style.paddingTop)
      const areaBottom = box.bottom - Number.parseFloat(style.paddingBottom)
      const areaLeft = box.left + Number.parseFloat(style.paddingLeft)
      const areaRight = box.right - Number.parseFloat(style.paddingRight)

      const cols = Math.max(1, Math.floor((areaRight - areaLeft) / cell))
      const rows = Math.max(1, Math.floor((areaBottom - areaTop) / cell))
      const grid = new Uint8Array(cols * rows)
      const addInk = (r: { left: number; right: number; top: number; bottom: number }) => {
        const c0 = Math.max(0, Math.round((r.left - halo - areaLeft) / cell))
        const c1 = Math.min(cols, Math.round((r.right + halo - areaLeft) / cell))
        const r0 = Math.max(0, Math.round((r.top - halo - areaTop) / cell))
        const r1 = Math.min(rows, Math.round((r.bottom + halo - areaTop) / cell))
        for (let y = r0; y < r1; y++) if (c1 > c0) grid.fill(1, y * cols + c0, y * cols + c1)
      }

      // The fit step measures against the content area, inside the margins.
      let overflowY = Number(slide.dataset.overflow ?? 0)
      let overflowX = 0
      let minFont = Number.POSITIVE_INFINITY
      let words = 0

      const visitText = (node: Node, parent: Element, cs: CSSStyleDeclaration) => {
        const text = (node.textContent ?? '').trim()
        if (!text) return
        const range = document.createRange()
        range.selectNodeContents(node)
        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1)
        if (rects.length === 0) return
        for (const r of rects) {
          addInk(r)
          // Centered content also spills past the top, which scrollHeight misses.
          overflowY = Math.max(overflowY, r.bottom - box.bottom, box.top - r.top)
          overflowX = Math.max(overflowX, r.right - box.right, box.left - r.left)
        }
        // SVG text scales with its viewBox, so the computed size alone is wrong.
        const scale = parent instanceof SVGGraphicsElement ? (parent.getScreenCTM()?.d ?? 1) : 1
        minFont = Math.min(minFont, Number.parseFloat(cs.fontSize) * Math.abs(scale))
        if (!parent.closest('.verso-kicker, .verso-source')) words += text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
      }

      const visit = (el: Element) => {
        if (el.classList.contains('verso-footer')) return
        const cs = getComputedStyle(el)
        if (cs.display === 'none' || cs.opacity === '0') return
        if (cs.visibility === 'visible') {
          const r = el.getBoundingClientRect()
          const isBackdrop = r.width >= box.width * 0.95 && r.height >= box.height * 0.95
          if (MEDIA.has(el.tagName) || el.matches(DRAWN) || cs.backgroundImage.includes('url(')) addInk(r)
          else if (r.width > 1 && r.height > 1 && !isBackdrop) {
            // Marks of a drawing. Rules and gridlines are thinner than this.
            if (el instanceof SVGGeometryElement && r.width > 4 && r.height > 4) addInk(r)
            else if (/^(TD|TH)$/.test(el.tagName)) {
              const range = document.createRange()
              range.selectNodeContents(el)
              const t = range.getBoundingClientRect()
              if (t.height > 1) addInk({ left: r.left, right: r.right, top: t.top, bottom: t.bottom })
            }
          }
          for (const child of Array.from(el.childNodes)) {
            if (child.nodeType === Node.TEXT_NODE) visitText(child, el, cs)
          }
        }
        for (const child of Array.from(el.children)) {
          if (!/^(style|script|title|desc|defs)$/i.test(child.tagName)) visit(child)
        }
      }
      for (const child of Array.from(slide.children)) visit(child)

      const filled = grid.reduce((sum, on) => sum + on, 0) / grid.length

      const refOf = (el: Element | null | undefined) =>
        el instanceof HTMLElement
          ? { type: el.dataset.block ?? '', path: el.dataset.blockPath ?? '' }
          : null
      const at = slide.dataset.overflowBlock
      const blocks = Array.from(slide.querySelectorAll<HTMLElement>('[data-block-path]'))
      // The box a block is given may be fine while the drawing in it is not.
      const isInvisible = (el: HTMLElement): boolean => {
        const drawing = el.querySelector(':scope > .verso-svg > svg, :scope img')
        const r = (drawing ?? el).getBoundingClientRect()
        return r.width < 1 || r.height < 1
      }

      const isStretched = (el: HTMLElement): boolean => {
        const lines = Array.from(el.querySelectorAll('ul, ol')).flatMap((list) => {
          const items = Array.from(list.children).map((li) => {
            const range = document.createRange()
            range.selectNodeContents(li)
            const texts = Array.from(range.getClientRects()).filter((r) => r.width > 1)
            const top = Math.min(...texts.map((r) => r.top))
            const bottom = Math.max(...texts.map((r) => r.bottom))
            const lh = Number.parseFloat(getComputedStyle(li).fontSize) * 1.5
            // Room that lines a point up with the column next to it is there on purpose.
            const levelled = li.hasAttribute('data-row-fill')
            return { top, bottom, height: bottom - top, single: bottom - top <= lh, levelled }
          })
          return items.slice(1).map((item, i) => {
            const prev = items[i]!
            return !prev.levelled && prev.single && item.single && item.top - prev.bottom > 2 * prev.height
          })
        })
        return lines.length > 0 && lines.filter(Boolean).length * 2 > lines.length
      }

      const flatCharts = blocks.flatMap((el) => {
        const plot = el.querySelector(':scope > .verso-chart > .verso-chart-plot')
        if (!plot) return []
        const r = plot.getBoundingClientRect()
        const isFlat = r.height > 0 && r.height < minHeight && r.width > r.height * flatRatio
        return isFlat ? [{ ...refOf(el)!, heightPx: Math.round(r.height) }] : []
      })

      const round = (n: number, digits: number) => Number(n.toFixed(digits))
      return {
        // Glyph boxes may poke a pixel past the edge without anything being cut.
        overflowPx: overflowY > 1 ? Math.ceil(overflowY) : 0,
        overflowBlock: refOf(at ? blocks.find((el) => el.dataset.blockPath === at) : null),
        invisibleBlocks: blocks.filter(isInvisible).map((el) => refOf(el)!),
        overflowXPx: overflowX > 1 ? Math.ceil(overflowX) : 0,
        fillRatio: round(filled, 2),
        stretchedLists: blocks
          .filter((el) => el.dataset.block === 'bullets' && isStretched(el))
          .map((el) => refOf(el)!),
        flatCharts,
        minFontPx: Number.isFinite(minFont) ? round(minFont, 1) : null,
        wordCount: words,
        fitScale: Number(slide.dataset.fit ?? 1),
      }
    })
  }, { cell: 8, halo: 12, minHeight: MIN_CHART_HEIGHT, flatRatio: FLAT_RATIO })
