import { existsSync, statSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import * as runtime from '@starside-io/verso-runtime'
import type { ResolvedRegistry } from '@starside-io/verso-runtime'
import * as schema from '@starside-io/verso-schema'
import {
  type ContentBlock,
  type Manifest,
  type Slide,
  slideIdsOf,
  z,
} from '@starside-io/verso-schema'
import { type DeckIssue, describeZodError, mergeIssues } from './issues.js'
import { type LoadedProject, loadProject } from './project.js'

const MAX_TITLE_CHARS = 90
const MAX_BULLETS = 6
const MAX_BULLET_CHARS = 140
const LAYOUT_SHARE_MIN_SLIDES = 6
const LAYOUT_RUN_LENGTH = 3

/** Layouts that work with no blocks: their title, or the outline, is the content. */
const LAYOUTS_WITHOUT_BLOCKS = new Set([
  'cover',
  'section',
  'chapter',
  'closing',
  'title-only',
  'title-band',
  'agenda',
])

type AnyBlock = ContentBlock & Record<string, unknown>

/** Visit every block, descending into anything that nests blocks in `content`. */
const walkBlocks = (
  blocks: readonly ContentBlock[],
  visit: (block: AnyBlock, path: string) => void,
  prefix = 'content',
): void => {
  blocks.forEach((b, i) => {
    const block = b as AnyBlock
    if (typeof block !== 'object' || block === null) return
    const path = `${prefix}[${i}]`
    visit(block, path)
    if (Array.isArray(block.content)) {
      walkBlocks(block.content as ContentBlock[], visit, `${path}.content`)
    }
  })
}

/**
 * Block schemas by type, discovered from the schema package's `*Block` exports
 * so newly added block types are covered without touching this file.
 */
const blockSchemas: Map<string, z.ZodObject<z.ZodRawShape>> = new Map(
  Object.entries(schema as Record<string, unknown>).flatMap(([name, exported]) => {
    if (!name.endsWith('Block')) return []
    const def = exported instanceof z.ZodLazy ? exported.schema : exported
    if (!(def instanceof z.ZodObject)) return []
    const type = def.shape.type
    return type instanceof z.ZodLiteral ? [[String(type.value), def] as const] : []
  }),
)

/**
 * A known block with a missing or mistyped field still satisfies the catch-all
 * custom block schema, so Slide.parse accepts it and it breaks at render time.
 * Check known types against their own schema to surface that.
 */
const checkBlockSchemas = (project: LoadedProject): DeckIssue[] => {
  const overridden = new Set((project.userConfig.components ?? []).map((c) => c.name))
  const issues: DeckIssue[] = []
  for (const slide of project.inspectable.values()) {
    walkBlocks(slide.content, (block, path) => {
      const def = overridden.has(block.type) ? undefined : blockSchemas.get(block.type)
      if (!def) return
      // Children are visited on their own; blank them so errors aren't repeated.
      const own = Array.isArray(block.content) ? { ...block, content: [] } : block
      const parsed = def.safeParse(own)
      if (parsed.success) return
      for (const problem of describeZodError(parsed.error)) {
        const at = problem.path ? `${path}.${problem.path}` : path
        issues.push({
          severity: 'error',
          code: 'block-schema',
          slideId: slide.id,
          path: at,
          message: `Invalid ${block.type} block: ${at} ${problem.message}`,
        })
      }
    })
  }
  return issues
}

const checkOrder = (project: LoadedProject, manifest: Manifest): DeckIssue[] => {
  const issues: DeckIssue[] = []
  const seen = new Set<string>()
  manifest.slide_order.forEach((entry, i) => {
    if (typeof entry !== 'string') return
    if (seen.has(entry)) {
      issues.push({
        severity: 'warning',
        code: 'slide-order-duplicate',
        slideId: entry,
        path: `slide_order[${i}]`,
        message: `Slide "${entry}" is listed more than once in slide_order.`,
      })
      return
    }
    seen.add(entry)
    if (!project.knownIds.has(entry)) {
      issues.push({
        severity: 'error',
        code: 'slide-file-missing',
        slideId: entry,
        path: `slide_order[${i}]`,
        message: `slide_order lists "${entry}" but there is no slide with that id.`,
        hint: `Create slides/${entry}.json or remove the entry from deck.json.`,
      })
    }
  })
  for (const id of project.knownIds) {
    if (seen.has(id)) continue
    issues.push({
      severity: 'warning',
      code: 'slide-not-in-order',
      slideId: id,
      message: `Slide "${id}" is not listed in slide_order, so it never appears.`,
      hint: 'Add it to slide_order in deck.json or delete the file.',
    })
  }
  return issues
}

const checkTheme = (manifest: Manifest, registry: ResolvedRegistry): DeckIssue[] => {
  if (typeof manifest.theme !== 'string' || registry.themes.has(manifest.theme)) return []
  return [
    {
      severity: 'error',
      code: 'theme-not-found',
      path: 'theme',
      message: `Theme "${manifest.theme}" does not exist.`,
      hint: `Available: ${[...registry.themes.keys()].join(', ')}.`,
    },
  ]
}

const checkPathIds = (project: LoadedProject, manifest: Manifest): DeckIssue[] => {
  // "full" always exists: it is the implicit path of a deck that declares none.
  const known = new Set([...Object.keys(manifest.paths), 'full'])
  const issues: DeckIssue[] = []
  for (const slide of project.inspectable.values()) {
    const check = (owner: Pick<Slide, 'path_include' | 'path_exclude'>, prefix: string) => {
      for (const key of ['path_include', 'path_exclude'] as const) {
        const ids = owner[key]
        if (!Array.isArray(ids)) continue
        ids.forEach((id, i) => {
          if (known.has(id)) return
          issues.push({
            severity: 'warning',
            code: 'path-unknown',
            slideId: slide.id,
            path: `${prefix}${key}[${i}]`,
            message: `${key} refers to path "${id}", which deck.json does not define.`,
            hint: `Defined paths: ${[...known].join(', ')}.`,
          })
        })
      }
    }
    check(slide, '')
    walkBlocks(slide.content, (block, path) => check(block, `${path}.`))
  }
  return issues
}

const isRemote = (src: string): boolean => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)

const checkAssets = (project: LoadedProject): DeckIssue[] => {
  const issues: DeckIssue[] = []
  const resolveAsset = (src: string): 'ok' | 'missing' | 'outside' => {
    const bare = src.replace(/[?#].*$/, '').replace(/^\/+/, '')
    const candidates = [bare]
    try {
      candidates.push(decodeURIComponent(bare))
    } catch {
      // Not percent-encoded; the literal name is the only candidate.
    }
    const files = candidates.map((c) => resolve(project.root, c))
    if (!files.every((f) => f.startsWith(project.root + sep))) return 'outside'
    return files.some((f) => existsSync(f) && statSync(f).isFile()) ? 'ok' : 'missing'
  }
  for (const slide of project.inspectable.values()) {
    walkBlocks(slide.content, (block, path) => {
      for (const key of ['src', 'fallback_src']) {
        const src = block[key]
        // `{{var}}` is only known at render time.
        if (typeof src !== 'string' || isRemote(src) || src.includes('{{')) continue
        const state = src.trim() ? resolveAsset(src) : 'missing'
        if (state === 'ok') continue
        issues.push({
          severity: 'error',
          code: state === 'missing' ? 'asset-missing' : 'asset-outside-project',
          slideId: slide.id,
          path: `${path}.${key}`,
          message: src.trim()
            ? state === 'missing'
              ? `${block.type} block points to "${src}", which does not exist in the project.`
              : `${block.type} block points to "${src}", which is outside the project folder.`
            : `${block.type} block has an empty ${key}.`,
          hint: 'Put the file in assets/ and reference it as "assets/<file>".',
        })
      }
    })
  }
  return issues
}

const checkText = (project: LoadedProject): DeckIssue[] => {
  const issues: DeckIssue[] = []
  for (const slide of project.inspectable.values()) {
    const warn = (issue: Omit<DeckIssue, 'severity' | 'slideId'>) =>
      issues.push({ severity: 'warning', slideId: slide.id, ...issue })

    if (slide.content.length === 0) {
      const titleCarries = LAYOUTS_WITHOUT_BLOCKS.has(slide.layout)
      const hasText = !!(slide.title || slide.header) || slide.layout === 'agenda'
      if (!titleCarries || !hasText) {
        warn({
          code: 'slide-empty',
          path: 'content',
          message: `Slide "${slide.id}" has no content blocks.`,
          hint: 'Add content, or use a title-led layout such as "section".',
        })
      }
    }
    if (slide.title && slide.title.length > MAX_TITLE_CHARS) {
      warn({
        code: 'title-too-long',
        path: 'title',
        message: `Title is ${slide.title.length} characters long (aim for ${MAX_TITLE_CHARS} or fewer).`,
        hint: 'State the takeaway in one short sentence and move detail to the body.',
      })
    }
    walkBlocks(slide.content, (block, path) => {
      if (block.type !== 'bullets' || !Array.isArray(block.items)) return
      const items = block.items as unknown[]
      if (items.length > MAX_BULLETS) {
        warn({
          code: 'bullets-too-many',
          path: `${path}.items`,
          message: `Bullet list has ${items.length} items (aim for ${MAX_BULLETS} or fewer).`,
          hint: 'Split the slide or group the points into columns or cards.',
        })
      }
      items.forEach((item, i) => {
        const text = typeof item === 'string' ? item : (item as { text?: unknown } | null)?.text
        if (typeof text !== 'string' || text.length <= MAX_BULLET_CHARS) return
        warn({
          code: 'bullet-too-long',
          path: `${path}.items[${i}]`,
          message: `Bullet is ${text.length} characters long (aim for ${MAX_BULLET_CHARS} or fewer).`,
        })
      })
    })
  }
  return issues
}

const checkLayoutVariety = (project: LoadedProject, manifest: Manifest): DeckIssue[] => {
  const issues: DeckIssue[] = []
  const deck = [...new Set(slideIdsOf(manifest.slide_order))].flatMap(
    (id) => project.inspectable.get(id) ?? [],
  )

  if (deck.length >= LAYOUT_SHARE_MIN_SLIDES) {
    const counts = new Map<string, number>()
    for (const s of deck) counts.set(s.layout, (counts.get(s.layout) ?? 0) + 1)
    for (const [layout, count] of counts) {
      if (count / deck.length <= 0.5) continue
      issues.push({
        severity: 'warning',
        code: 'layout-overused',
        path: 'slide_order',
        message: `Layout "${layout}" is used for ${count} of ${deck.length} slides.`,
        hint: 'Vary the layouts so each one fits what its slide has to say.',
      })
    }
  }

  // Runs are judged per path, because that is the sequence an audience sees.
  const pathIds = Object.keys(manifest.paths)
  const reported = new Set<string>()
  for (const pathId of pathIds.length ? pathIds : ['full']) {
    const sequence = deck.filter(
      (s) =>
        !s.path_exclude?.includes(pathId) &&
        (!s.path_include?.length || s.path_include.includes(pathId)),
    )
    let start = 0
    for (let i = 1; i <= sequence.length; i++) {
      if (sequence[i]?.layout === sequence[start]!.layout) continue
      const run = sequence.slice(start, i)
      const first = run[0]!
      start = i
      if (run.length < LAYOUT_RUN_LENGTH || reported.has(first.id)) continue
      reported.add(first.id)
      issues.push({
        severity: 'warning',
        code: 'layout-repeated',
        slideId: first.id,
        path: 'layout',
        message: `${run.length} slides in a row use layout "${first.layout}": ${run.map((s) => s.id).join(', ')}.`,
        hint: 'Break up the run with a different layout.',
      })
    }
  }
  return issues
}

type ValidateDeck = (input: {
  manifest: Manifest
  slides: Map<string, Slide>
  registry: ResolvedRegistry
}) => DeckIssue[]

/** Minimal stand-in for the runtime's `validateDeck`: unknown layouts and blocks. */
const checkUnknownTypes: ValidateDeck = ({ slides, registry }) => {
  const issues: DeckIssue[] = []
  for (const slide of slides.values()) {
    if (!registry.layouts.has(slide.layout)) {
      issues.push({
        severity: 'error',
        code: 'unknown-layout',
        slideId: slide.id,
        path: 'layout',
        message: `Layout "${slide.layout}" does not exist.`,
        hint: `Available: ${[...registry.layouts.keys()].join(', ')}.`,
      })
    }
    walkBlocks(slide.content, (block, path) => {
      if (registry.components.has(block.type)) return
      issues.push({
        severity: 'error',
        code: 'unknown-block-type',
        slideId: slide.id,
        path: `${path}.type`,
        message: `Block type "${block.type}" does not exist, so nothing would be shown.`,
        hint: `Available: ${[...registry.components.keys()].join(', ')}.`,
      })
    })
  }
  return issues
}

/**
 * Layout-aware checks live in the runtime. Look the function up on the module
 * namespace so this CLI also works with runtimes that don't export it yet.
 */
export const resolveValidateDeck = (
  runtimeModule: Record<string, unknown> = runtime,
): ValidateDeck =>
  typeof runtimeModule.validateDeck === 'function'
    ? (runtimeModule.validateDeck as ValidateDeck)
    : checkUnknownTypes

/** Every issue in an already loaded project. */
export const validateProject = (
  project: LoadedProject,
  validateDeck: ValidateDeck = resolveValidateDeck(),
): DeckIssue[] => {
  const { manifest, registry } = project
  const own = [
    ...project.issues,
    ...checkBlockSchemas(project),
    ...checkAssets(project),
    ...checkText(project),
    ...(manifest
      ? [
          ...checkOrder(project, manifest),
          // A config that failed to load may have been the one defining the theme.
          ...(project.configLoaded ? checkTheme(manifest, registry) : []),
          ...checkPathIds(project, manifest),
          ...checkLayoutVariety(project, manifest),
        ]
      : []),
  ]
  if (!manifest || !project.configLoaded) return own
  return mergeIssues(own, validateDeck({ manifest, slides: project.slides, registry }))
}

export const validateRoot = async (root: string): Promise<DeckIssue[]> =>
  validateProject(await loadProject(root))
