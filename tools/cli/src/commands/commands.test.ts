import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isBrowserAvailable } from '@starside-io/verso-build'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runBuild } from './build.js'
import { runInit } from './init.js'
import { runNewSlide } from './new.js'
import { runSchema } from './schema.js'
import { runSnapshot } from './snapshot.js'
import { runValidate } from './validate.js'

let base: string
let dir: string
let stdout: string
const realConsole = { log: console.log, info: console.info }

const readJson = (file: string) => JSON.parse(readFileSync(join(dir, file), 'utf-8'))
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

describe('init and new slide', () => {
  it('reference schemas that exist inside the project', async () => {
    await runNewSlide('extra', { dir })
    expect(existsSync(join(dir, readJson('deck.json').$schema))).toBe(true)
    for (const f of readdirSync(join(dir, 'slides'))) {
      const ref = readJson(`slides/${f}`).$schema
      expect(existsSync(join(dir, 'slides', ref)), f).toBe(true)
    }
    expect(readJson('deck.json').slide_order).toContain('extra')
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
})

describe('snapshot --json', () => {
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
      expect(result.sheets).toEqual([join(out, 'sheet-1.png')])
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
          'overflowPx',
          'warnings',
          'wordCount',
        ].sort(),
      )
      expect(intro).toMatchObject({ id: 'intro', index: 1, layout: 'content', wordCount: 82 })
      expect(intro.overflowPx).toBeGreaterThan(0)
      expect(closing).toMatchObject({ id: 'closing', index: 5, overflowPx: 0, wordCount: 2 })
      expect(closing.fillRatio).toBeLessThan(0.35)
      expect(closing.warnings).toHaveLength(1)
      for (const file of [...result.sheets, intro.file, closing.file]) {
        expect(readFileSync(file).subarray(1, 4).toString()).toBe('PNG')
      }
      expect(JSON.parse(readFileSync(join(out, 'report.json'), 'utf-8'))).toEqual(result)
    },
  )
})
