import type { LayoutCatalogEntry } from '@starside-io/verso-layouts'
import { SKETCH_HEIGHT, SKETCH_WIDTH, type Zone, sketchLayout } from '../layoutSketch'

const LINE = 3
const LINE_STEP = 8
const LINE_WIDTHS = [1, 0.86, 0.94, 0.6]

const Lines = ({ x, y, w, h, center }: Zone) => {
  const count = Math.max(1, Math.min(LINE_WIDTHS.length, Math.floor((h - LINE) / LINE_STEP) + 1))
  return (
    <>
      {LINE_WIDTHS.slice(0, count).map((share, i) => {
        const width = w * (count === 1 ? 0.9 : share)
        return (
          <rect
            key={share}
            x={center ? x + (w - width) / 2 : x}
            y={y + i * LINE_STEP}
            width={width}
            height={LINE}
            rx={1.2}
          />
        )
      })}
    </>
  )
}

const drawZone = (zone: Zone) => {
  const { kind, x, y, w, h } = zone
  const box = { x, y, width: w, height: h }
  switch (kind) {
    case 'text':
      return <Lines {...zone} />
    case 'title':
      return <rect {...box} rx={1.5} />
    case 'number':
      return (
        <text
          x={zone.center ? x + w / 2 : x}
          y={y + h}
          font-size={h * 1.3}
          text-anchor={zone.center ? 'middle' : 'start'}
        >
          42
        </text>
      )
    case 'card':
      return (
        <>
          <rect class="thumb-box" {...box} rx={2.5} />
          <Lines kind="text" x={x + 5} y={y + h * 0.4} w={w - 10} h={Math.min(12, h * 0.5)} />
        </>
      )
    case 'image': {
      // Peaks sit on `base` and rise by shares of `rise`.
      const base = y + h * (zone.backdrop ? 0.56 : 0.74)
      const rise = h * 0.38
      const peaks = [
        [0.16, 0],
        [0.4, 1],
        [0.56, 0.42],
        [0.66, 0.74],
        [0.86, 0],
      ].map(([dx, dy]) => `${x + w * dx!},${base - rise * dy!}`)
      return (
        <>
          <rect class="thumb-box" {...box} rx={2} />
          <polygon points={peaks.join(' ')} />
          <circle cx={x + w * 0.7} cy={base - rise * 1.2} r={Math.min(w, h) * 0.07} />
        </>
      )
    }
    case 'quote':
      return (
        <>
          <path
            d={`M${x} ${y + 12}q0 -10 8 -12v4q-3 1 -3 5h3v8h-8zM${x + 12} ${y + 12}q0 -10 8 -12v4q-3 1 -3 5h3v8h-8z`}
          />
          <Lines kind="text" x={x + 28} y={y + 3} w={w - 28} h={h - 4} />
        </>
      )
    case 'dot':
      return <circle cx={x + w / 2} cy={y + h / 2} r={Math.min(w, h) / 2} />
    default:
      return <rect {...box} rx={Math.min(2, h / 2)} />
  }
}

/** Schematic of a layout's zones. Decorative: the card next to it has the name. */
export const LayoutThumb = ({ layout }: { layout: LayoutCatalogEntry }) => (
  <svg
    class="layout-thumb"
    viewBox={`0 0 ${SKETCH_WIDTH} ${SKETCH_HEIGHT}`}
    aria-hidden="true"
    focusable="false"
  >
    {sketchLayout(layout).map((zone) => (
      <g
        key={`${zone.kind}-${zone.x}-${zone.y}`}
        class={`thumb-${zone.kind}${zone.inverse ? ' is-inverse' : ''}`}
      >
        {drawZone(zone)}
      </g>
    ))}
  </svg>
)
