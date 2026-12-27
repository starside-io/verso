/**
 * Drives the real editor in a headless browser, against a throwaway copy of the
 * layouts gallery, and checks what ends up on disk.
 *
 *   pnpm --filter @starside-io/verso-editor smoke [--shots <dir>] [--only <text>]
 *
 * Needs `pnpm build` first. Not part of `pnpm test`: it starts two servers and
 * a browser, and takes about a minute.
 */
import assert from 'node:assert/strict'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { type AddressInfo, createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { startViewer } from '@starside-io/verso-viewer'
import puppeteer, { type ElementHandle, type Page } from 'puppeteer'
import { startEditor } from '../src/server'

const { values: args } = parseArgs({
  options: { shots: { type: 'string' }, only: { type: 'string' } },
})

// --- A deck to break --------------------------------------------------------

const gallery = resolve(import.meta.dirname, '../../../examples/layouts-gallery')
// The real path: file watchers report changes under it.
const project = realpathSync(mkdtempSync(join(tmpdir(), 'verso-smoke-')))
cpSync(gallery, project, {
  recursive: true,
  filter: (path) => !['node_modules', 'dist'].includes(basename(path)),
})

const slideFile = (id: string) => join(project, 'slides', `${id}.json`)
const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf-8'))
const writeJson = (path: string, value: unknown) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
const readSlide = (id: string) => readJson(slideFile(id))
const deckFile = join(project, 'deck.json')

const text = (value: string) => ({ type: 'text', text: value })
const FIXTURES = [
  {
    id: 'smoke-blocks',
    title: 'Smoke blocks',
    layout: 'two-col',
    slots: {
      left: [text('Alpha'), { type: 'card', header: 'Box', content: [text('Inside')] }],
      right: [text('Omega')],
    },
  },
  {
    id: 'smoke-image',
    title: 'Smoke image',
    layout: 'image-left',
    slots: {
      image: [{ type: 'image', src: 'https://example.invalid/a.png', alt: 'A picture' }],
      body: [text('Body')],
    },
  },
  {
    id: 'smoke-chart',
    title: 'Smoke chart',
    layout: 'content',
    slots: {
      body: [
        {
          type: 'chart',
          kind: 'column',
          categories: ['2023', '2024', '2025'],
          series: [{ name: 'Revenue', values: [10, 20, 30] }],
        },
      ],
    },
  },
  {
    id: 'smoke-data',
    title: 'Smoke data',
    layout: 'content',
    slots: {
      body: [
        { type: 'table', columns: ['Name', 'Count'], rows: [['One', '1']] },
        {
          type: 'svg',
          alt: 'Dot',
          source: '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>',
        },
        { type: 'html', source: '<p>Raw</p>' },
      ],
    },
  },
]
for (const slide of FIXTURES) writeJson(slideFile(slide.id), slide)
const deck = readJson(deckFile)
writeJson(deckFile, {
  ...deck,
  paths: { ...deck.paths, short: { label: 'Short version', color: '#d9480f' } },
  slide_order: [...FIXTURES.map((s) => s.id), ...deck.slide_order],
})

// --- Servers and browser ----------------------------------------------------

const freePort = () =>
  new Promise<number>((done, fail) => {
    const probe = createServer()
    probe.on('error', fail)
    probe.listen(0, 'localhost', () => {
      const { port } = probe.address() as AddressInfo
      probe.close(() => done(port))
    })
  })

const viewerPort = await freePort()
let viewer = await startViewer({ projectRoot: project, port: viewerPort })
const editorPort = await freePort()
const editor = await startEditor({
  viewerUrl: `http://localhost:${viewerPort}`,
  port: editorPort,
})
const browser = await puppeteer.launch({ headless: true })
const page = await browser.newPage()
await page.setViewport({ width: 1680, height: 1000 })

// tsx wraps functions in this helper, also the ones sent to the page.
await page.evaluateOnNewDocument('window.__name = (fn) => fn')
// Exports open the file they made. Not here.
await page.evaluateOnNewDocument(() => {
  const original = window.fetch
  window.fetch = (input, init) => {
    if (typeof init?.body === 'string' && String(input).includes('/__verso/build-')) {
      const { open: _open, ...body } = JSON.parse(init.body)
      return original(input, { ...init, body: JSON.stringify(body) })
    }
    return original(input, init)
  }
})
page.on('dialog', (dialog) => void dialog.accept())
const crashes: string[] = []
page.on('pageerror', (err) => {
  // What the viewer does with a deck.json that cannot be read.
  if (!String(err).includes('Verso failed to load')) crashes.push(String(err))
})

// --- Helpers ----------------------------------------------------------------

/** Repeat a check until it passes. Saves and reloads take a moment. */
const eventually = async (check: () => unknown, ms = 8000): Promise<void> => {
  const end = Date.now() + ms
  for (;;) {
    try {
      await check()
      return
    } catch (err) {
      if (Date.now() > end) throw err
      await new Promise((r) => setTimeout(r, 60))
    }
  }
}

/** The first element that matches, optionally the one with this exact or partial text. */
const get = async (selector: string, label?: string, on: Page = page): Promise<ElementHandle> => {
  const found = await on.waitForFunction(
    (css: string, wanted?: string) => {
      const all = [...document.querySelectorAll(css)]
      if (wanted === undefined) return all[0]
      const textOf = (el: Element) => el.textContent?.trim() ?? ''
      return (
        all.find((el) => textOf(el) === wanted) ?? all.find((el) => textOf(el).includes(wanted))
      )
    },
    { timeout: 8000 },
    selector,
    label,
  )
  return found as ElementHandle
}
const click = async (selector: string, label?: string) => (await get(selector, label)).click()
const count = (selector: string) => page.$$eval(selector, (all) => all.length)
const textOf = (selector: string) =>
  page.$$eval(selector, (all) => all.map((el) => el.textContent ?? '').join('\n'))

/** Replace what is in a field, the way a person would. */
const fill = async (selector: string, value: string) => {
  const field = await get(selector)
  await field.focus()
  await field.evaluate((el) => (el as HTMLInputElement).select())
  if (value) await page.keyboard.type(value)
  else await page.keyboard.press('Backspace')
}
/** The input that belongs to a form label in the inspector. */
const byLabel = async (label: string): Promise<string> => {
  const row = await get('.inspector-form label.form-row', label)
  await row.evaluate((el) => {
    for (const old of document.querySelectorAll('[data-smoke]')) old.removeAttribute('data-smoke')
    el.querySelector('input, textarea, select')!.setAttribute('data-smoke', '')
  })
  return '[data-smoke]'
}

const openSlide = async (title: string) => {
  await click('.slide-list-item', title)
  await eventually(async () =>
    assert.match(await textOf('.slide-list-item.is-active'), RegExp(title)),
  )
}
const block = (address: string) => `.block-tree-item[data-block="${address}"]`

const center = async (selector: string, at = 0.5) => {
  const box = await (await get(selector)).boundingBox()
  assert(box, `${selector} is not visible`)
  return { x: box.x + box.width / 2, y: box.y + box.height * at }
}
/** Drag with the real mouse. `at` is how far down the target to let go, 0 to 1. */
const drag = async (from: string, to: string, at = 0.5, whileOver?: () => Promise<unknown>) => {
  const start = await center(from)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  const end = await center(to, at)
  await page.mouse.move((start.x + end.x) / 2, (start.y + end.y) / 2, { steps: 4 })
  // The browser reports a drag at its own pace, so come to rest like a hand does.
  for (const dx of [0, 1, 2]) {
    await page.mouse.move(end.x + dx, end.y, { steps: 2 })
    await new Promise((r) => setTimeout(r, 80))
  }
  await whileOver?.()
  await page.mouse.up()
}
const preview = async () => {
  const frame = page.frames().find((f) => f.url().includes('edit=1'))
  assert(frame, 'no preview')
  return frame
}
const press = async (key: string, ...modifiers: ('Control' | 'Shift' | 'Alt')[]) => {
  for (const m of modifiers) await page.keyboard.down(m)
  await page.keyboard.press(key as 'Enter')
  for (const m of modifiers) await page.keyboard.up(m)
}

let shots = 0
const shoot = async (name: string) => {
  if (!args.shots) return
  mkdirSync(args.shots, { recursive: true })
  const file = `${String(++shots).padStart(2, '0')}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`
  await page.screenshot({ path: join(args.shots, file) as `${string}.png` })
}

// --- Flows ------------------------------------------------------------------

const flows: [name: string, run: () => Promise<void>][] = [
  [
    'slide list and layout picker',
    async () => {
      await openSlide('Smoke blocks')
      await click('.toolbar-btn-layout')
      await get('.layout-picker')
      await shoot('layout picker')
      await click('.layout-card[data-layout="three-col"]')
      await eventually(() => assert.equal(readSlide('smoke-blocks').layout, 'three-col'))
      await press('z', 'Control')
      await eventually(() => assert.equal(readSlide('smoke-blocks').layout, 'two-col'))
    },
  ],
  [
    'add, edit and delete a block',
    async () => {
      await openSlide('Smoke blocks')
      await page.select('.slot-group[data-slot="right"] .slot-add', 'text')
      await get(block('right:1'))
      await fill(await byLabel('Text'), 'Typed in the form')
      await eventually(() =>
        assert.equal(readSlide('smoke-blocks').slots.right[1].text, 'Typed in the form'),
      )
      // Saves come back as changes on disk. None of it may eat what is typed.
      const sentence = 'A longer sentence, typed at a steady pace while every key is saved.'
      await fill(await byLabel('Text'), '')
      await page.keyboard.type(sentence, { delay: 35 })
      await eventually(() => assert.equal(readSlide('smoke-blocks').slots.right[1].text, sentence))
      assert.equal(
        await page.$eval('[data-smoke]', (el) => (el as HTMLInputElement).value),
        sentence,
      )
      await shoot('block edited')
      await click('.inspector-form button[title="Delete"]')
      await eventually(() => assert.equal(readSlide('smoke-blocks').slots.right.length, 1))
    },
  ],
  [
    'drag and drop in the block tree',
    async () => {
      await openSlide('Smoke blocks')
      const outline = () => {
        const { slots } = readSlide('smoke-blocks')
        const names = (blocks: any[] = []): unknown[] =>
          blocks.map((b) => (b.type === 'card' ? names(b.content) : b.text))
        return { left: names(slots.left), right: names(slots.right) }
      }
      const becomes = (left: unknown[], right: unknown[]) =>
        eventually(() => assert.deepEqual(outline(), { left, right }))

      await becomes(['Alpha', ['Inside']], ['Omega'])
      // Into the card, then out of it to another slot.
      await drag(block('left:0'), block('left:1'), 0.5, () => shoot('dragging into a card'))
      await becomes([['Inside', 'Alpha']], ['Omega'])
      await drag(block('left:0.1'), block('right:0'), 0.2, () => shoot('dragging between slots'))
      await becomes([['Inside']], ['Alpha', 'Omega'])
      // Reorder.
      await drag(block('right:0'), block('right:1'), 0.8)
      await becomes([['Inside']], ['Omega', 'Alpha'])
      await press('z', 'Control')
      await becomes([['Inside']], ['Alpha', 'Omega'])
      await press('z', 'Control', 'Shift')
      await becomes([['Inside']], ['Omega', 'Alpha'])
      // The same with the keyboard. The focus stays on the block.
      await click(block('right:1'))
      await press('ArrowUp', 'Alt')
      await becomes([['Inside']], ['Alpha', 'Omega'])
      await eventually(async () =>
        assert.equal(
          await page.evaluate(() => document.activeElement?.getAttribute('data-block')),
          'right:0',
        ),
      )
    },
  ],
  [
    'drops a slot does not take',
    async () => {
      await openSlide('Smoke image')
      const before = readSlide('smoke-image')
      await drag(block('body:0'), block('image:0'), 0.8, async () => {
        await eventually(async () =>
          assert.match(await textOf('.drop-problem'), /takes only image blocks, not text/),
        )
        await shoot('drop refused')
      })
      await eventually(async () => assert.equal(await count('.drop-problem'), 0))
      assert.deepEqual(readSlide('smoke-image'), before)
    },
  ],
  [
    'chart form',
    async () => {
      await openSlide('Smoke chart')
      await click(block('body:0'))
      const chart = () => readSlide('smoke-chart').slots.body[0]
      const lines = '[data-chart-rows="reference_lines"]'
      const growth = '[data-chart-rows="growth"]'
      await click(`${lines} .form-add-btn`)
      await fill(`${lines} input[type=number]`, '25')
      await fill(`${lines} input[type=text]`, 'Target')
      await page.select(`${lines} select`, 'accent')
      await eventually(() =>
        assert.deepEqual(chart().reference_lines, [{ value: 25, label: 'Target', tone: 'accent' }]),
      )
      await page.select('[aria-label="Forecast starts at"]', '2025')
      await click(`${growth} .form-add-btn`)
      await eventually(() => {
        assert.equal(chart().forecast_from, '2025')
        assert.deepEqual(chart().growth, [{ from: '2023', to: '2025' }])
      })
      // Backwards is explained and not saved, and what was picked stays.
      await page.select(`${growth} [aria-label$="to"]`, '2023')
      await eventually(async () =>
        assert.match(await textOf(`${growth} .form-error`), /run forward/),
      )
      assert.deepEqual(chart().growth, [{ from: '2023', to: '2025' }])
      await (await get(growth)).scrollIntoView()
      await shoot('chart form')
      await page.select(`${growth} [aria-label$="to"]`, '2024')
      await eventually(() => assert.deepEqual(chart().growth, [{ from: '2023', to: '2024' }]))
      // A kind that has no brackets drops them and stays valid.
      await page.select(await byLabel('Kind'), 'bar')
      await eventually(() => {
        assert.equal(chart().kind, 'bar')
        assert.equal(chart().growth, undefined)
        assert.equal(chart().reference_lines.length, 1)
      })
      await press('z', 'Control')
      await eventually(() => assert.equal(chart().kind, 'column'))
    },
  ],
  [
    'table, svg and html forms',
    async () => {
      await openSlide('Smoke data')
      const body = () => readSlide('smoke-data').slots.body
      await click(block('body:0'))
      await fill(await byLabel('Rows'), 'Two | 2')
      await eventually(() => assert.deepEqual(body()[0].rows, [['Two', '2']]))
      await shoot('table form')
      await click(block('body:1'))
      await fill(await byLabel('Description'), 'A dot')
      await eventually(() => assert.equal(body()[1].alt, 'A dot'))
      await click(block('body:2'))
      await fill(await byLabel('Source'), '<p>Edited</p>')
      await eventually(() => assert.equal(body()[2].source, '<p>Edited</p>'))
      await shoot('html form')
    },
  ],
  [
    'issues tab',
    async () => {
      await openSlide('Smoke blocks')
      const { left } = readSlide('smoke-blocks').slots
      await click(block('left:0'))
      await click('.inspector-form button[title="Delete"]')
      await click('.bottom-tab', 'Issues')
      await eventually(async () => assert.match(await textOf('.issue-row'), /left/))
      await shoot('issue shown')
      // Held back until it is fixed.
      assert.deepEqual(readSlide('smoke-blocks').slots.left, left)
      await press('z', 'Control')
      await eventually(async () =>
        assert.doesNotMatch(await textOf('.issue-group'), /smoke-blocks/),
      )
      await click('.bottom-tab', 'Slide JSON')
    },
  ],
  [
    'click a block in the preview',
    async () => {
      await openSlide('Smoke blocks')
      await eventually(async () => {
        const target = await (await preview()).$('[data-block-path="right:0"]')
        assert(target, 'block not drawn yet')
        await target.click()
        assert.equal(await count(`${block('right:0')}.is-active`), 1)
      })
      await eventually(async () => {
        const marked = await (await preview()).$('[data-block-path="right:0"].is-edit-highlight')
        assert(marked, 'not outlined in the preview')
      })
      await shoot('selected from the preview')
    },
  ],
  [
    'paths view',
    async () => {
      await click('.toolbar-btn', 'Paths')
      await get('.paths-canvas')
      const node = (id: string) => `.path-node[title^="${id}"]`
      const order = () =>
        readJson(deckFile)
          .slide_order.filter((e: unknown) => typeof e === 'string')
          .slice(0, 2)
      assert.deepEqual(order(), ['smoke-blocks', 'smoke-image'])
      await drag(node('smoke-blocks'), node('smoke-image'), 0.3)
      await eventually(() => assert.deepEqual(order(), ['smoke-image', 'smoke-blocks']))
      await drag(node('smoke-blocks'), node('smoke-image'), 0.3)
      await eventually(() => assert.deepEqual(order(), ['smoke-blocks', 'smoke-image']))

      const stroke = () => page.$eval('.paths-svg path', (p) => p.getAttribute('stroke'))
      const own = await stroke()
      await click('.paths-legend-btn', 'Path colors')
      await eventually(async () => assert.notEqual(await stroke(), own))
      await shoot('paths with theme colors')
      await click('.paths-legend-btn', 'Theme colors')

      // Leave one path, then the other one too.
      const boxes = async () => page.$$(`${node('smoke-image')} input[type=checkbox]`)
      await (await boxes())[1]!.click()
      await eventually(() => assert.deepEqual(readSlide('smoke-image').path_include, ['full']))
      await shoot('path lanes')
      await (await boxes())[0]!.click()
      await eventually(async () => {
        const checked = await Promise.all(
          (await boxes()).map((b) => b.evaluate((el) => (el as HTMLInputElement).checked)),
        )
        assert.deepEqual(checked, [false, false])
      })
      for (const box of await boxes()) {
        await box.click()
        await new Promise((r) => setTimeout(r, 300))
      }
      await eventually(() => {
        const { path_include, path_exclude } = readSlide('smoke-image')
        assert.deepEqual([path_include, path_exclude], [undefined, undefined])
      })
      await click('.toolbar-btn', 'Paths')
    },
  ],
  [
    'find and replace, slide search',
    async () => {
      await press('f', 'Control', 'Shift')
      await get('.find-replace-input:focus')
      await page.keyboard.type('Omega')
      await shoot('find and replace')
      const inputs = await page.$$('.find-replace-input')
      await inputs[1]!.focus()
      await page.keyboard.type('Zeta')
      await click('.find-replace button', 'All')
      await eventually(() => assert.match(JSON.stringify(readSlide('smoke-blocks')), /Zeta/))
      await press('Escape')
      await eventually(async () => assert.equal(await count('.find-replace'), 0))
      await press('k', 'Control')
      await get('.slide-search-input:focus')
      await page.keyboard.type('smoke chart')
      await shoot('slide search')
      await press('Enter')
      await eventually(async () =>
        assert.match(await textOf('.slide-list-item.is-active'), /Smoke chart/),
      )
    },
  ],
  [
    'deck properties and watermark',
    async () => {
      await click('.toolbar-btn', 'Deck')
      await get('.deck-properties input:focus')
      await press('Escape')
      await eventually(async () => assert.equal(await count('.deck-properties'), 0))
      await click('.toolbar-btn', 'Deck')
      await get('.deck-properties input:focus')
      await fill('.deck-properties input', 'Smoke deck')
      await shoot('deck properties')
      await click('.deck-properties button', 'Save')
      await eventually(() => assert.equal(readJson(deckFile).title, 'Smoke deck'))
      await eventually(async () => assert.equal(await count('.deck-properties'), 0))
      await click('.toolbar-btn', 'Watermark')
      await get('.deck-properties input:focus')
      await fill('.deck-properties input', 'Draft copy')
      await shoot('watermark')
      await click('.deck-properties button', 'Save')
      await eventually(() => assert.equal(readJson(deckFile).watermark.text, 'Draft copy'))
      await eventually(async () => {
        const shown = await (await preview()).evaluate(() => document.body.textContent)
        assert.match(shown ?? '', /Draft copy/)
      })
    },
  ],
  [
    'transitions and themes',
    async () => {
      await openSlide('Smoke chart')
      await click('.editor-pane-right button', 'Transitions')
      await shoot('transitions')
      await click('.editor-pane-right button', 'Zoom')
      await eventually(() => assert.match(readSlide('smoke-chart').transition ?? '', /zoom/))
      await click('.editor-pane-right button', 'Themes')
      await shoot('themes')
      await click('.theme-name', 'verso-slate')
      await eventually(() => assert.equal(readJson(deckFile).theme, 'verso-slate'))
      await click('.editor-pane-right button', 'Inspector')
    },
  ],
  [
    'exports',
    async () => {
      await openSlide('Smoke chart')
      const exported = async (
        kind: string,
        file: RegExp,
        start: string,
        confirm?: () => Promise<void>,
      ) => {
        const done = page.waitForResponse((r) => r.url().includes(`/__verso/build-${kind}`), {
          timeout: 180_000,
        })
        await (await (await get('.split-button', 'Export')).$('.split-button-caret'))!.click()
        await click('.dropdown-item', kind.toUpperCase())
        await confirm?.()
        const result = (await (await done).json()) as any
        const path: string = result.file ?? result.files?.[0]?.file
        assert(path, `no file: ${JSON.stringify(result)}`)
        assert.match(path, file)
        assert(existsSync(path) && statSync(path).size > 10_000, `${path} is empty`)
        assert.equal(readFileSync(path).subarray(0, start.length).toString('latin1'), start)
        await eventually(async () => assert.equal(await count('.toolbar-spinner'), 0))
      }
      await exported('png', /smoke-chart\.png$/, '\x89PNG')
      await exported('html', /\.html$/, '<!', async () => {
        await get('.export-dialog')
        await shoot('html export dialog')
        await click('.export-dialog button', 'Inline')
      })
      await exported('pdf', /\.pdf$/, '%PDF-')
    },
  ],
  [
    'recovery from a broken slide file',
    async () => {
      await openSlide('Smoke data')
      const file = slideFile('smoke-data')
      const good = readFileSync(file, 'utf-8')
      writeFileSync(file, good.replace('"layout"', 'layout'))
      await click('.bottom-tab', 'Issues')
      await eventually(async () => assert.match(await textOf('.issue-row'), /not valid JSON/))
      await eventually(async () =>
        assert.match(
          (await (await preview()).evaluate(() => document.body.innerText)) ?? '',
          /cannot be shown/,
        ),
      )
      await shoot('broken file')
      // The way many tools save: a new file takes the place of the old one.
      writeFileSync(`${file}.new`, good.replace('Smoke data', 'Smoke data fixed'))
      renameSync(`${file}.new`, file)
      await get('.slide-list-item.is-active', 'Smoke data fixed')
      await eventually(async () => {
        assert.doesNotMatch(await textOf('.issue-row'), /not valid JSON/)
        const shown = await (await preview()).evaluate(() => document.body.innerText)
        assert.match(shown ?? '', /Smoke data fixed/)
      })
      await get(block('body:0'))
      await shoot('recovered')

      // The same for deck.json: the editor keeps the last good version.
      const goodDeck = readFileSync(deckFile, 'utf-8')
      writeFileSync(deckFile, goodDeck.slice(0, -10))
      await eventually(async () => assert.match(await textOf('.issue-row'), /deck\.json/))
      assert((await count('.slide-list-item')) > 10)
      writeFileSync(deckFile, goodDeck)
      await eventually(async () => assert.doesNotMatch(await textOf('.issue-row'), /deck\.json/))

      // And when it is already broken as the editor opens.
      writeFileSync(deckFile, goodDeck.slice(0, -10))
      await page.reload()
      await eventually(async () => assert.match(await textOf('.editor-error'), /deck\.json/))
      writeFileSync(deckFile, goodDeck)
      await get('.slide-list-item', 'Smoke data fixed')

      // A change made while the viewer was away shows up once it is back.
      await viewer.close()
      writeFileSync(file, good.replace('Smoke data', 'Smoke data while away'))
      viewer = await startViewer({ projectRoot: project, port: viewerPort })
      await get('.slide-list-item', 'Smoke data while away')
    },
  ],
]

// --- Run --------------------------------------------------------------------

let failed = 0
try {
  await page.goto(`http://localhost:${editorPort}`)
  await get('.slide-list-item', 'Smoke blocks')
  for (const [name, run] of flows) {
    if (args.only && !name.includes(args.only)) continue
    crashes.length = 0
    try {
      await run()
      assert.deepEqual(crashes, [], 'the page threw')
      console.log(`ok    ${name}`)
    } catch (err) {
      failed++
      console.error(
        `FAIL  ${name}\n      ${String((err as Error).stack).replace(/\n/g, '\n      ')}`,
      )
      await shoot(`failed ${name}`)
      await page.mouse.up().catch(() => {})
      await page.reload()
      await get('.slide-list-item')
    }
  }
} finally {
  await browser.close()
  await editor.close()
  await viewer.close()
  rmSync(project, { recursive: true, force: true })
}
console.log(failed ? `${failed} failed` : 'All flows passed.')
process.exit(failed ? 1 : 0)
