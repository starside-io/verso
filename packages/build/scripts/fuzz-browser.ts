// Long-running fuzzer: renders hostile decks through the real renderer, loads
// the result in Chromium with no Content Security Policy to help, and looks for
// script execution, requests that are not pictures, markup outside its slide and
// styles outside their block. Not part of the test run. See docs/security.md.
//
//   pnpm --filter @starside-io/verso-build fuzz:browser --seconds 300 --seed 1
import { parseArgs } from 'node:util'
import { type ResolvedRegistry, renderDeck } from '@starside-io/verso-runtime'
import type { Manifest, Slide } from '@starside-io/verso-schema'
import puppeteer from 'puppeteer'
import { type Corpus, corpus } from '../../runtime/src/fuzz-corpus.js'
import { createProjectRegistry, loadLayoutsCss } from '../src/shared.js'

const { values: args } = parseArgs({
  options: {
    seconds: { type: 'string', default: '60' },
    seed: { type: 'string', default: '1' },
    batch: { type: 'string', default: '150' },
  },
})
const BATCH = Number(args.batch)
const deadline = Date.now() + Number(args.seconds) * 1000

/** A slide with hostile markup, or with hostile strings in ordinary fields. */
const hostileSlide = (id: string, c: Corpus, n: number): Slide => {
  const base = { id, layout: 'content' }
  if (n % 5 === 0) {
    const s = () => c.pick([c.html, c.css])()
    const tone = s()
    const content = [
      { type: 'heading', text: s() },
      { type: 'image', src: s(), alt: s(), caption: s() },
      { type: 'icon', name: c.pick(['check', s()]), label: `$'${s()}`, tone, weight: 'regular' },
      { type: 'card', header: s(), icon: c.pick(['check', s()]), iconTone: tone, tone, content: [] },
      { type: 'table', columns: [s(), s()], rows: [[s(), s()]], caption: s() },
      { type: 'embed', src: s().replace(/https?:/g, 'x:'), title: s() },
      { type: 'code', source: s(), language: s() },
    ]
    const overrides = { primary: s(), background: s() }
    return { ...base, title: s(), header: s(), source: s(), style_overrides: overrides, content } as unknown as Slide
  }
  const block =
    n % 2
      ? { type: 'svg', source: `<svg>${c.html()}`, alt: c.html() }
      : { type: 'html', source: c.html(), css: c.css() }
  return { ...base, content: [block] } as unknown as Slide
}

/** Runs in the page. Returns the ids of slides that broke a rule, and which. */
const inspect = (): Array<[id: string, problem: string]> => {
  const problems: Array<[string, string]> = []
  for (const host of document.querySelectorAll<HTMLElement>('.fuzz-host')) {
    const id = host.dataset.id as string
    const report = (problem: string) => problems.push([id, problem])
    const only = host.children.length === 1 && host.children[0]?.matches('section.verso-slide')
    if (!only) report('markup outside the slide')
    if (!host.nextElementSibling?.matches('.fuzz-after')) report('host was closed or extended')
    for (const el of host.querySelectorAll('*')) {
      for (const a of el.attributes) if (/^on/i.test(a.name)) report(`handler ${a.name}`)
      if (/^(?:script|object|embed|link|meta|base|form|input)$/i.test(el.localName)) {
        report(`element ${el.localName}`)
      }
      if (el.localName === 'iframe' && /^\s*(?:javascript|data):/i.test(el.getAttribute('src') ?? '')) {
        report('iframe address')
      }
    }
    for (const block of host.querySelectorAll('.verso-html, .verso-svg')) {
      const scope = [...block.classList].find((c) => c.startsWith('vx'))
      for (const el of block.querySelectorAll('*')) {
        if (getComputedStyle(el).position === 'fixed') report('position: fixed')
        if (/(?:^|\s)verso-/.test(el.getAttribute('class') ?? '')) report('reserved class')
      }
      const visit = (rules: CSSRuleList) => {
        for (const rule of rules) {
          if (rule instanceof CSSStyleRule) {
            // Commas in an escape, a string or :is() are not separators.
            let flat = rule.selectorText.replace(/\\./g, '_').replace(/"[^"]*"/g, '')
            while (/\([^()]*\)/.test(flat)) flat = flat.replace(/\([^()]*\)/g, '')
            if (!flat.split(',').every((s) => s.trim().startsWith(`.${scope}`))) {
              report(`selector ${rule.selectorText}`)
            }
          } else if (rule instanceof CSSMediaRule || rule instanceof CSSContainerRule) {
            visit(rule.cssRules)
          } else if (!(rule instanceof CSSKeyframesRule)) report(`rule ${rule.cssText}`)
        }
      }
      for (const style of block.querySelectorAll('style')) visit((style.sheet as CSSStyleSheet).cssRules)
    }
  }
  if (getComputedStyle(document.body).outlineStyle !== 'none') problems.push(['?', 'body restyled'])
  return problems
}

const registry: ResolvedRegistry = createProjectRegistry({}, [])
const styles = loadLayoutsCss()
const browser = await puppeteer.launch({ headless: true })
const page = await browser.newPage()
let hits = 0
let requests: string[] = []
await page.exposeFunction('versoHit', () => {
  hits++
})
page.on('dialog', (d) => void d.dismiss())
await page.setRequestInterception(true)
page.on('request', (r) => {
  if (/^(?:about|data):/.test(r.url())) return void r.continue()
  if (r.resourceType() !== 'image' && !r.isNavigationRequest()) requests.push(`${r.resourceType()} ${r.url()}`)
  if (r.isNavigationRequest() && r.frame() === page.mainFrame()) requests.push(`navigation ${r.url()}`)
  void r.abort()
})

let total = 0
let failures = 0
for (let seed = Number(args.seed); Date.now() < deadline; seed++) {
  const c = corpus(seed)
  const slides = new Map<string, Slide>()
  for (let i = 0; i < BATCH; i++) slides.set(`s${i}`, hostileSlide(`s${i}`, c, i))
  const manifest: Manifest = {
    title: c.html(),
    theme: 'verso-slate',
    paths: {},
    slide_order: [...slides.keys()],
    variables: { v: c.pick([c.html, c.css])() },
    watermark: { text: c.html(), position: 'bottom-left' },
    footer: { text: c.html(), logo: c.html() },
  }
  const markup = renderDeck({ manifest, slides, registry, pathId: 'full' })
    .slides.map((s) => `<div class="fuzz-host" data-id="${s.slide.id}">${s.html}</div><i class="fuzz-after"></i>`)
    .join('')

  hits = 0
  requests = []
  // Exports are parsed as a document, the viewer assigns innerHTML.
  const shell = (body: string) => `<!DOCTYPE html><style>${styles}</style><body>${body}</body>`
  await page.setContent(shell(seed % 2 ? markup : ''), { waitUntil: 'domcontentloaded' })
  if (seed % 2 === 0) {
    await page.evaluate((m) => {
      document.body.innerHTML = m
    }, markup)
  }
  const problems = await page.evaluate(inspect)
  await new Promise((done) => setTimeout(done, 50))
  if (hits > 0) problems.push(['?', `${hits} script executions`])
  for (const r of requests) problems.push(['?', `request ${r}`])
  total += BATCH
  for (const [id, problem] of problems.slice(0, 5)) {
    failures++
    console.error(`seed ${seed}, slide ${id}: ${problem}`)
    const content = slides.get(id)?.content
    if (content) console.error(`  ${JSON.stringify(content)}`)
  }
  if (failures > 20) break
}
await browser.close()
console.log(`${total} slides rendered, ${failures} problems`)
process.exitCode = failures ? 1 : 0
