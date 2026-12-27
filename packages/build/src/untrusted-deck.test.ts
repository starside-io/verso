import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { type Server, createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import puppeteer, { type Browser } from 'puppeteer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildHtml, isBrowserAvailable } from './index.js'

const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const BAD = '<img src=x onerror=hit()>'

let parent: string
let root: string
let site: Server
let origin: string
let browser: Browser

const exportDeck = async (deck: object, ...slides: object[]): Promise<{ file: string; html: string }> => {
  rmSync(root, { recursive: true, force: true })
  mkdirSync(join(root, 'slides'), { recursive: true })
  mkdirSync(join(root, 'assets'))
  writeFileSync(join(root, 'assets/dot.png'), Buffer.from(PIXEL, 'base64'))
  writeFileSync(join(root, '.env'), 'TOKEN=secret')
  const ids = slides.map((_, i) => `s${i}`)
  writeFileSync(join(root, 'deck.json'), JSON.stringify({ title: 'T', slide_order: ids, ...deck }))
  for (const [i, slide] of slides.entries()) {
    writeFileSync(join(root, `slides/s${i}.json`), JSON.stringify({ id: `s${i}`, ...slide }))
  }
  const { files } = await buildHtml({ projectRoot: root, quiet: true })
  const { file } = files[0] as { file: string }
  return { file, html: readFileSync(file, 'utf-8') }
}

/** Load a file without its policy and count how often it ran `hit()`. */
const executions = async (file: string): Promise<number> => {
  const page = await browser.newPage()
  let hits = 0
  await page.setBypassCSP(true)
  await page.exposeFunction('hit', () => {
    hits++
  })
  await page.goto(pathToFileURL(file).href, { waitUntil: 'load' })
  await new Promise((done) => setTimeout(done, 200))
  await page.close()
  return hits
}

describe.skipIf(!isBrowserAvailable())('exporting an untrusted deck', { timeout: 90_000 }, () => {
  beforeAll(async () => {
    parent = mkdtempSync(join(tmpdir(), 'verso-untrusted-'))
    root = join(parent, 'deck')
    site = createServer((req, res) => {
      if (req.url?.startsWith('/type')) {
        res.setHeader('content-type', 'image/png" onerror="hit()" x="')
        res.end('x')
      } else if (req.url === '/pic?a=1&b=2') {
        res.setHeader('content-type', 'image/png')
        res.end(Buffer.from(PIXEL, 'base64'))
      } else {
        res.setHeader('content-type', 'text/html')
        res.end('<script>localStorage.x = 1; document.title = "ran"</script>')
      }
    })
    await new Promise<void>((done) => site.listen(0, '127.0.0.1', done))
    origin = `http://127.0.0.1:${(site.address() as AddressInfo).port}`
    browser = await puppeteer.launch({ headless: true })
  })
  afterAll(async () => {
    await browser?.close()
    site?.close()
    rmSync(parent, { recursive: true, force: true })
  })

  it('runs nothing from colors, path names, labels or image servers', async () => {
    const blocks = [
      { type: 'icon', name: 'check', label: `$'${BAD}` },
      { type: 'card', header: 'x', icon: 'check', iconTone: `">${BAD}`, content: [] },
      { type: 'embed', src: 'javascript:parent.hit()' },
      { type: 'image', src: `${origin}/type.png` },
    ]
    const { file, html } = await exportDeck(
      {
        style_overrides: { primary: `red">${BAD}` },
        paths: { [`</title>${BAD}`]: { label: 'x' } },
      },
      ...blocks.map((block) => ({ content: [block] })),
    )
    expect(await executions(file)).toBe(0)
    expect(html).toContain('<title>T - &lt;/title>')
  })

  it('writes inside the output folder and embeds only images', async () => {
    const image = { type: 'image', src: '.env' }
    const { file, html } = await exportDeck(
      { paths: { '../../out': { label: 'x' } } },
      { content: [image] },
    )
    expect(file).toBe(join(root, 'dist', '.._.._out.html'))
    expect(readdirSync(parent)).toEqual(['deck'])
    expect(html).not.toContain(Buffer.from('TOKEN=secret').toString('base64'))
  })

  it('carries a policy that leaves the player, pictures and embeds working', async () => {
    const { file } = await exportDeck(
      {},
      { content: [{ type: 'image', src: 'assets/dot.png' }, { type: 'image', src: `${origin}/pic?a=1&b=2` }] },
      { content: [{ type: 'embed', src: `${origin}/page` }] },
    )
    // Markup the sanitizer would never write, to see the policy work alone.
    writeFileSync(
      file,
      readFileSync(file, 'utf-8').replace('</body>', '<img src=x onerror=hit()><script>hit()</script></body>'),
    )
    const page = await browser.newPage()
    let hits = 0
    await page.exposeFunction('hit', () => {
      hits++
    })
    await page.goto(pathToFileURL(file).href, { waitUntil: 'load' })
    const pictures = await page.$$eval('.verso-image img', (imgs) =>
      imgs.map((i) => [(i as HTMLImageElement).naturalWidth, i.getAttribute('src')?.slice(0, 15)]),
    )
    expect(pictures).toEqual([
      [1, 'data:image/png;'],
      [1, 'data:image/png;'],
    ])
    await page.keyboard.press('ArrowRight')
    expect(await page.evaluate(() => location.hash)).toBe('#2')
    const embed = await page.waitForFrame((f) => f.url() === `${origin}/page`)
    await embed.waitForFunction(() => document.title === 'ran')
    expect(hits).toBe(0)
    await page.close()
  })
})
