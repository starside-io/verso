import type { Manifest, Slide } from '@starside-io/verso-schema'
import { type RawHtml, html } from './html.js'
import { inline } from './inline.js'
import type { LayoutDef } from './types.js'
import { typographic } from './typography.js'

// Slide furniture drawn by the renderer rather than by layouts, so it sits in
// the same place on every slide and shows up in every output.

// A figure or table reference ("1 Excludes ...") is already a footnote, a count
// ("212 tenders") is not.
const HAS_LABEL = /^\W*(sources?|notes?)\b|^\W*\d[\s.)]/i

/** Small source or footnote line at the bottom of the content area. */
export const sourceLine = (source: string | undefined): RawHtml | string => {
  const text = source?.trim()
  if (!text) return ''
  return html`<div class="verso-source">${HAS_LABEL.test(text) ? '' : 'Source: '}${inline(text)}</div>`
}

export const hasFooter = (manifest: Manifest, slide: Slide, layout: LayoutDef): boolean =>
  !!manifest.footer && !slide.hide_footer && layout.frame?.footer !== false

export interface FooterContext {
  /** 1-based position in the path. */
  page: number
  total: number
  /** Title of the section marker the slide falls under. */
  section?: string
}

const watermark = (manifest: Manifest, position: string): RawHtml | string => {
  const wm = manifest.watermark
  if (!wm || (wm.position ?? 'bottom-right') !== position) return ''
  return html`<div class="verso-watermark" data-position="${position}" style="--wm-opacity:${wm.opacity ?? 0.18}">${typographic(wm.text)}</div>`
}

/**
 * The bottom margin of a slide. Footer and watermark share one three-cell row
 * (left, center, right), so they line up and can never overlap.
 */
export const bottomRow = (
  manifest: Manifest,
  showFooter: boolean,
  { page, total, section }: FooterContext,
): RawHtml | string => {
  if (!showFooter && !manifest.watermark) return ''
  const f = showFooter ? (manifest.footer ?? {}) : undefined
  const name = f?.section ? section : undefined
  return html`<footer class="verso-footer">
    <div class="verso-footer-start">
      ${f?.logo ? html`<img class="verso-footer-logo" src="${f.logo}" alt="" />` : ''}
      ${f?.text ? html`<span class="verso-footer-text">${typographic(f.text)}</span>` : ''}
      ${name ? html`<span class="verso-footer-section">${name}</span>` : ''}
      ${watermark(manifest, 'bottom-left')}
    </div>
    <div class="verso-footer-center">${watermark(manifest, 'bottom-center')}</div>
    <div class="verso-footer-end">
      ${watermark(manifest, 'bottom-right')}
      ${
        f && f.page_number !== false
          ? html`<span class="verso-footer-page">${page}${f.page_format === 'n / total' ? ` / ${total}` : ''}</span>`
          : ''
      }
    </div>
  </footer>`
}
