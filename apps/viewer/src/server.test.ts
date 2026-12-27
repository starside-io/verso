import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ViteDevServer, createServer } from 'vite'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { buildViteConfig } from './server.js'

let root: string
let server: ViteDevServer
beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'verso-viewer-'))
  mkdirSync(join(root, 'assets'))
  writeFileSync(join(root, 'deck.json'), JSON.stringify({ title: 'T' }))
  writeFileSync(join(root, 'secret.txt'), 'secret')
  writeFileSync(join(root, 'assets/a.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>')
  server = await createServer({ ...buildViteConfig({ projectRoot: root }), logLevel: 'silent' })
  await server.listen(0)
}, 30_000)
afterAll(async () => {
  await server?.close()
  rmSync(root, { recursive: true, force: true })
})

// fetch() does not let a caller set these headers.
const send = (path: string, method = 'GET', headers: Record<string, string> = {}, body = '') =>
  new Promise<{ status?: number; headers: Record<string, unknown> }>((done, fail) => {
    const { port } = server.httpServer?.address() as AddressInfo
    const req = request({ host: 'localhost', port, path, method, headers }, (res) => {
      res.resume()
      res.on('end', () => done({ status: res.statusCode, headers: res.headers }))
    })
    req.on('error', fail)
    req.end(body)
  })
const FOREIGN = { origin: 'https://evil.test', 'sec-fetch-site': 'cross-site' }

it('turns requests from other sites away', async () => {
  const slide = JSON.stringify({ id: 'planted' })
  expect((await send('/__verso/slide/new', 'POST', FOREIGN, slide)).status).toBe(403)
  expect((await send('/__verso/manifest', 'GET', FOREIGN)).status).toBe(403)
  expect(existsSync(join(root, 'slides/planted.json'))).toBe(false)
  // The editor runs on another port of the same host.
  expect((await send('/__verso/manifest', 'GET', { 'sec-fetch-site': 'same-site' })).status).toBe(
    200,
  )
})

it('does not let other origins read files', async () => {
  const { headers } = await send(`/@fs${join(root, 'secret.txt')}`, 'GET', FOREIGN)
  expect(headers['access-control-allow-origin']).toBeUndefined()
})

it('serves assets so that an svg opened as a page cannot run script', async () => {
  const { headers } = await send('/assets/a.svg')
  expect(headers['content-security-policy']).toBe('sandbox')
})
