import type { z } from '@starside-io/verso-schema'
import { type RawHtml, html } from '../html.js'

/**
 * Decks can reach the renderer without schema validation (live edits), so a
 * broken drawing explains itself on the slide instead of throwing.
 */
export const brokenBlock = (what: string, error: z.ZodError): RawHtml => {
  const problems = error.issues.map(
    (i) => html`<li>${i.path.length ? `${i.path.join('.')}: ` : ''}${i.message}</li>`,
  )
  return html`<div class="verso-chart-error" role="alert"><p>This ${what} cannot be drawn</p><ul>${problems}</ul></div>`
}
