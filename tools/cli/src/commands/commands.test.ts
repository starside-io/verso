import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isBrowserAvailable } from '@starside-io/verso-build'
import { layoutCatalog } from '@starside-io/verso-layouts'
import { blockCatalog, commonBlockFields } from '@starside-io/verso-runtime'
import { builtInThemes } from '@starside-io/verso-themes'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runBlocks } from './blocks.js'
import { runBuild } from './build.js'
import { runInit } from './init.js'
import { runLayouts } from './layouts.js'
import { runMigrate } from './migrate.js'
import { runNewSlide } from './new.js'
import { runSchema } from './schema.js'
import { runSnapshot } from './snapshot.js'
import { runThemeList } from './theme.js'
import { runValidate } from './validate.js'

let base: string
let dir: string
let stdout: string
const realConsole = { log: console.log, info: console.info }

const readJson = (file: string) => JSON.parse(readFileSync(join(dir, file), 'utf-8'))
const output = () => {
  const result = JSON.parse(stdout)
  stdout = ''
  return result
}
const writeConfig = () =>
  writeFileSync(
    join(dir, 'verso.config.ts'),
    `import { defineConfig, defineComponent, defineLayout } from '@starside-io/verso-runtime'
export default defineConfig({
  layouts: [defineLayout({ name: 'mosaic', render: () => '' })],
  components: [defineComponent({ name: 'metric', render: () => '' })],
})`,
  )
const writeSlide = (id: string, slide: object) =>
  writeFileSync(join(dir, 'slides', `${id}.json`), JSON.stringify({ id, ...slide }))

beforeEach(async () => {
  base = mkdtempSync(join(tmpdir(), 'verso-cli-'))
  dir = join(base, 'deck')
  vi.spyOn(process, 'cwd').mockReturnValue(base)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  console.log = () => {}
  await runInit('deck', { template: 'multi-path' })
  stdout = ''
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
    stdout += String(chunk)
    return true
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  Object.assign(console, realConsole)
  process.exitCode = undefined
  rmSync(base, { recursive: true, force: true })
})

describe('init', () => {
  it('writes AGENTS.md and schemas, and reports the result', async () => {
    expect(readFileSync(join(dir, 'AGENTS.md'), 'utf-8')).toContain('verso validate --json')
    await runInit('fresh', { template: 'blank', withConfig: true, json: true })
    expect(output()).toEqual({
      ok: true,
      dir: join(base, 'fresh'),
      template: 'blank',
      needsInstall: expect.any(Boolean),
    })
    expect(existsSync(join(base, 'fresh', 'verso.config.ts'))).toBe(true)
    // An empty deck still has the folders its author is told to use.
    expect(existsSync(join(base, 'fresh', 'slides'))).toBe(true)
    expect(existsSync(join(base, 'fresh', 'assets'))).toBe(true)
  })

  it('refuses unknown templates and non-empty directories', async () => {
    await runInit('x', { template: 'nope', json: true })
    expect(output()).toMatchObject({ ok: false, error: expect.stringContaining('minimal') })
    await runInit('deck', { json: true })
    expect(output()).toMatchObject({ ok: false, error: expect.stringContaining('not empty') })
    expect(process.exitCode).toBe(1)
  })
})

describe('new slide', () => {
  it('references schemas that exist inside the project', async () => {
    await runNewSlide('extra', { dir })
    expect(existsSync(join(dir, readJson('deck.json').$schema))).toBe(true)
    for (const f of readdirSync(join(dir, 'slides'))) {
      const ref = readJson(`slides/${f}`).$schema
      expect(existsSync(join(dir, 'slides', ref)), f).toBe(true)
    }
    expect(readJson('deck.json').slide_order).toContain('extra')
  })

  it('scaffolds a valid slide for every layout', async () => {
    for (const { name } of layoutCatalog) {
      await runNewSlide(`new-${name}`, { dir, layout: name, json: true })
      expect(output()).toEqual({
        ok: true,
        slides: [{ id: `new-${name}`, layout: name, file: join(dir, `slides/new-${name}.json`) }],
        warnings: [expect.any(String)],
      })
      const slide = readJson(`slides/new-${name}.json`)
      expect(slide).toMatchObject({ id: `new-${name}`, layout: name })
      expect(slide).not.toHaveProperty('content')
    }
    await runValidate({ dir, json: true })
    const report = output()
    expect(report.errors).toBe(0)
    const samples = report.issues.filter((i: { code: string }) => i.code === 'sample-content')
    // title-only has no blocks to replace.
    expect(samples).toHaveLength(
      layoutCatalog.filter((l) => (l.example as { slots?: object }).slots).length,
    )
  })

  it('imports every heading of a Markdown outline', async () => {
    writeFileSync(join(base, 'outline.md'), '# First\n\n- a\n- b\n\n# Second\n\nText.\n')
    await runNewSlide(undefined, { dir, from: join(base, 'outline.md'), json: true })
    expect(output().slides.map((s: { id: string }) => s.id)).toEqual(['first', 'second'])
  })

  it('fails without writing anything', async () => {
    const before = readJson('deck.json')
    for (const [id, opts] of [
      ['x', { layout: 'nope' }],
      ['intro', {}],
      ['no spaces', {}],
      [undefined, {}],
    ] as const) {
      await runNewSlide(id, { dir, json: true, ...opts })
      expect(output()).toEqual({ ok: false, error: expect.any(String) })
    }
    expect(process.exitCode).toBe(1)
    expect(readJson('deck.json')).toEqual(before)
  })
})

describe('layouts --json', () => {
  it('lists layouts without aliases or examples', async () => {
    await runLayouts(undefined, { json: true })
    const { ok, layouts } = output()
    expect(ok).toBe(true)
    expect(layouts).toHaveLength(layoutCatalog.filter((l) => !l.aliasOf).length)
    expect(layouts[0]).toMatchObject({
      name: 'content',
      source: 'built-in',
      documented: true,
      category: 'Core',
      whenToUse: expect.any(String),
      slots: [{ name: 'body', min: 1 }],
    })
    expect(layouts[0]).not.toHaveProperty('example')

    await runLayouts(undefined, { json: true, all: true })
    expect(output().layouts).toHaveLength(layoutCatalog.length)
    await runLayouts(undefined, { json: true, category: 'grids' })
    const grids = output().layouts.map((l: { category: string }) => l.category)
    expect(new Set(grids)).toEqual(new Set(['Grids']))
  })

  it('describes one layout with its example', async () => {
    await runLayouts('compare', { json: true })
    expect(output()).toMatchObject({
      ok: true,
      layout: { name: 'compare', example: { layout: 'compare', slots: expect.any(Object) } },
    })
  })

  it('includes the layouts of the project', async () => {
    writeConfig()
    await runLayouts('mosaic', { dir, json: true })
    expect(output().layout).toEqual({
      name: 'mosaic',
      source: 'project',
      documented: false,
      category: 'Custom',
    })
  })

  it('fails on unknown names, categories and projects', async () => {
    await runLayouts('compar', { json: true })
    expect(output()).toEqual({ ok: false, error: expect.stringContaining('compare') })
    await runLayouts(undefined, { json: true, category: 'nope' })
    expect(output()).toEqual({ ok: false, error: expect.stringContaining('Grids') })
    await runLayouts(undefined, { json: true, dir: 'missing' })
    expect(output()).toMatchObject({ ok: false })
    expect(process.exitCode).toBe(1)
  })
})

describe('blocks --json', () => {
  it('lists every block and the shared fields', async () => {
    await runBlocks(undefined, { json: true })
    const { ok, commonFields, blocks } = output()
    expect(ok).toBe(true)
    expect(commonFields).toEqual(commonBlockFields)
    expect(blocks.map((b: { type: string }) => b.type)).toEqual(blockCatalog.map((b) => b.type))
    expect(blocks[0]).not.toHaveProperty('examples')
  })

  it('describes one block, built in or custom', async () => {
    await runBlocks('table', { json: true })
    expect(output().block).toMatchObject({
      type: 'table',
      source: 'built-in',
      documented: true,
      fields: expect.arrayContaining([expect.objectContaining({ name: 'rows', required: true })]),
      examples: [{ type: 'table' }, { type: 'table' }],
    })
    writeConfig()
    await runBlocks('metric', { dir, json: true })
    expect(output().block).toMatchObject({ type: 'metric', source: 'project', documented: false })
    await runBlocks('tabel', { json: true })
    expect(output()).toEqual({ ok: false, error: expect.stringContaining('table') })
    expect(process.exitCode).toBe(1)
  })
})

describe('themes --json', () => {
  it('lists built-in and project themes', async () => {
    const colors = { primary: '#111', secondary: '#222', classic: '#fff' }
    mkdirSync(join(dir, 'themes'))
    writeFileSync(join(dir, 'themes/acme.json'), JSON.stringify({ name: 'acme', colors }))
    writeFileSync(join(dir, 'themes/broken.json'), '{')
    await runThemeList({ dir, json: true })
    const { ok, themes, issues } = output()
    expect(ok).toBe(true)
    expect(themes).toHaveLength(builtInThemes.length + 1)
    expect(themes.filter((t: { active: boolean }) => t.active)).toHaveLength(1)
    expect(themes.at(-1)).toEqual({ name: 'acme', colors, source: 'project', active: false })
    expect(issues).toMatchObject([{ code: 'json-invalid' }])
  })
})

describe('migrate --json', () => {
  const text = (value: string, extra = {}) => ({ type: 'text', text: value, ...extra })

  it('moves content to slots and keeps everything else', async () => {
    writeSlide('intro', { layout: 'two-col', x_note: 1, content: [text('a'), text('b')] })
    await runMigrate({ dir, json: true, dryRun: true })
    expect(output()).toMatchObject({ ok: true, dryRun: true })
    expect(readJson('slides/intro.json')).toHaveProperty('content')

    await runMigrate({ dir, json: true })
    const report = output()
    expect(report).toMatchObject({
      ok: true,
      dryRun: false,
      schemaVersion: { from: null, to: 2 },
      skipped: 0,
    })
    expect(report.slides.find((s: { id: string }) => s.id === 'intro')).toEqual({
      id: 'intro',
      file: 'slides/intro.json',
      layout: 'two-col',
      status: 'migrated',
      slots: { left: 1, right: 1 },
      warnings: [],
    })
    expect(readJson('slides/intro.json')).toEqual({
      id: 'intro',
      layout: 'two-col',
      x_note: 1,
      slots: { left: [text('a')], right: [text('b')] },
    })
    expect(readJson('deck.json').schema_version).toBe(2)

    await runMigrate({ dir, json: true })
    expect(output()).toMatchObject({ migrated: 0, schemaVersion: { from: 2, to: 2 } })
  })

  it('warns when a gated block changes the split, and skips slides it would break', async () => {
    const gate = { path_include: ['full'] }
    const content = [text('a', gate), text('b', gate), text('c'), text('d')]
    writeSlide('intro', { layout: 'two-col', content })
    writeSlide('closing', { layout: 'two-col', content: [text('only one')] })
    await runMigrate({ dir, json: true })
    const byId = Object.fromEntries(output().slides.map((s: { id: string }) => [s.id, s]))
    expect(byId.intro).toMatchObject({
      status: 'migrated',
      warnings: [expect.stringContaining('path_include')],
    })
    expect(byId.closing).toMatchObject({ status: 'skipped', reason: expect.any(String) })
    expect(readJson('slides/closing.json')).toHaveProperty('content')
  })

  it('changes nothing when the deck does not load', async () => {
    writeFileSync(join(dir, 'slides', 'intro.json'), '{')
    await runMigrate({ dir, json: true })
    expect(output()).toMatchObject({ ok: false, issues: [{ code: 'json-invalid' }] })
    expect(process.exitCode).toBe(1)
    expect(readJson('deck.json')).not.toHaveProperty('schema_version')
  })
})

describe('validate --json', () => {
  it('prints the report and succeeds', async () => {
    await runValidate({ dir, json: true })
    expect(JSON.parse(stdout)).toEqual({ ok: true, errors: 0, warnings: 0, issues: [] })
    expect(process.exitCode).toBeUndefined()
  })

  it('fails on errors, and on warnings only when strict', async () => {
    writeSlide('orphan', { content: [{ type: 'text', text: 'x' }] })
    await runValidate({ dir, json: true })
    expect(JSON.parse(stdout)).toMatchObject({ ok: true, errors: 0, warnings: 1 })
    expect(process.exitCode).toBeUndefined()

    stdout = ''
    await runValidate({ dir, json: true, strict: true })
    expect(JSON.parse(stdout)).toMatchObject({ ok: false, errors: 0, warnings: 1 })
    expect(process.exitCode).toBe(1)
  })
})

describe('schema', () => {
  it('prints one schema, or all three', async () => {
    await runSchema('slide')
    expect(JSON.parse(stdout).definitions.Slide.properties).toHaveProperty('layout')
    stdout = ''
    await runSchema(undefined)
    expect(Object.keys(JSON.parse(stdout))).toEqual(['manifest', 'slide', 'theme'])
  })

  it('writes to a file and reports it', async () => {
    await runSchema('theme', { out: 'theme.schema.json', json: true })
    const file = join(base, 'theme.schema.json')
    expect(JSON.parse(stdout)).toEqual({ ok: true, file })
    expect(existsSync(file)).toBe(true)
  })

  it('rejects unknown names', async () => {
    await runSchema('toString', { json: true })
    expect(JSON.parse(stdout)).toMatchObject({ ok: false, error: expect.any(String) })
    expect(process.exitCode).toBe(1)
  })
})

describe('build --json', () => {
  it('refuses a deck with validation errors', async () => {
    writeSlide('intro', { layout: 'nope', content: [{ type: 'text', text: 'x' }] })
    await runBuild({ dir, json: true })
    expect(JSON.parse(stdout)).toMatchObject({
      ok: false,
      format: 'pdf',
      files: [],
      overflows: [],
      validation: { ok: false, errors: 1 },
      error: expect.stringContaining('--no-validate'),
    })
    expect(process.exitCode).toBe(1)
  })

  it.skipIf(!isBrowserAvailable())(
    'builds a deck with layout errors when validation is off',
    { timeout: 90_000 },
    async () => {
      writeSlide('intro', { layout: 'two-col', content: [{ type: 'text', text: 'alone' }] })
      await runBuild({ dir, json: true, validate: false, format: 'html' })
      expect(output()).toMatchObject({ ok: true, validation: null })
    },
  )
})

describe('snapshot --json', () => {
  it('lists the layout issues that stop a render', async () => {
    writeSlide('intro', { layout: 'two-col', slots: { lft: [] } })
    await runSnapshot({ dir, json: true })
    const { ok, issues } = output()
    expect(ok).toBe(false)
    expect(issues[0]).toMatchObject({ code: 'unknown-slot', slideId: 'intro' })
  })

  it('explains why a broken deck cannot be rendered', async () => {
    writeFileSync(join(dir, 'slides', 'intro.json'), '{')
    await runSnapshot({ dir, json: true })
    expect(JSON.parse(stdout)).toMatchObject({
      ok: false,
      error: expect.any(String),
      issues: [{ code: 'json-invalid', slideId: 'intro' }],
      sheets: [],
      slides: [],
    })
    expect(process.exitCode).toBe(1)
  })

  it.skipIf(!isBrowserAvailable())(
    'renders sheets, slides and metrics',
    { timeout: 90_000 },
    async () => {
      const items = Array.from({ length: 40 }, (_, i) => `Point ${i}`)
      writeSlide('intro', { title: 'Too much', content: [{ type: 'bullets', items }] })
      writeSlide('closing', { content: [{ type: 'text', text: 'Almost nothing' }] })
      const out = join(base, 'shots')
      await runSnapshot({ dir, out, slides: 'intro,closing', json: true })

      const result = JSON.parse(stdout)
      expect(result.sheets).toEqual([join(out, 'sheet-partial-1.png')])
      expect(result.slides).toHaveLength(2)
      const [intro, closing] = result.slides
      expect(Object.keys(intro).sort()).toEqual(
        [
          'fillRatio',
          'fitScale',
          'file',
          'id',
          'index',
          'layout',
          'minFontPx',
          'overflowBlock',
          'overflowPx',
          'warnings',
          'wordCount',
        ].sort(),
      )
      expect(intro).toMatchObject({ id: 'intro', index: 1, layout: 'content', wordCount: 82 })
      expect(intro.overflowPx).toBeGreaterThan(0)
      expect(intro.overflowBlock).toEqual({ type: 'bullets', path: '0' })
      expect(closing).toMatchObject({ id: 'closing', index: 5, overflowPx: 0, wordCount: 2 })
      expect(closing.fillRatio).toBeLessThan(0.3)
      expect(closing.warnings).toHaveLength(1)
      for (const file of [...result.sheets, intro.file, closing.file]) {
        expect(readFileSync(file).subarray(1, 4).toString()).toBe('PNG')
      }
      expect(JSON.parse(readFileSync(join(out, 'report-partial.json'), 'utf-8'))).toEqual(result)
    },
  )
})
