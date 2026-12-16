#!/usr/bin/env node
// Talking head: the raw take → a cut that keeps every word and drops the dead air.
//   node tools/cut.mjs <slug> [--gap 0.35] [--pad 0.07] [--keep-fillers] [--look talking-head]
// Input  reels/<slug>/take.(mp4|mov|m4v)
// Output cuts.json (kept segments), words.json (on the edited timeline), edit.md (to approve)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {args, die, ffprobeDuration, look, ok, reelDir, run, writeJSON} from './lib/common.mjs';
import {bare, buildTimeline, toSrt} from './lib/captions.mjs';
import {whisper} from './align.mjs';

const {pos, flags} = args();
const slug = pos[0];
const dir = reelDir(slug);
const take = ['take.mp4', 'take.mov', 'take.m4v'].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));
if (!take) die(`Put the raw take at reels/${slug}/take.mp4`);
const L = look(flags.look ?? 'talking-head');
const GAP = parseFloat(flags.gap ?? '0.35');
const PAD = parseFloat(flags.pad ?? '0.07');
const total = ffprobeDuration(take);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'onword-cut-'));
const wav = path.join(tmp, 'a.wav');
run('ffmpeg', ['-v', 'error', '-y', '-i', take, '-ar', '16000', '-ac', '1', wav]);
let words = whisper(wav, '', path.join(tmp, 'w'));
fs.rmSync(tmp, {recursive: true, force: true});
if (!words.length) die('No speech found in the take');

// 1. fillers
const FILLER = /^(um+|uh+|erm+|er|ah+|hmm+|mm+|uhm)$/i;
const fillers = flags['keep-fillers'] ? [] : words.filter((w) => FILLER.test(bare(w.text)));
words = words.filter((w) => !fillers.includes(w));
// 2. retakes: an attempt abandoned and restarted ("so the the screen— so the screen reacts")
const retakes = [];
for (let i = 0; i < words.length - 3; i++) {
	const head = words.slice(i, i + 3).map((w) => bare(w.text)).join(' ');
	for (let j = i + 2; j < Math.min(words.length - 2, i + 14); j++) {
		const again = words.slice(j, j + 3).map((w) => bare(w.text)).join(' ');
		const paused = words.slice(i, j).some((w, k, a) => (a[k + 1] ?? words[j]).t0 - w.t1 > 0.25);
		if (head === again && head.length > 5 && paused) {
			retakes.push(words.slice(i, j).map((w) => w.text).join(' '));
			words.splice(i, j - i);
			break;
		}
	}
}
// 3. segments: words closer than GAP stay together
const segs = [];
for (const w of words) {
	const last = segs[segs.length - 1];
	if (last && w.t0 - last.t1 <= GAP) {
		last.t1 = w.t1;
		last.words.push(w);
	} else segs.push({t0: w.t0, t1: w.t1, words: [w]});
}
const cuts = [];
let dst = 0;
const tokens = [];
segs.forEach((sg, k) => {
	const prevEnd = k > 0 ? segs[k - 1].t1 : 0;
	const nextStart = k + 1 < segs.length ? segs[k + 1].t0 : total;
	const src0 = Math.max(prevEnd + 0.01, sg.t0 - PAD, 0);
	const src1 = Math.min(nextStart - 0.01, sg.t1 + PAD + 0.03, total);
	cuts.push({src0: +src0.toFixed(3), src1: +src1.toFixed(3), dst0: +dst.toFixed(3)});
	for (const w of sg.words) tokens.push({text: w.text, t0: dst + (w.t0 - src0), t1: dst + (w.t1 - src0)});
	dst += src1 - src0;
});
writeJSON(path.join(dir, 'cuts.json'), cuts);
const tl = buildTimeline(tokens, dst, L, 'whisper (take)');
writeJSON(path.join(dir, 'words.json'), tl);
fs.writeFileSync(path.join(dir, 'captions.srt'), toSrt(tl));
const md = [
	`# Edit — ${slug}`,
	'',
	`take: ${total.toFixed(1)} s → cut: ${dst.toFixed(1)} s (${(((total - dst) / total) * 100).toFixed(0)} % removed, ${cuts.length} segments)`,
	`fillers removed: ${fillers.length}${fillers.length ? ` (${fillers.map((f) => f.text).join(', ')})` : ''}`,
	`retakes removed: ${retakes.length}`,
	...retakes.map((r) => `  - "${r}"`),
	'',
	'## Kept, in order',
	...cuts.map((c, i) => `${String(i + 1).padStart(2)}. ${c.src0.toFixed(2)}–${c.src1.toFixed(2)} s → at ${c.dst0.toFixed(2)} s: "${segs[i].words.map((w) => w.text).join(' ').slice(0, 80)}"`),
	'',
	'Approve this cut before visuals are added (or say which segment to restore / drop).',
	'',
].join('\n');
fs.writeFileSync(path.join(dir, 'edit.md'), md);
ok(`cut: ${total.toFixed(1)} s → ${dst.toFixed(1)} s, ${cuts.length} segments, ${fillers.length} fillers, ${retakes.length} retakes — review edit.md`);
