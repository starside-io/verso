import * as schema from '@starside-io/verso-schema'
import { Slide } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { defineLayout } from '../define.js'
import { html } from '../html.js'
import { buildRegistry } from '../registry.js'
import { renderDeck } from '../render.js'
import { validateSlide } from '../validate.js'
import { blockCatalog, commonBlockFields } from './catalog.js'
import { builtInComponents } from './index.js'

const registry = buildRegistry({
  builtIn: {
    layouts: [
      defineLayout({
        name: 'content',
        render: (_slide, ctx) => html`${ctx.blocks.map((b, i) => ctx.block(b, [i]))}`,
      }),
    ],
    components: builtInComponents,
  },
})

const blockSchema = (type: string): schema.z.ZodTypeAny => {
  const name = `${type.replace(/(?:^|-)(.)/g, (_, c: string) => c.toUpperCase())}Block`
  return (schema as unknown as Record<string, schema.z.ZodTypeAny>)[name]!
}

const examples = blockCatalog.flatMap(({ type, examples }) =>
  examples.map((example, i) => ({ name: `${type} example ${i + 1}`, type, example })),
)

const field = (type: string, name: string) =>
  blockCatalog.find((b) => b.type === type)?.fields.find((f) => f.name === name)

describe('block catalog', () => {
  it('covers every built-in component once', () => {
    expect(blockCatalog.map((b) => b.type).sort()).toEqual(
      builtInComponents.map((c) => c.name).sort(),
    )
  })

  it.each(blockCatalog)('$type: metadata is complete', (entry) => {
    for (const key of ['label', 'category', 'description', 'whenToUse', 'avoidWhen'] as const) {
      expect(entry[key].length).toBeGreaterThan(2)
    }
    expect(entry.examples.length).toBeGreaterThan(0)
    expect(entry.fields.every((f) => f.type && f.description)).toBe(true)
  })

  it.each(examples)('$name: parses with its schema and renders', ({ type, example }) => {
    expect(example.type).toBe(type)
    expect(blockSchema(type).safeParse(example)).toMatchObject({ success: true })

    const slide = Slide.parse({ id: 's', content: [example] })
    expect(validateSlide(slide, registry)).toEqual([])
    const deck = renderDeck({
      manifest: schema.Manifest.parse({
        title: 'T',
        theme: { name: 't', colors: { primary: '#111', secondary: '#555', classic: '#fff' } },
        slide_order: ['s'],
      }),
      slides: new Map([['s', slide]]),
      registry,
      pathId: 'full',
    })
    expect(deck.slides[0]!.html).toContain('class="verso-')
    expect(deck.slides[0]!.html).not.toContain('verso-unknown-block')
  })

  it('derives types, defaults and required flags from the schemas', () => {
    expect(field('heading', 'level')).toMatchObject({
      type: '1 | 2 | 3',
      required: false,
      default: 2,
    })
    expect(field('table', 'rows')).toMatchObject({ type: 'string[][]', required: true })
    expect(field('card', 'content')).toMatchObject({ type: 'ContentBlock[]', required: true })
    expect(field('bullets', 'items')?.type).toContain('children?: same shape[]')
    expect(commonBlockFields.map((f) => f.name)).toContain('path_include')
  })
})
