import { safeCssColor } from '@starside-io/verso-core'
import type { Manifest, Slide } from '@starside-io/verso-schema'
import { escapeHtml } from './html.js'

/** For text content only. Attribute values need `escapeHtml`. */
export const escapeText = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export const renderDebugOverlay = (slide: Slide): string => {
  const include = slide.path_include?.join(', ') ?? '*'
  const exclude = slide.path_exclude?.join(', ') ?? 'none'
  const notes = slide.notes ? escapeText(slide.notes) : '<em>none</em>'
  return `
    <aside class="verso-debug-panel" aria-label="Slide debug info">
      <header>debug</header>
      <dl>
        <dt>id</dt><dd>${escapeText(slide.id)}</dd>
        <dt>layout</dt><dd>${escapeText(slide.layout)}</dd>
        <dt>paths in</dt><dd>${escapeText(include)}</dd>
        <dt>paths out</dt><dd>${escapeText(exclude)}</dd>
      </dl>
      <section><h4>notes</h4><p>${notes}</p></section>
    </aside>
  `
}

export const renderPathPicker = (target: HTMLElement, manifest: Manifest, themeVars = ''): void => {
  // Preserve existing query params (mode, slide, debug, ...) so picking a
  // path doesn't drop the speaker view or any other state.
  const buildPathHref = (id: string): string => {
    if (typeof window === 'undefined') return `?path=${encodeURIComponent(id)}`
    const params = new URLSearchParams(window.location.search)
    params.set('path', id)
    return `?${params.toString()}`
  }
  const entries = Object.entries(manifest.paths)
  const items = entries.length
    ? entries
        .map(([id, def]) => {
          const color = safeCssColor(def.color)
          const accent = color ? `style="--path-accent:${escapeHtml(color)}"` : ''
          return `<li><a href="${escapeHtml(buildPathHref(id))}" data-path="${escapeHtml(id)}" ${accent}>${escapeText(def.label)}</a></li>`
        })
        .join('')
    : '<li><em>No paths defined in manifest.</em></li>'
  target.innerHTML = `
    <div class="verso-root verso-path-picker" style="${escapeHtml(themeVars)}">
      <h1>${escapeText(manifest.title)}</h1>
      <p>Pick a path:</p>
      <ul class="verso-paths">${items}</ul>
    </div>
  `
}
