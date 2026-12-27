// URL policy shared by the inline formatter and the sanitizer. Input must
// already be entity-decoded: callers check the same string the browser will
// end up resolving.

const DATA_IMAGE = /^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i

/**
 * Return a cleaned URL when it is safe for the given use, otherwise null.
 * `link` allows http, https, mailto and relative URLs. `image` allows http,
 * https, relative URLs and data:image payloads.
 */
export const safeUrl = (input: string, kind: 'link' | 'image'): string | null => {
  // Browsers ignore C0 controls and surrounding whitespace when they parse a
  // scheme ("java\nscript:" runs), so drop them before looking at it.
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are the point
  const url = input.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim()
  if (!url) return null
  if (kind === 'image' && DATA_IMAGE.test(url)) return url

  // Anything before the first "/", "?" or "#" that holds a colon is a scheme.
  const head = url.split(/[/?#]/, 1)[0] ?? ''
  const colon = head.indexOf(':')
  if (colon >= 0) {
    const scheme = head.slice(0, colon).toLowerCase()
    const allowed = kind === 'link' ? ['http', 'https', 'mailto'] : ['http', 'https']
    return allowed.includes(scheme) ? url : null
  }
  // {{variables}} are substituted after this check. One in the leading segment
  // could still turn into "javascript:", so it needs a fixed prefix.
  if (head.includes('{{')) return null
  return url
}

export const isAbsoluteUrl = (url: string): boolean => /^(https?:)?[\\/]{2}/i.test(url)

const EMBED_SANDBOX =
  'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation allow-downloads'

/**
 * Address and sandbox of an embed, or null when the address could run script in
 * this page ("javascript:") or is not a page at all. An embedded site keeps its
 * own origin, which players and logins need. A document from the origin of the
 * deck does not: it could reach into the viewer.
 */
export const embedUrl = (src: string): { url: string; sandbox: string } | null => {
  const url = safeUrl(src, 'image')
  if (!url || /^data:/i.test(url)) return null
  let foreign = isAbsoluteUrl(url)
  const here = (globalThis as { location?: { origin: string; href: string } }).location
  if (foreign && here) {
    try {
      foreign = new URL(url, here.href).origin !== here.origin
    } catch {
      foreign = false
    }
  }
  return { url, sandbox: foreign ? `${EMBED_SANDBOX} allow-same-origin` : EMBED_SANDBOX }
}
