import type { HtmlBlock, SvgBlock } from '@starside-io/verso-schema'
import { cssLength } from '../css-value.js'
import { defineComponent } from '../define.js'
import { html, raw } from '../html.js'
import { sanitizeHtml, sanitizeSvg, scopeCss } from '../sanitize.js'

// Stable per-block token. It prefixes ids and scopes CSS so two blocks on the
// same page (the HTML export holds every slide) cannot collide. Derived from
// the content instead of a counter, so SSR and browser output are identical.
const scopeToken = (...parts: string[]): string => {
  let h = 0x811c9dc5
  for (const ch of parts.join('\u0000')) {
    h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 0x01000193)
  }
  return `vx${(h >>> 0).toString(36)}`
}

export const Svg = defineComponent<SvgBlock>({
  name: 'svg',
  render: (props, ctx) => {
    const source = String(props.source ?? '')
    const token = scopeToken(source, (ctx.currentPath ?? []).join('.'))
    const width = cssLength(props.width)
    const height = cssLength(props.height)
    const style = [width ? `width:${width}` : '', height ? `height:${height}` : '']
      .filter(Boolean)
      .join(';')
    const label = props.alt ? html` role="img" aria-label="${props.alt}"` : ''
    return html`<div class="verso-svg ${token}"${label} data-sized="${width ? 'w' : ''}${height ? 'h' : ''}" style="${style}">${raw(sanitizeSvg(source, { idPrefix: token }))}</div>`
  },
})

export const HtmlEmbed = defineComponent<HtmlBlock>({
  name: 'html',
  render: (props, ctx) => {
    const source = String(props.source ?? '')
    const css = String(props.css ?? '')
    const token = scopeToken(source, css, (ctx.currentPath ?? []).join('.'))
    const scoped = css ? scopeCss(css, token) : ''
    const style = scoped ? html`<style>${raw(scoped)}</style>` : ''
    return html`<div class="verso-html ${token}">${style}${raw(sanitizeHtml(source, { idPrefix: token }))}</div>`
  },
})
