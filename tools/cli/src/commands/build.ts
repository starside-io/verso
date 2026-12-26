import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { buildHtml, buildPdf, buildPng } from '@starside-io/verso-build'
import pc from 'picocolors'
import { log, requireProjectRoot } from '../utils.js'

export interface BuildOptions {
  dir?: string
  path?: string
  out?: string
  size?: string
  format?: string
  inlineImages?: boolean
}

const SIZE_KEYS = ['16:9', '4:3', 'letter', 'a4'] as const
type SizeKey = (typeof SIZE_KEYS)[number]

const FORMATS = ['pdf', 'html', 'png'] as const
type Format = (typeof FORMATS)[number]

const isSizeKey = (s: string): s is SizeKey => (SIZE_KEYS as readonly string[]).includes(s)
const isFormat = (s: string): s is Format => (FORMATS as readonly string[]).includes(s)

const formatBytes = (n: number): string => {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

export const runBuild = async (opts: BuildOptions): Promise<void> => {
  const cwd = opts.dir ? resolve(process.cwd(), opts.dir) : process.cwd()
  const projectRoot = requireProjectRoot(cwd)

  const size = opts.size ?? '16:9'
  if (!isSizeKey(size)) {
    console.error(pc.red(`Unknown --size "${size}". Use one of: ${SIZE_KEYS.join(', ')}`))
    process.exit(1)
  }

  const format = opts.format ?? 'pdf'
  if (!isFormat(format)) {
    console.error(pc.red(`Unknown --format "${format}". Use one of: ${FORMATS.join(', ')}`))
    process.exit(1)
  }

  const inlineImages = opts.inlineImages !== false

  log.info(`Building ${format.toUpperCase()} from ${projectRoot}`)
  if (opts.path) log.info(`Path: ${opts.path}`)
  log.info(`Size: ${size}`)
  if (format === 'html') log.info(`Inline images: ${inlineImages ? 'yes' : 'no'}`)

  const start = Date.now()
  if (format === 'png') {
    // PNG export is per-slide. Discover the slide ids from the slides/
    // directory (the same way the dev server does) and call buildPng for
    // each. The build package handles slide loading + path resolution.
    const slidesDir = join(projectRoot, 'slides')
    if (!existsSync(slidesDir)) {
      console.error(pc.red(`No slides/ directory at ${projectRoot}`))
      process.exit(1)
    }
    const slideIds = readdirSync(slidesDir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => {
        try {
          const j = JSON.parse(readFileSync(join(slidesDir, f), 'utf-8'))
          return typeof j.id === 'string' ? j.id : f.replace(/\.json$/, '')
        } catch {
          return f.replace(/\.json$/, '')
        }
      })

    let total = 0
    let totalBytes = 0
    const overflows: Array<{ pathId: string; slideId: string; overshoot: number }> = []
    console.log()
    for (const slideId of slideIds) {
      try {
        const r = await buildPng({
          projectRoot,
          pathId: opts.path,
          slideId,
          outDir: opts.out,
          size,
        })
        console.log(
          `  ${pc.green('✓')} ${pc.bold(r.pathId)}/${pc.bold(r.slideId)} ${pc.dim('→')} ${r.file} ${pc.dim(`(${formatBytes(r.bytes)})`)}`,
        )
        total += 1
        totalBytes += r.bytes
        for (const o of r.overflows ?? []) {
          overflows.push({ pathId: o.pathId, slideId: o.slideId, overshoot: o.overshoot })
        }
      } catch (err) {
        console.error(
          `  ${pc.red('✗')} ${pc.bold(slideId)}: ${(err as Error).message}`,
        )
      }
    }
    console.log()
    for (const o of overflows) {
      console.log(pc.yellow(`⚠ Slide "${o.slideId}" overflows by ${o.overshoot}px`))
    }
    const elapsed = ((Date.now() - start) / 1000).toFixed(1)
    log.info(`Built ${total} PNG${total === 1 ? '' : 's'} (${formatBytes(totalBytes)}) in ${elapsed}s`)
    return
  }
  const result =
    format === 'html'
      ? await buildHtml({
          projectRoot,
          pathId: opts.path,
          outDir: opts.out,
          size,
          inlineImages,
        })
      : await buildPdf({
          projectRoot,
          pathId: opts.path,
          outDir: opts.out,
          size,
        })
  const elapsed = ((Date.now() - start) / 1000).toFixed(1)

  console.log()
  for (const f of result.files) {
    console.log(
      `  ${pc.green('✓')} ${pc.bold(f.pathId)} ${pc.dim('→')} ${f.file} ${pc.dim(
        `(${f.slides} slides, ${formatBytes(f.bytes)})`,
      )}`,
    )
  }
  console.log()
  log.info(`Done in ${elapsed}s`)
}
