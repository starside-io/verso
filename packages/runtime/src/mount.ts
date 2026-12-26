import { fontFaceCss, resolveDeckColors, resolveThemeRef } from '@starside-io/verso-core'
import type { Slide, Theme } from '@starside-io/verso-schema'
import { fitSlides } from './fit.js'
import { escapeHtml, html, raw, renderToString } from './html.js'
import { hydrateIcons } from './icons.js'
import { mountLaser } from './laser.js'
import { escapeText, renderDebugOverlay, renderPathPicker } from './overlays.js'
import { renderDeck } from './render.js'
import { createSpeakerView } from './speaker.js'
import { DEFAULT_CANVAS, fitStages, stageHtml } from './stage.js'
import { themeVarString } from './style-attr.js'
import type { MountOptions } from './types.js'

// The renderer rewrites innerHTML on every navigate, so a transition class on
// the wrapper makes each new slide animate in through its CSS keyframe.
const slideShell = (slide: Slide, body: string): string => {
  const transition = slide.transition?.trim() || 'none'
  const cls = transition === 'none' ? '' : ` verso-transition-${transition}`
  return renderToString(
    html`<div class="verso-slide-wrapper${cls}" data-transition="${transition}">${raw(body)}</div>`,
  )
}

/**
 * Presentation progress: a hairline along the bottom edge of the window. Decks
 * without a footer have no page numbers, so they also get a counter.
 */
export const progressHtml = (page: number, total: number, counter: boolean): string =>
  `<div class="verso-progress" style="--progress:${page / total}" aria-hidden="true">${
    counter ? `<span class="verso-progress-count">${page} / ${total}</span>` : ''
  }</div>`

const injectFonts = (theme: Theme | undefined): (() => void) => {
  const css = fontFaceCss(theme?.fonts)
  if (!css || typeof document === 'undefined') return () => {}
  const style = document.createElement('style')
  style.dataset.versoFonts = ''
  style.textContent = css
  document.head.appendChild(style)
  return () => style.remove()
}

export interface MountResult {
  destroy: () => void
  navigate: (delta: number) => void
  goto: (index: number) => void
  current: () => number
}

const inert = (destroy: () => void): MountResult => ({
  destroy,
  navigate: () => {},
  goto: () => {},
  current: () => 0,
})

export const mount = (target: HTMLElement, options: MountOptions): MountResult => {
  const { manifest, slides, registry, pathId, mode = 'present', debug = false } = options
  const canvas = options.canvas ?? DEFAULT_CANVAS

  let theme: Theme | undefined
  try {
    theme = resolveThemeRef({ manifest, registry: registry.themes })
  } catch {
    // The path picker still works without a theme. renderDeck reports it.
  }
  const themeVars = theme ? themeVarString(theme, resolveDeckColors(theme, manifest)) : ''
  const removeFonts = injectFonts(theme)
  const clear = () => {
    removeFonts()
    target.innerHTML = ''
  }

  if (!pathId) {
    renderPathPicker(target, manifest, themeVars)
    return inert(clear)
  }

  const deck = renderDeck({ manifest, slides, registry, pathId })
  const total = deck.slides.length
  if (total === 0) {
    target.innerHTML = `<div class="verso-empty"><p>No slides for path "${escapeText(pathId)}".</p></div>`
    return inert(clear)
  }

  const speaker = mode === 'speaker' ? createSpeakerView(target) : undefined
  let index = Math.max(
    0,
    deck.slides.findIndex((s) => s.slide.id === options.initialSlideId),
  )

  // `verso:fit` tells the page (the editor bridge) how the slide on screen fits.
  const fit = () => {
    fitStages(target)
    const [result] = fitSlides(target)
    if (result) globalThis.dispatchEvent?.(new CustomEvent('verso:fit', { detail: result }))
  }

  const renderFrame = () => {
    const cur = deck.slides[index]!
    const current = slideShell(cur.slide, cur.html)
    const body = speaker
      ? speaker.html({
          slide: cur.slide,
          current,
          next: deck.slides[index + 1]?.html,
          page: index + 1,
          total,
          canvas,
        })
      : stageHtml(current, canvas) +
        progressHtml(index + 1, total, !manifest.footer) +
        (debug ? renderDebugOverlay(cur.slide) : '')
    const cls = `verso-root${speaker ? ' verso-speaker' : ''}${debug ? ' verso-debug' : ''}`
    target.innerHTML = `<div class="${cls}" style="${escapeHtml(themeVars)}">${body}</div>`
    hydrateIcons(target)
    fit()
    // Pictures without a reserved size only take up room once they load.
    for (const img of target.querySelectorAll('img')) {
      if (!img.complete) img.addEventListener('load', fit, { once: true })
    }
  }

  const goto = (i: number) => {
    const next = Math.max(0, Math.min(total - 1, i))
    if (next === index) return
    index = next
    renderFrame()
  }
  const navigate = (delta: number) => goto(index + delta)

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') navigate(1)
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') navigate(-1)
    else if (e.key === 'Home') goto(0)
    else if (e.key === 'End') goto(total - 1)
    else return
    e.preventDefault()
  }

  renderFrame()
  void globalThis.document?.fonts?.ready.then(fit)
  // Icons load on first use and replace smaller placeholders. Several arrive at
  // once, so measure again on the next frame.
  let refit = 0
  const onIcon = () => {
    hydrateIcons(target)
    cancelAnimationFrame(refit)
    refit = requestAnimationFrame(fit)
  }
  globalThis.addEventListener?.('verso:icon-loaded', onIcon)
  globalThis.addEventListener?.('keydown', onKey)
  const onResize = () => fitStages(target)
  globalThis.addEventListener?.('resize', onResize)
  const removeLaser = options.disableLaser ? () => {} : mountLaser()

  return {
    destroy: () => {
      globalThis.removeEventListener?.('keydown', onKey)
      globalThis.removeEventListener?.('resize', onResize)
      globalThis.removeEventListener?.('verso:icon-loaded', onIcon)
      speaker?.destroy()
      removeLaser()
      clear()
    },
    navigate,
    goto,
    current: () => index,
  }
}
