#!/usr/bin/env node
// Render an image with Screenshooter from the command line.
//
// Loads https://screenshooter.frontier.sh in headless Chrome, drives its
// window.screenshooter API, and writes the PNG. No dependencies: it talks to
// Chrome over the DevTools protocol using the runtime's built-in WebSocket
// (Node 22+, Bun or Deno).
//
//   node render.mjs <image> <output.png> [--settings '<json>'] [--crop x,y,w,h] [--url <app url>]

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";

const DEFAULT_URL = "https://screenshooter.frontier.sh";

const CHROME_PATHS = {
	darwin: [
		"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
		"/Applications/Chromium.app/Contents/MacOS/Chromium",
		"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
		"/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
	],
	linux: [
		"/usr/bin/google-chrome",
		"/usr/bin/google-chrome-stable",
		"/usr/bin/chromium",
		"/usr/bin/chromium-browser",
		"/snap/bin/chromium",
		"/usr/bin/microsoft-edge",
	],
	win32: [
		"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
		"C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
		"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
	],
};

const MIME_TYPES = {
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".gif": "image/gif",
	".svg": "image/svg+xml",
	".avif": "image/avif",
};

function fail(message) {
	console.error(`error: ${message}`);
	process.exit(1);
}

function parseArgs(argv) {
	const positional = [];
	const options = { settings: {}, crop: null, url: process.env.SCREENSHOOTER_URL || DEFAULT_URL };
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "--settings") {
			try {
				options.settings = JSON.parse(argv[++i]);
			} catch (error) {
				fail(`--settings must be JSON: ${error.message}`);
			}
		} else if (arg === "--crop") {
			const parts = String(argv[++i]).split(",").map(Number);
			if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) fail("--crop must be x,y,width,height");
			const [x, y, width, height] = parts;
			options.crop = { x, y, width, height };
		} else if (arg === "--url") {
			options.url = argv[++i];
		} else if (arg === "-h" || arg === "--help") {
			console.log("usage: render.mjs <image> <output.png> [--settings '<json>'] [--crop x,y,w,h] [--url <app url>]");
			process.exit(0);
		} else {
			positional.push(arg);
		}
	}
	if (positional.length !== 2) fail("expected <image> and <output.png> (see --help)");
	options.url = options.url.replace(/\/+$/, "");
	return { image: positional[0], output: positional[1], ...options };
}

// Local files and remote URLs are inlined as data: URLs. A data: URL never
// taints the canvas, so the export works no matter where the image came from.
async function toDataUrl(source) {
	if (source.startsWith("data:")) return source;
	if (/^https?:\/\//i.test(source)) {
		const response = await fetch(source);
		if (!response.ok) fail(`could not fetch ${source} (HTTP ${response.status})`);
		const mime = response.headers.get("content-type")?.split(";")[0] || "image/png";
		return `data:${mime};base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`;
	}
	const path = resolve(source);
	if (!existsSync(path)) fail(`no such image: ${path}`);
	const mime = MIME_TYPES[extname(path).toLowerCase()] || "image/png";
	return `data:${mime};base64,${(await readFile(path)).toString("base64")}`;
}

function findChrome() {
	const override = process.env.SCREENSHOOTER_CHROME || process.env.CHROME_PATH;
	if (override) return override;
	const found = (CHROME_PATHS[process.platform] || []).find((path) => existsSync(path));
	if (!found) fail("no Chrome/Chromium/Edge found — install one or set SCREENSHOOTER_CHROME");
	return found;
}

async function launchChrome() {
	if (typeof WebSocket === "undefined") fail("needs a runtime with a global WebSocket (Node 22+, Bun or Deno)");

	const profile = await mkdtemp(join(tmpdir(), "screenshooter-"));
	const chrome = spawn(
		findChrome(),
		[
			"--headless=new",
			"--remote-debugging-port=0",
			`--user-data-dir=${profile}`,
			"--no-first-run",
			"--no-default-browser-check",
			"--hide-scrollbars",
			"--window-size=1440,900",
			"about:blank",
		],
		{ stdio: "ignore" },
	);

	// Chrome writes the port it picked into the profile once it's listening.
	const portFile = join(profile, "DevToolsActivePort");
	for (let waited = 0; !existsSync(portFile); waited += 50) {
		if (waited > 15000 || chrome.exitCode !== null) fail("Chrome did not start");
		await new Promise((r) => setTimeout(r, 50));
	}
	let port;
	while (!port) {
		port = (await readFile(portFile, "utf8")).split("\n")[0].trim();
		if (!port) await new Promise((r) => setTimeout(r, 50));
	}

	const close = async () => {
		chrome.kill();
		await new Promise((r) => (chrome.exitCode !== null ? r() : chrome.once("exit", r)));
		await rm(profile, { recursive: true, force: true }).catch(() => {});
	};
	return { port, close };
}

async function connect(port) {
	const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
	const socket = new WebSocket(target.webSocketDebuggerUrl);
	await new Promise((resolveOpen, reject) => {
		socket.onopen = resolveOpen;
		socket.onerror = () => reject(new Error("could not connect to Chrome"));
	});

	let nextId = 0;
	const pending = new Map();
	const listeners = new Map();
	socket.onmessage = ({ data }) => {
		const message = JSON.parse(data);
		if (message.id !== undefined) {
			const { resolve: done, reject } = pending.get(message.id);
			pending.delete(message.id);
			message.error ? reject(new Error(message.error.message)) : done(message.result);
		} else {
			listeners.get(message.method)?.(message.params);
		}
	};

	const send = (method, params = {}) =>
		new Promise((done, reject) => {
			const id = ++nextId;
			pending.set(id, { resolve: done, reject });
			socket.send(JSON.stringify({ id, method, params }));
		});
	const once = (method) => new Promise((done) => listeners.set(method, done));

	return { send, once, close: () => socket.close() };
}

async function evaluate(cdp, expression) {
	const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", {
		expression,
		awaitPromise: true,
		returnByValue: true,
	});
	if (exceptionDetails) {
		throw new Error((exceptionDetails.exception?.description?.split("\n")[0] || exceptionDetails.text).replace(/^Error: /, ""));
	}
	return result.value;
}

const args = parseArgs(process.argv.slice(2));
const imageDataUrl = await toDataUrl(args.image);
const chrome = await launchChrome();

try {
	const cdp = await connect(chrome.port);
	await cdp.send("Page.enable");
	const loaded = cdp.once("Page.loadEventFired");
	await cdp.send("Page.navigate", { url: `${args.url}/index.html` });
	await loaded;

	const ready = await evaluate(
		cdp,
		`new Promise((done) => {
			const started = Date.now();
			(function poll() {
				if (window.screenshooter?.ready) return done(true);
				if (Date.now() - started > 15000) return done(false);
				setTimeout(poll, 50);
			})();
		})`,
	);
	if (!ready) throw new Error(`${args.url} does not expose window.screenshooter`);

	const result = await evaluate(
		cdp,
		`(async ({ image, settings, crop }) => {
			window.screenshooter.reset();
			window.screenshooter.setSettings(settings);
			await window.screenshooter.setImage(image, crop);
			await document.fonts.ready;
			return { png: window.screenshooter.exportPNG(), settings: window.screenshooter.getSettings() };
		})(${JSON.stringify({ image: imageDataUrl, settings: args.settings, crop: args.crop })})`,
	);
	cdp.close();

	const output = resolve(args.output);
	await mkdir(dirname(output), { recursive: true });
	await writeFile(output, Buffer.from(result.png.split(",")[1], "base64"));

	const { png, ...rest } = result;
	const { width, height, canvasSize } = rest.settings;
	console.log(JSON.stringify({ output, width, height, canvasSize }));
} catch (error) {
	console.error(`error: ${error.message}`);
	process.exitCode = 1;
} finally {
	await chrome.close();
}
