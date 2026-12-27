import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { type DeckIssue, toReport } from './issues.js'
import { validateRoot } from './validate.js'

const created: string[] = []
afterEach(() => {
  for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** Write a project from `{ relativePath: contents }` (objects become JSON). */
const project = (files: Record<string, unknown>): string => {
  const root = mkdtempSync(join(tmpdir(), 'verso-validate-'))
  created.push(root)
  for (const [name, contents] of Object.entries(files)) {
    const file = join(root, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, typeof contents === 'string' ? contents : JSON.stringify(contents))
  }
  return root
}

const text = { type: 'text', text: 'Hello' }

/** A project with a manifest listing exactly the given slides. */
const deck = (
  slides: Array<Record<string, unknown> & { id: string }>,
  manifest: Record<string, unknown> = {},
  extra: Record<string, unknown> = {},
): string =>
  project({
    'deck.json': { title: 'T', slide_order: slides.map((s) => s.id), ...manifest },
    ...Object.fromEntries(slides.map((s) => [`slides/${s.id}.json`, { content: [text], ...s }])),
    ...extra,
  })

const find = (issues: DeckIssue[], code: string): DeckIssue => {
  const issue = issues.find((i) => i.code === code)
  expect(issue, `expected ${code} in ${JSON.stringify(issues)}`).toBeDefined()
  return issue!
}

describe('validateRoot', () => {
  it('accepts a valid deck', async () => {
    const root = deck([{ id: 'a', title: 'One plain claim' }], {}, { 'slides/.keep': '' })
    expect(await validateRoot(root)).toEqual([])
  })

  it.each(['minimal', 'branded', 'inline-theme', 'multi-path', 'layouts-gallery', 'extended'])(
    'accepts the bundled "%s" template',
    async (name) => {
      const here = dirname(fileURLToPath(import.meta.url))
      const issues = await validateRoot(resolve(here, '../templates', name))
      expect(issues.filter((i) => i.severity === 'error')).toEqual([])
    },
  )

  it('reports a missing manifest', async () => {
    expect(find(await validateRoot(project({})), 'manifest-missing').severity).toBe('error')
  })

  it('locates invalid JSON', async () => {
    const root = project({ 'deck.json': '{\n  "title": "T",\n}' })
    const issue = find(await validateRoot(root), 'json-invalid')
    expect(issue.message).toContain('line 2, column 15')
  })

  it('explains manifest schema errors with their JSON path', async () => {
    const root = project({ 'deck.json': { title: 'T', paths: { sales: { color: 'red' } } } })
    const issue = find(await validateRoot(root), 'manifest-schema')
    expect(issue.path).toBe('paths.sales.label')
    expect(issue.message).toContain('is required')
  })

  it('names the accepted types when no union branch fits', async () => {
    const root = project({ 'deck.json': { title: 'T', slide_order: [3] } })
    const issue = find(await validateRoot(root), 'manifest-schema')
    expect(issue.message).toBe('deck.json: slide_order[0] expected string or object, got number')
  })

  it('reports a slide that does not match the schema once', async () => {
    const issues = await validateRoot(deck([{ id: 'a', title: 3 }]))
    expect(issues.map((i) => [i.code, i.slideId, i.path])).toEqual([['slide-schema', 'a', 'title']])
  })

  it('includes the layout rules of the runtime', async () => {
    const issues = await validateRoot(
      deck([
        { id: 'few', layout: 'two-col' },
        { id: 'none', layout: 'two-col', content: [] },
        { id: 'nope', layout: 'nope', content: [{ type: 'wat' }] },
        { id: 'slot', layout: 'two-col', content: [], slots: { left: [text], rihgt: [text] } },
      ]),
    )
    expect(issues.map((i) => [i.code, i.slideId, i.path])).toEqual([
      ['content-too-few-blocks', 'few', 'content'],
      ['content-too-few-blocks', 'none', 'content'],
      ['unknown-layout', 'nope', 'layout'],
      ['unknown-block-type', 'nope', 'content[0]'],
      ['unknown-slot', 'slot', 'slots.rihgt'],
      ['slot-too-few-blocks', 'slot', 'slots.right'],
    ])
  })

  it('checks blocks in slots like blocks in content', async () => {
    const left = [
      { type: 'panel', content: [{ type: 'image', src: 'gone.png' }] },
      { type: 'bullets', items: ['x'.repeat(141), ...Array(6).fill('ok')] },
      { type: 'heading' },
      { type: 'card', content: [{ type: 'wat', path_include: ['typo'] }] },
    ]
    const issues = await validateRoot(
      deck([
        { id: 'a', layout: 'two-col', content: [], slots: { left, right: [text] } },
        { id: 'b', layout: 'content', content: [], slots: { body: [] } },
      ]),
    )
    expect(issues.filter((i) => i.slideId === 'a').map((i) => [i.code, i.path])).toEqual([
      ['block-schema', 'slots.left[2].text'],
      ['asset-missing', 'slots.left[0].content[0].src'],
      ['bullets-too-many', 'slots.left[1].items'],
      ['bullet-too-long', 'slots.left[1].items[0]'],
      ['unknown-block-type', 'slots.left[3].content[0]'],
      ['unknown-path', 'slots.left[3].content[0]'],
    ])
    // One problem, one issue: whichever of the two applies, never both.
    expect(issues.filter((i) => i.slideId === 'b')).toHaveLength(1)
  })

  it('reports known blocks that only parse as custom blocks', async () => {
    const issues = await validateRoot(
      deck([{ id: 'a', content: [{ type: 'card', content: [{ type: 'bullets' }] }] }]),
    )
    expect(issues.filter((i) => i.code === 'block-schema')).toHaveLength(1)
    expect(find(issues, 'block-schema').path).toBe('content[0].content[0].items')
  })

  it('reports theme schema errors and unresolvable themes', async () => {
    const issues = await validateRoot(
      deck([{ id: 'a' }], { theme: 'brand' }, { 'themes/brand.json': { name: 'brand' } }),
    )
    expect(find(issues, 'theme-schema').path).toBe('colors')
    expect(find(issues, 'theme-not-found').hint).toContain('verso-slate')
  })

  it('reports ids that do not match the filename, and duplicates', async () => {
    const root = project({
      'deck.json': { title: 'T', slide_order: ['a', 'other'] },
      'slides/a.json': { id: 'a', content: [text] },
      'slides/b.json': { id: 'a', content: [text] },
      'slides/c.json': { id: 'other', content: [text] },
    })
    const issues = await validateRoot(root)
    expect(find(issues, 'slide-id-duplicate').slideId).toBe('a')
    expect(find(issues, 'slide-id-mismatch').slideId).toBe('other')
  })

  it('compares slide_order with the files on disk', async () => {
    const issues = await validateRoot(
      deck([{ id: 'a' }, { id: 'b' }], { slide_order: ['a', 'ghost', 'a'] }),
    )
    expect(find(issues, 'missing-slide')).toMatchObject({
      severity: 'error',
      slideId: 'ghost',
    })
    expect(find(issues, 'orphan-slide')).toMatchObject({ severity: 'warning', slideId: 'b' })
    expect(find(issues, 'slide-order-duplicate').path).toBe('slide_order[2]')
    expect(issues).toHaveLength(3)
  })

  it('checks local assets, including nested ones, and ignores remote ones', async () => {
    const image = (src: string) => ({ type: 'image', src })
    const issues = await validateRoot(
      deck(
        [
          {
            id: 'a',
            content: [
              image('assets/ok.png'),
              image('/assets/my%20pic.png'),
              image('https://example.com/x.png'),
              image('data:image/png;base64,AA=='),
              image('{{logo}}'),
              image('../secret.png'),
              { type: 'panel', content: [{ type: 'card', content: [image('gone.png')] }] },
            ],
          },
        ],
        {},
        { 'assets/ok.png': 'x', 'assets/my pic.png': 'x' },
      ),
    )
    expect(issues.map((i) => [i.code, i.path])).toEqual([
      ['asset-outside-project', 'content[5].src'],
      ['asset-missing', 'content[6].content[0].content[0].src'],
    ])
  })

  it('warns about unknown path ids on slides and blocks', async () => {
    const issues = await validateRoot(
      deck(
        [
          {
            id: 'a',
            path_include: ['pm', 'full', 'typo'],
            content: [{ ...text, path_exclude: ['nah'] }],
          },
        ],
        { paths: { pm: { label: 'PM' } } },
      ),
    )
    expect(issues.map((i) => i.path)).toEqual(['path_include', 'content[0]'])
    expect(toReport(issues).ok).toBe(true)
    expect(toReport(issues, true).ok).toBe(false)
  })

  it('warns about empty slides unless the title is the content', async () => {
    const issues = await validateRoot(
      deck([
        { id: 'a', title: 'One plain claim', content: [] },
        { id: 'b', title: 'B', layout: 'section', content: [] },
        { id: 'c', layout: 'cover', content: [] },
      ]),
    )
    expect(issues.map((i) => [i.code, i.slideId])).toEqual([
      ['slide-empty', 'a'],
      ['slide-empty', 'c'],
    ])
  })

  it('warns about overlong text', async () => {
    const bullets = { type: 'bullets', items: ['x'.repeat(141), ...Array(6).fill('ok')] }
    const issues = await validateRoot(
      deck([
        { id: 'a', title: `${'x '.repeat(45)}x`, content: [bullets] },
        {
          id: 'b',
          title: `${'x '.repeat(44)}xx`,
          content: [{ type: 'bullets', items: Array(6).fill('x') }],
        },
      ]),
    )
    expect(issues.map((i) => i.code)).toEqual([
      'title-too-long',
      'bullets-too-many',
      'bullet-too-long',
    ])
    expect(issues.every((i) => i.slideId === 'a' && i.severity === 'warning')).toBe(true)
  })

  it('warns when one layout dominates or repeats', async () => {
    const layouts = ['content', 'content', 'content', 'hero', 'content', 'quote']
    const issues = await validateRoot(deck(layouts.map((layout, i) => ({ id: `s${i}`, layout }))))
    expect(find(issues, 'layout-overused').message).toContain('4 of 6')
    expect(find(issues, 'layout-repeated')).toMatchObject({ slideId: 's0', path: 'layout' })
  })

  it('judges repeated layouts by what each path shows', async () => {
    const root = deck(
      [
        { id: 'a', path_include: ['x'] },
        { id: 'b', path_include: ['y'] },
        { id: 'c', path_include: ['x'] },
      ],
      { paths: { x: { label: 'X' }, y: { label: 'Y' } } },
    )
    expect(await validateRoot(root)).toEqual([])
  })

  it('loads a TypeScript config with .js specifiers and knows its layouts', async () => {
    const root = deck(
      [{ id: 'a', layout: 'mine' }],
      {},
      {
        'verso.config.ts': `import { defineConfig } from '@starside-io/verso-runtime'
import { mine } from './layouts/mine.js'
export default defineConfig({ layouts: [mine] })`,
        'layouts/mine.ts': `import { defineLayout, html } from '@starside-io/verso-runtime'
export const mine = defineLayout({ name: 'mine', render: (s: { id: string }) => html\`\${s.id}\` })`,
      },
    )
    expect(await validateRoot(root)).toEqual([])
  })

  it('reports a broken config without blaming the custom types it defines', async () => {
    const root = deck(
      [{ id: 'a', layout: 'mine' }],
      {},
      { 'verso.config.ts': 'throw new Error("boom")' },
    )
    const issues = await validateRoot(root)
    expect(issues.map((i) => i.code)).toEqual(['config-load-failed'])
    expect(issues[0]!.message).toContain('boom')
  })

  it('names unknown icons, wherever they are used, with alternatives', async () => {
    const issues = await validateRoot(
      deck([
        {
          id: 'a',
          title: 'One plain claim',
          content: [
            { type: 'icon', name: 'truck' },
            {
              type: 'card',
              icon: 'shield-chek',
              content: [
                {
                  type: 'bullets',
                  items: ['x', { text: 'y', children: [{ text: 'z', icon: 'rokcet' }] }],
                },
              ],
            },
          ],
        },
      ]),
    )
    expect(issues.map((i) => [i.code, i.path])).toEqual([
      ['unknown-icon', 'content[1].icon'],
      ['unknown-icon', 'content[1].content[0].items[1].children[0].icon'],
    ])
    expect(issues[0]!.hint).toContain('shield-check')
    expect(issues[1]!.hint).toContain('rocket')
  })

  it('asks for a source on slides with data, from the slide or the chart', async () => {
    const table = { type: 'table', columns: ['A'], rows: [['1']] }
    const chart = {
      type: 'chart',
      kind: 'bar',
      categories: ['a'],
      series: [{ name: 's', values: [1] }],
    }
    const issues = await validateRoot(
      deck([
        { id: 'bare', content: [table] },
        { id: 'nested', content: [{ type: 'panel', content: [chart] }] },
        { id: 'tree', content: [{ type: 'driver-tree', root: { label: 'Profit' } }] },
        { id: 'slide', source: 'Ledger', content: [table, chart] },
        { id: 'chart', content: [{ ...chart, source: 'Ledger' }] },
      ]),
    )
    expect(
      issues.filter((i) => i.code !== 'layout-repeated').map((i) => [i.code, i.slideId]),
    ).toEqual([
      ['source-missing', 'bare'],
      ['source-missing', 'nested'],
      ['source-missing', 'tree'],
    ])
  })

  it('accepts the source of a chart in place of the source of the slide', async () => {
    const chart = {
      type: 'chart',
      kind: 'bar',
      categories: ['a'],
      series: [{ name: 's', values: [1] }],
    }
    const table = { type: 'table', columns: ['A'], rows: [['1']] }
    const root = deck([{ id: 'a', content: [table, { ...chart, source: 'Ledger' }] }])
    expect(await validateRoot(root)).toEqual([])
  })

  it('adds up driver trees, within rounding', async () => {
    const tree = (value: string, operator: string | undefined, ...values: string[]) => ({
      content: [
        {
          type: 'driver-tree',
          root: {
            label: 'Root',
            value,
            ...(operator ? { operator } : {}),
            children: values.map((v, i) => ({ label: `Part ${i}`, value: v })),
          },
        },
      ],
      source: 'x',
    })
    const issues = await validateRoot(
      deck([
        { id: 'wrong', ...tree('$10M', '+', '$4M', '$8M') },
        { id: 'wrong-scale', ...tree('$1.2B', '+', '$700M', '$300M') },
        { id: 'wrong-minus', ...tree('5%', '-', '18%', '9%') },
        { id: 'exact', ...tree('$5.57', '+', '$1.42', '$4.15') },
        { id: 'rounded', ...tree('$10M', '+', '$3.4M', '$6.2M') },
        { id: 'negative', ...tree('$3M', '+', '$5M', '-$2M') },
        { id: 'product', ...tree('$10M', '*', '$4M', '3') },
        { id: 'units', ...tree('$10M', '+', '$4M', '3 sites') },
        { id: 'open', ...tree('$10M', undefined, '$4M', '$3M') },
        { id: 'text', ...tree('About $10M', '+', '$4M', '$3M') },
      ]),
    )
    expect(
      issues.filter((i) => i.code === 'driver-tree-mismatch').map((i) => [i.slideId, i.path]),
    ).toEqual([
      ['wrong-minus', 'content[0].root.value'],
      ['wrong-scale', 'content[0].root.value'],
      ['wrong', 'content[0].root.value'],
    ])
  })

  it('adds up the money above a total row', async () => {
    const table = (rows: string[][], total_row = true) => ({
      content: [{ type: 'table', columns: rows[0]!.map((_, i) => `c${i}`), rows, total_row }],
      source: 'x',
    })
    const issues = await validateRoot(
      deck([
        {
          id: 'wrong',
          ...table([
            ['A', '$0.4M'],
            ['B', '$0.9M'],
            ['**Total**', '**$1.9M**'],
          ]),
        },
        {
          id: 'right',
          ...table([
            ['A', '$0.4M'],
            ['B', '$0.9M'],
            ['Total', '$1.3M'],
          ]),
        },
        {
          id: 'unit-cost',
          ...table([
            ['A', '$4.10'],
            ['B', '$5.90'],
            ['Total', '$4.71'],
          ]),
        },
        {
          id: 'months',
          ...table([
            ['A', '3 months'],
            ['B', '6 months'],
            ['Total', '12 months'],
          ]),
        },
        {
          id: 'net',
          ...table([
            ['Gain', '$5M'],
            ['Cost', '$2M'],
            ['Net', '$9M'],
          ]),
        },
        {
          id: 'subtotal',
          ...table([
            ['A', '$1M'],
            ['Subtotal', '$1M'],
            ['B', '$2M'],
            ['Total', '$3M'],
          ]),
        },
        {
          id: 'gap',
          ...table([
            ['A', '$1M'],
            ['B', 'Open'],
            ['Total', '$3M'],
          ]),
        },
        {
          id: 'plain',
          ...table(
            [
              ['A', '$1M'],
              ['B', '$1M'],
              ['Total', '$3M'],
            ],
            false,
          ),
        },
      ]),
    )
    expect(
      issues.filter((i) => i.code === 'table-total-mismatch').map((i) => [i.slideId, i.path]),
    ).toEqual([['wrong', 'content[0].rows[2][1]']])
  })

  it('expects a donut in percent to be whole', async () => {
    const donut = (unit: string, ...values: number[]) => ({
      content: [
        {
          type: 'chart',
          kind: 'donut',
          categories: values.map((_, i) => `c${i}`),
          series: [{ name: 's', values }],
          unit,
        },
      ],
      source: 'x',
    })
    const issues = await validateRoot(
      deck([
        { id: 'short', ...donut('%', 54, 31, 5) },
        { id: 'whole', ...donut('%', 54, 31, 15) },
        { id: 'rounded', ...donut('%', 33, 33, 33) },
        { id: 'money', ...donut('$M', 54, 31) },
      ]),
    )
    expect(issues.filter((i) => i.code === 'donut-not-whole').map((i) => i.slideId)).toEqual([
      'short',
    ])
  })

  it('flags topic titles, but not short titles where they belong', async () => {
    const titles: Array<[title: string, layout?: string]> = [
      ['Risks'],
      ['Next & steps'],
      ['Three risks remain'],
      ['We won.'],
      ['{{deckTitle}}'],
      ['\u98a8\u9669\u53ef\u63a7'],
      ['Appendix', 'section'],
      ['Thanks', 'closing'],
      ['Agenda', 'agenda'],
      ['Onwards', 'hero'],
    ]
    const root = deck(
      titles.map(([title, layout = 'content'], i) => ({ id: `s${i}`, title, layout })),
      { footer: {} },
    )
    const flagged = (await validateRoot(root)).filter((i) => i.code === 'title-not-sentence')
    expect(flagged.map((i) => [i.slideId, i.path])).toEqual([
      ['s0', 'title'],
      ['s1', 'title'],
    ])
  })

  it('flags lists that are mostly labelled figures', async () => {
    const list = (id: string, items: unknown[]) => ({ id, content: [{ type: 'bullets', items }] })
    const root = deck([
      list('labels', ['Rent: $1.42 against $0.78', 'Labour: \u20ac0.96', 'Fuel falls']),
      list('pairs', ['4 hubs instead of 7', '58% used, 86% planned', { text: '12 of 40 sites' }]),
      list('bold', ['**91%** on time', '**\u20ac41** basket', 'Peaks need more couriers']),
      list('short', ['Rent: 1', 'Labour: 2']),
      list('half', ['Rent: 1', 'Labour: 2', 'Fuel falls', 'Tolls stay']),
      list('dates', ['**2027:** Lyon (32 stores)', '**2028:** Turin (32)', 'Weeks 1 to 3: train']),
      list('single', ['$44M capital spend', '4% lower cost by 2028', 'No closures in week 26']),
      list(
        'sentences',
        Array(3).fill(
          'The programme saves $31M a year against a one-off spend of $19M, so it pays back in eight months.',
        ),
      ),
    ])
    const flagged = (await validateRoot(root)).filter((i) => i.code === 'numbers-as-bullets')
    expect(flagged.map((i) => i.slideId)).toEqual(['bold', 'labels', 'pairs'])
    expect(flagged[0]).toMatchObject({ path: 'content[0].items', severity: 'warning' })
  })

  it('flags kickers that change on nearly every slide', async () => {
    const headers = (list: string[], layout = 'content') =>
      deck(
        list.map((header, i) => ({ id: `s${i}`, layout, header })),
        { footer: {} },
      )
    const flagged = async (root: string) =>
      (await validateRoot(root)).some((i) => i.code === 'kicker-inconsistent')
    expect(await flagged(headers(['a', 'b', 'c', 'd', 'e', 'f', 'a', 'A']))).toBe(true)
    expect(await flagged(headers(['a', 'a', 'c', 'd', 'e', 'c', 'a', 'a']))).toBe(false)
    expect(await flagged(headers(['a', 'b', 'c', 'd', 'e', 'f', 'g']))).toBe(false)
    expect(await flagged(headers([...'abcdefgh'], 'section'))).toBe(false)
  })

  it('counts the items an agenda title promises', async () => {
    const flagged = async (
      title: string,
      items: string[],
      manifest: Record<string, unknown> = {},
      block: Record<string, unknown> = {},
    ) => {
      const content = items.length ? [{ type: 'bullets', items, ...block }] : []
      const root = deck([{ id: 'a', layout: 'agenda', title, content }], manifest)
      return (await validateRoot(root)).filter((i) => i.code === 'agenda-count-mismatch')
    }
    const three = ['Why now?', 'Which sites?', 'What next?']
    const [issue] = await flagged('Four questions for today', three)
    expect(issue).toMatchObject({ slideId: 'a', path: 'title', severity: 'warning' })
    expect(issue?.message).toContain('lists 3')
    expect(await flagged('We settle 5 open topics today', three)).toHaveLength(1)
    for (const title of [
      'Three questions for today',
      'Four decisions in 60 minutes',
      'Two questions and one topic, or 3 items',
      'Three of five topics are new',
      'What the board has to settle',
    ]) {
      expect(await flagged(title, three), title).toEqual([])
    }
    // What a list shows may depend on the path.
    const board = { paths: { board: { label: 'Board' } } }
    expect(
      await flagged('Four questions for today', three, board, { path_include: ['board'] }),
    ).toEqual([])
    // Without a list the section markers are the agenda.
    const slide_order = [
      'a',
      { type: 'section', id: 'why', title: 'Why now' },
      { type: 'section', id: 'how', title: 'How' },
    ]
    expect(await flagged('Three parts', [], { slide_order })).toHaveLength(1)
    expect(await flagged('Two parts', [], { slide_order })).toEqual([])
  })

  it('asks for a footer on decks of six slides or more', async () => {
    const layouts = ['content', 'title-only', 'content', 'title-only', 'content', 'title-only']
    const slides = layouts.map((layout, i) => ({
      id: `s${i}`,
      title: 'One plain claim',
      layout,
      content: layout === 'content' ? [text] : [],
    }))
    const codes = async (root: string) => (await validateRoot(root)).map((i) => i.code)
    expect(await codes(deck(slides))).toEqual(['footer-missing'])
    expect(await codes(deck(slides, { footer: {} }))).toEqual([])
    expect(await codes(deck(slides.slice(1)))).toEqual([])
  })
})
