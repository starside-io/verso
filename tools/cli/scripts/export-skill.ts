// Copies the skill to another directory, such as a separate skill repository:
//
//   pnpm skill:export <targetDir>
//
// Replaces SKILL.md, references/ and assets/ there and leaves other files alone.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { findStaleOutputs, listFiles, skillDir } from './generate-skill.js'

const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}

const arg = process.argv.slice(2).find((a) => a !== '--')
if (!arg) fail('Usage: pnpm skill:export <targetDir>')
// pnpm runs scripts from the package folder; INIT_CWD is where the user is.
const target = resolve(process.env.INIT_CWD ?? process.cwd(), arg!)

if (target === skillDir) fail('The target is the source of the skill.')
const occupied = existsSync(target) && readdirSync(target).some((f) => !f.startsWith('.'))
if (occupied && !existsSync(join(target, 'SKILL.md'))) {
  fail(`${target} is not empty and has no SKILL.md. Refusing to write into it.`)
}
const stale = findStaleOutputs()
if (stale.length > 0) fail(`${stale.join('\n')}\nRun: pnpm build && pnpm skill:generate`)

mkdirSync(target, { recursive: true })
for (const entry of ['SKILL.md', 'references', 'assets']) {
  rmSync(join(target, entry), { recursive: true, force: true })
  cpSync(join(skillDir, entry), join(target, entry), { recursive: true })
}
console.log(`Exported ${listFiles(skillDir).length} files to ${target}`)
