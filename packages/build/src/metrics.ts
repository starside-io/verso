import type { Page } from 'puppeteer'

/** A block by its address on the slide, such as `left:1` or `2.0`. */
export interface BlockRef {
  type: string
  path: string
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
  /** Share (0 to 1) of the content area's height that content occupies. */
  fillRatio: number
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
 * `fillRatio` is the union of the vertical spans covered by text lines, media
 * and painted boxes (cards, bars, ruled rows), clipped to the slide's padding box. Spans
 * closer than `gap` px are merged, so ordinary spacing between blocks counts as
 * occupied and only real voids lower the ratio.
 */
export const measureSlides = (page: Page): Promise<SlideMetrics[]> =>
  page.evaluate((gap: number) => {
    const MEDIA = new Set(['IMG', 'VIDEO', 'CANVAS', 'IFRAME'])
    const isPainted = (cs: CSSStyleDeclaration): boolean => {
      const transparent = /^(transparent|rgba\(.*, 0\))$/
      if (!transparent.test(cs.backgroundColor) || cs.backgroundImage !== 'none') return true
      // A lone rule on one side doesn't make the space next to it look occupied.
      return (['Top', 'Right', 'Bottom', 'Left'] as const).every(
        (side) =>
          Number.parseFloat(cs[`border${side}Width`]) > 0 &&
          !transparent.test(cs[`border${side}Color`]),
      )
    }

    // Rows of a ruled list or table read as one filled block, however airy.
    const isRuledRow = (el: Element, cs: CSSStyleDeclaration): boolean => {
      if (!/^(LI|TH|TD)$/.test(el.tagName)) return false
      const next = el.nextElementSibling
      return [cs.borderTopWidth, cs.borderBottomWidth, next && getComputedStyle(next).borderTopWidth].some(
        (w) => Number.parseFloat(w || '0') > 0,
      )
    }

    return Array.from(document.querySelectorAll<HTMLElement>('.verso-slide')).map((slide) => {
      const box = slide.getBoundingClientRect()
      const style = getComputedStyle(slide)
      const areaTop = box.top + Number.parseFloat(style.paddingTop)
      const areaBottom = box.bottom - Number.parseFloat(style.paddingBottom)

      const spans: Array<[number, number]> = []
      const addSpan = (r: DOMRect) => {
        const top = Math.max(r.top, areaTop)
        const bottom = Math.min(r.bottom, areaBottom)
        if (bottom > top) spans.push([top, bottom])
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
          addSpan(r)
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
          const isSvgRoot = el.tagName.toLowerCase() === 'svg'
          if (r.width > 1 && r.height > 1) {
            if (MEDIA.has(el.tagName) || isSvgRoot) addSpan(r)
            else if (el instanceof HTMLElement && !isBackdrop && isPainted(cs)) addSpan(r)
            else if (isRuledRow(el, cs)) addSpan(r)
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

      spans.sort((a, b) => a[0] - b[0])
      let filled = 0
      let current: [number, number] | undefined
      for (const span of spans) {
        if (current && span[0] - current[1] <= gap) {
          current[1] = Math.max(current[1], span[1])
        } else {
          if (current) filled += current[1] - current[0]
          current = [span[0], span[1]]
        }
      }
      if (current) filled += current[1] - current[0]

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

      const round = (n: number, digits: number) => Number(n.toFixed(digits))
      return {
        // Glyph boxes may poke a pixel past the edge without anything being cut.
        overflowPx: overflowY > 1 ? Math.ceil(overflowY) : 0,
        overflowBlock: refOf(at ? blocks.find((el) => el.dataset.blockPath === at) : null),
        invisibleBlocks: blocks.filter(isInvisible).map((el) => refOf(el)!),
        overflowXPx: overflowX > 1 ? Math.ceil(overflowX) : 0,
        fillRatio: round(filled / Math.max(1, areaBottom - areaTop), 2),
        minFontPx: Number.isFinite(minFont) ? round(minFont, 1) : null,
        wordCount: words,
        fitScale: Number(slide.dataset.fit ?? 1),
      }
    })
  }, 48)
