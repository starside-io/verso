// Fits a slide to its fixed height, in both directions.
//
// 1. Fit. Content that does not fit first loses what was added to its size: the
//    larger setting of a sparse slide, then the larger type of the theme (all but
//    the title, which matches its neighbours). Then the whole slide is stepped
//    down through `--fit-scale`.
// 2. Grow. A slide that fits with room to spare is set in the largest type grade
//    that still leaves some air.
// 3. Open. The rows of tables, lists and trees and the blocks of the body move
//    apart until little of the height is left. The first line stays in place.
// 4. Align. Rows of columns that are built alike are set on shared lines.
// 5. Place. A body that is very short even then moves down.
//
// Growing starts only at `--fit-scale: 1` and accepts only grades that fit, so
// the steps cannot undo each other and the result depends on the slide alone.
import type { Density } from './density.js'
import { alignRows, releaseRows } from './rows.js'

export const FIT_STEPS = [1, 0.94, 0.88, 0.82, 0.76] as const

/** Type and spacing sizes, small to large. The values are in tokens.css. */
export const GRADES = ['small', 'normal', 'large', 'larger'] as const
export type Grade = (typeof GRADES)[number]

const GRADE_OF: Record<Density, Grade> = { dense: 'small', normal: 'normal', sparse: 'large' }

/** What `typography.scale` of the theme multiplies. */
const THEME_SCALES = ['--title-type', '--body-type', '--figure-type'] as const

/** Share of the body height that may stay empty before the type grows. */
const MAX_SLACK = 0.18
/** Share of the body height that opening the rows leaves free. */
const OPEN_AIR = 0.08
/** Furthest the gaps between rows and blocks open. More pulls a list apart. */
const MAX_AIR = 1.8
/**
 * Free share up to which the body stays under the title, once type and rows have
 * taken what they can. Bodies start on one line across a deck, whatever the
 * layout, and only what fills little more than half of its space is worth moving.
 */
export const SHIFT_SLACK = 0.4
/** A body that holds the title itself has no line to keep and sits near the middle. */
const STATEMENT_SLACK = 0.06
/** Share of the body height that growing leaves free. */
const MIN_AIR = 0.14
/** Share of the free height that goes above the body: a little above the middle. */
const ABOVE = 0.45
/** Pixels the body moves for each pixel of free height beyond the slack. */
const RAMP = 0.9

export interface FitResult {
  slideId: string
  /** The `--fit-scale` that was applied. 1 means the slide fits as authored. */
  scale: number
  /** Pixels still sticking out at the smallest scale. 0 when it fits. */
  overflow: number
}

// Glyph boxes and rounding poke out a little without anything being cut.
const TOLERANCE = 4
const MEDIA = 'img, svg, video, iframe, table, pre'
// Boxes whose text may fit while their padding runs into the source line.
const BOXES =
  '.verso-card, .verso-panel:not([data-bleed]), .verso-callout, .verso-tile, .verso-level > *, .verso-process-step, .verso-roadmap-body, .verso-compare-side, .verso-tree-node, .verso-matrix-plot'

const hasFill = (el: Element): boolean =>
  !/^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(el).backgroundColor)

const hasOwnText = (el: Element): boolean =>
  Array.from(el.childNodes).some((n) => n.nodeType === 3 && !!n.textContent?.trim())

interface Overflow {
  /** Pixels by which content leaves the content area, at canvas size. */
  px: number
  /** The element that sticks out furthest. */
  culprit?: Element
}

const contentOverflow = (slide: HTMLElement): Overflow => {
  const box = slide.getBoundingClientRect()
  if (box.width === 0) return { px: 0 }
  // Undo the stage scale so results are in canvas pixels.
  const unit = box.width / slide.offsetWidth
  const cs = getComputedStyle(slide)
  const pad = (side: string) => Number.parseFloat(cs.getPropertyValue(`padding-${side}`)) * unit
  const area = {
    top: box.top + pad('top'),
    right: box.right - pad('right'),
    bottom: box.bottom - pad('bottom'),
    left: box.left + pad('left'),
  }
  const source = slide.querySelector(':scope > .verso-source')
  if (source && !slide.hasAttribute('data-bleed')) {
    area.bottom = source.getBoundingClientRect().top
  }

  let worst = 0
  let culprit: Element | undefined
  for (const el of slide.querySelectorAll('*')) {
    if (el.closest('.verso-footer, .verso-source, [data-verso-decor]')) continue
    // Text inside a drawing scales with it; only the drawing itself counts.
    if (el.parentElement?.closest('svg')) continue
    if (!el.matches(MEDIA) && !hasOwnText(el) && !(el.matches(BOXES) && hasFill(el))) continue
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) continue
    // Pictures may bleed off the canvas on purpose; text and tables may not.
    if (el.matches('img') && getComputedStyle(el).position === 'absolute') continue
    // A box that clips its own content hides overflow from the page.
    const inner = el.matches('pre') ? (el.scrollHeight - el.clientHeight) * unit : 0
    const out = Math.max(
      r.bottom - area.bottom,
      area.top - r.top,
      r.right - area.right,
      area.left - r.left,
      inner,
    )
    if (out > worst) {
      worst = out
      culprit = el
    }
  }
  const px = worst / unit
  return px > TOLERANCE ? { px: Math.ceil(px), culprit } : { px: 0 }
}

// An entrance animation distorts every measurement, so jump to its end state.
// The returned function puts it back where it was.
const skipAnimations = (wrapper: HTMLElement | null): (() => void) => {
  const running = (wrapper?.getAnimations?.() ?? [])
    .filter((a) => a.playState === 'running')
    .map((animation) => ({ animation, at: animation.currentTime }))
  for (const { animation } of running) {
    animation.pause()
    animation.currentTime = animation.effect?.getComputedTiming().endTime ?? 0
  }
  return () => {
    for (const { animation, at } of running) {
      animation.currentTime = at
      animation.play()
    }
  }
}

/**
 * The space under the title, unless the author placed the content in it. A
 * statement layout whose body holds the title opts in with `data-balance`.
 */
const balanceZone = (slide: HTMLElement): HTMLElement | null =>
  slide.querySelector<HTMLElement>(
    ':scope > .verso-layout:not([data-group]) > .verso-content-zone[data-v-content="top"]:not([data-pinned]), :scope > .verso-layout[data-balance]:not([data-pinned])',
  )

const isPainted = (el: Element): boolean => {
  if (el.matches(MEDIA) || hasOwnText(el)) return true
  const cs = getComputedStyle(el)
  return (
    hasFill(el) ||
    [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].some(
      (w) => Number.parseFloat(w) > 0,
    )
  )
}

/** Free height in the zone, as a share of it, and in canvas pixels. */
const freeHeight = (zone: HTMLElement): { share: number; px: number } => {
  const box = zone.getBoundingClientRect()
  if (box.height === 0) return { share: 0, px: 0 }
  let top = Number.POSITIVE_INFINITY
  let bottom = Number.NEGATIVE_INFINITY
  for (const el of zone.querySelectorAll('*')) {
    if (el.parentElement?.closest('svg') || !isPainted(el)) continue
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) continue
    top = Math.min(top, r.top)
    bottom = Math.max(bottom, r.bottom)
  }
  const free = Math.max(0, box.height - (bottom - top))
  return bottom > top
    ? { share: free / box.height, px: (free / box.height) * zone.offsetHeight }
    : { share: 0, px: 0 }
}

/** A word wider than its box. `data-measure` keeps headings from breaking it. */
const hasBrokenWord = (zone: HTMLElement): boolean =>
  Array.from(zone.querySelectorAll<HTMLElement>('*')).some(
    (el) =>
      !el.closest('svg, pre, code') &&
      hasOwnText(el) &&
      el.clientWidth > 0 &&
      el.scrollWidth > el.clientWidth + 1,
  )

const stageScale = (slide: HTMLElement): number =>
  slide.offsetWidth > 0 ? slide.getBoundingClientRect().width / slide.offsetWidth : 0

/**
 * Rows as tall as their neighbour take more room. When that is too much, only
 * the headings of the columns share a line: a slide is not shrunk for its rows.
 */
const settleRows = (slide: HTMLElement): void => {
  const unit = stageScale(slide)
  if (unit === 0) return
  for (const depth of ['all', 'headings'] as const) {
    releaseRows(slide)
    alignRows(slide, unit, depth)
    if (contentOverflow(slide).px === 0) return
  }
  releaseRows(slide)
}

const grow = (slide: HTMLElement, zone: HTMLElement, base: Grade): void => {
  if (freeHeight(zone).share <= MAX_SLACK) return
  // While measuring, tables have the height of their text instead of a share
  // of the slide.
  slide.setAttribute('data-measure', '')
  const larger = GRADES.slice(GRADES.indexOf(base) + 1).reverse()
  const best = larger.find((grade) => {
    slide.setAttribute('data-grade', grade)
    releaseRows(slide)
    alignRows(slide, stageScale(slide))
    return (
      freeHeight(zone).share >= MIN_AIR && contentOverflow(slide).px === 0 && !hasBrokenWord(zone)
    )
  })
  slide.setAttribute('data-grade', best ?? base)
  slide.removeAttribute('data-measure')
}

/**
 * Open the rows as far as the free height asks, so that a body which is a little
 * short reaches down the slide from where it starts instead of floating in it.
 * The steps are fine enough that one line more or less changes little.
 */
const openRows = (slide: HTMLElement, zone: HTMLElement): void => {
  const unit = stageScale(slide)
  const fits = (air: number): boolean => {
    slide.style.setProperty('--air', air.toFixed(3))
    releaseRows(slide)
    alignRows(slide, unit)
    return freeHeight(zone).share >= OPEN_AIR && contentOverflow(slide).px === 0
  }
  if (unit === 0) return
  let [low, high] = [1, MAX_AIR]
  if (!fits(low)) return void slide.style.removeProperty('--air')
  if (!fits(high)) {
    for (let i = 0; i < 6; i++) {
      const mid = (low + high) / 2
      if (fits(mid)) low = mid
      else high = mid
    }
    fits(low)
  }
}

/** Shortest last line of a callout, and the width that gives it more words. */
const SHORT_LINE = 0.2
const TAMED = '88%'

/**
 * Lines fill the width of a callout. When that leaves a word or two on the last
 * line, the others give up a little of theirs.
 */
const settleLastLines = (slide: HTMLElement): void => {
  for (const p of slide.querySelectorAll<HTMLElement>('.verso-callout p')) {
    const lines = (): { count: number; last: number } => {
      const range = document.createRange()
      range.selectNodeContents(p)
      const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0)
      const bottom = Math.max(...rects.map((r) => r.bottom))
      const last = rects.filter((r) => r.bottom > bottom - r.height / 2)
      const left = Math.min(...last.map((r) => r.left))
      return {
        count: Math.round(p.offsetHeight / Number.parseFloat(getComputedStyle(p).lineHeight)),
        last: Math.max(...last.map((r) => r.right)) - left,
      }
    }
    const before = lines()
    if (before.count < 2 || before.last > p.getBoundingClientRect().width * SHORT_LINE) continue
    p.style.maxWidth = TAMED
    if (lines().count > before.count) p.style.removeProperty('max-width')
  }
}

/** Share of the height of the findings from which on the ask is as tall as they are. */
const FULL_ASK = 0.85

/**
 * The box beside the findings of an executive summary. Stretched to their height
 * a short ask looks unfinished, so it is set larger where that fits, and gets a
 * box of its own height when it still does not come close.
 */
const settleAsk = (slide: HTMLElement): void => {
  const body = slide.querySelector<HTMLElement>('.verso-exec-body[data-ask]')
  const findings = body?.querySelector<HTMLElement>('.verso-exec-findings')
  const ask = body?.querySelector<HTMLElement>(':scope > .verso-aside')
  if (!body || !findings || !ask) return
  const height = (state: string): number => {
    body.setAttribute('data-ask', state)
    return ask.offsetHeight
  }
  const isLarge = height('large snug') <= findings.offsetHeight
  const share = (isLarge ? ask.offsetHeight : height('snug')) / findings.offsetHeight
  const state = [isLarge ? 'large' : '', share < FULL_ASK ? 'snug' : '']
  body.setAttribute('data-ask', state.filter(Boolean).join(' '))
}

/**
 * How far down a body goes when `free` of the `height` it has is empty. Nothing
 * up to the slack, then a steady climb until the body has its place with 45% of
 * the free height above it. A line more or less moves the body by less than a
 * line, never by a step.
 */
export const bodyShift = (free: number, height: number, slack = SHIFT_SLACK): number =>
  Math.max(0, Math.min(ABOVE * free, RAMP * (free - slack * height)))

const balance = (slide: HTMLElement, zone: HTMLElement): void => {
  const { px } = freeHeight(zone)
  const slack = zone.matches('[data-balance]') ? STATEMENT_SLACK : SHIFT_SLACK
  const shift = Math.round(bodyShift(px, zone.offsetHeight, slack))
  if (shift === 0) return
  slide.style.setProperty('--body-shift', `${shift}px`)
  if (contentOverflow(slide).px > 0) slide.style.removeProperty('--body-shift')
}

/**
 * Fit one slide and stamp the outcome: `data-fit` holds the `--fit-scale`,
 * `data-grade` the type grade, `data-overflow` what still sticks out at the
 * smallest scale and `data-overflow-block` the address of the block it belongs
 * to. `--air` is how far the rows were opened, `--body-shift` the distance the
 * body was moved down.
 */
export const fitSlide = (slide: HTMLElement): FitResult => {
  const resume = skipAnimations(slide.closest<HTMLElement>('.verso-slide-wrapper'))
  slide.style.removeProperty('--body-shift')
  slide.style.removeProperty('--air')
  slide.querySelector('.verso-exec-body[data-ask]')?.setAttribute('data-ask', '')
  for (const p of slide.querySelectorAll<HTMLElement>('.verso-callout p')) {
    p.style.removeProperty('max-width')
  }
  releaseRows(slide)
  for (const name of THEME_SCALES) slide.style.removeProperty(name)
  let grade = GRADE_OF[slide.dataset.density as Density] ?? 'normal'
  let scale = 1
  let overflow: Overflow = { px: 0 }
  const fits = (): boolean => {
    slide.setAttribute('data-grade', grade)
    slide.style.setProperty('--fit-scale', String(scale))
    overflow = contentOverflow(slide)
    return overflow.px === 0
  }

  let done = fits()
  const asPlanned = done
  if (!done && grade === 'large') {
    grade = 'normal'
    done = fits()
  }
  if (!done && Number(getComputedStyle(slide).getPropertyValue('--type-scale')) > 1) {
    const [title, ...rest] = THEME_SCALES
    for (const name of rest) slide.style.setProperty(name, '1')
    done = fits()
    if (!done) {
      grade = 'small'
      // A cover or divider has no neighbour whose title it has to match.
      if (!slide.querySelector('.verso-content-zone')) slide.style.setProperty(title, '1')
      done = fits()
    }
  }
  for (const step of FIT_STEPS.slice(1)) {
    if (done) break
    scale = step
    done = fits()
  }

  const zone = done && scale === 1 ? balanceZone(slide) : null
  if (zone && asPlanned) grow(slide, zone, grade)
  if (zone?.matches('.verso-content-zone')) openRows(slide, zone)
  if (done) {
    settleLastLines(slide)
    settleAsk(slide)
    settleRows(slide)
  }
  if (zone) balance(slide, zone)
  resume()
  slide.setAttribute('data-fit', String(scale))
  slide.removeAttribute('data-overflow')
  slide.removeAttribute('data-overflow-block')
  if (overflow.px > 0) {
    slide.setAttribute('data-overflow', String(overflow.px))
    const block = overflow.culprit?.closest('[data-block-path]')
    if (block) slide.setAttribute('data-overflow-block', block.getAttribute('data-block-path')!)
  }
  return { slideId: slide.dataset.slideId ?? '', scale, overflow: overflow.px }
}

/** Fit every visible slide under `root`. */
export const fitSlides = (root: ParentNode): FitResult[] =>
  Array.from(root.querySelectorAll<HTMLElement>('.verso-slide'))
    .filter((s) => s.offsetWidth > 0)
    .map(fitSlide)
