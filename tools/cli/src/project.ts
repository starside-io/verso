import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createProjectRegistry, loadUserConfig } from '@starside-io/verso-build'
import type { ResolvedRegistry, VersoConfig } from '@starside-io/verso-runtime'
import { Manifest, Slide, Theme, z } from '@starside-io/verso-schema'
import { type DeckIssue, describeZodError } from './issues.js'
import { findJsonError } from './json-position.js'

export interface LoadedProject {
  root: string
  /** Undefined when deck.json is missing or does not match the schema. */
  manifest?: Manifest
  /** Slides that match the schema, keyed by slide id. */
  slides: Map<string, Slide>
  /**
   * `slides` plus those that only fail a layout rule (say, too few blocks). They
   * can't be rendered, but their content is still worth checking.
   */
  inspectable: Map<string, Slide>
  /** Every slide id found on disk, including slides that failed to load. */
  knownIds: Set<string>
  /** Project-local themes from `themes/*.json`. */
  themes: Theme[]
  userConfig: VersoConfig
  /** False when `verso.config.*` threw, so `registry` only has the built-ins. */
  configLoaded: boolean
  registry: ResolvedRegistry
  /** Problems found while loading. */
  issues: DeckIssue[]
}

const listJson = (dir: string): string[] =>
  existsSync(dir) && statSync(dir).isDirectory()
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .sort()
    : []

/** The slide schema minus its layout refinements, when it has any. */
const plainSlideSchema = Slide instanceof z.ZodEffects ? Slide.innerType() : Slide

/**
 * Load a Verso project without throwing on bad input: everything that is wrong
 * ends up in `issues`, and whatever could be read is returned.
 */
export const loadProject = async (projectRoot: string): Promise<LoadedProject> => {
  const root = resolve(projectRoot)
  const issues: DeckIssue[] = []

  const readFile = (file: string, slideId?: string): { data: unknown } | undefined => {
    const text = readFileSync(join(root, file), 'utf-8')
    const error = findJsonError(text)
    if (!error) return { data: JSON.parse(text) }
    issues.push({
      severity: 'error',
      code: 'json-invalid',
      ...(slideId ? { slideId } : {}),
      path: file,
      message: `${file} is not valid JSON at line ${error.line}, column ${error.column}: ${error.message}.`,
    })
    return undefined
  }

  const addSchemaIssues = (file: string, code: string, error: z.ZodError, slideId?: string) => {
    for (const { path, message } of describeZodError(error)) {
      issues.push({
        severity: 'error',
        code,
        ...(slideId ? { slideId } : {}),
        ...(path ? { path } : {}),
        message: `${file}: ${path ? `${path} ` : ''}${message}`,
      })
    }
  }

  let manifest: Manifest | undefined
  if (!existsSync(join(root, 'deck.json'))) {
    issues.push({
      severity: 'error',
      code: 'manifest-missing',
      path: 'deck.json',
      message: `No deck.json found in ${root}.`,
      hint: 'Run "verso init" to scaffold a project, or pass --dir <project>.',
    })
  } else {
    const raw = readFile('deck.json')
    if (raw) {
      const parsed = Manifest.safeParse(raw.data)
      if (parsed.success) manifest = parsed.data
      else addSchemaIssues('deck.json', 'manifest-schema', parsed.error)
    }
  }

  const slides = new Map<string, Slide>()
  const inspectable = new Map<string, Slide>()
  const fileById = new Map<string, string>()
  for (const name of listJson(join(root, 'slides'))) {
    const file = `slides/${name}`
    const stem = name.replace(/\.json$/, '')
    const raw = readFile(file, stem)
    const rawId = (raw?.data as { id?: unknown } | null | undefined)?.id
    const id = typeof rawId === 'string' && rawId ? rawId : stem

    const earlier = fileById.get(id)
    if (earlier) {
      issues.push({
        severity: 'error',
        code: 'slide-id-duplicate',
        slideId: id,
        path: 'id',
        message: `Slide id "${id}" is used by both ${earlier} and ${file}.`,
        hint: 'Give each slide its own id. Only one of them can be rendered.',
      })
      continue
    }
    fileById.set(id, file)
    if (!raw) continue

    if (id !== stem) {
      issues.push({
        severity: 'error',
        code: 'slide-id-mismatch',
        slideId: id,
        path: 'id',
        message: `${file} contains slide id "${id}", which does not match its filename.`,
        hint: `Rename the file to slides/${id}.json or set the id to "${stem}".`,
      })
    }
    const parsed = Slide.safeParse(raw.data)
    if (parsed.success) {
      slides.set(id, parsed.data)
      inspectable.set(id, parsed.data)
    } else {
      addSchemaIssues(file, 'slide-schema', parsed.error, id)
      const plain = plainSlideSchema.safeParse(raw.data)
      if (plain.success) inspectable.set(id, plain.data as Slide)
    }
  }

  const themes: Theme[] = []
  for (const name of listJson(join(root, 'themes'))) {
    const file = `themes/${name}`
    const raw = readFile(file)
    if (!raw) continue
    const parsed = Theme.safeParse(raw.data)
    if (parsed.success) themes.push(parsed.data)
    else addSchemaIssues(file, 'theme-schema', parsed.error)
  }

  let userConfig: VersoConfig = {}
  let configLoaded = true
  try {
    userConfig = (await loadUserConfig(root)).config
  } catch (err) {
    configLoaded = false
    issues.push({
      severity: 'error',
      code: 'config-load-failed',
      path: 'verso.config',
      message: `verso.config could not be loaded: ${(err as Error).message}`,
      hint: 'Layout and block type checks were skipped because custom ones are unknown.',
    })
  }

  return {
    root,
    ...(manifest ? { manifest } : {}),
    slides,
    inspectable,
    knownIds: new Set(fileById.keys()),
    themes,
    userConfig,
    configLoaded,
    registry: createProjectRegistry(userConfig, themes),
    issues,
  }
}
