import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { ContentBlock, Manifest, Slide } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import {
  findStaleOutputs,
  generateOutputs,
  listFiles,
  repoRoot,
  skillDir,
} from '../scripts/generate-skill.js'
import { loadProject } from './project.js'
import { validateProject, validateRoot } from './validate.js'

const markdown = listFiles(skillDir).filter((f) => f.endsWith('.md'))
const fences = markdown.flatMap((file) =>
  [...readFileSync(join(skillDir, file), 'utf-8').matchAll(/^```json\n([\s\S]*?)^```$/gm)].map(
    (m, i) => ({ name: `${file} #${i + 1}`, json: m[1]! }),
  ),
)

describe('skill', () => {
  it('is up to date (run "pnpm build && pnpm skill:generate" if this fails)', () => {
    expect(findStaleOutputs()).toEqual([])
  })

  it('has an example deck without any issues', async () => {
    const root = join(skillDir, 'assets/example-deck')
    expect(await validateRoot(root)).toEqual([])
    const { slides } = await loadProject(root)
    const layouts = new Set([...slides.values()].map((s) => s.layout))
    expect(layouts.size).toBeGreaterThanOrEqual(8)
    expect([...slides.values()].every((s) => s.slots && s.content.length === 0)).toBe(true)
  })

  it.each(fences)('$name is valid', async ({ json }) => {
    const value = JSON.parse(json)
    const project = await loadProject(join(skillDir, 'assets/example-deck'))
    if (value.slide_order) return void Manifest.parse(value)
    if (!value.type && !value.layout) return
    const slide = Slide.parse(
      value.type ? { id: 'x', content: [ContentBlock.parse(value)] } : value,
    )
    const issues = validateProject({
      ...project,
      slides: new Map([[slide.id, slide]]),
      manifest: Manifest.parse({ title: 'x', slide_order: [slide.id] }),
    })
    // The fragment is judged on its own, without its deck's paths and files.
    const ignored = new Set([
      'unknown-path',
      'asset-missing',
      ...(value.type ? ['source-missing'] : []),
      // The catalog example of this layout lists figures beside its chart.
      ...(value.id === 'one-third-right' ? ['numbers-as-bullets'] : []),
    ])
    expect(issues.filter((i) => !ignored.has(i.code))).toEqual([])
  })

  it('links only to files that exist', () => {
    const targets = markdown.flatMap((file) =>
      [...readFileSync(join(skillDir, file), 'utf-8').matchAll(/\]\((?!https?:|#)([^)#]+)/g)].map(
        (m) => join(skillDir, dirname(file), m[1]!),
      ),
    )
    expect(targets.length).toBeGreaterThan(8)
    expect(targets.filter((t) => !existsSync(t))).toEqual([])
  })

  it('has no em-dashes or en-dashes in skill, agents and generated docs', () => {
    const agents = join(repoRoot, 'plugin/agents')
    const paths = [
      ...generateOutputs().keys(),
      ...listFiles(agents).map((f) => join(agents, f)),
      join(repoRoot, 'tools/cli/templates/_shared/AGENTS.md'),
    ]
    const dashes = /[\u2013\u2014]/
    expect(paths.filter((p) => dashes.test(readFileSync(p, 'utf-8')))).toEqual([])
  })
})
