import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { printJson, reportFailure, reserveStdout } from '../output.js'
import { linkProjectSchemas } from '../schema-files.js'
import { type TemplateName, knownTemplates, templatesDir } from '../templates.js'
import { log, writeFileSafe, writeJson } from '../utils.js'

/**
 * True if `verso` is already on PATH (typically via a global install). When
 * it is, we skip declaring @starside-io/verso-cli as a project dep and skip
 * the install hint, because the global CLI already satisfies `verso dev` and
 * `verso build` in the project's package.json scripts.
 *
 * When the CLI is NOT global (e.g. an AI skill running in a sandbox without
 * a pre-installed CLI), we keep the dep + install hint so the project can
 * bootstrap from npm install alone.
 */
const hasGlobalVerso = (): boolean => {
  try {
    execSync('command -v verso', { stdio: 'ignore', shell: '/bin/sh' })
    return true
  } catch {
    return false
  }
}

export interface InitOptions {
  template?: string
  withConfig?: boolean
  json?: boolean
}

const STARTER_CONFIG = `import { defineConfig } from '@starside-io/verso-runtime'

export default defineConfig({
  layouts: [],
  components: [],
})
`

const copyDir = (src: string, dest: string) => {
  if (!existsSync(src)) throw new Error(`Template source missing: ${src}`)
  mkdirSync(dest, { recursive: true })
  for (const entry of readdirSync(src)) {
    const srcPath = join(src, entry)
    const destPath = join(dest, entry)
    if (statSync(srcPath).isDirectory()) {
      copyDir(srcPath, destPath)
    } else {
      cpSync(srcPath, destPath)
    }
  }
}

export const runInit = async (rawName: string | undefined, opts: InitOptions): Promise<void> => {
  if (opts.json) reserveStdout()
  const template = (opts.template ?? 'minimal') as TemplateName
  if (!knownTemplates.includes(template)) {
    const error = `Unknown template "${template}". Available: ${knownTemplates.join(', ')}`
    return reportFailure(opts.json, error)
  }

  const targetName = rawName ?? 'my-verso-deck'
  const target = resolve(process.cwd(), targetName)

  if (existsSync(target) && readdirSync(target).length > 0) {
    return reportFailure(opts.json, `Target directory is not empty: ${target}`)
  }

  copyDir(join(templatesDir, template), target)
  // Tells any AI agent how to work on the deck, with or without the Verso skill.
  cpSync(join(templatesDir, '_shared', 'AGENTS.md'), join(target, 'AGENTS.md'))
  linkProjectSchemas(target)
  if (opts.withConfig && !existsSync(join(target, 'verso.config.ts'))) {
    writeFileSafe(join(target, 'verso.config.ts'), STARTER_CONFIG)
  }

  const globalCli = hasGlobalVerso()

  writeJson(
    join(target, 'package.json'),
    {
      name: basename(target),
      version: '0.0.0',
      private: true,
      type: 'module',
      scripts: {
        dev: 'verso dev',
        build: 'verso build',
      },
      // Only declare the CLI as a project dep when there's no global
      // install. Otherwise the user would re-download the entire CLI tree
      // for every new deck even though `verso` already works from PATH.
      ...(globalCli ? {} : { dependencies: { '@starside-io/verso-cli': '^0.1.0' } }),
    },
    { overwrite: true },
  )

  if (opts.json) {
    printJson({ ok: true, dir: target, template, needsInstall: !globalCli })
    return
  }
  log.ok(`Created ${target} from template "${template}".`)
  if (template === 'blank') {
    log.info('It has no slides yet. slides/ and assets/ are empty and wait for your files.')
  }
  log.info('Next steps:')
  console.log(`  cd ${targetName}`)
  if (!globalCli) {
    console.log('  npm install   (or pnpm/bun install)')
  }
  console.log('  verso dev                    watch the deck while you write it')
  console.log('  verso layouts                see the layouts, their slots and examples')
  console.log('  verso new slide <id> -l <layout>')
  console.log('  verso validate               check the files')
  console.log('  verso snapshot               render the slides and look at them')
}
