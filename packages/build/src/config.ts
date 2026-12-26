import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as core from '@starside-io/verso-core'
import * as layouts from '@starside-io/verso-layouts'
import * as runtime from '@starside-io/verso-runtime'
import type { VersoConfig } from '@starside-io/verso-runtime'
import * as runtimeComponents from '@starside-io/verso-runtime/components'
import * as schema from '@starside-io/verso-schema'
import * as themes from '@starside-io/verso-themes'
import { createJiti } from 'jiti'

const CONFIG_EXTENSIONS = ['ts', 'mts', 'js', 'mjs']

/** Absolute path of the project's `verso.config.*`, if it has one. */
export const findUserConfig = (projectRoot: string): string | undefined =>
  CONFIG_EXTENSIONS.map((ext) => join(projectRoot, `verso.config.${ext}`)).find((p) =>
    existsSync(p),
  )

/**
 * Load the project's `verso.config.*` in Node.
 *
 * Node's own import() can't do this reliably: older versions reject TypeScript,
 * and none of them map the `./layouts/foo.js` specifiers we scaffold to the
 * `foo.ts` on disk. jiti handles both. The Verso packages are handed over as
 * virtual modules so a config works even when the project has no local install
 * (global CLI) and so it shares this process's runtime instance.
 */
export const loadUserConfig = async (
  projectRoot: string,
): Promise<{ path?: string; config: VersoConfig }> => {
  const path = findUserConfig(projectRoot)
  if (!path) return { config: {} }
  const jiti = createJiti(pathToFileURL(path).href, {
    fsCache: false,
    // Long-lived callers (the dev server) must see edits to the config.
    moduleCache: false,
    virtualModules: {
      '@starside-io/verso-core': core,
      '@starside-io/verso-layouts': layouts,
      '@starside-io/verso-runtime': runtime,
      '@starside-io/verso-runtime/components': runtimeComponents,
      '@starside-io/verso-schema': schema,
      '@starside-io/verso-themes': themes,
    },
  })
  const mod = (await jiti.import(path)) as { default?: VersoConfig }
  return { path, config: mod.default ?? {} }
}
