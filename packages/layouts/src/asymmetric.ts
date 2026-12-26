import { type LayoutContext, type RenderResult, html } from '@starside-io/verso-runtime'
import type { Slide } from '@starside-io/verso-schema'
import { column, frame, slot } from './shared.js'

/**
 * Two unequal columns. The narrow one is the aside: a card or callout alone in
 * it is drawn as a sidebar. The proportions live in each layout's layout.css.
 */
export const renderAsymmetric = (
  name: string,
  slide: Slide,
  ctx: LayoutContext,
  narrow: 'left' | 'right',
): RenderResult => {
  const side = (which: 'left' | 'right') =>
    column(slot(ctx, which), ctx, which === narrow ? 'verso-aside' : '')
  return frame(name, slide, html`<div class="verso-cols">${side('left')}${side('right')}</div>`)
}
