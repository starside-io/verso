// Shrink-to-fit. A slide has a fixed height, so content that does not fit is
// cut off. Before that happens the type and spacing tokens are stepped down
// through `--fit-scale` until everything lands inside the content area.

export const FIT_STEPS = [1, 0.94, 0.88, 0.82, 0.76] as const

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
    if (!el.matches(MEDIA) && !hasOwnText(el)) continue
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
 * Pick the largest `--fit-scale` at which the slide fits and stamp the outcome:
 * `data-fit` holds the scale, `data-overflow` what still sticks out at the
 * smallest one and `data-overflow-block` the address of the block it belongs to.
 */
export const fitSlide = (slide: HTMLElement): FitResult => {
  const resume = skipAnimations(slide.closest<HTMLElement>('.verso-slide-wrapper'))
  let scale = 1
  let overflow: Overflow = { px: 0 }
  for (const step of FIT_STEPS) {
    scale = step
    slide.style.setProperty('--fit-scale', String(step))
    overflow = contentOverflow(slide)
    if (overflow.px === 0) break
  }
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
