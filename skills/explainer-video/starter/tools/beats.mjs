#!/usr/bin/env node
// A film without a voiceover still runs on a timeline: beats.md → words.json.
//   node tools/beats.mjs <slug>
// beats.md:   2.4 | Finance roles. Found for you.        (seconds | the words of the beat)
// Each beat's words share its duration, so scenes cue on words exactly as in a voiced reel.
import fs from 'node:fs';
import path from 'node:path';
import {args, die, look, ok, reelDir, writeJSON} from './lib/common.mjs';
import {buildTimeline} from './lib/captions.mjs';

const {pos, flags} = args();
const slug = pos[0];
const dir = reelDir(slug);
const file = path.join(dir, 'beats.md');
if (!fs.existsSync(file)) die('No beats.md (lines like "2.4 | Your next post could be a paid campaign.")');
const L = look(flags.look ?? 'default');
const tokens = [];
let t = parseFloat(flags.lead ?? '0.3');
for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
	const m = line.match(/^\s*([\d.]+)\s*\|\s*(.+?)\s*$/);
	if (!m) continue;
	const dur = parseFloat(m[1]);
	const ws = m[2].split(/\s+/);
	const each = (dur * 0.7) / ws.length;
	ws.forEach((w, i) => {
		const text = i === ws.length - 1 && !/[.?!]$/.test(w) ? `${w}.` : w;
		tokens.push({text: text.replace(/[\[\]]/g, ''), key: /^\[.*\]/.test(w), t0: t + i * each, t1: t + (i + 1) * each, br: i === 0 && tokens.length > 0});
	});
	t += dur;
}
if (!tokens.length) die('beats.md has no beats');
const tl = buildTimeline(tokens, t, L, 'beats');
writeJSON(path.join(dir, 'words.json'), tl);
ok(`words.json from beats: ${tl.sentences.length} beats, ${t.toFixed(1)} s`);
