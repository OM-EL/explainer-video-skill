#!/usr/bin/env node
// Render stills of a reel to look at before (and instead of) a full render.
//   node tools/still.mjs <slug> --at 0,1.2,4.6          seconds
//   node tools/still.mjs <slug> --words grid,rows,"pinch to zoom"   0.2 s after each word lands
//   node tools/still.mjs <slug> --every 2               one every N seconds
//   node tools/still.mjs <slug> --pages 3               every 3rd caption line
//   add --sheet for one contact sheet, --scale 0.5 for small fast stills, --safe to overlay UI zones
//   add --aspect 16:9 (or 1:1, 4:5, a list, all) to see the frames another aspect gets → review/stills.16x9/, sheet.16x9.png
import fs from 'node:fs';
import path from 'node:path';
import {ROOT, args, die, ok, readJSON, reelDir, run} from './lib/common.mjs';
import {parseAspects, suffix} from './lib/aspects.mjs';
import {stills} from './lib/remotion.mjs';
import {writeRegistry} from './registry.mjs';

const {pos, flags} = args();
const kit = !!flags.kit;
const slug = kit ? 'kit' : pos[0];
const dir = kit ? path.join(ROOT, 'out', 'kit') : reelDir(slug);
writeRegistry();
const fps = parseInt(flags.fps ?? '60', 10);
let times = [];
if (flags.at) times.push(...String(flags.at).split(',').map(Number));
if (!kit) {
	const tl = readJSON(path.join(dir, 'words.json'));
	const norm = (s) => s.toLowerCase().replace(/[^a-z0-9%'$]/g, '');
	if (flags.words) {
		let from = 0;
		for (const ref of String(flags.words).split(',')) {
			const parts = ref.trim().split(/\s+/).map(norm);
			const i = tl.words.findIndex((w, k) => k >= from && parts.every((p, q) => norm(tl.words[k + q]?.text ?? '') === p));
			if (i < 0) die(`word "${ref}" not found`);
			from = i;
			times.push(tl.words[i].t0 + 0.2);
		}
	}
	if (flags.every) for (let t = 0; t < tl.duration; t += parseFloat(flags.every)) times.push(t);
	if (flags.pages) tl.pages.filter((_, k) => k % parseInt(flags.pages, 10) === 0).forEach((p) => times.push(p.t0 + 0.25));
}
if (!times.length) times = [0, 1, 2, 4];
const scale = parseFloat(flags.scale ?? (flags.sheet ? '0.4' : '1'));
for (const aspect of kit ? [null] : parseAspects(flags.aspect)) {
const sx = suffix(aspect);
const out = path.join(dir, 'review', `stills${sx}`);
fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(out, {recursive: true});
const props = kit ? {} : {slug, fps, safe: !!flags.safe, ...(aspect ? {aspect} : {})};
const {outs} = await stills(slug, times.map((t) => t * fps), out, props, scale);
outs.forEach((o) => console.log(`  ${(o.frame / fps).toFixed(2)} s  ${o.output}`));
if (flags.sheet) {
	const cols = Math.min(6, outs.length);
	const rows = Math.ceil(outs.length / cols);
	const sheet = path.join(dir, 'review', `sheet${sx}.png`);
	run('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-pattern_type', 'glob', '-i', path.join(out, 'f*.png'), '-vf', `tile=${cols}x${rows}:padding=6:color=0x202020`, '-fps_mode', 'passthrough', '-frames:v', '1', '-update', '1', sheet]);
	ok(`sheet: ${sheet}`);
}
}
