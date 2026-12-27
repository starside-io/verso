// Browser script for the self-contained HTML export and for the pages the build
// pipeline captures. Bundled on its own as dist/player.global.js, which exposes
// `VersoPlayer`. The live viewer uses the same stage and fit code through mount.
import { fitSlide, fitSlides } from './fit.js'
import { fitStages } from './stage.js'

const settled = async (): Promise<void> => {
  await document.fonts?.ready
  await Promise.all(
    // decode() also settles for broken images, which must not hold up a build.
    Array.from(document.images, (img) => img.decode().catch(() => undefined)),
  )
}

/** Fit every slide on a page that shows them all. Resolves when done. */
export const fitAll = async () => {
  await settled()
  return fitSlides(document)
}

/** Name of the drawing each chart shows, in document order. Call it after `fitAll`. */
export const shownDrawings = (): (string | null)[] =>
  Array.from(document.querySelectorAll('.verso-chart-plot'), (plot) => {
    const shown = Array.from(plot.querySelectorAll<SVGElement>('.verso-chart-svg')).find(
      (svg) => getComputedStyle(svg).display !== 'none',
    )
    return shown?.dataset.drawing ?? null
  })

/**
 * Printing puts every slide on paper, but only slides that were on screen have
 * been fitted. Lay the others out for a moment and fit them too. The browser
 * holds the print until this returns, so nothing in here may be async.
 */
const fitForPrint = (slides: readonly HTMLElement[]): void => {
  const pending = slides.filter((s) => !s.dataset.fit)
  for (const s of pending) s.style.setProperty('display', 'flex', 'important')
  for (const s of pending) fitSlide(s)
  for (const s of pending) s.style.removeProperty('display')
}

/** Drive a page that holds all slides and shows one at a time. */
export const start = (): void => {
  const slides = Array.from(document.querySelectorAll<HTMLElement>('.verso-slide'))
  const progress = document.querySelector<HTMLElement>('.verso-progress')
  const total = slides.length
  let index = 0

  const show = (i: number) => {
    index = Math.max(0, Math.min(total - 1, i))
    slides.forEach((s, k) => s.classList.toggle('is-current', k === index))
    const current = slides[index]
    if (current && !current.dataset.fit) fitSlides(current.parentElement as HTMLElement)
    progress?.style.setProperty('--progress', String((index + 1) / total))
    const count = progress?.querySelector('.verso-progress-count')
    if (count) count.textContent = `${index + 1} / ${total}`
    history.replaceState?.(null, '', `#${index + 1}`)
  }
  const fromHash = () => {
    const n = Number.parseInt(location.hash.slice(1), 10)
    return n >= 1 && n <= total ? n - 1 : index
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') show(index + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') show(index - 1)
    else if (e.key === 'Home') show(0)
    else if (e.key === 'End') show(total - 1)
    else return
    e.preventDefault()
  })
  window.addEventListener('hashchange', () => show(fromHash()))
  window.addEventListener('resize', () => fitStages(document))
  window.addEventListener('beforeprint', () => fitForPrint(slides))
  fitStages(document)
  show(fromHash())
  // Fonts and images change what fits, so measure again once they are in.
  void settled().then(() => {
    for (const s of slides) delete s.dataset.fit
    show(index)
  })
}
