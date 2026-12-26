import { describe, expect, it } from 'vitest'
import { findJsonError } from './json-position.js'

describe('findJsonError', () => {
  it.each(['{}', '[]', ' [1, -2.5e3, "a\\n\\u00e9", null, true, {"a": {"b": []}}]\n', '"x"', '0'])(
    'accepts %s',
    (text) => {
      expect(() => JSON.parse(text)).not.toThrow()
      expect(findJsonError(text)).toBeUndefined()
    },
  )

  it.each([
    ['', 1, 1, 'end of file'],
    ['{\n  "a": 1\n  "b": 2\n}', 3, 3, 'Expected "," or "}"'],
    ['{"a": [1, 2,]}', 1, 12, 'Trailing comma after the last item'],
    ['{a: 1}', 1, 2, 'double-quoted property name'],
    ['{"a" 1}', 1, 6, 'Expected ":"'],
    ['{"a": "x\ny"}', 1, 9, 'Unescaped line break'],
    ['{"a": "\\x"}', 1, 8, 'Invalid escape'],
    ['{"a": "x', 1, 7, 'Unterminated string'],
    ['{"a": 01}', 1, 8, 'Expected "," or "}"'],
    ['{"a": 1} x', 1, 10, 'Expected end of file'],
    ["{'a': 1}", 1, 2, 'double-quoted property name'],
  ])('locates the error in %j', (text, line, column, message) => {
    expect(() => JSON.parse(text)).toThrow()
    expect(findJsonError(text)).toMatchObject({
      line,
      column,
      message: expect.stringContaining(message),
    })
  })
})
