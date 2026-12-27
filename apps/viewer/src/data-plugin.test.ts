import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ViteDevServer, createServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { versoDataPlugin } from './data-plugin.js'

describe('/__verso/events', () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'verso-events-')))
  const slide = (name: string) => join(root, 'slides', name)
  let server: ViteDevServer
  let base: string

  beforeAll(async () => {
    mkdirSync(join(root, 'slides'))
    writeFileSync(join(root, 'deck.json'), '{}')
    writeFileSync(slide('a.json'), '{}')
    server = await createServer({
      root,
      configFile: false,
      logLevel: 'silent',
      server: { port: 0, host: '127.0.0.1' },
      plugins: [versoDataPlugin({ projectRoot: root })],
    })
    await server.listen()
    const { port } = server.httpServer!.address() as { port: number }
    base = `http://127.0.0.1:${port}`
  })
  afterAll(async () => {
    await server.close()
    rmSync(root, { recursive: true, force: true })
  })

  it('announces deck files that change, appear or go away', async () => {
    const stop = new AbortController()
    const res = await fetch(`${base}/__verso/events`, { signal: stop.signal })
    expect(res.headers.get('content-type')).toBe('text/event-stream')
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
    expect((await reader.read()).value).toBe(': connected\n\n')
    // The watcher needs a moment before it sees changes.
    await new Promise((r) => setTimeout(r, 300))

    for (const change of [
      () => writeFileSync(slide('a.json'), '{ broken'),
      () => writeFileSync(slide('b.json'), '{}'),
      () => rmSync(slide('b.json')),
      () => writeFileSync(join(root, 'deck.json'), '{"title":"x"}'),
    ]) {
      change()
      expect((await reader.read()).value).toContain('data: changed\n\n')
      await new Promise((r) => setTimeout(r, 150))
    }
    stop.abort()
  })
})
