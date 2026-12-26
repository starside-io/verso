import { type LayoutContext, type RenderResult, html } from '@starside-io/verso-runtime'
import type { Slide } from '@starside-io/verso-schema'
import { column, frame, slot } from './shared.js'

// Two unequal columns. The proportions live in each layout's layout.css.
export const renderAsymmetric = (name: string, slide: Slide, ctx: LayoutContext): RenderResult =>
  frame(
    name,
    slide,
    html`<div class="verso-cols">${column(slot(ctx, 'left'), ctx)}${column(slot(ctx, 'right'), ctx)}</div>`,
  )
