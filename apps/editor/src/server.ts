import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import preact from '@preact/preset-vite'
import { type ViteDevServer, createServer, searchForWorkspaceRoot } from 'vite'
import { viewerProxy } from './viewerProxy'

const here = dirname(fileURLToPath(import.meta.url))
const editorRoot = resolve(here, '..')

// Keep in step with vite.config.ts, which `pnpm dev` uses instead of this file.
const phosphorMain = createRequire(import.meta.url).resolve('@phosphor-icons/core')
const phosphorAssetsDir = `${dirname(dirname(phosphorMain))}/assets`

export interface StartEditorOptions {
  viewerUrl: string
  port?: number
  host?: string
}

export const startEditor = async (options: StartEditorOptions): Promise<ViteDevServer> => {
  const server = await createServer({
    root: editorRoot,
    configFile: false,
    plugins: [preact()],
    server: {
      port: options.port ?? 5180,
      host: options.host ?? 'localhost',
      strictPort: true,
      // Other websites must not read files through this server.
      cors: false,
      // Icons and workspace packages can live in a parent node_modules.
      fs: { allow: [searchForWorkspaceRoot(editorRoot), phosphorAssetsDir] },
      proxy: {
        '/__verso': viewerProxy(options.viewerUrl),
      },
    },
    define: {
      __VERSO_VIEWER_URL__: JSON.stringify(options.viewerUrl),
      __PHOSPHOR_ASSETS_URL__: JSON.stringify(`/@fs${phosphorAssetsDir}`),
    },
  })
  await server.listen()
  return server
}
