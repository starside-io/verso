import type { Manifest } from '@starside-io/verso-schema'
import { variableInCss } from './css.js'
import { escapeHtml } from './html.js'

/**
 * Build the {{var}} resolution map for this deck render. Combines built-in
 * keys (`date`, `time`, `deckTitle`, `pathId`) with whatever the project
 * declared in `manifest.variables`. Project-declared keys win on collision so
 * authors can override the built-ins for testing.
 */
export const buildVariableMap = (manifest: Manifest, pathId: string): Record<string, string> => {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const builtins: Record<string, string> = {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    deckTitle: manifest.title,
    pathId,
  }
  const userVars = manifest.variables ?? {}
  return { ...builtins, ...userVars }
}

const VARIABLE_PATTERN = /\{\{\s*([a-zA-Z_][\w-]*)\s*\}\}/g

// <style> elements are matched so that they can be left alone. Every other match
// is one tag: the renderer escapes ">" and quotes in attribute values.
const TAG = /<style\b[^>]*>[\s\S]*?<\/style>|<[^>]*>/gi
const CSS_ATTRIBUTE =
  /\s(?:style|fill|stroke|color|stop-color|flood-color|clip-path|mask|filter|marker-(?:start|mid|end))="[^"]*"/gi

// Values are escaped because they land in finished HTML, in text as well as in
// attribute values. Without this a variable could reintroduce markup that the
// components and the sanitizer already ruled out. Escaping does not help inside
// CSS, where ";" and "url(" carry the meaning, so there a value has to be a
// plain keyword, number or color.
export const interpolate = (html: string, vars: Record<string, string>): string => {
  const fill = (text: string, clean: (value: string) => string): string =>
    text.replace(VARIABLE_PATTERN, (m, key) =>
      Object.hasOwn(vars, key) ? escapeHtml(clean(String(vars[key]))) : m,
    )
  const asIs = (value: string): string => value
  let out = ''
  let from = 0
  for (const m of html.matchAll(TAG)) {
    out += fill(html.slice(from, m.index), asIs)
    from = m.index + m[0].length
    if (/^<style\b/i.test(m[0])) out += m[0]
    else {
      out += fill(
        m[0].replace(CSS_ATTRIBUTE, (attr) => fill(attr, variableInCss)),
        asIs,
      )
    }
  }
  return out + fill(html.slice(from), asIs)
}
