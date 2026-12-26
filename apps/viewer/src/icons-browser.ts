/**
 * Browser-side Phosphor icon hydration.
 *
 * Wires the runtime's async icon loader to Vite-managed lazy SVG chunks.
 * Each `assets/<weight>/<name>.svg` becomes its own asset URL that Vite emits
 * on demand, so we ship zero icon bytes until a slide actually references
 * one. After load, the SVG lands in the runtime's cache and `mount()` puts it in
 * the place of its placeholder.
 *
 * Called once from `main.ts` before `mount()`.
 */

import { setIconLoader } from '@starside-io/verso-runtime'

// Vite glob: discovers every Phosphor SVG and gives us a record of
// { path: () => Promise<string> } lazy loaders. `query: '?raw'` makes the
// chunk a string; `import: 'default'` unwraps the default export.
const svgLoaders = import.meta.glob<string>('/node_modules/@phosphor-icons/core/assets/**/*.svg', {
  query: '?raw',
  import: 'default',
})

// Build a keyed lookup: "regular/check" -> loader fn. Phosphor's filenames
// are `<name>.svg` for regular weight and `<name>-<weight>.svg` for every
// other weight (`acorn.svg`, `acorn-bold.svg`, `acorn-fill.svg`, ...). We
// normalize back to "weight/name" so callers can ask by logical name only.
const loaderByKey = new Map<string, () => Promise<string>>()
for (const [path, loader] of Object.entries(svgLoaders)) {
  const m = path.match(/@phosphor-icons\/core\/assets\/([^/]+)\/([^/]+)\.svg$/)
  if (!m) continue
  const weight = m[1]!
  let name = m[2]!
  if (weight !== 'regular' && name.endsWith(`-${weight}`)) {
    name = name.slice(0, -(weight.length + 1))
  }
  loaderByKey.set(`${weight}/${name}`, loader)
}

let hydratorInstalled = false

export const installBrowserIconHydration = (): void => {
  if (hydratorInstalled) return
  hydratorInstalled = true

  setIconLoader(async (name, weight) => {
    const fn = loaderByKey.get(`${weight}/${name}`)
    if (!fn) return null
    try {
      return await fn()
    } catch {
      return null
    }
  })
}
