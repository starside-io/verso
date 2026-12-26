export interface JsonError {
  message: string
  /** 1-based. */
  line: number
  /** 1-based. */
  column: number
}

class Failure extends Error {
  constructor(
    message: string,
    readonly offset: number,
  ) {
    super(message)
  }
}

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
const WHITESPACE = /[ \t\r\n]*/y

/**
 * Find the first syntax error in a JSON document, or undefined when it is
 * valid. JSON.parse only includes a position in some of its messages, and which
 * ones depends on the Node version, so we locate the error ourselves.
 */
export const findJsonError = (text: string): JsonError | undefined => {
  let pos = 0

  const match = (re: RegExp): boolean => {
    re.lastIndex = pos
    const m = re.exec(text)
    if (!m) return false
    pos += m[0].length
    return true
  }
  const fail = (expected: string): never => {
    const found = pos >= text.length ? 'end of file' : JSON.stringify(text[pos])
    throw new Failure(`Expected ${expected} but found ${found}`, pos)
  }

  const string = (): void => {
    const start = pos
    pos++
    while (text[pos] !== '"') {
      const ch = text[pos]
      if (ch === undefined) throw new Failure('Unterminated string', start)
      if (ch < ' ') {
        throw new Failure('Unescaped line break or control character inside a string', pos)
      }
      if (ch === '\\') {
        const escapeSequence = /\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4})/y
        if (!match(escapeSequence)) throw new Failure('Invalid escape sequence in a string', pos)
      } else {
        pos++
      }
    }
    pos++
  }

  const list = (close: string, noun: string, item: () => void): void => {
    pos++
    match(WHITESPACE)
    if (text[pos] === close) {
      pos++
      return
    }
    for (;;) {
      item()
      match(WHITESPACE)
      if (text[pos] === close) {
        pos++
        return
      }
      if (text[pos] !== ',') fail(`"," or "${close}"`)
      const comma = pos
      pos++
      match(WHITESPACE)
      if (text[pos] === close) throw new Failure(`Trailing comma after the last ${noun}`, comma)
    }
  }

  const value = (): void => {
    match(WHITESPACE)
    const ch = text[pos]
    if (ch === '{') {
      list('}', 'property', () => {
        if (text[pos] !== '"') fail('a double-quoted property name')
        string()
        match(WHITESPACE)
        if (text[pos] !== ':') fail('":"')
        pos++
        value()
      })
    } else if (ch === '[') {
      list(']', 'item', value)
    } else if (ch === '"') {
      string()
    } else if (!match(/true|false|null/y) && !match(NUMBER)) {
      fail('a JSON value')
    }
  }

  try {
    value()
    match(WHITESPACE)
    if (pos < text.length) fail('end of file')
    return undefined
  } catch (err) {
    if (!(err instanceof Failure)) throw err
    const before = text.slice(0, err.offset).split('\n')
    return {
      message: err.message,
      line: before.length,
      column: before[before.length - 1]!.length + 1,
    }
  }
}
