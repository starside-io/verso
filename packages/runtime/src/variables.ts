import type { Manifest } from '@starside-io/verso-schema'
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

// Values are escaped because they land in finished HTML, in text as well as in
// attribute values. Without this a variable could reintroduce markup that the
// components and the sanitizer already ruled out.
export const interpolate = (html: string, vars: Record<string, string>): string =>
  html.replace(VARIABLE_PATTERN, (m, key) =>
    Object.hasOwn(vars, key) ? escapeHtml(String(vars[key])) : m,
  )
