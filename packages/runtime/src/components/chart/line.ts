import { growthSeries } from '@starside-io/verso-schema'
import {
  type Stretch,
  categoryAxis,
  drawReferences,
  drawValueAxis,
  headRows,
  legendItems,
  note,
  referenceMargin,
  references,
  sideLegend,
  topLegend,
  touches,
  valueAxis,
  withReferences,
} from './frame.js'
import { type Box, declutter, overlaps, spread } from './labels.js'
import { type ChartModel, type Drawing, totalAt } from './model.js'
import { GAP } from './paint.js'
import { linear } from './scale.js'
import { FONT, baseline, label, line, n, widest } from './svg.js'
import { textWidth, truncate } from './text.js'

type Point = [number, number]

// Dots plus gaps, long enough to read as dashes on a thick line.
const DASH = '10 9'

const ROOM = FONT.value + 13
const END_GAP = FONT.value * 1.3

const path = (points: readonly (Point | null)[]): string => {
  let d = ''
  let pen = false
  for (const p of points) {
    if (!p) {
      pen = false
      continue
    }
    d += `${pen ? 'L' : 'M'}${n(p[0])} ${n(p[1])}`
    pen = true
  }
  return d
}

/** Consecutive runs of present points, so gaps in the data stay gaps. */
const runs = (points: readonly (Point | null)[]): Point[][] => {
  const out: Point[][] = [[]]
  for (const p of points) {
    if (p) (out.at(-1) as Point[]).push(p)
    else out.push([])
  }
  return out.filter((r) => r.length)
}

/** Whether the segment pq passes through the box (sampled, which is plenty here). */
const crosses = (p: Point, q: Point, b: Box): boolean => {
  if (Math.max(p[0], q[0]) < b.x - 2 || Math.min(p[0], q[0]) > b.x + b.w + 2) return false
  if (Math.max(p[1], q[1]) < b.y - 1 || Math.min(p[1], q[1]) > b.y + b.h + 1) return false
  for (let t = 0; t <= 1; t += 0.02) {
    const x = p[0] + (q[0] - p[0]) * t
    const y = p[1] + (q[1] - p[1]) * t
    if (x > b.x - 2 && x < b.x + b.w + 2 && y > b.y - 1 && y < b.y + b.h + 1) return true
  }
  return false
}

const stroke = (d: string, css: string, width: number, dashes = ''): string =>
  d &&
  `<path d="${d}" fill="none" stroke="${css}" stroke-width="${width}" stroke-linejoin="round" ${dashes ? `stroke-dasharray="${dashes}"` : 'stroke-linecap="round"'}/>`

/** Forecast points are hollow. */
const dot = (p: Point, r: number, css: string, forecast = false): string =>
  forecast
    ? `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${r - 1.5}" fill="${GAP}" stroke="${css}" stroke-width="3"/>`
    : `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${r}" fill="${css}" stroke="${GAP}" stroke-width="2.5"/>`

/** Whether any line of the chart passes through the box. */
const onLine = (tracks: readonly (Point | null)[][], b: Box, margin = 0): boolean => {
  const box = { x: b.x - margin, y: b.y - margin, w: b.w + 2 * margin, h: b.h + 2 * margin }
  return tracks.some((track) =>
    track.some((p, i) => {
      const q = track[i + 1]
      return !!p && crosses(p, q ?? p, box)
    }),
  )
}

const lastIndex = (values: readonly (number | null)[]): number => {
  for (let i = values.length - 1; i >= 0; i--) if (values[i] !== null) return i
  return -1
}

/** `margin` is room to the right of the plot for the names of reference lines. */
export const drawLine = (m: ChartModel, margin = 0): Drawing => {
  const { width, height, categories, series, format } = m
  const single = series.length === 1
  const filled = m.block.kind === 'area'
  const mode = m.block.legend ?? 'auto'
  const items = legendItems(m)
  const top = !single && mode === 'top' ? topLegend(items, width) : { svg: '', height: 0 }
  const names = !single && (mode === 'auto' || mode === 'right')

  const values = series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  const min = Math.min(...values)
  const max = Math.max(...values)
  // A line may leave zero out when the movement would otherwise be invisible,
  // but then the axis has to say so.
  const zero = filled || min <= 0 || min / max < 0.75
  const zeroBased = zero && !((m.block.y_axis?.min ?? 0) > 0)

  // Every point of a single series gets a label while they fit.
  const roughStep = width / Math.max(1, categories.length)
  const everyPoint =
    single &&
    widest(
      values.map((v) => format(v)),
      FONT.value,
      600,
    ) +
      10 <=
      roughStep
  const showAxis = m.block.y_axis?.show ?? !(m.showLabels && zeroBased && everyPoint)
  const axis = valueAxis(m, withReferences(m, values), { show: showAxis, zero })

  const ends = series.map((s) => {
    const at = lastIndex(s.values)
    return { at, text: at >= 0 && m.showLabels ? format(s.values[at] as number) : '' }
  })
  const valueCol = single
    ? 0
    : widest(
        ends.map((e) => e.text),
        FONT.value,
        700,
      )
  const nameMax = width * 0.26
  const shown = series.map((s) => (names ? truncate(s.name, nameMax, FONT.category, 600) : ''))
  const nameWeight = (si: number) => (m.isLit(si) && m.hasHighlight ? 600 : undefined)
  const nameCol = Math.max(0, ...shown.map((s, si) => textWidth(s, FONT.category, nameWeight(si))))
  const endRoom = single ? 0 : 20 + valueCol + (names ? (valueCol ? 10 : 0) + nameCol : 0)

  const firstLabel = widest([categories[0] ?? ''], FONT.category) / 2
  const inset = Math.min(roughStep / 2, Math.max(firstLabel, single ? 34 : 14))
  // Below zero the lowest tick label is a wide one: keep the first category clear.
  const clear = axis.domain[0] < 0 ? firstLabel + 6 : Math.max(0, inset - axis.width * 0.6)
  const left = axis.width + (axis.width ? clear : inset)
  const right = width - margin - Math.max(endRoom, inset)
  const span = right - left
  const px = (i: number) =>
    categories.length === 1 ? left + span / 2 : left + (span * i) / (categories.length - 1)
  const step = categories.length > 1 ? span / (categories.length - 1) : span
  const cats = categoryAxis(m, step, width)
  const bottom = height - cats.height
  const notes = categories.map((c) => {
    const text = m.noteFor(c)
    return text
      ? note(text, Math.max(280, step * 1.8), 'var(--color-primary-text)', showAxis)
      : undefined
  })
  const head = headRows(m)
  const noteRoom = Math.max(
    0,
    ...notes.map((t) => (t ? t.height + (single && m.showLabels ? 30 : 8) : 0)),
  )
  const headroom = top.height + head.height
  const plotTop = headroom + noteRoom + (m.showLabels && single ? ROOM : 12)
  const y = linear(axis.domain, [bottom, plotTop])
  const plotRight = single ? width - margin : right

  const tracks = series.map((s) =>
    s.values.map((v, i): Point | null => (v === null ? null : [px(i), y(v)])),
  )
  let body = top.svg + drawValueAxis(m, axis, y, plotRight)
  if (!showAxis || !zeroBased || m.block.y_axis?.gridlines === false)
    body += baseline(axis.width, bottom, plotRight, bottom)

  const refs = references(m)
  const levels = refs.map((r) => y(r.value))
  const from = m.forecastFrom
  // A forecast starts where the actuals end: its first stretch is a guess too.
  const divider = from < categories.length ? px(Math.max(0, from - 1)) : width

  // Muted lines first so the highlighted one is never crossed out.
  const order = series.map((_, i) => i).sort((a, b) => Number(m.isLit(a)) - Number(m.isLit(b)))
  const dense = categories.length > 14
  for (const si of order) {
    const track = tracks[si] as (Point | null)[]
    const paint = m.seriesPaint(si)
    const strong = m.isLit(si)
    if (filled) {
      for (const run of runs(track)) {
        const first = run[0] as Point
        const last = run.at(-1) as Point
        body += `<path d="${path(run)}L${n(last[0])} ${n(bottom)}L${n(first[0])} ${n(bottom)}Z" fill="${paint.css}" fill-opacity="0.16"/>`
      }
      if (from < categories.length) {
        // Fade what is not known yet.
        const fade = `<rect x="${n(divider)}" y="${n(plotTop)}" width="${n(plotRight - divider)}" height="${n(bottom - plotTop)}" fill="${GAP}" fill-opacity="0.55"/>`
        body += fade
      }
    }
    const weight = strong ? 4.5 : 3
    body += stroke(path(track.slice(0, from)), paint.css, weight)
    if (from < categories.length) {
      body += stroke(path(track.slice(Math.max(0, from - 1))), paint.css, weight, DASH)
    }
    track.forEach((p, i) => {
      if (!p) return
      const alone = !track[i - 1] && !track[i + 1]
      const isEnd = i === ends[si]?.at
      const lit = m.block.highlight?.category && m.isLit(si, categories[i])
      if (isEnd || lit) body += dot(p, 8, paint.css, i >= from)
      else if (alone || (single && !dense)) body += dot(p, 6, paint.css, i >= from)
    })
  }

  const placed: Box[] = []
  let writing = ''
  if (single && m.showLabels) {
    const track = tracks[0] as (Point | null)[]
    const vals = (series[0] as (typeof series)[number]).values
    const labels = track.flatMap((p, i) => {
      if (!p) return []
      const text = format(vals[i] as number)
      const w = textWidth(text, FONT.value, 600)
      // Prefer above the point; slide sideways or go below when a line would run
      // through the text.
      const around = [track[i - 1], track[i + 1]].filter((q): q is Point => !!q)
      const dip = around.length === 2 && around.every((q) => q[1] < p[1] - 4)
      const up = p[1] - ROOM / 2 - 3
      const down = p[1] + ROOM / 2 + 5
      const beside = w / 2 + 16
      const spots: Point[] = [
        [p[0], up],
        [p[0] + w / 2 - 4, up],
        [p[0] - w / 2 + 4, up],
        [p[0], down],
        [p[0] - w / 2 + 4, down],
        [p[0] + w / 2 - 4, down],
        [p[0] + beside, up + 8],
        [p[0] - beside, up + 8],
        [p[0] + beside, down - 8],
        [p[0] - beside, down - 8],
        [p[0], up - 14],
        [p[0], down + 14],
      ]
      if (dip) spots.unshift([p[0], down])
      const boxAt = ([cx, y0]: Point): Box => {
        const x0 = Math.max(axis.width + w / 2 + 2, Math.min(width - w / 2, cx))
        return { x: x0 - w / 2, y: y0 - FONT.value / 2, w, h: FONT.value }
      }
      const clear = (b: Box, room: number, mindReferences: boolean) =>
        b.y >= headroom &&
        b.y + b.h < bottom - 2 &&
        !onLine(tracks, b, room) &&
        !(mindReferences && levels.some((l) => touches(b, l)))
      const boxes = spots.map(boxAt)
      const box =
        boxes.find((b) => clear(b, 5, true)) ??
        boxes.find((b) => clear(b, 1, true)) ??
        boxes.find((b) => clear(b, 1, false)) ??
        boxAt([p[0], up])
      const cy = box.y + FONT.value / 2
      const x = box.x + w / 2
      const lit = m.hasHighlight && m.isLit(0, categories[i])
      const isEnd = i === ends[0]?.at
      return [
        {
          box,
          priority:
            (lit ? 8 : 0) +
            (isEnd ? 4 : 0) +
            (vals[i] === max ? 2 : 0) +
            (i === 0 || vals[i] === min || m.noteFor(categories[i] ?? '') ? 1 : 0),
          svg: label(x, cy, text, {
            size: FONT.value,
            weight: lit || isEnd ? 700 : 600,
            anchor: 'middle',
            halo: true,
          }),
        },
      ]
    })
    for (const l of declutter(everyPoint ? labels : labels.filter((l) => l.priority > 0), [], 6)) {
      placed.push(l.box)
      writing += l.svg
    }
  }
  const named = drawReferences(m, y, {
    span: [axis.width, plotRight],
    edges: [plotTop, bottom],
    text: placed,
    marks: head.legs(top.height, px, (i) =>
      Math.min(bottom, ...tracks.flatMap((t) => (t[i] ? [(t[i] as Point)[1]] : []))),
    ),
    hits: (b) => onLine(tracks, b, 5),
    margin,
  })
  if (!named) return drawLine(m, referenceMargin(m))
  body += named.lines + writing + named.names
  const blocked = [
    ...named.boxes,
    ...levels.map((l): Box => ({ x: axis.width, y: l - 3, w: plotRight - axis.width, h: 6 })),
  ]

  if (!single && (names || m.showLabels)) {
    const targets = series.map((_, si) => {
      const at = ends[si]?.at ?? -1
      return at < 0 ? bottom : ((tracks[si] as (Point | null)[])[at] as Point)[1]
    })
    const ys = spread(targets, END_GAP, plotTop - 4, bottom - 8)
    // One displaced label is enough to need leaders on all of them.
    const leaders = targets.some((t, si) => Math.abs(t - (ys[si] as number)) > 9)
    series.forEach((_, si) => {
      const at = ends[si]?.at ?? -1
      if (at < 0) return
      const p = (tracks[si] as (Point | null)[])[at] as Point
      const ly = ys[si] as number
      const strong = m.isLit(si)
      const weight = m.hasHighlight && !strong ? 500 : 700
      const opacity = strong ? undefined : 0.75
      if (leaders || at < categories.length - 1) {
        body += line(p[0] + 8, p[1], right + 16, ly, { stroke: m.seriesPaint(si).css, width: 2 })
      }
      if (valueCol) {
        body += label(right + 20, ly, ends[si]?.text ?? '', { size: FONT.value, weight, opacity })
      }
      if (names) {
        body += label(right + 20 + (valueCol ? valueCol + 10 : 0), ly, shown[si] as string, {
          size: FONT.category,
          weight: nameWeight(si),
          opacity: strong ? 0.9 : 0.75,
        })
      }
    })
  }

  notes.forEach((own, i) => {
    if (!own) return
    // With one series highlighted the note is about its point, which gets a dot.
    const litIndex = m.block.highlight?.series ? series.findIndex((_, si) => m.isLit(si)) : -1
    const noted = tracks[litIndex]?.[i] ? tracks[litIndex] : undefined
    const point = noted?.[i]
    if (point && !single) body += dot(point, 8, m.seriesPaint(litIndex).css, i >= from)
    const levelsAt = (noted ? [noted] : tracks).flatMap((t) => (t[i] ? [(t[i] as Point)[1]] : []))
    if (!levelsAt.length) return
    const stemX = px(i)
    const blockers = [...placed, ...blocked]
    const free = (b: Box) => !onLine(tracks, b, 6) && !blockers.some((o) => overlaps(b, o, 6))
    // Slide away from the point, upwards first, until the text is clear of
    // lines, labels and references. The stem must not cross a reference line.
    const search = (up: boolean) => {
      const target = up ? Math.min(...levelsAt) - 11 : Math.max(...levelsAt) + 11
      for (let d = 2; d < height; d += 4) {
        const at = up ? target - d : target + d + own.height
        const box = own.box(stemX, at, width)
        if (up ? box.y < headroom : box.y + box.h > bottom - 6) return undefined
        if (!free(box)) continue
        const stem = up ? [at + 2, target] : [target, box.y - 5]
        const [y1, y2] = stem as [number, number]
        const cut = levels.some((l) => l > y1 && l < y2)
        // The stem stops at a value label rather than running through it.
        const inWay = placed.filter(
          (b) => stemX > b.x && stemX < b.x + b.w && b.y < y2 && b.y + b.h > y1,
        )
        const end = up ? Math.min(y2, ...inWay.map((b) => b.y - 4)) : y2
        const begin = up ? y1 : Math.max(y1, ...inWay.map((b) => b.y + b.h + 4))
        // Straight on top of a value the note would read as a second value.
        if (inWay.length > 0 && end - begin < 18) continue
        return { at, cut, y1: begin, y2: end, d }
      }
      return undefined
    }
    const above = search(true)
    const under = above && !above.cut ? undefined : search(false)
    const spot = under && (!above || !under.cut) ? under : above
    const at = spot?.at ?? headroom + own.height
    if (spot && spot.y2 - spot.y1 > 14) {
      body += line(stemX, spot.y1, stemX, spot.y2, { opacity: 0.4 })
    }
    body += own.draw(stemX, at, width)
    placed.push(own.box(stemX, at, width))
  })
  body += head.draw(
    top.height,
    px,
    (i, g) => {
      const which = growthSeries(m.block, g)
      const p = typeof which === 'number' ? tracks[which]?.[i] : undefined
      const over = placed.filter((b) => px(i) > b.x - 4 && px(i) < b.x + b.w + 4).map((b) => b.y)
      return Math.min(p ? p[1] - 8 : bottom, ...over.filter((v) => !p || v < p[1]))
    },
    divider,
    bottom,
    plotRight,
    placed,
  )
  return { height, body: body + cats.draw(px, bottom) }
}

/** Several area series are drawn as a stack: overlapping fills cannot be read. */
export const drawStackedArea = (m: ChartModel, margin = 0): Drawing => {
  const { width, height, categories, series, format } = m
  const items = legendItems(m)
  const mode = m.block.legend ?? 'auto'
  const top = mode === 'top' ? topLegend(items, width) : { svg: '', height: 0 }
  const last = categories.length - 1
  const withValue = items.map((item, i) => ({
    ...item,
    name: m.showLabels ? `${item.name} ${format(series[i]?.values[last] ?? 0)}` : item.name,
  }))
  const side = mode === 'auto' || mode === 'right' ? sideLegend(withValue, width * 0.3) : undefined

  const totals = categories.map((_, i) => totalAt(series, i))
  const axis = valueAxis(m, withReferences(m, totals), {
    show: m.block.y_axis?.show ?? true,
    zero: true,
  })
  const left = axis.width
  const right = width - margin - (side ? side.width + 20 : 0)
  const px = (i: number) => (last === 0 ? (left + right) / 2 : left + ((right - left) * i) / last)
  const step = last > 0 ? (right - left) / last : right - left
  const cats = categoryAxis(m, step, width)
  const bottom = height - cats.height
  const notes = categories.map((c) => {
    const text = m.noteFor(c)
    return text ? note(text, 240, 'var(--color-primary-text)', true) : undefined
  })
  const head = headRows(m)
  const plotTop =
    top.height + head.height + Math.max(12, ...notes.map((t) => (t ? t.height + 20 : 0)))
  const y = linear(axis.domain, [bottom, plotTop])

  const noteAt = (i: number): number | undefined => {
    const own = notes[i]
    if (!own) return undefined
    const near = totals.filter((_, k) => Math.abs(px(k) - px(i)) <= own.width / 2 + step)
    return y(Math.max(...near)) - 14
  }

  let body = top.svg + drawValueAxis(m, axis, y, right)
  const levels = categories.map(() => 0)
  const mids: number[] = []
  const bands: { lower: Point[]; upper: Point[]; ink: string }[] = []
  const divider = m.forecastFrom <= last ? px(Math.max(0, m.forecastFrom - 1)) : width
  series.forEach((s, si) => {
    const lower = categories.map((_, i): Point => [px(i), y(levels[i] as number)])
    categories.forEach((_, i) => {
      levels[i] = (levels[i] as number) + (s.values[i] ?? 0)
    })
    const upper = categories.map((_, i): Point => [px(i), y(levels[i] as number)])
    mids[si] = ((lower[last] as Point)[1] + (upper[last] as Point)[1]) / 2
    const d = `${path(upper)}${path([...lower].reverse()).replace('M', 'L')}Z`
    bands.push({ lower, upper, ink: m.seriesPaint(si).ink })
    body += `<path d="${d}" fill="${m.seriesPaint(si).css}" stroke="${GAP}" stroke-width="2.5" stroke-linejoin="round"/>`
  })
  if (divider < width) {
    body += `<rect x="${n(divider)}" y="${n(plotTop)}" width="${n(right - divider)}" height="${n(bottom - plotTop)}" fill="${GAP}" fill-opacity="0.55"/>`
  }
  body += baseline(axis.width, bottom, right, bottom)
  // The height of an edge of the stack at any x.
  const edge = (points: readonly Point[], at: number): number => {
    const i = Math.max(
      1,
      points.findIndex((p) => p[0] >= at),
    )
    const [p, q] = [points[i - 1] as Point, (points[i] ?? points[i - 1]) as Point]
    return p[1] + (q[0] === p[0] ? 0 : ((at - p[0]) / (q[0] - p[0])) * (q[1] - p[1]))
  }
  const under = (at: number): Stretch[] => {
    const out: Stretch[] = []
    for (let x = left; x < right; x += 4) {
      const hit = bands.find((b) => at > edge(b.upper, x + 2) && at < edge(b.lower, x + 2))
      if (hit) out.push({ from: x, to: x + 4, ink: x < divider ? hit.ink : 'currentColor' })
    }
    return out
  }
  const text = notes.flatMap((own, i) => {
    const at = noteAt(i)
    return own && at !== undefined ? [own.box(px(i), at, right)] : []
  })
  const refs = drawReferences(m, y, {
    span: [left, right],
    edges: [plotTop, bottom],
    text,
    marks: head.legs(top.height, px, (i) => y(totals[i] as number)),
    hits: (b) =>
      [b.x, b.x + b.w / 2, b.x + b.w].some(
        (x) => b.y + b.h > edge((bands.at(-1) as (typeof bands)[number]).upper, x) - 5,
      ),
    under,
    margin,
  })
  if (!refs) return drawStackedArea(m, referenceMargin(m))
  body += refs.lines + refs.names
  body += head.draw(
    top.height,
    px,
    (i) => Math.min(y(totals[i] as number), (noteAt(i) ?? bottom) - (notes[i]?.height ?? 0)),
    divider,
    bottom,
    right,
    text,
  )
  notes.forEach((own, i) => {
    if (!own) return
    const at = noteAt(i) as number
    body += line(px(i), at + 2, px(i), y(totals[i] as number) - 3, { opacity: 0.5 })
    body += own.draw(px(i), at, right)
  })
  if (side) body += side.draw(right + margin + 20, mids, plotTop, bottom)
  return { height, body: body + cats.draw(px, bottom) }
}
