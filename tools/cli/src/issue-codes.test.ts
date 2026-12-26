import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { ISSUE_CODES } from './issue-codes.js'

const SOURCES = ['./validate.ts', './project.ts', '../../../packages/runtime/src/validate.ts']

// Codes are written as `code: 'x'`, as the first argument of `issue(...)`, or
// as an argument of `addSchemaIssues(...)`. All share the kebab-case shape.
const KEBAB =
  /(?:code: |state === 'missing' \? |: |issue\(\s*|addSchemaIssues\([^)]*?, )'([a-z]+(?:-[a-z]+)+)'/g

it('lists exactly the codes the validators report', () => {
  const found = new Set<string>()
  for (const file of SOURCES) {
    const text = readFileSync(new URL(file, import.meta.url), 'utf-8')
    for (const [, code] of text.matchAll(KEBAB)) found.add(code!)
  }
  expect(ISSUE_CODES.map((c) => c.code).sort()).toEqual([...found].sort())
})
