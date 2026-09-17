# Screenshooter

Static, client-side app (`index.html`, `script.js`, `styles.css`) with no build step, deployed at https://screenshooter.frontier.sh.

## Keep the agent skill in sync

`skill/SKILL.md` and `skill/scripts/render.mjs` are published on the live site, and other people's agents rely on them. Any change to the app must be reflected there in the same change:

- **Settings:** adding, removing or renaming a setting, or changing its default or range, means updating the Settings table in `SKILL.md`. Defaults live in both the constructor and `resetAll()` in `script.js`; ranges come from the inputs in `index.html`.
- **Canvas sizes:** changes to `canvasSizes` in `script.js` must match the `canvasSize` row and the `<select>` in `index.html`.
- **Automation API:** changes to `window.screenshooter` (at the bottom of `script.js`) or its methods (`setImageSource`, `applySettings`, `getSettings`, `exportPNG`, `resetAll`) mean updating `SKILL.md` and `render.mjs`.
- **Rendering behaviour:** anything that changes how the image is framed or cropped, or how effects look, means updating the "Framing and cropping" section and checking the examples still make sense.
- **URLs and paths:** moving the skill files means updating the skill URLs in `SKILL.md`, the prompt and link in the agent notice (`index.html` and `setupAgentNotice()` in `script.js`), the install commands in `README.md`, and `_headers`.

Before finishing, run `render.mjs` against a local copy of the app with the settings you touched. Serve the repo (for example `python3 -m http.server 8765`) and pass `--url http://127.0.0.1:8765`.
