import { describe, expect, it } from 'vitest'
import { parseSlideFiles, unreadableFile } from './slide-files.js'

describe('parseSlideFiles', () => {
  it('keeps the good slides and says what is wrong with the others', () => {
    const { slides, unreadable } = parseSlideFiles({
      good: { id: 'good', title: 'Fine' },
      syntax: unreadableFile('Unexpected token at line 3'),
      typed: { id: 'typed', title: 5 },
      nameless: { title: 'No id' },
    })
    expect([...slides.keys()]).toEqual(['good'])
    expect([...unreadable.keys()]).toEqual(['syntax', 'typed', 'nameless'])
    expect(unreadable.get('syntax')?.[0]).toMatchObject({ code: 'json-invalid', slideId: 'syntax' })
    expect(unreadable.get('typed')).toEqual([
      {
        severity: 'error',
        code: 'slide-schema',
        slideId: 'typed',
        path: 'title',
        message: 'slides/typed.json: title expected string, got number',
      },
    ])
  })
})
