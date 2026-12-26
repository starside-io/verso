import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  type ResolvedRegistry,
  closestNames,
  formatIssues,
  isBlockingIssue,
  scaffoldSlide,
  validateSlide,
} from '@starside-io/verso-runtime'
import { Manifest, Slide, slideIdsOf } from '@starside-io/verso-schema'
import { isMarkdownSource, parseMarkdownDeck } from '../markdownImport.js'
import { printJson, reportFailure, reserveStdout } from '../output.js'
import { type LoadedProject, loadProject } from '../project.js'
import { schemaRefs, writeProjectSchemas } from '../schema-files.js'
import { log, readJson, requireProjectRoot, writeFileSafe, writeJson } from '../utils.js'

const cwdFromOpts = (dir?: string): string => (dir ? resolve(process.cwd(), dir) : process.cwd())

export interface NewSlideOptions {
  layout?: string
  paths?: string
  dir?: string
  from?: string
  json?: boolean
}

const SLIDE_ID_RE = /^[a-z0-9][a-z0-9-]*$/i

const isUrl = (s: string): boolean => /^https?:\/\//i.test(s)

/** Parse a slide and refuse one that its layout cannot lay out. */
const parseSlide = (raw: unknown, registry: ResolvedRegistry): Slide => {
  const slide = Slide.parse(raw)
  const blocking = validateSlide(slide, registry).filter(isBlockingIssue)
  if (blocking.length > 0) throw new Error(formatIssues(blocking))
  return slide
}

const loadSlideSource = async (
  source: string,
  projectRoot: string,
): Promise<{ data: unknown; origin: string }> => {
  if (isUrl(source)) {
    const res = await fetch(source)
    if (!res.ok) {
      throw new Error(`Failed to fetch ${source}: ${res.status} ${res.statusText}`)
    }
    return { data: await res.json(), origin: source }
  }
  const abs = resolve(projectRoot, source)
  if (!existsSync(abs)) {
    throw new Error(`Source slide not found at ${abs}`)
  }
  return { data: readJson(abs), origin: abs }
}

const loadRawText = async (
  source: string,
  projectRoot: string,
): Promise<{ text: string; origin: string }> => {
  if (isUrl(source)) {
    const res = await fetch(source)
    if (!res.ok) {
      throw new Error(`Failed to fetch ${source}: ${res.status} ${res.statusText}`)
    }
    return { text: await res.text(), origin: source }
  }
  const abs = resolve(projectRoot, source)
  if (!existsSync(abs)) {
    throw new Error(`Source not found at ${abs}`)
  }
  return { text: readFileSync(abs, 'utf-8'), origin: abs }
}

interface NewSlides {
  slides: Slide[]
  warnings: string[]
  /** Where imported slides came from. */
  origin?: string
}

const assertSlideId = (id: string, what = 'Slide id'): void => {
  if (!SLIDE_ID_RE.test(id)) {
    throw new Error(`${what} must be alphanumeric with hyphens, got "${id}".`)
  }
}

/**
 * One slide per top-level heading. The positional `id` is a prefix here, since
 * several slides are produced. Undefined when the source is not Markdown.
 */
const importMarkdown = async (
  source: string,
  id: string | undefined,
  opts: NewSlideOptions,
  project: LoadedProject,
  pathInclude: string[] | undefined,
): Promise<NewSlides | undefined> => {
  const { text, origin } = await loadRawText(source, project.root)
  if (!/\.(md|markdown|mdx)$/i.test(source) && !isMarkdownSource(source, text)) return undefined
  const idPrefix = id?.trim() || undefined
  if (idPrefix) assertSlideId(idPrefix, 'Slide id prefix')
  const { slides, warnings } = parseMarkdownDeck(text, {
    layout: opts.layout,
    pathInclude,
    idPrefix,
    takenIds: new Set([...project.knownIds, ...slideIdsOf(project.manifest?.slide_order ?? [])]),
  })
  if (slides.length === 0) throw new Error('No slides parsed from markdown.')
  return { slides: slides.map((s) => parseSlide(s, project.registry)), warnings, origin }
}

const importJson = async (
  source: string,
  id: string | undefined,
  opts: NewSlideOptions,
  project: LoadedProject,
  pathInclude: string[] | undefined,
): Promise<NewSlides> => {
  const { data, origin } = await loadSlideSource(source, project.root)
  let slide: Slide
  try {
    const parsed = Slide.parse(data)
    slide = parseSlide(
      {
        ...parsed,
        id: id ?? parsed.id,
        ...(opts.layout ? { layout: opts.layout } : {}),
        ...(pathInclude ? { path_include: pathInclude } : {}),
      },
      project.registry,
    )
  } catch (err) {
    throw new Error(`Source is not a valid Verso slide: ${(err as Error).message}`)
  }
  assertSlideId(slide.id)
  return { slides: [slide], warnings: [], origin }
}

const scaffold = (
  id: string,
  layoutName: string,
  project: LoadedProject,
  pathInclude: string[] | undefined,
): NewSlides => {
  assertSlideId(id)
  const { layouts } = project.registry
  const layout = layouts.get(layoutName)
  // When verso.config failed to load, the name may well be a custom layout.
  if (!layout && project.configLoaded) {
    const names = closestNames(layoutName, layouts.keys()).join(', ')
    throw new Error(`Unknown layout "${layoutName}". Closest: ${names}.`)
  }
  const slide = parseSlide(
    {
      ...scaffoldSlide(id, layoutName, layout),
      ...(pathInclude ? { path_include: pathInclude } : {}),
    },
    project.registry,
  )
  const warnings = layout?.meta ? ['The text is sample content. Replace all of it.'] : []
  return { slides: [slide], warnings }
}

/** Leave out an empty `content`, which is the default anyway. */
const toFile = ({ $schema: _, content, ...slide }: Slide): object => ({
  // An imported slide may carry a reference that is only valid in its old home.
  $schema: schemaRefs.slide,
  ...slide,
  ...(content.length > 0 ? { content } : {}),
})

export const runNewSlide = async (
  id: string | undefined,
  opts: NewSlideOptions = {},
): Promise<void> => {
  if (opts.json) reserveStdout()
  const root = cwdFromOpts(opts.dir)
  const manifestPath = join(root, 'deck.json')
  const pathIds = opts.paths
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const pathInclude = pathIds?.length ? pathIds : undefined

  const files: string[] = []
  let result: NewSlides
  try {
    if (!existsSync(manifestPath)) {
      throw new Error(`No deck.json found in ${root}. Run "verso init" first.`)
    }
    const project = await loadProject(root)
    if (!project.manifest) throw new Error(project.issues[0]!.message)

    if (opts.from) {
      result =
        (await importMarkdown(opts.from, id, opts, project, pathInclude)) ??
        (await importJson(opts.from, id, opts, project, pathInclude))
    } else {
      if (!id) throw new Error('Slide id is required when --from is not used.')
      result = scaffold(id, opts.layout ?? 'title-only', project, pathInclude)
    }

    const targets = result.slides.map((s) => join(root, 'slides', `${s.id}.json`))
    const taken = targets.find((t) => existsSync(t))
    if (taken) throw new Error(`Slide already exists: ${taken}`)

    writeProjectSchemas(root)
    result.slides.forEach((slide, i) => {
      writeJson(targets[i]!, toFile(slide))
      files.push(targets[i]!)
    })
    const manifest = Manifest.parse(readJson<unknown>(manifestPath))
    for (const slide of result.slides) {
      if (!manifest.slide_order.includes(slide.id)) manifest.slide_order.push(slide.id)
    }
    writeJson(manifestPath, manifest, { overwrite: true })
  } catch (err) {
    return reportFailure(opts.json, (err as Error).message)
  }

  if (opts.json) {
    const slides = result.slides.map((s, i) => ({ id: s.id, layout: s.layout, file: files[i] }))
    printJson({ ok: true, slides, warnings: result.warnings })
    return
  }
  for (const file of files) log.ok(`Created ${file}`)
  for (const w of result.warnings) log.info(w)
  if (result.origin) log.ok(`Imported ${files.length} slide(s) from ${result.origin}`)
}

const layoutTemplate = (name: string): string =>
  `import { defineLayout, html, inline } from '@starside-io/verso-runtime'

export const ${toIdent(name)} = defineLayout({
  name: '${name}',
  render: (slide, ctx) => html\`
    <div class="layout-${name}">
      \${slide.title ? html\`<h1 class="verso-title">\${inline(slide.title)}</h1>\` : ''}
      <div class="verso-content">\${ctx.blocks.map((b) => ctx.block(b))}</div>
    </div>
  \`,
})
`

const toIdent = (s: string): string =>
  s.replace(/[-_](.)/g, (_, c: string) => c.toUpperCase()).replace(/^(.)/, (m) => m.toLowerCase())

const ensureConfig = (projectRoot: string, layoutName: string): void => {
  const configPath = join(projectRoot, 'verso.config.ts')
  if (!existsSync(configPath)) {
    const ident = toIdent(layoutName)
    const content = `import { defineConfig } from '@starside-io/verso-runtime'
import { ${ident} } from './layouts/${layoutName}.js'

export default defineConfig({
  layouts: [${ident}],
})
`
    writeFileSafe(configPath, content)
    log.ok(`Created ${configPath}`)
    return
  }

  const current = readFileSync(configPath, 'utf-8')
  const ident = toIdent(layoutName)
  if (current.includes(`./layouts/${layoutName}`)) {
    log.info(`verso.config.ts already references "${layoutName}".`)
    return
  }
  const importLine = `import { ${ident} } from './layouts/${layoutName}.js'\n`
  const updated = importLine + current
  const withReg = updated.includes('layouts:')
    ? updated.replace(/layouts:\s*\[([^\]]*)\]/, (_m, inner: string) => {
        const items = inner.trim() ? `${inner.trim()}, ${ident}` : ident
        return `layouts: [${items}]`
      })
    : updated.replace(/defineConfig\(\{/, `defineConfig({\n  layouts: [${ident}],`)
  writeFileSync(configPath, withReg)
  log.ok(`Registered "${layoutName}" in verso.config.ts`)
}

export interface NewLayoutOptions {
  dir?: string
}

export const runNewLayout = async (name: string, opts: NewLayoutOptions = {}): Promise<void> => {
  const projectRoot = requireProjectRoot(cwdFromOpts(opts.dir))
  if (!/^[a-z][a-z0-9-]*$/.test(name)) {
    log.err(`Layout name must be lowercase alphanumeric with hyphens, got "${name}".`)
    process.exit(1)
  }

  const layoutPath = join(projectRoot, 'layouts', `${name}.ts`)
  const wrote = writeFileSafe(layoutPath, layoutTemplate(name))
  if (!wrote) process.exit(1)
  log.ok(`Created ${layoutPath}`)

  ensureConfig(projectRoot, name)
}
