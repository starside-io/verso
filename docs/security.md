# Security

What Verso protects against when a deck comes from someone else, how, and where the protection ends.

## Threat model

The untrusted input is the JSON of a deck: `deck.json`, `slides/*.json` and `themes/*.json`, downloaded or written by an agent from input you do not control. Opening it in the viewer or the editor, or opening an export made from it, must not let it:

- run script in the page,
- load anything remote other than pictures, theme fonts and the pages of `embed` blocks,
- put content outside its slide, or restyle the page around it,
- read or write files through the local server or the export.

These parts of a project are trusted, because they are code:

- `verso.config.ts` and everything it imports. It runs in Node during a build and in the browser during `verso dev`.
- `styles.css` or `verso.css` in the project folder.

**Look at both before you open a project folder you received.** A deck that is only JSON has neither.

## The `html` and `svg` blocks

Their source goes through an allowlist sanitizer (`packages/runtime/src/sanitize.ts` for markup, `css.ts` for styles). It works the same in Node and in the browser.

| | Kept | Removed |
|---|---|---|
| HTML elements | Text, lists, tables, headings, sections, figures, `a`, `img`, `details` | Everything else. Scripts, styles without a block, frames, templates, form controls and `math` go with their content, other tags leave their text. |
| SVG elements | Shapes, text, groups, `use`, `image`, gradients, patterns, markers, masks, filters, `foreignObject` | `script`, all animation elements, and anything not on the list |
| Attributes | A fixed list per namespace, `aria-*` | Event handlers, `data-*`, `srcdoc`, `srcset`, `target`, `rel` and anything not on the list |
| Classes and ids | Your own. Ids get a prefix unique to the block. | Classes starting with `verso-` or `layout-` |
| Links | `http`, `https`, `mailto`, relative | `javascript:`, `data:` and every other scheme |
| Images | `http`, `https`, relative, `data:image/*` | Every other scheme |
| References (`use`, `url(#id)`) | Targets in the same document | `use` of other files |
| CSS values | Colors, sizes, gradients, transforms, filters and other functions on a list, `url()` for pictures | `position: fixed`, `behavior`, `-moz-binding`, unknown functions such as `expression()` and `image-set()` |
| CSS rules | Style rules, prefixed with a class of the block, `@media`, `@container`, `@keyframes` | `@import`, `@font-face`, every other at-rule, nested rules, selectors that could reach a sibling of the block |

Two design rules matter more than the lists:

- **The output is written from scratch.** Input is tokenized, checked and serialized again with every value escaped. Nothing is copied through.
- **The output follows the content model of HTML.** Browsers repair markup nested in ways HTML does not allow, and a repair can close elements that surround the block. The writer applies the same rules first, so the browser builds exactly the tree that was written.

Everything else in a deck is plain text to the renderer and is escaped. Colors in `style_overrides`, themes and paths have to look like colors. A `{{variable}}` is escaped for the place it lands in; inside a style value it has to be a keyword, a number or a color, otherwise it is left empty.

## Embeds

An `embed` loads the page it names, in a sandboxed iframe. It can run its own scripts, but it cannot navigate the deck. Only `http`, `https` and relative addresses load, and a page from the origin of the deck gets a separate, empty origin. The `allow` field is up to the deck, so an embed can ask for the camera or microphone; the browser still asks you.

## Content Security Policy

The policy is a second line of defense for markup that gets past the sanitizer. It is a `<meta>` element, because an exported file has no server to send a header.

**Exported HTML, and the pages PDF and PNG exports are captured from:**

```
default-src 'none';
script-src 'sha256-...';
style-src 'unsafe-inline';
img-src, font-src, media-src 'self' data: https: http:;
frame-src 'self' https: http:;
base-uri 'none'; form-action 'none'
```

- The only script that runs is the player, identified by its hash. A nonce would not help: a static file would carry the same one forever, readable by any markup in it.
- Styles stay inline. Every slide sets its colors in a `style` attribute, and hashes do not cover attributes.
- There is no `connect-src`, so nothing can call out with `fetch`.
- HTTPS origins that your project stylesheet imports with `@import` are added to `style-src`.
- A custom component that prints an inline `<script>` does not work in exports.

**Viewer (`verso dev`) and editor:** the same idea with `script-src 'self'`, since Vite serves modules as files, and `connect-src 'self' ws: wss:` for live reload.

## The local server

`verso dev` and `verso edit` listen on `localhost`. They send no CORS headers, so other websites cannot read their responses, and the `/__verso` routes refuse requests that the browser marks as coming from another site. Files under `/assets/` are served with `Content-Security-Policy: sandbox`, so an SVG opened as a page cannot run script against the server.

Exports write to the output folder only, whatever the paths are called, and embed only image and font files from the project.

## Known limits

- **Remote pictures.** A deck may load images over HTTP. Whoever hosts one learns when and from where the slide was opened. A `{{variable}}` can be part of an image address, so do not put secrets in deck variables. For a file without remote pictures, use the default HTML export, which embeds every image block it can fetch.
- **The build fetches images.** The HTML export downloads remote pictures from the machine it runs on. A deck can make it send GET requests to addresses only that machine can reach. Only responses with an image type are embedded.
- **Misleading content.** A slide can show any text and link anywhere. The sanitizer does not judge what a slide says.
- **Heavy content.** Nested `use` references, large filters or very long sources can make a page slow.
- **Listening on the network.** The local server has no login. With `--host`, everyone who can reach the port can read and change the deck, and read files your user can read. The server does not check the `Host` header, so DNS rebinding is not covered.
- **Old browsers.** The request check on `/__verso` relies on `Sec-Fetch-Site`, which browsers have sent since 2023 at the latest.

## Fuzzing

The test run includes a fuzzer with a fixed seed. It feeds random hostile markup and CSS to the sanitizer and parses the result with [parse5](https://github.com/inikulin/parse5):

```bash
pnpm --filter @starside-io/verso-runtime test
FUZZ_SEED=7 FUZZ_RUNS=100000 pnpm --filter @starside-io/verso-runtime exec vitest run src/sanitize-fuzz --testTimeout 300000
```

A longer one renders whole decks and loads them in Chromium, without the policy to help. It looks for script execution, unexpected requests, markup outside its slide and unscoped styles. Run it after any change to the sanitizer:

```bash
pnpm build
pnpm --filter @starside-io/verso-build fuzz:browser --seconds 600 --seed 1
```

It prints the seed and the slide for every problem, and exits with 1 when it found one.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability reporting: on the [repository page](https://github.com/starside-io/verso), open **Security**, then **Report a vulnerability**. Include the deck JSON that shows the problem and the browser you used.
