#!/usr/bin/env node
// cover.jpg: a frame of the reel itself (caption hidden) under the reel's question.
//   node tools/cover.mjs <slug> [--at 1.2] [--title "How a torn QR code still opens the [menu]"] [--aspect 16:9|1:1|4:5|all]
//   --aspect writes cover.16x9.jpg etc. (a 16:9 cover is a YouTube thumbnail: 1920x1080)
import fs from 'node:fs';
import path from 'node:path';
import {args, ok, readJSON, reelDir, run} from './lib/common.mjs';
import {aspectOfSize, parseAspects, preset, suffix} from './lib/aspects.mjs';
import {stills} from './lib/remotion.mjs';
import {writeRegistry} from './registry.mjs';

const {pos, flags} = args();
const slug = pos[0];
const dir = reelDir(slug);
writeRegistry();
const markup = readJSON(path.join(dir, 'markup.json'), {meta: {}});
const title = String(flags.title ?? markup.meta.title ?? slug);
const at = parseFloat(flags.at ?? markup.meta.cover_at ?? '1.6');
const tmp = path.join(dir, 'review', 'cover');
fs.mkdirSync(tmp, {recursive: true});
for (const aspect of parseAspects(flags.aspect)) {
	const sx = suffix(aspect);
	const {outs, comp} = await stills(`${slug}-cover`, [0], tmp, {slug, title, at, ...(aspect ? {aspect} : {})});
	const out = path.join(dir, `cover${sx}.jpg`);
	run('ffmpeg', ['-v', 'error', '-y', '-i', outs[0].output, '-q:v', '2', out]);
	// a profile grid (Instagram, TikTok) shows a centre crop of the cover (3:4 for vertical and square posts): save it
	// too, to check nothing important is cut. A 16:9 cover is shown whole (YouTube thumbnail), so it gets none.
	const crop = preset(aspectOfSize(comp.width, comp.height)).coverCrop;
	if (crop) {
		const [cx, cy] = crop;
		const even = (n) => Math.floor(n / 2) * 2;
		const cw = even(Math.min(comp.width, (comp.height * cx) / cy));
		const ch = even(Math.min(comp.height, (comp.width * cy) / cx));
		const grid = path.join(dir, 'review', `cover-grid-${cx}x${cy}${sx}.jpg`);
		run('ffmpeg', ['-v', 'error', '-y', '-i', outs[0].output, '-vf', `crop=${cw}:${ch}`, '-q:v', '3', grid]);
		ok(`cover${sx}.jpg ${comp.width}x${comp.height} (frame at ${at} s, title "${title}"): grid crop preview in ${path.relative(dir, grid)}`);
	} else ok(`cover${sx}.jpg ${comp.width}x${comp.height} (frame at ${at} s, title "${title}")`);
}
