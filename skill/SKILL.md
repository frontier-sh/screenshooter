---
name: screenshooter
description: Turn a screenshot or photo into a styled social media image (OpenGraph, Twitter/X banner, 16:9, email header) with Screenshooter — skew, grayscale, grain, depth of field, crop, zoom and title/body text overlays — and save it as a PNG. Use when asked to make an OG image, social card, banner or "screenshooter" image from an existing image.
---

# Screenshooter

[Screenshooter](https://screenshooter.frontier.sh) is a free, browser-only editor for
social media images. It exposes a JavaScript API on `window.screenshooter`, so you drive
the real app in a browser and get exactly the PNG a human would export. Nothing is
uploaded to a server: the image stays inside the browser.

This skill lives at https://screenshooter.frontier.sh/skill/SKILL.md, and its script at
https://screenshooter.frontier.sh/skill/scripts/render.mjs.

## Option A: the render script (recommended)

Needs Chrome, Chromium, Edge or Brave, plus Node 22+, Bun or Deno. The script has no
dependencies. If this skill isn't installed locally, download the script first:

```bash
curl -fsSL https://screenshooter.frontier.sh/skill/scripts/render.mjs -o /tmp/screenshooter-render.mjs
```

Then render:

```bash
node /tmp/screenshooter-render.mjs input.png output.png \
  --settings '{"canvasSize":"opengraph","grayscale":0,"skewX":0,"skewY":0,"titleText":"Hello"}' \
  --crop 0,120,1600,900
```

- `input` is a file path, an `http(s)` URL or a `data:` URL.
- On success it prints one line of JSON: `{"output", "width", "height", "canvasSize"}`.
- On failure it prints `error: ...` and exits with status 1. An unknown setting name is an error.
- Set `SCREENSHOOTER_CHROME` if the browser isn't found automatically.

Always look at the output PNG before handing it over, then adjust the settings and re-run.

## Option B: your own browser tools

If you already control a browser (Playwright, Puppeteer, Claude in Chrome, a built-in
browser pane), open https://screenshooter.frontier.sh and call the API from page
JavaScript:

```js
window.screenshooter.reset();                                   // back to defaults
window.screenshooter.setSettings({ canvasSize: "opengraph", grayscale: 0 });
await window.screenshooter.setImage(dataUrlOrUrl, { x, y, width, height }); // crop optional
const png = window.screenshooter.exportPNG();                   // "data:image/png;base64,..."
window.screenshooter.getSettings();                             // current settings + width/height/hasImage
```

- Pass images as `data:` URLs. A remote `http(s)` URL only loads if its server sends CORS
  headers; otherwise `setImage` rejects with "Could not load image".
- If you can't get the image into the page as a data URL (for example a local file in the
  user's own browser), use the page's file input `#imageUpload` instead, then call
  `setSettings`.
- When the user is watching the browser, you can set everything up and let them make the
  final tweaks and click **Download PNG** themselves.

Avoid driving the sliders by clicking or dragging. The API is exact; the UI is not.

## Settings

Pass only the settings you want to change; everything else keeps its default.
`reset()` (which the script always calls first) restores the defaults.

**The defaults are opinionated:** the image is fully grayscale and slightly skewed. For a
plain, colour image pass `"grayscale": 0, "skewX": 0, "skewY": 0`.

| Setting | Default | Range / values | Meaning |
| --- | --- | --- | --- |
| `canvasSize` | `"opengraph"` | `twitter-banner` 1500×500, `twitter-timeline` 1200×675, `opengraph` 1200×630, `16-9` 1280×720, `email` 545×310, `custom` | Output size |
| `customWidth` / `customHeight` | 1200 / 630 | pixels | Used only when `canvasSize` is `"custom"` |
| `zoom` | 100 | 50–200 | Image scale in percent; 100 = cover the canvas |
| `imageX` / `imageY` | 0 | canvas pixels | Pan the image from centre |
| `skewX` / `skewY` | 5 / 5.5 | −30–30 | Skew in degrees |
| `grayscale` | 100 | 0–100 | Desaturation in percent |
| `opacity` | 100 | 0–100 | Image opacity in percent |
| `grain` | 0 | 0–100 | Film grain (random, so repeated renders differ slightly) |
| `dofIntensity` | 0 | 0–20 | Depth-of-field blur in px; 0 = off |
| `dofSize` | 50 | 10–80 | Size of the sharp area in percent |
| `dofFocusX` / `dofFocusY` | 50 / 50 | 0–100 | Centre of the sharp area in percent |
| `titleText` | `""` | text | Bold title, bottom of the canvas |
| `bodyText` | `""` | text | Body text under the title; wraps automatically |
| `textColor` | `"#ffffff"` | `#rrggbb` | Text colour |
| `textAlign` | `"left"` | `left`, `right` | Text alignment |
| `titleSize` / `bodySize` | 48 / 24 | 20–80 / 12–40 | Font sizes in px |
| `backgroundColor` | `"#2a2a2a"` | `#rrggbb` | Shows where the image doesn't cover the canvas |
| `transparentBackground` | `false` | boolean | Transparent instead of `backgroundColor` |

## Framing and cropping

- The image is scaled to **cover** the canvas and centred, so part of it is usually cut off.
- To show a specific region, prefer **crop**: `--crop x,y,width,height` or the second
  argument to `setImage`, in source-image pixels. Crop to roughly the output's aspect ratio
  (for example 1.9:1 for OpenGraph) to control exactly what's visible.
- To fine-tune within the canvas, use `zoom` together with `imageX` / `imageY`.
- Skew pushes the corners outwards. If background colour shows at the edges, increase
  `zoom` a little (around 110).

## Examples

A clean OpenGraph card from a product screenshot:

```json
{"canvasSize":"opengraph","grayscale":0,"skewX":0,"skewY":0,"titleText":"Release 2.0","bodyText":"Faster builds, fewer steps"}
```

Screenshooter's signature moody banner:

```json
{"canvasSize":"twitter-banner","grain":15,"dofIntensity":6,"dofFocusX":35,"zoom":115,"titleText":"frontier.sh"}
```
