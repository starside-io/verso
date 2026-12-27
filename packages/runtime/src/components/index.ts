import type {
  AccentBarBlock,
  BadgeBlock,
  BulletItem,
  BulletsBlock,
  CalloutBlock,
  CardBlock,
  CodeBlock,
  DividerBlock,
  EmbedBlock,
  HeadingBlock,
  IconBlock,
  ImageBlock,
  PanelBlock,
  QuoteBlock,
  TextBlock,
} from '@starside-io/verso-schema'
import { defineComponent } from '../define.js'
import { figure, figureChars, isFigure } from '../figure.js'
import { type RawHtml, html, raw } from '../html.js'
import { type IconWeightName, applyIconAttrs, requestIconLoad, resolveIcon } from '../icons.js'
import { inline } from '../inline.js'
import { embedUrl } from '../url.js'
import { Chart } from './chart/index.js'
import { DriverTree } from './driver-tree.js'
import { Gantt } from './gantt.js'
import { HtmlEmbed, Svg } from './markup.js'
import { Matrix } from './matrix.js'
import { Table } from './table.js'

export const Heading = defineComponent<HeadingBlock>({
  name: 'heading',
  render: (props) => {
    const level = props.level ?? 2
    const tag = raw(`h${level === 1 || level === 3 ? level : 2}`)
    // Layouts with room for it set a short number as a poster figure.
    if (isFigure(props.text)) {
      return html`<${tag} class="verso-heading" data-figure style="--chars:${figureChars(props.text)}">${figure(props.text)}</${tag}>`
    }
    return html`<${tag} class="verso-heading">${inline(props.text)}</${tag}>`
  },
})

export const Text = defineComponent<TextBlock>({
  name: 'text',
  render: (props) => html`<p class="verso-text">${inline(props.text)}</p>`,
})

// Renders one bullet item. Items can be a plain string (back-compat) or an
// object with text + optional Phosphor icon + optional children. When an icon
// is set we emit the same resolveIcon/requestIconLoad placeholder pattern the
// standalone Icon component uses, so the viewer's hydrator swaps it in lazily.
// Only one nested level is drawn; slides that need more should be split.
const renderBulletItem = (item: BulletItem, nested = false): RawHtml => {
  if (typeof item === 'string') return html`<li>${inline(item)}</li>`
  const children =
    !nested && item.children?.length
      ? html`<ul class="verso-bullets-nested">${item.children.map((c) => renderBulletItem(c, true))}</ul>`
      : ''
  const body = html`${inline(item.text)}${children}`
  if (!item.icon) return html`<li>${body}</li>`
  const weight = (item.iconWeight ?? 'regular') as IconWeightName
  const tone = item.iconTone ?? 'primary'
  const size = 32
  const svg = resolveIcon(item.icon, weight)
  if (svg) {
    return html`<li class="verso-bullet-with-icon"><span class="verso-icon verso-bullet-icon" data-tone="${tone}" data-icon="${item.icon}" data-weight="${weight}">${raw(applyIconAttrs(svg, size))}</span><div class="verso-bullet-text">${body}</div></li>`
  }
  requestIconLoad(item.icon, weight)
  return html`<li class="verso-bullet-with-icon"><span class="verso-icon verso-icon-pending verso-bullet-icon" data-icon="${item.icon}" data-weight="${weight}" data-size="${String(size)}" data-tone="${tone}" aria-hidden="true" style="display:inline-block;width:${String(size)}px;height:${String(size)}px"></span><div class="verso-bullet-text">${body}</div></li>`
}

export const Bullets = defineComponent<BulletsBlock>({
  name: 'bullets',
  render: (props) => {
    const items = props.items.map((item) => renderBulletItem(item))
    return html`<ul class="verso-bullets">${items}</ul>`
  },
})

export const Image = defineComponent<ImageBlock>({
  name: 'image',
  render: (props) => html`
    <figure class="verso-image">
      <img src="${props.src}" alt="${props.alt ?? ''}" />
      ${props.caption ? html`<figcaption>${inline(props.caption)}</figcaption>` : ''}
    </figure>
  `,
})

export const Quote = defineComponent<QuoteBlock>({
  name: 'quote',
  render: (props) => html`
    <blockquote class="verso-quote">
      <p>${inline(props.text)}</p>
      ${props.attribution ? html`<cite>${inline(props.attribution)}</cite>` : ''}
    </blockquote>
  `,
})

export const Code = defineComponent<CodeBlock>({
  name: 'code',
  render: (props) =>
    html`<pre class="verso-code" data-language="${props.language ?? 'text'}"><code>${props.source}</code></pre>`,
})

export const Callout = defineComponent<CalloutBlock>({
  name: 'callout',
  render: (props) => {
    const tone = props.tone ?? 'info'
    return html`<div class="verso-callout" data-tone="${tone}"><p>${inline(props.text)}</p></div>`
  },
})

// Renders the optional card header strip (icon + header text). Returns empty
// string when neither is set, so cards without a header stay visually
// identical to before this prop existed. Icon uses the same resolveIcon /
// requestIconLoad pipeline as the standalone IconBlock so the viewer's
// hydrator swaps placeholders the same way.
const renderCardHeader = (props: CardBlock): RawHtml | string => {
  if (!props.icon && !props.header) return ''
  const iconTone = props.iconTone ?? props.tone ?? 'primary'
  let icon: RawHtml | string = ''
  if (props.icon) {
    const weight = (props.iconWeight ?? 'regular') as IconWeightName
    const size = 44
    const svg = resolveIcon(props.icon, weight)
    if (svg) {
      icon = html`<span class="verso-icon verso-card-icon" data-tone="${iconTone}" data-icon="${props.icon}" data-weight="${weight}">${raw(applyIconAttrs(svg, size))}</span>`
    } else {
      requestIconLoad(props.icon, weight)
      icon = html`<span class="verso-icon verso-icon-pending verso-card-icon" data-icon="${props.icon}" data-weight="${weight}" data-size="${size}" data-tone="${iconTone}" aria-hidden="true" style="display:inline-block;width:${size}px;height:${size}px"></span>`
    }
  }
  const header = props.header
    ? html`<span class="verso-card-header-text">${inline(props.header)}</span>`
    : ''
  return html`<div class="verso-card-header">${icon}${header}</div>`
}
export const Card = defineComponent<CardBlock>({
  name: 'card',
  render: (props, ctx) => {
    const tone = props.tone ?? 'surface'
    const variant = props.variant ?? 'soft'
    const padding = props.padding ?? 'md'
    const parent = ctx.currentPath ?? []
    const inner = props.content.map((b, i) => ctx.block(b, [...parent, i]))
    const header = renderCardHeader(props)
    return html`<div class="verso-card verso-fill" data-tone="${tone}" data-variant="${variant}" data-padding="${padding}">${header}${inner}</div>`
  },
})

export const Panel = defineComponent<PanelBlock>({
  name: 'panel',
  render: (props, ctx) => {
    const tone = props.tone ?? 'primary'
    const variant = props.variant ?? 'soft'
    const bleed = props.bleed ?? 'none'
    const parent = ctx.currentPath ?? []
    const inner = props.content.map((b, i) => ctx.block(b, [...parent, i]))
    return html`<div class="verso-panel verso-fill" data-tone="${tone}" data-variant="${variant}" data-bleed="${bleed}">${inner}</div>`
  },
})

export const AccentBar = defineComponent<AccentBarBlock>({
  name: 'accent-bar',
  render: (props) => {
    const tone = props.tone ?? 'accent'
    const size = props.size ?? 'thick'
    const orientation = props.orientation ?? 'horizontal'
    return html`<div class="verso-accent-bar" data-tone="${tone}" data-size="${size}" data-orientation="${orientation}"></div>`
  },
})

export const Badge = defineComponent<BadgeBlock>({
  name: 'badge',
  render: (props) => {
    const tone = props.tone ?? 'accent'
    const variant = props.variant ?? 'soft'
    return html`<span class="verso-badge" data-tone="${tone}" data-variant="${variant}">${inline(props.text)}</span>`
  },
})

export const Divider = defineComponent<DividerBlock>({
  name: 'divider',
  render: (props) => {
    const tone = props.tone ?? 'muted'
    return html`<hr class="verso-divider" data-tone="${tone}" />`
  },
})

// Iframe embed. The wrapper has the aspect ratio so the placeholder reserves
// space before the iframe loads. PDF/print media hides the iframe and shows
// the fallback image / text (iframes don't reliably rasterize in headless
// Chromium screenshots).
export const Embed = defineComponent<EmbedBlock>({
  name: 'embed',
  render: (props) => {
    const aspect = props.aspect ?? '16:9'
    const title = props.title ?? 'Embedded content'
    const allow =
      props.allow ??
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
    const fallback = props.fallback_src
      ? html`<img class="verso-embed-fallback" src="${props.fallback_src}" alt="${title}" />`
      : html`<div class="verso-embed-fallback verso-embed-fallback-text">
          <p class="verso-embed-fallback-title">${title}</p>
          <p class="verso-embed-fallback-src">${props.fallback_text ?? props.src}</p>
        </div>`
    const target = embedUrl(props.src)
    return html`
      <div class="verso-embed" data-aspect="${aspect}">
        <iframe
          class="verso-embed-iframe"
          src="${target?.url ?? 'about:blank'}"
          sandbox="${target?.sandbox ?? ''}"
          title="${title}"
          loading="lazy"
          allowfullscreen
          allow="${allow}"
          referrerpolicy="strict-origin-when-cross-origin"
        ></iframe>
        ${fallback}
      </div>
    `
  },
})

// Phosphor icon. SVGs are looked up via the runtime's icon registry:
// `resolveIcon` returns the SVG synchronously if cached, otherwise we emit a
// sized placeholder and `requestIconLoad` kicks off an async fetch. The
// viewer's hydrator listens for `verso:icon-loaded` and swaps the placeholder
// with the real SVG (no re-render of the whole slide needed).
export const Icon = defineComponent<IconBlock>({
  name: 'icon',
  render: (props) => {
    const weight = (props.weight ?? 'regular') as IconWeightName
    const size = props.size ?? 56
    const tone = props.tone ?? 'primary'
    const svg = resolveIcon(props.name, weight)
    if (svg) {
      return html`<span class="verso-icon" data-tone="${tone}" data-icon="${props.name}" data-weight="${weight}">${raw(applyIconAttrs(svg, size, props.label))}</span>`
    }
    // Not cached. Fire-and-forget async load; the hydrator swaps in the SVG
    // when it arrives. The placeholder keeps the layout from jumping.
    requestIconLoad(props.name, weight)
    const labelAttr = props.label
      ? html`aria-label="${props.label}" role="img"`
      : raw('aria-hidden="true"')
    return html`<span
      class="verso-icon verso-icon-pending"
      data-icon="${props.name}"
      data-weight="${weight}"
      data-size="${String(size)}"
      data-tone="${tone}"
      ${labelAttr}
      style="display:inline-block;width:${String(size)}px;height:${String(size)}px"
    ></span>`
  },
})

export { HtmlEmbed, Svg, Table }
export { Chart, DriverTree, Gantt, Matrix }
export { CHART_DRAWINGS, chartDrawingRules, keepShownDrawings } from './chart/index.js'

export const builtInComponents = [
  Heading,
  Text,
  Bullets,
  Image,
  Quote,
  Code,
  Callout,
  Card,
  Panel,
  AccentBar,
  Badge,
  Divider,
  Embed,
  Icon,
  Table,
  Svg,
  HtmlEmbed,
  Chart,
  Matrix,
  Gantt,
  DriverTree,
]
