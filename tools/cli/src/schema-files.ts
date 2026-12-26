import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  manifestJsonSchema,
  slideJsonSchema,
  themeJsonSchema,
} from '@starside-io/verso-schema/json-schema'
import { writeJson } from './utils.js'

export const jsonSchemas = {
  manifest: manifestJsonSchema,
  slide: slideJsonSchema,
  theme: themeJsonSchema,
} as const

export type SchemaName = keyof typeof jsonSchemas

export const isSchemaName = (s: string): s is SchemaName => Object.hasOwn(jsonSchemas, s)

const SCHEMA_DIR = '.verso/schema'

/** `$schema` values, relative to where each kind of file lives in a project. */
export const schemaRefs: Record<SchemaName, string> = {
  manifest: `./${SCHEMA_DIR}/manifest.json`,
  slide: `../${SCHEMA_DIR}/slide.json`,
  theme: `../${SCHEMA_DIR}/theme.json`,
}

/** Write (or refresh) the schemas a project's `$schema` keys point to. */
export const writeProjectSchemas = (projectRoot: string): void => {
  for (const [name, schema] of Object.entries(jsonSchemas)) {
    writeJson(join(projectRoot, SCHEMA_DIR, `${name}.json`), schema, { overwrite: true })
  }
}

/** Add a `$schema` key as text, so the file keeps its hand-written formatting. */
const addSchemaRef = (file: string, name: SchemaName): void => {
  const text = readFileSync(file, 'utf-8')
  if (Object.hasOwn(JSON.parse(text), '$schema')) return
  writeFileSync(file, text.replace('{', `{\n  "$schema": "${schemaRefs[name]}",`))
}

/** Write the schemas and reference them from every JSON file of a new project. */
export const linkProjectSchemas = (projectRoot: string): void => {
  writeProjectSchemas(projectRoot)
  addSchemaRef(join(projectRoot, 'deck.json'), 'manifest')
  for (const [dir, name] of [
    ['slides', 'slide'],
    ['themes', 'theme'],
  ] as const) {
    const abs = join(projectRoot, dir)
    if (!existsSync(abs)) continue
    for (const f of readdirSync(abs)) {
      if (f.endsWith('.json')) addSchemaRef(join(abs, f), name)
    }
  }
}
