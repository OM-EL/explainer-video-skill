#!/usr/bin/env node
// Product demo: capture a product page so its OWN colours, type and screens become the film.
//   node tools/capture.mjs <url> <slug> [--paths /,/pricing]
// Writes reels/<slug>/capture/: desktop-*.png (1440x900 @2x), mobile-*.png (390x844 @3x),
// page-*.html, and brand.suggest.json (title, description, theme colour, the most used
// colours, font families, logo candidates). Look at the screenshots, then write brand.json.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {ROOT, args, die, ok, reelDir} from './lib/common.mjs';

const {pos, flags} = args();
const [url, slug] = pos;
if (!url || !/^https?:\/\//.test(url)) die('node tools/capture.mjs https://product.example <slug>');
const dir = path.join(reelDir(slug), 'capture');
fs.mkdirSync(dir, {recursive: true});

function chrome() {
	// a real Chrome with a throw-away profile is the most reliable headless capture
	const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
	const win = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
	for (const c of [process.env.CHROME_PATH, mac, win]) if (c && fs.existsSync(c)) return {bin: c, flags: ['--headless=new']};
	const base = path.join(ROOT, 'node_modules', '.remotion', 'chrome-headless-shell');
	const find = (d) => {
		if (!fs.existsSync(d)) return null;
		for (const e of fs.readdirSync(d, {withFileTypes: true})) {
			const p = path.join(d, e.name);
			if (e.isDirectory()) {
				const r = find(p);
				if (r) return r;
			} else if (/^chrome-headless-shell(\.exe)?$/.test(e.name)) return p;
		}
		return null;
	};
	const shell = find(base);
	if (shell) return {bin: shell, flags: []};
	die('No Chrome found: install Google Chrome, set CHROME_PATH, or run "npx remotion browser ensure"');
}
const {bin, flags: cflags} = chrome();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'onword-chrome-'));
const base = [...cflags, '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, '--hide-scrollbars'];
const chromeRun = (a) => spawnSync(bin, [...base, ...a], {timeout: 60000, killSignal: 'SIGKILL', encoding: 'utf8', maxBuffer: 1 << 27});
const shot = (u, out, w, h, scale) => chromeRun([`--window-size=${w},${h}`, `--force-device-scale-factor=${scale}`, '--virtual-time-budget=5000', `--screenshot=${out}`, u]);
const dump = (u) => chromeRun(['--virtual-time-budget=5000', '--dump-dom', u]).stdout ?? '';

const paths = String(flags.paths ?? '/').split(',');
let html = '';
paths.forEach((p, i) => {
	const u = new URL(p, url).toString();
	shot(u, path.join(dir, `desktop-${i + 1}.png`), 1440, 900, 2);
	shot(u, path.join(dir, `mobile-${i + 1}.png`), 390, 844, 3);
	const h = dump(u);
	fs.writeFileSync(path.join(dir, `page-${i + 1}.html`), h);
	html += h;
});

// stylesheets the page links to
let css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
const links = [...html.matchAll(/<link[^>]+rel=["']?stylesheet["']?[^>]*>/gi)].map((m) => m[0].match(/href=["']([^"']+)["']/)?.[1]).filter(Boolean).slice(0, 8);
for (const l of links) {
	try {
		const r = await fetch(new URL(l, url));
		if (r.ok) css += '\n' + (await r.text());
	} catch {}
}
const inline = [...html.matchAll(/style=["']([^"']+)["']/gi)].map((m) => m[1]).join(';');
const all = css + ';' + inline;
const count = (re, text) => {
	const m = new Map();
	for (const x of text.matchAll(re)) {
		const k = x[1].toLowerCase();
		m.set(k, (m.get(k) ?? 0) + 1);
	}
	return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const hex = count(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi, all)
	.map(([h, n]) => ['#' + (h.length === 3 ? h.split('').map((c) => c + c).join('') : h), n])
	.filter(([h]) => !['#ffffff', '#000000'].includes(h))
	.slice(0, 14);
const vars = count(/--([a-z0-9-]*(?:color|accent|primary|brand|bg|background|foreground)[a-z0-9-]*)\s*:/gi, all).slice(0, 20).map(([k]) => k);
const fonts = count(/font-family\s*:\s*([^;}{]+)/gi, all)
	.map(([f, n]) => [f.split(',')[0].replace(/["']/g, '').trim(), n])
	.filter(([f]) => f && !/^(inherit|initial|var\()/.test(f))
	.slice(0, 8);
const meta = (n) => html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${n}["'][^>]*content=["']([^"']+)["']`, 'i'))?.[1];
const logos = [...html.matchAll(/<img[^>]+>/gi)].map((m) => m[0]).filter((t) => /logo/i.test(t)).map((t) => t.match(/src=["']([^"']+)["']/)?.[1]).filter(Boolean).slice(0, 5);
const suggest = {
	url,
	title: html.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim(),
	description: meta('description') ?? meta('og:description'),
	themeColor: meta('theme-color'),
	ogImage: meta('og:image'),
	colors: hex,
	colorVariables: vars,
	fonts,
	logos,
	next: 'Look at desktop-*.png / mobile-*.png, then write brand.json: {name, url, logo, colors: {bg, ink, accent, accent2, muted, panel}, fonts: {display, ui}, radius, tone}',
};
fs.writeFileSync(path.join(dir, 'brand.suggest.json'), JSON.stringify(suggest, null, 2));
fs.rmSync(profile, {recursive: true, force: true});
ok(`capture: ${paths.length} page(s) → reels/${slug}/capture/ (${hex.length} colours, ${fonts.length} fonts, ${logos.length} logo candidates)`);
