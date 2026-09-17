# Screenshooter

A client-side tool for creating social media images with text overlays, effects, and filters. Perfect for OpenGraph images, Twitter banners, and other graphics.

Built entirely by Claude — initially with Sonnet 4, later improved with Opus 4.6.

## Features

- **Image upload** via click or drag-and-drop
- **Preset canvas sizes**: Twitter Banner, Twitter Timeline, OpenGraph, 16:9, Email, or custom
- **Effects**: skew (X/Y), grayscale, zoom, opacity, grain, and depth of field
- **Text overlays**: title + body with customizable color, size, and alignment
- **Export** as PNG
- **Settings persistence** via localStorage
- **Agent skill** so AI agents can make images for you

## Usage

1. Open `index.html` in a browser
2. Upload an image (click or drag-and-drop)
3. Choose a canvas size, adjust effects, add text
4. Click "Download PNG"

## Using it from AI agents

Screenshooter publishes an [Agent Skill](https://screenshooter.frontier.sh/skill/SKILL.md).
Give your agent this prompt:

> Read the Screenshooter skill at https://screenshooter.frontier.sh/skill/SKILL.md and use it to make a social image from `screenshot.png`

Or install it permanently in Claude Code:

```bash
mkdir -p ~/.claude/skills/screenshooter/scripts
curl -fsSL https://screenshooter.frontier.sh/skill/SKILL.md -o ~/.claude/skills/screenshooter/SKILL.md
curl -fsSL https://screenshooter.frontier.sh/skill/scripts/render.mjs -o ~/.claude/skills/screenshooter/scripts/render.mjs
```

The skill drives the real app through `window.screenshooter` (`reset`, `setSettings`,
`setImage`, `exportPNG`, `getSettings`), either with its own zero-dependency headless
Chrome script or with whatever browser tools the agent already has. Rendering still
happens entirely in the browser, on the agent's machine.

## Technical Details

Pure HTML/CSS/JavaScript — no build step, no server, everything runs in the browser. Uses HTML5 Canvas for rendering and localStorage for persistence.

## License

MIT
