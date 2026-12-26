# `verso build`

Renders the deck to a shareable file. Three formats: **PDF** (default, print-ready), **HTML** (single self-contained file) and **PNG** (one image per slide).

The deck is [validated](./validate.md) first, and errors stop the build.

## Synopsis

```
verso build [options]
```

## Options

| Flag | Description |
|------|-------------|
| `-d, --dir <path>` | Project directory. Default: current working directory. |
| `-f, --format <fmt>` | `pdf`, `html` or `png`. Default: `pdf`. |
| `-p, --path <id>` | Build only one path. Default: every path in the manifest (PNG: the first path). |
| `-o, --out <path>` | Output directory. Default: `<project>/dist/`. |
| `-s, --size <preset>` | Page size: `16:9` / `4:3` / `letter` / `a4`. Default: `16:9` (1920x1080). |
| `--no-inline-images` | HTML only. Keep image `src` URLs as-is instead of inlining as base64. |
| `--no-validate` | Build even if the deck has validation errors. Slides that do not fit their layout render as well as they can. A deck that cannot be read still fails. |
| `--json` | Print the result as JSON on stdout. |

Exit code: `0` when every file was written, `1` otherwise. Overflowing slides are reported but do not fail the build.

## JSON output

```json
{
  "ok": true,
  "format": "pdf",
  "files": [
    { "pathId": "full", "file": "/abs/deck/dist/full.pdf", "bytes": 90521, "slides": 12 }
  ],
  "overflows": [
    { "pathId": "full", "slideId": "roadmap", "scrollHeight": 1292, "overshoot": 212 }
  ],
  "validation": { "ok": true, "errors": 0, "warnings": 0, "issues": [] }
}
```

- With `--format png`, each file has a `slideId` instead of a `slides` count.
- `validation` is the [`verso validate`](./validate.md#json-output) report, or `null` with `--no-validate`.
- On failure, `ok` is `false` and `error` says why.

## PDF

Uses bundled headless Chromium (puppeteer). One file per path. Page size matches the `--size` preset at 96 DPI (so `16:9` becomes 1920x1080 px). Print CSS forces one slide per page, no page breaks within a slide.

```bash
verso build                         # every path, 16:9 PDF, dist/<path>.pdf
verso build -p sales                # only the "sales" path
verso build --size a4 -o /tmp/out   # A4 portrait, custom out dir
```

### What gets stripped in PDF

- `@media print` rules in CSS apply. Most layouts have no print-specific rules, so the output matches what you see in present mode.
- `<iframe>` from `embed` blocks is hidden. The block's `fallback_src` (image) or `fallback_text` (block of plain text) is shown instead. See [embed.md](../features/embed.md).
- Per-slide transitions don't apply (transitions are runtime-only).

## HTML

Emits a single `.html` file per path with the layout CSS, every slide's HTML, a small navigation script, and (by default) every image inlined as a base64 data URL.

```bash
verso build --format html
verso build -f html --no-inline-images   # smaller file, but images need internet to load
```

### What you get in each HTML file

- Scale-to-fit stage: the deck renders at native (e.g. 1920x1080) and is scaled to fit the viewport.
- Letterbox background uses the resolved deck colors so an aspect mismatch shows the slide's own color, not a black bar.
- Keyboard nav (arrows, space, Home, End) and hash routing (`#1`, `#2`, ...).
- All images base64-encoded into the file unless `--no-inline-images` is set. Remote URLs are fetched at build time and inlined too.

### Use cases

- Drop a `.html` file in Slack, email, or a public S3 bucket. Recipients double-click; no Verso install needed.
- Bundle a deck inside an Electron / Tauri app for offline kiosks.

## PNG

Writes one image per slide of a single path, at the page size.

```bash
verso build -f png              # first path
verso build -f png -p sales     # the "sales" path
```

Output: `<out>/<pathId>-<slideId>.png`. The editor's Export menu writes the same file for the selected slide.

To review a deck, use [`verso snapshot`](./snapshot.md) instead: it adds contact sheets and measurements.

## Tips

- The puppeteer download (~170 MB) happens once on first `pnpm install`. Cache it in CI by caching `~/.cache/puppeteer`.
- On low-memory CI runners, `headless: true` + a single-process Chromium can OOM. The build pipeline already uses `--no-sandbox` and waits for `networkidle0`; if you hit OOM, bump runner memory.
- For HTML export with many large images, file sizes grow fast. The default trades file size for portability; flip `--no-inline-images` if you'll always have network.
