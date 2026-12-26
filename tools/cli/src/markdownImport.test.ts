import { describe, expect, it } from 'vitest'
import { parseMarkdownDeck } from './markdownImport.js'

const content = (body: string) => parseMarkdownDeck(`# T\n\n${body}`).slides[0]!.content

describe('markdown tables', () => {
  it('converts a GFM table with alignment', () => {
    expect(
      content('| Region | FY25 | Note |\n|:--|--:|---|\n| EMEA | 12 | a \\| b |\n| APAC | 9 |'),
    ).toEqual([
      {
        type: 'table',
        columns: [{ label: 'Region', align: 'left' }, { label: 'FY25', align: 'right' }, 'Note'],
        rows: [
          ['EMEA', '12', 'a | b'],
          ['APAC', '9', ''],
        ],
      },
    ])
  })

  it('accepts tables without outer pipes, right after a paragraph', () => {
    expect(content('Intro line\na | b\n:-: | ---\n1 | 2\n\nAfter')).toEqual([
      { type: 'text', text: 'Intro line' },
      { type: 'table', columns: [{ label: 'a', align: 'center' }, 'b'], rows: [['1', '2']] },
      { type: 'text', text: 'After' },
    ])
  })

  it('leaves pipes in prose and dividers alone', () => {
    expect(content('a | b is not a table')).toEqual([
      { type: 'text', text: 'a | b is not a table' },
    ])
    expect(content('x\n\n---\n\ny').map((b) => b.type)).toEqual(['text', 'divider', 'text'])
  })
})
