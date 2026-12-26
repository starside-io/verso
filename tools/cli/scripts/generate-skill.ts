// Writes everything derived from the catalogs and the command definitions:
//
//   skills/verso-presentation/references/*.md   from skills/templates/*.md
//   plugin/skills/verso-presentation/**         copy of the skill, for the plugin
//   docs/blocks.md, docs/themes.md, docs/commands/{validate,snapshot}.md
//                                               the parts between generated markers
//
//   pnpm skill:generate      write the files
//   pnpm skill:check         write nothing, exit non-zero when a file is stale
//
// SKILL.md, assets/ and the templates are written by hand. A template pulls in
// generated parts with a line such as `<!-- insert: layouts -->`, or inside a
// sentence with `<!-- insert-inline: fill-exempt -->`.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FILL_EXEMPT_LAYOUTS, MIN_FILL_RATIO, MIN_FONT_PX } from '@starside-io/verso-build'
import { layoutCatalog } from '@starside-io/verso-layouts'
import { FIT_STEPS, blockCatalog, commonBlockFields } from '@starside-io/verso-runtime'
import { Footer, Slide } from '@starside-io/verso-schema'
import { builtInThemes } from '@starside-io/verso-themes'
import type { Command } from 'commander'
import { ISSUE_CODES } from '../src/issue-codes.js'
import { createProgram } from '../src/program.js'
import { blockSection, fieldTable, issueTable, jsonFence, slotTable, table } from './markdown.js'

export const repoRoot = resolve(fileURLToPath(new URL('../../..', import.meta.url)))
export const skillDir = join(repoRoot, 'skills/verso-presentation')
const templatesDir = join(repoRoot, 'skills/templates')
const pluginSkillDir = join(repoRoot, 'plugin/skills/verso-presentation')

const unique = <T>(values: T[]): T[] => [...new Set(values)]

const layouts = layoutCatalog.filter((l) => !l.aliasOf)
const aliases = layoutCatalog.filter((l) => l.aliasOf)

const layoutIndex = (): string =>
  table(
    ['Layout', 'Category', 'Use it for'],
    layouts.map((l) => [`[\`${l.name}\`](#${l.name})`, l.category, l.whenToUse]),
  )

const layoutSections = (): string =>
  layouts
    .map((l) =>
      [
        `## \`${l.name}\``,
        l.description,
        `**Use it for:** ${l.whenToUse}${l.avoidWhen ? `  \n**Avoid when:** ${l.avoidWhen}` : ''}`,
        slotTable(l.slots),
        jsonFence(l.example),
      ].join('\n\n'),
    )
    .join('\n\n')

const aliasList = (): string =>
  aliases.map((l) => `- \`${l.name}\`: use \`${l.aliasOf}\``).join('\n')

const blockIndex = (link: (type: string) => string): string =>
  table(
    ['Block', 'Category', 'Use it for'],
    blockCatalog.map((b) => [link(b.type), b.category, b.whenToUse]),
  )

const blockSections = (skip: string[]): string =>
  blockCatalog
    .filter((b) => !skip.includes(b.type))
    .map((b) => blockSection(b, 2))
    .join('\n\n')

const chart = blockCatalog.find((b) => b.type === 'chart')!

const commandSections = (parent: Command, prefix: string): string[] =>
  parent.commands.flatMap((cmd) => {
    const name = `${prefix} ${cmd.name()}`
    if (cmd.commands.length > 0) return commandSections(cmd, name)
    const args = cmd.registeredArguments.map((a) =>
      a.required ? `<${a.name()}>` : `[${a.name()}]`,
    )
    const options = cmd.options.map((o) => {
      const fallback = typeof o.defaultValue === 'string' ? ` Default: \`${o.defaultValue}\`.` : ''
      return [`\`${o.flags}\``, `${o.description.replace(/\.$/, '')}.${fallback}`]
    })
    return [
      `### \`${[name, ...args].join(' ')}\`\n\n${cmd.description().replace(/\.$/, '')}.\n\n${table(['Flag', 'Description'], options)}`,
    ]
  })

/** `rows` with one entry per key, no more and no less, so a new field cannot go undocumented. */
const complete = <T>(what: string, keys: string[], rows: Record<string, T>): Array<[string, T]> => {
  const missing = keys.filter((k) => !(k in rows))
  const extra = Object.keys(rows).filter((k) => !keys.includes(k))
  if (missing.length + extra.length > 0) {
    throw new Error(
      `${what}: describe ${missing.join(', ') || '-'}; drop ${extra.join(', ') || '-'}.`,
    )
  }
  return keys.map((k) => [k, rows[k]!])
}

const themeTable = (): string => {
  const roles = unique(builtInThemes.flatMap((t) => Object.keys(t.colors)))
  return table(
    ['Theme', ...roles, 'Fonts', 'Radius'],
    builtInThemes.map((t) => {
      const colors = t.colors as Record<string, string | undefined>
      const { heading, body } = t.typography ?? {}
      return [
        `\`${t.name}\``,
        ...roles.map((r) => (colors[r] ? `\`${colors[r]}\`` : 'derived')),
        unique([heading ?? body ?? 'Inter', body ?? 'Inter']).join(' and '),
        String(t.radius ?? 8),
      ]
    }),
  )
}

const THEME_NOTES: Record<string, [look: string, pick: string]> = {
  'verso-slate': [
    'Neutral, blue, light',
    'The default. Product updates, internal decks, no strong wish.',
  ],
  'verso-executive': [
    'Corporate, sober, light',
    'Business and board decks, strategy, anything with many numbers. Pick this one when unsure.',
  ],
  'verso-warm': [
    'Warm, terracotta, paper',
    'People, culture, hospitality, workshops, storytelling.',
  ],
  'verso-mono': ['Black and white, stark, red accent', 'Editorial, design and brand talks.'],
  'verso-forest': ['Green, natural, cream', 'Sustainability, health, food, the public sector.'],
  'verso-neon': [
    'Dark, loud, magenta and cyan',
    'Developer events and launches on a stage. Not for print.',
  ],
  'verso-mars': ['Dark, warm, rust', 'Keynotes and evening events. Not for print.'],
}

const themePicker = (): string =>
  table(
    ['Theme', 'Looks', 'Pick it for'],
    complete(
      'THEME_NOTES',
      builtInThemes.map((t) => t.name),
      THEME_NOTES,
    ).map(([name, notes]) => [`\`${name}\``, ...notes]),
  )

const SLIDE_FIELD_NOTES: Record<string, string> = {
  $schema: 'Written by the CLI for editor autocompletion. Leave it.',
  id: 'Same as the filename. Lowercase words with hyphens.',
  header: 'Kicker: the short line above the title. Names the part of the deck, see below.',
  title: 'The takeaway, as a sentence. `\\n` in the JSON string breaks the line at that point.',
  layout: 'Name of the layout. See [layouts.md](layouts.md).',
  slots: 'The blocks, by slot name. See [layouts.md](layouts.md).',
  content: 'Older flat form of `slots`. Do not use it for new slides.',
  source:
    'Where the facts on the slide come from. Printed small at the bottom with "Source: " in front. See below.',
  hide_footer: '`true` leaves the deck footer off this slide.',
  notes:
    'Speaker notes: method and delivery cues. Never the only place for a source, or for a condition the decision depends on.',
  annotation: 'A note for whoever edits the deck. Never shown to an audience.',
  tags: 'Free labels for people who search or sort slides. No effect on the slide.',
  omit_from_agenda:
    '`true` keeps the slide out of an automatic agenda. Use it on the cover, the agenda and the closing.',
  agenda_current:
    'Only on `agenda` slides: the topic the talk is at, as a position from 1 or the id of a section. It is emphasized and the others are dimmed, so the agenda can return between chapters.',
  align:
    '`{ "horizontal": "left", "vertical": "top" }`. Layouts have good defaults, leave it out unless a snapshot looks wrong.',
  transition: 'See below.',
  path_include: 'Show the slide only in these paths. See [path-branching.md](path-branching.md).',
  path_exclude: 'Hide the slide in these paths.',
  style_overrides: 'Other colors on this slide. See [themes.md](themes.md).',
}

const FOOTER_FIELD_NOTES: Record<string, [fallback: string, note: string]> = {
  page_number: ['`true`', 'Position in the path, on the right.'],
  page_format: ['`"n"`', '`"n"` or `"n / total"`.'],
  text: ['', 'Free text on the left, such as a client name. Takes variables.'],
  logo: ['', 'Image left of the text: a URL or a file under `assets/`.'],
  section: ['`false`', 'Name of the section marker the slide falls under.'],
}

const code = (name: string): string => `\`${name}\``

const slideFields = (): string =>
  table(
    ['Field', 'Use'],
    complete('SLIDE_FIELD_NOTES', Object.keys(Slide.shape), SLIDE_FIELD_NOTES).map(([k, v]) => [
      code(k),
      v,
    ]),
  )

const footerFields = (): string =>
  table(
    ['Field', 'Default', ''],
    complete('FOOTER_FIELD_NOTES', Object.keys(Footer.shape), FOOTER_FIELD_NOTES).map(([k, v]) => [
      code(k),
      ...v,
    ]),
  )

/** What `verso snapshot` measures, with the thresholds it really uses. */
const measures = (): string =>
  table(
    ['Measure', 'Meaning', 'Warns', 'Usual fix'],
    [
      [
        '`overflowPx`, `overflowBlock`',
        'Pixels of content outside the content area even at the smallest scale, and the block that sticks out furthest: `{ "type": "table", "path": "left:1" }` is the second block of slot `left`. `null` with an overflow means the title.',
        'above 0',
        'That content is cut off in every export. Shorten it, move a block to another slot, choose a roomier layout, or split the slide.',
      ],
      [
        '`fitScale`',
        `The scale the whole slide was shrunk to so that it fits, title included. \`1\` is untouched, ${Math.min(...FIT_STEPS)} is the smallest.`,
        'below 1',
        'An error to fix, never to accept: the slide has smaller type than its neighbours. Cut words or split it until it says `1`.',
      ],
      [
        '`fillRatio`',
        'Share of the area inside the margins that is covered by ink, 0 to 1: lines of text, pictures, table cells with content and the marks of charts and drawings. Card backgrounds and the space in stretched rows do not count. A full slide of text and charts reaches 0.3 to 0.6.',
        `below ${MIN_FILL_RATIO}`,
        'The slide is nearly empty. Use a layout made for little content (`big-number`, `quote`, `callout-banner`), or merge it with its neighbour. Never pad it.',
      ],
      [
        '`minFontPx`',
        'Smallest visible text on the 1920x1080 canvas. `null` without text.',
        `below ${MIN_FONT_PX}`,
        'Too small to read. Usually a chart with many categories, a wide table, or a custom drawing.',
      ],
      [
        '`wordCount`',
        'Words in the title and the blocks, chart labels included. The kicker, the source line and the footer do not count.',
        'never',
        'Above roughly 120 words the slide is a document. Move detail to `notes`.',
      ],
    ],
  )

const fillExempt = (): string => [...FILL_EXEMPT_LAYOUTS].sort().map(code).join(', ')

/** Transition names, read from the stylesheet that defines them. */
const transitionList = (): string => {
  const css = readFileSync(join(repoRoot, 'packages/layouts/src/css/transitions.css'), 'utf-8')
  const names = [...css.matchAll(/\.verso-transition-([a-z-]+)/g)].map((m) => m[1]!)
  if (names.length === 0) throw new Error('No transitions found in the layouts stylesheet.')
  return unique(['none', ...names])
    .map((n) => `\`${n}\``)
    .join(', ')
}

const errors = ISSUE_CODES.filter((i) => i.severity === 'error')
const warnings = ISSUE_CODES.filter((i) => i.severity === 'warning')

const inserts: Record<string, () => string> = {
  'layout-index': layoutIndex,
  layouts: layoutSections,
  'layout-aliases': aliasList,
  'block-index': () =>
    blockIndex((t) => (t === 'chart' ? '[`chart`](charts.md)' : `[\`${t}\`](#${t})`)),
  'common-fields': () => fieldTable(commonBlockFields),
  blocks: () => blockSections(['chart']),
  'chart-fields': () => fieldTable(chart.fields),
  'chart-examples': () => chart.examples.map(jsonFence).join('\n\n'),
  commands: () => commandSections(createProgram(), 'verso').join('\n\n'),
  themes: themeTable,
  'theme-picker': themePicker,
  'slide-fields': slideFields,
  'footer-fields': footerFields,
  measures,
  'fill-exempt': fillExempt,
  transitions: transitionList,
  errors: () => issueTable(errors),
  warnings: () => issueTable(warnings),
}

const NOTICE = (template: string): string =>
  `<!-- Generated by "pnpm skill:generate" from skills/templates/${template} and the code. Do not edit. -->`

const fillTemplate = (name: string): string => {
  const text = readFileSync(join(templatesDir, name), 'utf-8')
  const filled = text.replace(
    /^<!-- insert: ([\w-]+) -->$|<!-- insert-inline: ([\w-]+) -->/gm,
    (_, block, inline) => {
      const key: string = block ?? inline
      const insert = inserts[key]
      if (!insert) throw new Error(`${name}: unknown insert "${key}".`)
      return insert()
    },
  )
  return `${NOTICE(name)}\n\n${filled}`
}

const betweenMarkers = (file: string, sections: Record<string, string>): string => {
  let text = readFileSync(join(repoRoot, file), 'utf-8')
  for (const [key, body] of Object.entries(sections)) {
    const start = `<!-- generated:${key}:start -->`
    const end = `<!-- generated:${key}:end -->`
    const from = text.indexOf(start)
    const to = text.indexOf(end)
    if (from < 0 || to < from) throw new Error(`${file} is missing the ${key} markers.`)
    text = `${text.slice(0, from)}${start}\n\n${body}\n\n${text.slice(to)}`
  }
  return text
}

/** Every file below `dir`, relative to it, in a stable order. */
export const listFiles = (dir: string): string[] =>
  existsSync(dir)
    ? (readdirSync(dir, { recursive: true }) as string[])
        .filter((f) => statSync(join(dir, f)).isFile() && !f.endsWith('.DS_Store'))
        .sort()
    : []

/** Absolute path to expected content, for every generated file. */
export const generateOutputs = (): Map<string, string> => {
  const outputs = new Map<string, string>()
  for (const name of readdirSync(templatesDir).sort()) {
    outputs.set(join(skillDir, 'references', name), fillTemplate(name))
  }
  // The plugin copies the hand-written files as they are and the generated ones
  // as they should be, so one run brings everything up to date.
  for (const file of listFiles(skillDir)) {
    if (file.startsWith('references')) continue
    outputs.set(join(pluginSkillDir, file), readFileSync(join(skillDir, file), 'utf-8'))
  }
  for (const [path, content] of [...outputs]) {
    if (path.startsWith(skillDir))
      outputs.set(join(pluginSkillDir, relative(skillDir, path)), content)
  }

  outputs.set(
    join(repoRoot, 'docs/blocks.md'),
    betweenMarkers('docs/blocks.md', {
      'block-index': blockIndex((t) => `[\`${t}\`](#${t})`),
      'common-fields': fieldTable(commonBlockFields),
      blocks: blockCatalog.map((b) => blockSection(b, 3)).join('\n\n'),
    }),
  )
  outputs.set(
    join(repoRoot, 'docs/themes.md'),
    betweenMarkers('docs/themes.md', { 'theme-picker': themePicker() }),
  )
  outputs.set(
    join(repoRoot, 'docs/commands/snapshot.md'),
    betweenMarkers('docs/commands/snapshot.md', {
      measures: measures(),
      'fill-exempt': fillExempt(),
    }),
  )
  outputs.set(
    join(repoRoot, 'docs/commands/validate.md'),
    betweenMarkers('docs/commands/validate.md', {
      errors: issueTable(errors),
      warnings: issueTable(warnings),
    }),
  )
  return outputs
}

const leftovers = (outputs: Map<string, string>): string[] =>
  [join(skillDir, 'references'), pluginSkillDir].flatMap((dir) =>
    listFiles(dir)
      .map((f) => join(dir, f))
      .filter((path) => !outputs.has(path)),
  )

/** What makes the outputs stale, as printable lines. Empty when fresh. */
export const findStaleOutputs = (): string[] => {
  const outputs = generateOutputs()
  const stale = [...outputs]
    .filter(([path, expected]) => !existsSync(path) || readFileSync(path, 'utf-8') !== expected)
    .map(([path]) => `stale: ${relative(repoRoot, path)}`)
  return [...stale, ...leftovers(outputs).map((p) => `unexpected: ${relative(repoRoot, p)}`)]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const outputs = generateOutputs()
    for (const [path, content] of outputs) {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, content)
    }
    for (const path of leftovers(outputs)) rmSync(path)
  }
  const problems = findStaleOutputs()
  if (problems.length > 0) {
    console.error(problems.join('\n'))
    console.error('Run: pnpm build && pnpm skill:generate')
    process.exit(1)
  }
  console.log('The skill, the plugin copy and the generated docs are up to date.')
}
