# Diagrams

A recipe for the `svg` block, for the one diagram per deck that no chart, table or layout can express: a system architecture, a data flow, an organisation with cross links. A plain sequence is `process`, four parallel items are `quad`, and options placed on two axes are a `matrix` block. A plan over time is a `gantt` block, and a metric with its drivers a `driver-tree`.

## Measures

- Put the drawing alone in the `body` slot of `content` and use `viewBox="0 0 1680 690"`. It fills the content area under a one-line title, with `"width": "100%"` on the block, and one unit is then about one pixel, so sizes compare directly with the rest of the deck. Under a two-line title use a height of 620.
- Type: 28 for box labels, 22 for the line below them and for zone titles. Body text on a slide is 30, and nothing may be smaller than 18.
- A label of 28 is about 15 units wide per character. SVG text does not wrap: measure the longest label and split it over two `<text>` elements yourself.
- Boxes: 28 units of padding at the sides, 144 high for two lines. Gaps between boxes at least 50, so that an arrow has room for its head.
- Put boxes on a grid of rows and columns that all zones share. Then arrows are straight. Route the others with right angles, never diagonally.

## Color

- Use the theme variables, never hex values: `var(--color-primary)`, `var(--color-on-primary)`, `var(--color-subtle)`, `var(--color-background)`. The full list is in [blocks.md](blocks.md#rules-for-svg-and-html).
- Tint with `color-mix(in srgb, var(--color-primary) 6%, transparent)`.
- Fill one box with the primary color: the one the title is about. Leave the others white with a thin outline.
- `<defs>`, `<marker>`, gradients, `<use>`, `style` attributes and `color-mix()` all survive sanitizing. Scripts, `<foreignObject>` and links to other files do not.

## Starter: zones, boxes and arrows

Two zones read from left to right into a third. Change the labels, then remove what you do not need.

```svg
<svg viewBox="0 0 1680 690" font-size="28">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
      <path d="M0 0L10 5L0 10z" fill="var(--color-subtle)"/>
    </marker>
  </defs>

  <!-- Zones -->
  <g fill="color-mix(in srgb, var(--color-primary) 6%, transparent)">
    <rect x="0" y="0" width="400" height="690" rx="8"/>
    <rect x="520" y="0" width="640" height="690" rx="8"/>
    <rect x="1280" y="0" width="400" height="690" rx="8"/>
  </g>
  <g fill="var(--color-subtle)" font-size="22" font-weight="600">
    <text x="32" y="52">Channels</text>
    <text x="552" y="52">Booking platform</text>
    <text x="1312" y="52">Systems of record</text>
  </g>

  <!-- Arrows, below the boxes -->
  <g fill="none" stroke="var(--color-subtle)" stroke-width="3">
    <path d="M368 356H460V160M368 552H460V356"/>
    <path d="M368 160H548" marker-end="url(#arrow)"/>
    <path d="M688 232V280" marker-end="url(#arrow)"/>
    <path d="M992 232V280" marker-end="url(#arrow)"/>
    <path d="M688 428V476" marker-end="url(#arrow)"/>
    <path d="M992 428V476" marker-end="url(#arrow)"/>
    <path d="M1128 160H1308" marker-end="url(#arrow)"/>
    <path d="M1128 356H1308" marker-end="url(#arrow)"/>
    <path d="M1128 552H1308" marker-end="url(#arrow)"/>
  </g>

  <!-- Boxes -->
  <g fill="var(--color-background)" stroke="var(--color-muted)" stroke-width="2">
    <rect x="32" y="88" width="336" height="144" rx="6"/>
    <rect x="32" y="284" width="336" height="144" rx="6"/>
    <rect x="32" y="480" width="336" height="144" rx="6"/>
    <rect x="552" y="284" width="272" height="144" rx="6"/>
    <rect x="856" y="284" width="272" height="144" rx="6"/>
    <rect x="552" y="480" width="576" height="144" rx="6"/>
    <rect x="1312" y="88" width="336" height="144" rx="6"/>
    <rect x="1312" y="284" width="336" height="144" rx="6"/>
    <rect x="1312" y="480" width="336" height="144" rx="6"/>
  </g>
  <rect x="552" y="88" width="576" height="144" rx="6" fill="var(--color-primary)"/>

  <!-- Labels -->
  <g fill="currentColor" font-weight="600">
    <text x="60" y="152">Customer app</text>
    <text x="60" y="348">Depot screens</text>
    <text x="60" y="544">Partner API</text>
    <text x="580" y="348">Pricing</text>
    <text x="884" y="348">Route planner</text>
    <text x="580" y="544">Event log</text>
    <text x="1340" y="152">Billing</text>
    <text x="1340" y="348">Fleet system</text>
    <text x="1340" y="544">Data warehouse</text>
  </g>
  <g fill="var(--color-subtle)" font-size="22">
    <text x="60" y="190">62% of bookings</text>
    <text x="60" y="386">24% of bookings</text>
    <text x="60" y="582">14% of bookings</text>
    <text x="580" y="386">Rules per lane</text>
    <text x="884" y="386">Slots by hub</text>
    <text x="580" y="582">Every change, kept for seven years</text>
    <text x="1340" y="190">Invoice per booking</text>
    <text x="1340" y="386">Vehicle and driver</text>
    <text x="1340" y="582">Loaded every hour</text>
  </g>
  <g fill="var(--color-on-primary)">
    <text x="580" y="152" font-weight="600">Booking service</text>
    <text x="580" y="190" font-size="22">The only way in, for every channel</text>
  </g>
</svg>
```

In the slide file the drawing is one JSON string, so escape the double quotes or write the attributes with single quotes:

```json
{
  "id": "target-architecture",
  "header": "Target picture",
  "title": "One booking service replaces three separate entry points",
  "layout": "content",
  "slots": {
    "body": [
      {
        "type": "svg",
        "width": "100%",
        "alt": "Three channels feed one booking service, which updates billing, fleet and the data warehouse",
        "source": "<svg viewBox='0 0 1680 690' font-size='28'><rect width='400' height='690' rx='8' fill='var(--color-surface)'/><text x='32' y='52' fill='currentColor'>Channels</text></svg>"
      }
    ]
  },
  "source": "Architecture team, target state 2027"
}
```

Marker ids are shared by the whole page. With two diagrams in one deck, give the markers different ids.

Then run `verso snapshot --slides target-architecture` and open the full-size image. Check that no label touches the edge of its box, that every arrow ends at a box, and that the drawing has no fact the deck does not support.
