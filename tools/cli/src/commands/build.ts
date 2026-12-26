import { resolve } from 'node:path'
import { type SlideOverflow, buildHtml, buildPdf, buildPngs } from '@starside-io/verso-build'
import pc from 'picocolors'
import { type ValidationReport, toReport } from '../issues.js'
import { countLabel, failProcess, printIssues, printJson, reserveStdout } from '../output.js'
import { log } from '../utils.js'
import { validateRoot } from '../validate.js'

export interface BuildOptions {
  dir?: string
  path?: string
  out?: string
  size?: string
  format?: string
  inlineImages?: boolean
  /** Set to false by `--no-validate`. */
  validate?: boolean
  json?: boolean
}

const SIZE_KEYS = ['16:9', '4:3', 'letter', 'a4'] as const
type SizeKey = (typeof SIZE_KEYS)[number]

const FORMATS = ['pdf', 'html', 'png'] as const
type Format = (typeof FORMATS)[number]

const isSizeKey = (s: string): s is SizeKey => (SIZE_KEYS as readonly string[]).includes(s)
const isFormat = (s: string): s is Format => (FORMATS as readonly string[]).includes(s)

interface BuiltFile {
  pathId: string
  file: string
  bytes: number
  /** Slide count (pdf, html). */
  slides?: number
  /** Slide shown in the file (png). */
  slideId?: string
}

/** The `--json` output of `verso build`. */
export interface BuildReport {
  ok: boolean
  format: string
  files: BuiltFile[]
  overflows: SlideOverflow[]
  /** Null when validation was skipped. */
  validation: ValidationReport | null
  error?: string
}

const formatBytes = (n: number): string => {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

const printFile = (f: BuiltFile): void => {
  const label = f.slideId ? `${pc.bold(f.pathId)}/${pc.bold(f.slideId)}` : pc.bold(f.pathId)
  const slides = f.slides === undefined ? '' : `${countLabel(f.slides, 'slide')}, `
  console.log(
    `  ${pc.green('✓')} ${label} ${pc.dim('→')} ${f.file} ${pc.dim(`(${slides}${formatBytes(f.bytes)})`)}`,
  )
}

export const runBuild = async (opts: BuildOptions = {}): Promise<void> => {
  if (opts.json) reserveStdout()
  const root = resolve(process.cwd(), opts.dir ?? '.')
  const size = opts.size ?? '16:9'
  const format = opts.format ?? 'pdf'
  const report: BuildReport = { ok: false, format, files: [], overflows: [], validation: null }

  const fail = (error: string): void => {
    failProcess()
    if (opts.json) printJson({ ...report, error })
    else log.err(error)
  }

  if (!isSizeKey(size)) {
    return fail(`Unknown --size "${size}". Use one of: ${SIZE_KEYS.join(', ')}`)
  }
  if (!isFormat(format)) {
    return fail(`Unknown --format "${format}". Use one of: ${FORMATS.join(', ')}`)
  }

  const start = Date.now()
  try {
    if (opts.validate !== false) {
      const validation = toReport(await validateRoot(root))
      report.validation = validation
      if (!opts.json) printIssues(validation.issues.filter((i) => i.severity === 'error'))
      if (!validation.ok) {
        return fail(
          `The deck has ${countLabel(validation.errors, 'error')}. Fix them, or pass --no-validate to build anyway.`,
        )
      }
      if (validation.warnings && !opts.json) {
        log.warn(
          `${countLabel(validation.warnings, 'validation warning')}. Run "verso validate" for details.`,
        )
      }
    }

    const inlineImages = opts.inlineImages !== false
    if (!opts.json) {
      log.info(`Building ${format.toUpperCase()} from ${root}`)
      if (opts.path) log.info(`Path: ${opts.path}`)
      log.info(`Size: ${size}`)
      if (format === 'html') log.info(`Inline images: ${inlineImages ? 'yes' : 'no'}`)
    }

    const common = {
      projectRoot: root,
      pathId: opts.path,
      outDir: opts.out ? resolve(process.cwd(), opts.out) : undefined,
      size,
      quiet: opts.json,
      validate: opts.validate,
    }
    const result =
      format === 'png'
        ? await buildPngs(common)
        : format === 'html'
          ? await buildHtml({ ...common, inlineImages })
          : await buildPdf(common)
    report.files = result.files
    report.overflows = result.overflows ?? []
    report.ok = true
  } catch (err) {
    return fail((err as Error).message)
  }

  if (opts.json) {
    printJson(report)
    return
  }
  console.log()
  report.files.forEach(printFile)
  console.log()
  log.info(`Done in ${((Date.now() - start) / 1000).toFixed(1)}s`)
}
