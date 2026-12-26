import { layoutCatalog } from '@starside-io/verso-layouts'
import { type LayoutMeta, type LayoutSlotDef, closestNames } from '@starside-io/verso-runtime'
import pc from 'picocolors'
import { printJson, reportFailure, reserveStdout } from '../output.js'
import { loadCatalogProject } from '../project.js'

export interface LayoutsOptions {
  dir?: string
  category?: string
  all?: boolean
  json?: boolean
}

type CatalogMeta = Omit<LayoutMeta, 'example'>

/** One layout in the `--json` output. Only custom layouts can lack metadata. */
export type LayoutInfo = { name: string; source: 'built-in' | 'project' } & (
  | ({ documented: true } & CatalogMeta)
  | { documented: false; category: 'Custom' }
)

type Entry = { info: LayoutInfo; example?: unknown }

const toEntry = (name: string, source: LayoutInfo['source'], meta?: LayoutMeta): Entry => {
  if (!meta) return { info: { name, source, documented: false, category: 'Custom' } }
  const { example, ...rest } = meta
  return { info: { name, source, documented: true, ...rest }, example }
}

/** Built-in layouts, with the project's own ones added or taking their place. */
export const collectLayouts = async (dir?: string): Promise<Entry[]> => {
  const entries = new Map(
    layoutCatalog.map(({ name, ...meta }) => [name, toEntry(name, 'built-in', meta)]),
  )
  const project = await loadCatalogProject(dir)
  if (project && !project.configLoaded) {
    throw new Error(project.issues.find((i) => i.code === 'config-load-failed')!.message)
  }
  for (const layout of project?.userConfig.layouts ?? []) {
    entries.set(layout.name, toEntry(layout.name, 'project', layout.meta))
  }
  return [...entries.values()]
}

export const slotCount = ({ min = 0, max }: LayoutSlotDef): string => {
  if (max === undefined) return min === 0 ? 'optional' : `${min} or more`
  if (min === max) return `exactly ${min}`
  return min === 0 ? `up to ${max}, optional` : `${min} to ${max}`
}

const printLayout = ({ info, example }: Entry): void => {
  console.log(pc.bold(info.name), pc.dim(`(${info.category}, ${info.source})`))
  if (!info.documented) {
    console.log('Custom, no metadata. Add "meta" to the layout definition to document it.')
    return
  }
  if (info.aliasOf) console.log(`Alias of "${info.aliasOf}". Use that name in new slides.`)
  console.log(info.description)
  console.log(`\n${pc.bold('Use it for:')} ${info.whenToUse}`)
  if (info.avoidWhen) console.log(`${pc.bold('Avoid when:')} ${info.avoidWhen}`)
  console.log(`\n${pc.bold('Slots')}`)
  if (info.slots.length === 0) console.log('  None. The title is the content.')
  for (const slot of info.slots) {
    const types = slot.accepts ? `, ${slot.accepts.join(' or ')} only` : ''
    console.log(`  ${pc.cyan(slot.name)} ${pc.dim(`(${slotCount(slot)}${types})`)}`)
    console.log(`    ${slot.description}`)
  }
  console.log(`\n${pc.bold('Example')}\n${JSON.stringify(example, null, 2)}`)
}

const printList = (entries: Entry[]): void => {
  const width = Math.max(...entries.map((e) => e.info.name.length))
  let category = ''
  for (const { info } of entries) {
    if (info.category !== category) {
      category = info.category
      console.log(`\n${pc.bold(category)}`)
    }
    const summary = info.documented ? info.whenToUse : 'custom, no metadata'
    console.log(`  ${pc.cyan(info.name.padEnd(width))}  ${summary}`)
  }
  console.log(`\n${pc.dim('"verso layouts <name>" shows the slots and an example slide.')}`)
}

export const runLayouts = async (
  name: string | undefined,
  opts: LayoutsOptions = {},
): Promise<void> => {
  if (opts.json) reserveStdout()
  let entries: Entry[]
  try {
    entries = await collectLayouts(opts.dir)
  } catch (err) {
    return reportFailure(opts.json, (err as Error).message)
  }

  if (name !== undefined) {
    const entry = entries.find((e) => e.info.name === name)
    if (!entry) {
      const names = entries.map((e) => e.info.name)
      const closest = closestNames(name, names).join(', ')
      return reportFailure(opts.json, `Unknown layout "${name}". Closest: ${closest}.`)
    }
    if (opts.json) printJson({ ok: true, layout: { ...entry.info, example: entry.example } })
    else printLayout(entry)
    return
  }

  let list = entries.filter((e) => opts.all || !(e.info.documented && e.info.aliasOf))
  if (opts.category) {
    const wanted = opts.category.toLowerCase()
    const categories = [...new Set(list.map((e) => e.info.category))]
    list = list.filter((e) => e.info.category.toLowerCase() === wanted)
    if (list.length === 0) {
      const error = `Unknown category "${opts.category}". Use one of: ${categories.join(', ')}.`
      return reportFailure(opts.json, error)
    }
  }
  if (opts.json) printJson({ ok: true, layouts: list.map((e) => e.info) })
  else printList(list)
}
