import {
  type BlockCatalogEntry,
  type BlockField,
  blockCatalog,
  closestNames,
  commonBlockFields,
} from '@starside-io/verso-runtime'
import pc from 'picocolors'
import { printJson, reportFailure, reserveStdout } from '../output.js'
import { loadCatalogProject } from '../project.js'

export interface BlocksOptions {
  dir?: string
  json?: boolean
}

/** One block in the `--json` output. Only custom blocks lack metadata. */
export type BlockInfo = { type: string; source: 'built-in' | 'project' } & (
  | ({ documented: true } & Omit<BlockCatalogEntry, 'type' | 'examples'>)
  | { documented: false; category: 'Custom' }
)

type Entry = { info: BlockInfo; examples?: BlockCatalogEntry['examples'] }

const collectBlocks = async (dir?: string): Promise<Entry[]> => {
  const entries = new Map<string, Entry>(
    blockCatalog.map(({ type, examples, ...meta }) => [
      type,
      { info: { type, source: 'built-in', documented: true, ...meta }, examples },
    ]),
  )
  const project = await loadCatalogProject(dir)
  if (project && !project.configLoaded) {
    throw new Error(project.issues.find((i) => i.code === 'config-load-failed')!.message)
  }
  for (const { name } of project?.userConfig.components ?? []) {
    entries.set(name, {
      info: { type: name, source: 'project', documented: false, category: 'Custom' },
    })
  }
  return [...entries.values()]
}

const printField = (f: BlockField): void => {
  const note = f.required
    ? 'required'
    : f.default === undefined
      ? 'optional'
      : `default ${JSON.stringify(f.default)}`
  console.log(`  ${pc.cyan(f.name)} ${pc.dim(`(${note})`)} ${f.type}`)
  console.log(`    ${f.description}`)
}

const printBlock = ({ info, examples = [] }: Entry): void => {
  console.log(pc.bold(info.type), pc.dim(`(${info.category}, ${info.source})`))
  if (!info.documented) {
    console.log('Custom, no metadata. Its fields are whatever the component reads.')
    return
  }
  console.log(info.description)
  console.log(`\n${pc.bold('Use it for:')} ${info.whenToUse}`)
  console.log(`${pc.bold('Avoid when:')} ${info.avoidWhen}`)
  console.log(`\n${pc.bold('Fields')}`)
  info.fields.forEach(printField)
  console.log(
    `\n${pc.dim(`Every block also takes: ${commonBlockFields.map((f) => f.name).join(', ')}.`)}`,
  )
  for (const example of examples) {
    console.log(`\n${pc.bold('Example')}\n${JSON.stringify(example, null, 2)}`)
  }
}

export const runBlocks = async (
  type: string | undefined,
  opts: BlocksOptions = {},
): Promise<void> => {
  if (opts.json) reserveStdout()
  let entries: Entry[]
  try {
    entries = await collectBlocks(opts.dir)
  } catch (err) {
    return reportFailure(opts.json, (err as Error).message)
  }

  if (type !== undefined) {
    const entry = entries.find((e) => e.info.type === type)
    if (!entry) {
      const types = entries.map((e) => e.info.type)
      const closest = closestNames(type, types).join(', ')
      return reportFailure(opts.json, `Unknown block type "${type}". Closest: ${closest}.`)
    }
    if (opts.json) {
      const block = { ...entry.info, examples: entry.examples ?? [] }
      printJson({ ok: true, commonFields: commonBlockFields, block })
    } else {
      printBlock(entry)
    }
    return
  }

  if (opts.json) {
    printJson({ ok: true, commonFields: commonBlockFields, blocks: entries.map((e) => e.info) })
    return
  }
  const width = Math.max(...entries.map((e) => e.info.type.length))
  let category = ''
  for (const { info } of entries) {
    if (info.category !== category) {
      category = info.category
      console.log(`\n${pc.bold(category)}`)
    }
    const summary = info.documented ? info.whenToUse : 'custom, no metadata'
    console.log(`  ${pc.cyan(info.type.padEnd(width))}  ${summary}`)
  }
  console.log(`\n${pc.dim('"verso blocks <type>" shows the fields and examples.')}`)
}
