import { existsSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { Theme } from '@starside-io/verso-schema'
import { builtInThemes } from '@starside-io/verso-themes'
import pc from 'picocolors'
import { printIssues, printJson, reportFailure, reserveStdout } from '../output.js'
import { type LoadedProject, loadCatalogProject } from '../project.js'
import { log, readJson, requireProjectRoot, writeJson } from '../utils.js'

const builtInByName = new Map(builtInThemes.map((t) => [t.name, t]))

export interface ThemeOptions {
  dir?: string
}

const cwdFromOpts = (dir?: string): string => (dir ? resolve(process.cwd(), dir) : process.cwd())

export const runThemeAdd = async (target: string, opts: ThemeOptions = {}): Promise<void> => {
  const projectRoot = requireProjectRoot(cwdFromOpts(opts.dir))
  const themesDir = join(projectRoot, 'themes')

  if (builtInByName.has(target)) {
    const theme = builtInByName.get(target)!
    const dest = join(themesDir, `${theme.name}.json`)
    const wrote = writeJson(dest, theme)
    if (wrote) log.ok(`Copied built-in theme "${target}" to ${dest}`)
    return
  }

  const candidate = isAbsolute(target) ? target : resolve(projectRoot, target)
  if (existsSync(candidate)) {
    const raw = readJson<unknown>(candidate)
    const theme = Theme.parse(raw)
    const dest = join(themesDir, `${theme.name}.json`)
    const wrote = writeJson(dest, theme)
    if (wrote) log.ok(`Imported theme "${theme.name}" from ${candidate}`)
    return
  }

  log.err(
    `Could not resolve "${target}". Tried: built-in name, file path. (npm package install is not implemented in this scaffold.)`,
  )
  process.exit(1)
}

/** One theme in the `--json` output: the theme file itself plus where it comes from. */
export type ThemeInfo = Theme & {
  source: 'built-in' | 'project' | 'config' | 'inline'
  /** The theme this project's deck uses. */
  active: boolean
}

/** Built-ins plus the project's themes, which win when names collide. */
const collectThemes = (project?: LoadedProject): ThemeInfo[] => {
  const used = project?.manifest?.theme
  const themes = new Map<string, ThemeInfo>()
  const add = (source: ThemeInfo['source'], list: readonly Theme[]): void => {
    for (const { $schema: _, ...theme } of list) {
      const active = source === 'inline' || theme.name === used
      themes.set(theme.name, { ...theme, source, active })
    }
  }
  add('built-in', builtInThemes)
  add('config', project?.userConfig.themes ?? [])
  add('project', project?.themes ?? [])
  if (typeof used === 'object') add('inline', [used])
  return [...themes.values()]
}

const THEME_ISSUES = new Set(['theme-schema', 'json-invalid', 'config-load-failed'])

export interface ThemeListOptions extends ThemeOptions {
  json?: boolean
}

export const runThemeList = async (opts: ThemeListOptions = {}): Promise<void> => {
  if (opts.json) reserveStdout()
  let project: LoadedProject | undefined
  try {
    project = await loadCatalogProject(opts.dir)
  } catch (err) {
    return reportFailure(opts.json, (err as Error).message)
  }
  const themes = collectThemes(project)
  // Theme files that could not be read are missing from the list, so say so.
  const issues = (project?.issues ?? []).filter((i) => THEME_ISSUES.has(i.code) && !i.slideId)
  if (opts.json) {
    printJson({ ok: true, themes, issues })
    return
  }
  const width = Math.max(...themes.map((t) => t.name.length))
  for (const t of themes) {
    const colors = (['primary', 'secondary', 'accent', 'classic'] as const)
      .flatMap((role) => (t.colors[role] ? [`${role} ${t.colors[role]}`] : []))
      .join('  ')
    const note = [t.source === 'built-in' ? '' : t.source, t.active ? 'in use' : '']
    const suffix = note.filter(Boolean).join(', ')
    console.log(
      `  ${pc.cyan(t.name.padEnd(width))}  ${colors}${suffix ? pc.dim(`  (${suffix})`) : ''}`,
    )
  }
  if (issues.length) {
    console.log()
    printIssues(issues)
  }
}
