import type { ContentBlock } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { renderToString } from '../html.js'
import { inline, inlineToPlainText } from '../inline.js'
import type { ComponentDef, RenderContext } from '../types.js'
import { DriverTree } from './driver-tree.js'
import { Gantt, placeMilestones } from './gantt.js'
import { Matrix, placeLabels } from './matrix.js'
import { Table } from './table.js'

const EVIL = '<img src=x onerror=alert(1)>'
const draw = (component: ComponentDef<any>, block: ContentBlock | object): string =>
  renderToString(component.render(block, {} as RenderContext))

describe('Harvey balls', () => {
  it.each(['0', '25', '50', '75', '100'])('draws :harvey-%s:', (level) => {
    const out = inline(`Score :harvey-${level}: today`).value
    expect(out).toContain(`aria-label="${level}%"`)
    expect(out.includes('<path')).toBe(level !== '0')
    expect(out).toMatch(/^Score <svg.*<\/svg> today$/)
  })

  it('leaves escaped tokens, code and unknown levels as text', () => {
    for (const text of ['\\:harvey-50:', '`:harvey-50:`', ':harvey-60:']) {
      expect(inline(text).value).not.toContain('<svg')
    }
  })

  it('reads as a percentage in plain text', () => {
    expect(inlineToPlainText('**A** :harvey-75: or :harvey-0:')).toBe('A 75% or 0%')
  })

  it('centers a column of balls, with its label, and no other', () => {
    const out = draw(Table, {
      type: 'table',
      columns: ['Option', 'Score', 'Note'],
      rows: [
        ['A', ':harvey-50:', ':harvey-50: in part'],
        ['B', 'n/a', 'none'],
      ],
    })
    expect(out).toContain('data-align="center" class="">Score')
    expect(out).toContain('data-align="left" class="">Note')
  })
})

describe('table cells with several lines', () => {
  it('aligns a column of stacked numbers like any other numeric column', () => {
    const out = draw(Table, {
      type: 'table',
      columns: ['Phase', 'Plan', 'What'],
      rows: [
        ['One', '', 'Decision'],
        ['Two', '50%\n6%\n30', 'Share\n8%'],
      ],
    })
    expect(out).toContain('data-align="right" class="">Plan')
    expect(out).toContain('data-align="left" class="">What')
    expect(out.match(/<br>/g)).toHaveLength(3)
  })
})

describe('matrix', () => {
  const axis = { label: 'Ease' }
  const matrix = {
    type: 'matrix',
    x_axis: axis,
    y_axis: { label: 'Value', high: 'Much' },
    quadrants: { top_right: 'Do **first**' },
    items: [{ label: 'A', x: 0.25, y: 0.9 }],
  }

  it('places items from the bottom left and names the ends of the axes', () => {
    const out = draw(Matrix, matrix)
    expect(out).toContain('style="left:25%;top:10%"')
    expect(out).toContain('<span>Much</span>')
    expect(out).toContain('<span>Low</span>')
    expect(out).toContain('Do <strong>first</strong>')
    expect(out).toContain('A (Ease 25%, Value 90%)')
    expect(out).not.toContain('data-focus')
  })

  it('dims the other items when one is highlighted', () => {
    const items = [...matrix.items, { label: 'B', x: 0.5, y: 0.5, highlight: true }]
    const out = draw(Matrix, { ...matrix, items })
    expect(out).toContain('data-focus')
    expect(out.match(/is-highlight/g)).toHaveLength(1)
  })

  it('turns labels away from the edge and from their neighbours', () => {
    const { sides } = placeLabels([
      { label: 'At the right edge', x: 0.98, y: 0.8 },
      { label: 'Left one of two', x: 0.4, y: 0.3 },
      { label: 'Right one of two', x: 0.47, y: 0.3 },
    ])
    expect(sides).toEqual(['left', 'left', 'right'])
  })

  it('moves the name of a quadrant when a dot sits in its corner', () => {
    const names = (x: number) =>
      placeLabels([{ label: 'A', x, y: 1 }], { top_left: 'Big bets' }).names[0]?.inner
    expect(names(0.02)).toBe(true)
    expect(names(0.7)).toBe(false)
  })
})

describe('gantt', () => {
  const gantt = {
    type: 'gantt',
    columns: ['Q1', 'Q2', 'Q3', 'Q4'],
    workstreams: [
      {
        label: 'Build',
        rows: [
          { label: 'Line', start: 'Q1', end: 'Q2', tone: 'primary' },
          { label: 'Test', milestones: [{ at: 'Q3', label: 'Passed' }] },
        ],
      },
      { label: 'Run', rows: [{ label: 'Peak', start: 3, end: 3.5 }] },
    ],
  }

  it('draws bars and milestones on the scale', () => {
    const out = draw(Gantt, gantt)
    expect(out).toContain('--cols:4;--rows:3')
    expect(out).toContain('data-tone="primary" role="img" aria-label="Q1 to Q2"')
    expect(out).toContain('style="left:0%;width:50%"')
    expect(out).toContain('style="left:75%;width:12.5%"')
    expect(out).toContain('--at:0.625')
    expect(out).toContain('grid-row:2 / span 2')
    expect(out).not.toContain('verso-gantt-today')
  })

  it('draws the today line and the legend, and no empty workstream column', () => {
    const out = draw(Gantt, {
      ...gantt,
      workstreams: [{ rows: gantt.workstreams[0]?.rows }],
      today: { at: 1 },
      legend: [{ label: 'Preparation' }],
    })
    expect(out).toContain('<b>Today</b>')
    expect(out).toContain('</i>Preparation')
    expect(out).not.toContain('verso-gantt-stream')
  })

  it('puts milestone labels beside the bar and clear of today, else on lines below', () => {
    const place = (bar: [number, number], at: number[], today?: number) =>
      placeMilestones(
        bar,
        at.map((a) => ({ at: a, label: 'Review passed' })),
        today,
      ).map((m) => [m.side, m.lane])
    expect(place([0, 0.5], [0.5])).toEqual([['right', 0]])
    expect(place([0.5, 0.9], [0.5])).toEqual([['left', 0]])
    expect(place([0.1, 0.2], [0.5], 0.55)).toEqual([['left', 0]])
    expect(place([0, 1], [0.4, 0.45, 1])).toEqual([
      ['below', 0],
      ['below', 1],
      ['below', 0],
    ])
  })
})

describe('driver tree', () => {
  const tree = {
    type: 'driver-tree',
    root: {
      label: 'Profit',
      value: '$15M',
      operator: '-',
      children: [
        { label: 'Revenue', operator: '*', children: [{ label: 'Price' }, { label: 'Volume' }] },
        { label: 'Cost', value: '$155M', delta: '-3%', tone: 'accent' },
      ],
    },
  }

  it('nests the levels and draws the operators', () => {
    const out = draw(DriverTree, tree)
    expect(out).toContain('--levels:3')
    expect(out.match(/verso-tree-node/g)).toHaveLength(5)
    expect(out.match(/verso-tree-children/g)).toHaveLength(2)
    expect(out).toContain('aria-label="difference of">\u2212</li>')
    expect(out).toContain('aria-label="product of">\u00d7</li>')
    expect(out).toContain('data-tone="accent"')
    expect(out).toContain('\u22123%')
  })

  it('gives siblings the same two lines, whatever figures they have', () => {
    const root = {
      label: 'a',
      children: [{ label: 'b', value: '$2', delta: '+1' }, { label: 'c' }],
    }
    const out = draw(DriverTree, { type: 'driver-tree', root })
    // The root has no figures and no siblings, so it stays one line.
    expect(out.match(/verso-tree-figures/g)).toHaveLength(2)
    expect(out).toMatch(/--figures:[\d.]+em/)
  })

  it('draws no operator for a single child', () => {
    const root = { label: 'a', operator: '+', children: [{ label: 'b' }] }
    expect(draw(DriverTree, { type: 'driver-tree', root })).not.toContain('operator')
  })
})

describe('consulting blocks, bad input', () => {
  it.each([
    [Matrix, { type: 'matrix' }, 'This matrix cannot be drawn'],
    [Gantt, { type: 'gantt', columns: ['a'], workstreams: [] }, 'This gantt cannot be drawn'],
    [DriverTree, { type: 'driver-tree' }, 'This driver tree cannot be drawn'],
  ])('explains itself instead of throwing', (component, block, message) => {
    expect(draw(component, block)).toContain(message)
  })

  it('escapes every text', () => {
    const axis = { label: EVIL, low: EVIL, high: EVIL }
    const out = [
      draw(Matrix, {
        type: 'matrix',
        x_axis: axis,
        y_axis: axis,
        quadrants: { top_left: EVIL },
        items: [{ label: `${EVIL}"`, x: 0, y: 0 }],
      }),
      draw(Gantt, {
        type: 'gantt',
        columns: [EVIL, 'b'],
        workstreams: [
          {
            label: EVIL,
            rows: [{ label: EVIL, start: EVIL, end: 'b', milestones: [{ at: 1, label: EVIL }] }],
          },
        ],
        today: { at: 1, label: EVIL },
        legend: [{ label: EVIL }],
      }),
      draw(DriverTree, {
        type: 'driver-tree',
        root: { label: EVIL, value: EVIL, delta: EVIL, children: [{ label: EVIL }] },
      }),
    ].join('')
    expect(out).not.toContain('<img')
  })
})
