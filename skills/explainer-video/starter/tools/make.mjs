#!/usr/bin/env node
// One command, every step, stopping at the first failure:
//   node tools/make.mjs <slug> [--draft] [--skip-voice] [--provider …]
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {ROOT, args, die, reelDir} from './lib/common.mjs';

const {pos, flags} = args();
const slug = pos[0];
reelDir(slug);
const passthrough = Object.entries(flags).filter(([k]) => ['provider', 'voice', 'speed', 'look'].includes(k)).flatMap(([k, v]) => [`--${k}`, String(v)]);
const steps = [
	['script', [slug]],
	...(flags['skip-voice'] ? [] : [['voice', [slug, ...passthrough]]]),
	['align', [slug]],
	['render', [slug, ...(flags.draft ? ['--draft'] : [])]],
	['review', [slug, ...(flags.draft ? ['--video', 'draft.mp4'] : [])]],
	...(flags.draft ? [] : [['cover', [slug]]]),
];
for (const [tool, a] of steps) {
	console.log(`\n── ${tool} ${a.join(' ')}`);
	const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', `${tool}.mjs`), ...a], {stdio: 'inherit', cwd: ROOT});
	if (r.status !== 0) die(`${tool} failed — fix it and run again`);
}
console.log('\nNext: open reels/' + slug + '/review/report.md and the sheets before calling it done.');
