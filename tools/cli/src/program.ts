import { readFileSync } from 'node:fs'
import { Command } from 'commander'
import { runBlocks } from './commands/blocks.js'
import { runBuild } from './commands/build.js'
import { runDev } from './commands/dev.js'
import { runEdit } from './commands/edit.js'
import { runInit } from './commands/init.js'
import { runLayouts } from './commands/layouts.js'
import { runMigrate } from './commands/migrate.js'
import { runNewLayout, runNewSlide } from './commands/new.js'
import { runSchema } from './commands/schema.js'
import { runSnapshot } from './commands/snapshot.js'
import { runThemeAdd, runThemeList } from './commands/theme.js'
import { runValidate } from './commands/validate.js'

const packageVersion = (): string =>
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8')).version

/** The full command tree. The AI skill's command reference is generated from it. */
export const createProgram = (): Command => {
  const program = new Command()

  program.name('verso').description('Verso: JSON-driven presentations').version(packageVersion())

  program
    .command('init [name]')
    .description('Scaffold a new Verso project')
    .option(
      '-t, --template <name>',
      'Template: blank | minimal | branded | inline-theme | multi-path | layouts-gallery | extended',
      'minimal',
    )
    .option('--with-config', 'Include a verso.config.ts for custom layouts')
    .option('--json', 'Print the result as JSON', false)
    .action((name, opts) => runInit(name, opts))

  program
    .command('dev')
    .description('Start the Verso viewer in dev mode against the current project')
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .option('-p, --port <port>', 'Port number', '5173')
    .option('-H, --host <host>', 'Host', 'localhost')
    .option('--open', 'Open the browser on start', false)
    .action((opts) => runDev(opts))

  program
    .command('edit')
    .description('Launch the visual editor for this project (viewer + editor + browser)')
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .option('-p, --port <port>', 'Editor port', '5180')
    .option('--viewer-port <port>', 'Viewer port', '5173')
    .option('-H, --host <host>', 'Host', 'localhost')
    .option('--no-open', "Don't open the browser automatically")
    .action((opts) => runEdit(opts))

  const newCmd = program.command('new').description('Scaffold a slide or layout')
  newCmd
    .command('slide [id]')
    .description(
      'Create slide(s). With no --from: scaffold one slide from the example of its layout. ' +
        'With --from <file.json|url>: import one slide from a Verso slide JSON. ' +
        'With --from <file.md>: import many slides from a Markdown outline (one slide per "# heading"; subheadings, paragraphs, lists, code fences, blockquotes, and "---" map to heading/text/bullets/code/quote/divider blocks).',
    )
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .option(
      '-l, --layout <name>',
      'Layout name, see "verso layouts" (default: title-only for new slides, content for markdown import; preserved when importing JSON)',
    )
    .option(
      '-p, --paths <ids>',
      'Comma-separated path_include list applied to every imported slide',
    )
    .option(
      '-f, --from <path-or-url>',
      'Import from a Verso slide JSON, or a Markdown outline (.md / .markdown / .mdx) to create many slides at once. The positional [id] becomes a prefix for generated ids when importing markdown.',
    )
    .option('--json', 'Print the result as JSON', false)
    .action((id, opts) => runNewSlide(id, opts))

  newCmd
    .command('layout <name>')
    .description('Create a new custom layout TS file and register it in verso.config.ts')
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .action((name, opts) => runNewLayout(name, opts))

  const themeCmd = program.command('theme').description('Manage themes for the current project')
  themeCmd
    .command('add <target>')
    .description('Add a theme by built-in name, file path, or (todo) npm package')
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .action((target, opts) => runThemeAdd(target, opts))
  themeCmd
    .command('list')
    .description('Same as "verso themes"')
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .option('--json', 'Print the result as JSON', false)
    .action((opts) => runThemeList(opts))

  program
    .command('themes')
    .description('List built-in and project themes with their colors')
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .option('--json', 'Print the result as JSON', false)
    .action((opts) => runThemeList(opts))

  program
    .command('layouts [name]')
    .description('List the layouts, or describe one with its slots and an example slide')
    .option('-d, --dir <path>', 'Project directory, for its custom layouts')
    .option('-c, --category <name>', 'Only this category')
    .option('--all', 'Include aliases kept for older decks', false)
    .option('--json', 'Print the result as JSON', false)
    .action((name, opts) => runLayouts(name, opts))

  program
    .command('blocks [type]')
    .description('List the content blocks, or describe one with its fields and examples')
    .option('-d, --dir <path>', 'Project directory, for its custom blocks')
    .option('--json', 'Print the result as JSON', false)
    .action((type, opts) => runBlocks(type, opts))

  program
    .command('validate')
    .description('Check the deck for errors and common slide design problems')
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .option('--strict', 'Fail on warnings too', false)
    .option('--json', 'Print the report as JSON', false)
    .action((opts) => runValidate(opts))

  program
    .command('schema [name]')
    .description(
      'Print the JSON Schema for deck files: manifest | slide | theme (default: all three)',
    )
    .option('-o, --out <file>', 'Write to a file instead of stdout')
    .option('--json', 'Machine-readable status for --out and errors', false)
    .action((name, opts) => runSchema(name, opts))

  program
    .command('snapshot')
    .description('Render a path to PNGs and labelled contact sheets, and measure every slide')
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .option('-p, --path <id>', 'Path to render (default: "full" if declared, else the first path)')
    .option('-o, --out <dir>', 'Output directory (defaults to <project>/dist/snapshot/<path>)')
    .option('-s, --slides <ids>', 'Comma-separated slide ids to render (default: all)')
    .option('-c, --cols <n>', 'Contact sheet columns', '4')
    .option('--json', 'Print the result as JSON', false)
    .action((opts) => runSnapshot(opts))

  program
    .command('migrate')
    .description('Convert slides from positional "content" to named "slots"')
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .option('--dry-run', 'Report what would change without writing', false)
    .option('--json', 'Print the result as JSON', false)
    .action((opts) => runMigrate(opts))

  program
    .command('build')
    .description('Export the deck as PDF, self-contained HTML, or one PNG per slide')
    .option('-d, --dir <path>', 'Project directory (defaults to current working directory)')
    .option('-p, --path <id>', 'Build only one path')
    .option('-o, --out <path>', 'Output directory (defaults to <project>/dist)')
    .option('-s, --size <preset>', 'Page size preset: 16:9 | 4:3 | letter | a4', '16:9')
    .option('-f, --format <fmt>', 'Output format: pdf | html | png', 'pdf')
    .option(
      '--no-inline-images',
      'Keep image src URLs as-is instead of inlining as base64 (html only)',
    )
    .option('--no-validate', 'Build even if the deck has validation errors')
    .option('--json', 'Print the result as JSON', false)
    .action((opts) => runBuild(opts))

  return program
}
