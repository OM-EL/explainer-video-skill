#!/usr/bin/env node
// The check before a reel is called done. Works on the rendered MP4 (draft or final).
//
//   node tools/review.mjs <slug> [--video draft.mp4] [--every-page] [--aspect 16:9]
//   --aspect picks <slug>.16x9.mp4 (or draft.16x9.mp4 with --draft); any aspect is measured on its own stage band,
//   and a video that is not at the look's own aspect writes its report to review/<16x9>/
//
// Writes reels/<slug>/review/report.md + sheet-*.png and prints PASS / WARN / FAIL lines.
// The agent MUST open the sheets and the report, and fix what they show, before saying done.
//   held      a picture that barely changes for >1.2 s while the voice talks ("a slideshow")
//   black     black / empty frames
//   frame 0   the first frame must already be full (no title card, no empty background)
//   loudness  -14 LUFS integrated (±1.5), true peak under -1 dBTP
//   length    the video ends when the voice ends (+ ≤1 s)
//   captions  lines that stay >3 s, lines too long, more than one boxed word per line
//   splices   every cut made to shorten a pause sits in silence (no word is chopped)
import fs from 'node:fs';
import path from 'node:path';
import {args, die, ffprobeDuration, look, readJSON, reelDir, run} from './lib/common.mjs';
import {aspectOfSize, layoutFor, parseAspects, suffix, tagOf} from './lib/aspects.mjs';
import {changeStats, countEvents, emptyStretches, heldStretches, motionSeries} from './lib/motion.mjs';

const {pos, flags} = args();
const slug = pos[0];
const dir = reelDir(slug);
const L = look(flags.look ?? 'default');
const [want] = parseAspects(flags.aspect);
if (flags.aspect && String(flags.aspect).includes(',')) die('review takes one aspect at a time');
const sx = suffix(want);
const video = path.join(dir, flags.video ?? (!flags.draft && fs.existsSync(path.join(dir, `${slug}${sx}.mp4`)) ? `${slug}${sx}.mp4` : `draft${sx}.mp4`));
if (!fs.existsSync(video)) die(`No video to review. Render first: npm run render -- ${slug} --draft${want ? ` --aspect ${want}` : ''}`);
const tl = readJSON(path.join(dir, 'words.json'));
const vdims = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', video], {capture: true}).stdout.trim().split(',').map(Number);
const vasp = aspectOfSize(vdims[0], vdims[1]);
const out = vasp === aspectOfSize(L.width, L.height) ? path.join(dir, 'review') : path.join(dir, 'review', tagOf(vasp));
fs.mkdirSync(out, {recursive: true});
const results = [];
const add = (level, check, msg) => results.push({level, check, msg});
const wordsBetween = (a, b) =>
	tl.words
		.filter((w) => w.t0 < b && w.t1 > a)
		.map((w) => w.text)
		.join(' ');

// ---------------------------------------------------------------- probe
const dur = ffprobeDuration(video);
const vinfo = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', video], {capture: true}).stdout.trim();
const hasAudio = run('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', video], {capture: true}).stdout.trim();
const [vw, vh, rate] = vinfo.split(',');
add('info', 'video', `${vw}x${vh} @ ${rate} fps, ${dur.toFixed(2)} s, audio: ${hasAudio || 'NONE'}`);
if (!hasAudio) add('fail', 'audio', 'no audio stream');
if (dur > tl.duration + 1.2) add('warn', 'length', `video runs ${(dur - tl.duration).toFixed(1)} s past the voice`);
else if (dur < tl.duration - 0.05) add('fail', 'length', `video (${dur.toFixed(2)} s) is shorter than the voice (${tl.duration.toFixed(2)} s)`);
else add('pass', 'length', `ends with the voice (+${(dur - tl.duration).toFixed(2)} s)`);
if (dur > 180) add('warn', 'length', 'over 3 min: not recommended to new audiences on Instagram');

// ---------------------------------------------------------------- motion (held pictures)
// only the stage counts as "the picture" (not the caption band, not the character band)
// the stage band of whichever aspect this video is (review works on 9:16, 4:5, 1:1 and 16:9 renders)
const asp = aspectOfSize(+vw, +vh);
const AL = layoutFor(L, asp);
const ratio = +vw / +vh;
const sL = AL.layout.stageLeft ?? 0;
const sR = AL.layout.stageRight ?? AL.width;
add('info', 'aspect', `${asp}: stage x ${sL}–${sR}, y ${AL.layout.stageTop}–${AL.layout.stageBottomWithCharacter} of ${AL.width}x${AL.height} (captions outside it are not counted as motion)`);
const ms = motionSeries(video, {top: AL.layout.stageTop / AL.height, bottom: AL.layout.stageBottomWithCharacter / AL.height, left: sL / AL.width, right: sR / AL.width, aspect: ratio});
const diff = ms.diff;
const FPS = ms.fps;
const held = heldStretches(diff, FPS, {threshold: parseFloat(flags.held ?? '0.35')}).filter(([t0]) => t0 < tl.duration);
if (held.length === 0) add('pass', 'held', 'no picture holds for more than 1.2 s while the voice talks');
for (const [a, b] of held) add('warn', 'held', `${a.toFixed(1)}–${b.toFixed(1)} s the stage barely moves while the voice says: "${wordsBetween(a, b).slice(0, 90)}"`);
const empties = emptyStretches(ms.contrast, FPS).filter(([t0]) => t0 < tl.duration);
if (empties.length === 0) add('pass', 'empty', 'the stage is never empty');
for (const [a, b] of empties) add('warn', 'empty', `${a.toFixed(1)}–${b.toFixed(1)} s the stage is empty (only the ground) — the scene's main object must arrive on its FIRST word: "${wordsBetween(a, b).slice(0, 80)}"`);
const peaks = countEvents(diff);
const every = tl.duration / Math.max(1, peaks);
const cs = changeStats(diff);
// reference: four posted 145K–13.5M-view explainers measured with this same code (tools/watch.mjs):
// one visual event every 0.9–2.2 s (the two biggest: 0.9 and 1.1 s), change p90 7.6–27.6.
add(every <= 1.8 ? 'pass' : every <= 2.5 ? 'info' : 'warn', 'cadence', `${peaks} visual events in ${tl.duration.toFixed(0)} s — one every ${every.toFixed(1)} s (posted reels: 0.9–2.2 s; the biggest 0.9–1.1 s)`);
add(cs.p90 >= 12 ? 'pass' : 'info', 'size', `change median ${cs.median.toFixed(1)}, p90 ${cs.p90.toFixed(1)} (posted reels: p90 7.6–27.6 — arrivals should be big, not thin outlines)`);

// ---------------------------------------------------------------- frame 0
{
	const f0 = motionSeries(video, {fps: 2, top: 0, bottom: 1, aspect: ratio}).first;
	let mean = 0;
	for (let i = 0; i < f0.length; i++) mean += f0[i];
	mean /= f0.length;
	let v = 0;
	for (let i = 0; i < f0.length; i++) v += (f0[i] - mean) ** 2;
	const sd = Math.sqrt(v / f0.length);
	if (sd < 18) add('fail', 'frame 0', `the first frame looks empty (contrast ${sd.toFixed(0)}) — the subject must be on screen before the first word`);
	else add('pass', 'frame 0', `the first frame is full (contrast ${sd.toFixed(0)})`);
	// a dark first frame loses the swipe: breakouts had mean luma ≥ 60 (target ≥ 75); < 60 never passed 57 % stayed
	if (mean < 60) add('warn', 'frame 0', `the first frame is dark (mean luma ${mean.toFixed(0)}; aim for ≥ 75): light the hero, or open on a light scene`);
	else add('pass', 'brightness', `frame 0 mean luma ${mean.toFixed(0)} (≥ 60; target ≥ 75)`);
}

// ---------------------------------------------------------------- dark stretches + the hook strip
{
	const r = run('ffmpeg', ['-v', 'error', '-i', video, '-vf', 'fps=2,scale=96:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-an', '-f', 'null', '-'], {capture: true, allowFail: true});
	const ys = [...(r.stdout ?? '').matchAll(/YAVG=([\d.]+)/g)].map((m) => parseFloat(m[1]));
	const dark = [];
	for (let i = 0, a = -1; i <= ys.length; i++) {
		const d = i < ys.length && ys[i] < 30;
		if (d && a < 0) a = i;
		if (!d && a >= 0) {
			if (i - a >= 4) dark.push([a / 2, i / 2]);
			a = -1;
		}
	}
	// dark scenes can be a choice (a night chapter); in a bright house style they are usually an unlit set
	for (const [a, b] of dark) add('info', 'dark', `${a.toFixed(1)}–${b.toFixed(1)} s the frame is very dark (luma < 30): intended? "${wordsBetween(a, b).slice(0, 70)}"`);
	const strip = path.join(out, 'hook-strip.png');
	const land = vdims[0] > vdims[1];
	run('ffmpeg', ['-v', 'error', '-y', '-t', '3', '-i', video, '-vf', `fps=4,scale=${land ? 480 : 270}:-2,tile=${land ? '4x3' : '6x2'}:padding=4:color=0x202020`, '-frames:v', '1', '-update', '1', strip]);
	add('info', 'hook', `the first 3 s at 4 fps: ${path.relative(dir, strip)} (is the hero big, bright and moving from frame 0? no number before ~3.5 s?)`);
}

// ---------------------------------------------------------------- black frames
{
	const r = run('ffmpeg', ['-v', 'info', '-i', video, '-vf', 'blackdetect=d=0.08:pix_th=0.04', '-an', '-f', 'null', '-'], {capture: true, allowFail: true});
	const hits = [...(r.stderr ?? '').matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [parseFloat(m[1]), parseFloat(m[2])]);
	if (hits.length) hits.forEach(([a, b]) => add('fail', 'black', `black frames ${a.toFixed(2)}–${b.toFixed(2)} s`));
	else add('pass', 'black', 'no black frames');
}

// ---------------------------------------------------------------- splices in the voice
// Pauses are shortened by cutting the take; a cut must sit in silence, never inside a word
// (a chopped word start is audible and was caught by the user once). Measured on voice.mp3.
{
	const cutsFile = path.join(dir, 'voice.cuts.json');
	if (fs.existsSync(cutsFile)) {
		const cuts = readJSON(cutsFile, []);
		// the voice alone (sound effects under it are not speech)
		const pcm = run('ffmpeg', ['-v', 'error', '-i', path.join(dir, 'voice.mp3'), '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], {capture: true, encoding: 'buffer'});
		const smp = new Int16Array(pcm.stdout.buffer, pcm.stdout.byteOffset, Math.floor(pcm.stdout.length / 2));
		const level = (t0, t1) => {
			const a = Math.max(0, Math.floor(t0 * 16000));
			const b = Math.min(smp.length, Math.floor(t1 * 16000));
			let e = 0;
			for (let i = a; i < b; i++) e += (smp[i] / 32768) ** 2;
			return 10 * Math.log10(Math.max(1e-12, e / Math.max(1, b - a)));
		};
		const bad = cuts.filter((c) => level(c.at - 0.04, c.at + 0.04) > -40);
		if (bad.length) add('fail', 'splices', `${bad.length} of ${cuts.length} voice cuts land on speech at ${bad.map((c) => `${c.at.toFixed(2)} s`).join(', ')} — re-cut: npm run voice -- ${slug} --recut`);
		else add('pass', 'splices', `${cuts.length} voice cuts, every one in silence (no word is cut)`);
	}
}

// ---------------------------------------------------------------- loudness
if (hasAudio) {
	const r = run('ffmpeg', ['-v', 'info', '-i', video, '-af', 'ebur128=peak=true', '-vn', '-f', 'null', '-'], {capture: true, allowFail: true});
	const txt = r.stderr ?? '';
	const I = parseFloat((txt.match(/I:\s+(-?[\d.]+) LUFS/g) ?? []).pop()?.match(/-?[\d.]+/)?.[0] ?? 'NaN');
	const TP = parseFloat((txt.match(/Peak:\s+(-?[\d.]+) dBFS/g) ?? []).pop()?.match(/-?[\d.]+/)?.[0] ?? 'NaN');
	if (Number.isNaN(I)) add('warn', 'loudness', 'could not measure');
	else if (Math.abs(I + 14) > 1.5) add('warn', 'loudness', `${I} LUFS (target -14 ±1.5)`);
	else add('pass', 'loudness', `${I} LUFS, true peak ${TP} dBTP`);
	if (TP > -1) add('warn', 'loudness', `true peak ${TP} dBTP is above -1`);
}

// ---------------------------------------------------------------- captions
{
	const maxLine = (L.caption.maxLineChars ?? 17) + 3;
	let issues = 0;
	for (const p of tl.pages) {
		const words = tl.words.slice(p.w0, p.w1 + 1);
		const keys = words.filter((w) => w.key).length;
		const lines = p.lines.map(([a, b]) => tl.words.slice(a, b + 1).map((w) => w.text).join(' '));
		if (keys > 1) (issues++, add('fail', 'captions', `two boxed words on "${lines.join(' / ')}"`));
		if (p.t1 - p.t0 > 3) (issues++, add('warn', 'captions', `"${lines.join(' / ')}" stays ${(p.t1 - p.t0).toFixed(1)} s`));
		for (const l of lines) if (l.length > maxLine) (issues++, add('warn', 'captions', `long line (${l.length} chars): "${l}"`));
	}
	const keyed = tl.pages.filter((p) => tl.words.slice(p.w0, p.w1 + 1).some((w) => w.key)).length;
	if (!issues) add('pass', 'captions', `${tl.pages.length} lines, ${keyed} with a boxed word, none too long or too slow`);
}

// ---------------------------------------------------------------- contact sheets from the video itself
{
	const step = flags['every-page'] ? 1 : Math.max(1, Math.round(tl.pages.length / 36));
	const picks = tl.pages.filter((_, i) => i % step === 0).map((p) => ({t: Math.min(dur - 0.05, p.t0 + 0.22), text: tl.words.slice(p.w0, p.w1 + 1).map((w) => w.text).join(' ')}));
	const tmp = path.join(out, 'frames');
	fs.rmSync(tmp, {recursive: true, force: true});
	fs.mkdirSync(tmp, {recursive: true});
	picks.forEach((pk, i) => run('ffmpeg', ['-v', 'error', '-y', '-ss', pk.t.toFixed(3), '-i', video, '-frames:v', '1', '-vf', vdims[0] > vdims[1] ? 'scale=480:-2' : 'scale=270:-2', path.join(tmp, `t${String(i).padStart(3, '0')}.png`)]));
	const per = 18;
	const sheets = [];
	for (let s = 0; s * per < picks.length; s++) {
		const list = path.join(tmp, `list${s}.txt`);
		const files = picks.slice(s * per, (s + 1) * per).map((_, i) => path.join(tmp, `t${String(s * per + i).padStart(3, '0')}.png`));
		fs.writeFileSync(list, files.map((f) => `file '${f}'`).join('\n'));
		const sheet = path.join(out, `sheet-${s + 1}.png`);
		run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', vdims[0] > vdims[1] ? 'tile=3x6:padding=4:color=0x202020' : 'tile=6x3:padding=4:color=0x202020', '-fps_mode', 'passthrough', '-frames:v', '1', '-update', '1', sheet]);
		sheets.push({sheet, from: s * per, picks: picks.slice(s * per, (s + 1) * per)});
	}
	const md = sheets
		.map((sh, k) => [`### sheet-${k + 1}.png`, ...sh.picks.map((pk, i) => `${String(sh.from + i + 1).padStart(2)}. ${pk.t.toFixed(2)} s — "${pk.text}"`)].join('\n'))
		.join('\n\n');
	fs.writeFileSync(path.join(out, 'sheets.md'), md + '\n');
	add('info', 'sheets', `${sheets.length} contact sheet(s): ${sheets.map((s) => path.relative(dir, s.sheet)).join(', ')} (index: ${path.relative(dir, path.join(out, 'sheets.md'))})`);
}

// ---------------------------------------------------------------- report
const icon = {pass: '✔', warn: '!', fail: '✖', info: '•'};
const lines = results.map((r) => `${icon[r.level]} ${r.check.padEnd(9)} ${r.msg}`);
const fails = results.filter((r) => r.level === 'fail').length;
const warns = results.filter((r) => r.level === 'warn').length;
const verdict = fails ? `FAIL — ${fails} problem(s) to fix` : warns ? `PASS with ${warns} warning(s) — look at each` : 'PASS';
const report = [`# Review — ${slug}`, '', `\`${path.relative(dir, video)}\` · ${new Date().toISOString().slice(0, 16)}`, '', '```', ...lines, '```', '', `**${verdict}**`, '', 'Now open the sheets and check, frame by frame: is the picture on the word it names? one idea per picture? anything unreadable, overlapping, cut off or off-brand?', ''].join('\n');
fs.writeFileSync(path.join(out, 'report.md'), report);
console.log(lines.join('\n'));
console.log(`\n${verdict}\nreport: ${path.join(out, 'report.md')}`);
fs.writeFileSync(path.join(out, 'motion.json'), JSON.stringify({fps: FPS, diff: diff.map((d) => +d.toFixed(2))}));
