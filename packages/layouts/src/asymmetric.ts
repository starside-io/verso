import { type LayoutContext, type RenderResult, html } from '@starside-io/verso-runtime'
import { type Slide, resolveZoneAlign } from '@starside-io/verso-schema'
import { renderAll, slot, withZones } from './shared.js'

// Two unequal columns. The proportions come from the layout class in styles.css.
export const renderAsymmetric = (
  slide: Slide,
  ctx: LayoutContext,
  layoutClass: string,
): RenderResult => {
  const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
  const cols = html`
    <div class="verso-cols">
      <div class="verso-col"><div class="verso-side-content">${renderAll(slot(ctx, 'left'), ctx)}</div></div>
      <div class="verso-col"><div class="verso-side-content">${renderAll(slot(ctx, 'right'), ctx)}</div></div>
    </div>
  `
  return withZones(layoutClass, slide, z, cols)
}
