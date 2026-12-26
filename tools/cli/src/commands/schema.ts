import { resolve } from 'node:path'
import { failProcess, printJson, reserveStdout } from '../output.js'
import { isSchemaName, jsonSchemas } from '../schema-files.js'
import { log, writeJson } from '../utils.js'

export interface SchemaOptions {
  out?: string
  json?: boolean
}

export const runSchema = async (
  name: string | undefined,
  opts: SchemaOptions = {},
): Promise<void> => {
  if (opts.json) reserveStdout()
  if (name !== undefined && !isSchemaName(name)) {
    const error = `Unknown schema "${name}". Use one of: ${Object.keys(jsonSchemas).join(', ')}.`
    failProcess()
    if (opts.json) printJson({ ok: false, error })
    else log.err(error)
    return
  }
  const output = name === undefined ? jsonSchemas : jsonSchemas[name]
  if (!opts.out) {
    printJson(output)
    return
  }
  const file = resolve(process.cwd(), opts.out)
  writeJson(file, output, { overwrite: true })
  if (opts.json) printJson({ ok: true, file })
  else log.ok(`Wrote ${file}`)
}
