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

## Usage

1. Open `index.html` in a browser
2. Upload an image (click or drag-and-drop)
3. Choose a canvas size, adjust effects, add text
4. Click "Download PNG"

## Technical Details

Pure HTML/CSS/JavaScript — no build step, no server, everything runs in the browser. Uses HTML5 Canvas for rendering and localStorage for persistence.

## License

MIT
