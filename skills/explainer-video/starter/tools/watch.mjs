#!/usr/bin/env node
// Study a reference video: frames + transcript + timing map, so a format's RHYTHM can be
// measured, not guessed.   node tools/watch.mjs <url-or-file> [--name ref1] [--every 2]
//
// Writes context/refs/<name>/: video.mp4, hook.png (first 10 s at 2 fps), sheet-*.png
// (whole video), words.json (word times), cuts.json (scene changes), study.md (numbers).
// Only for studying: never reuse someone else's footage, audio or words in a reel.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {ROOT, args, die, ffprobeDuration, has, ok, run, whisperModel} from './lib/common.mjs';
import {changeStats, countEvents, heldStretches, motionSeries} from './lib/motion.mjs';

const {pos, flags} = args();
const src = pos[0];
if (!src) die('Give a URL or a file: node tools/watch.mjs https://… --name touchscreen');
const name = String(flags.name ?? (path.basename(src).replace(/\.[a-z0-9]+$/i, '').replace(/[^a-z0-9-]+/gi, '-').slice(0, 40) || 'ref'));
const dir = path.join(ROOT, 'context', 'refs', name);
fs.mkdirSync(dir, {recursive: true});
const video = path.join(dir, 'video.mp4');

if (/^https?:\/\//.test(src)) {
	if (!has('yt-dlp')) die('yt-dlp is needed for links (brew install yt-dlp), or download the file and pass its path');
	run('yt-dlp', ['-q', '-f', 'mp4/bestvideo*+bestaudio/best', '--merge-output-format', 'mp4', '-o', video, src]);
} else {
	if (!fs.existsSync(src)) die(`No such file: ${src}`);
	run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-c', 'copy', video], {allowFail: true});
	if (!fs.existsSync(video)) run('ffmpeg', ['-v', 'error', '-y', '-i', src, video]);
}
const dur = ffprobeDuration(video);
const [w, h, rate] = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', video], {capture: true}).stdout.trim().split(',');

// hook microscope: first 10 s at 2 fps
run('ffmpeg', ['-v', 'error', '-y', '-t', '10', '-i', video, '-vf', 'fps=2,scale=240:-2,tile=5x4:padding=4:color=0x202020', '-fps_mode', 'passthrough', '-frames:v', '1', '-update', '1', path.join(dir, 'hook.png')]);
// whole video, one frame every N s, 24 per sheet
const every = parseFloat(flags.every ?? (dur > 90 ? '3' : '2'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'onword-watch-'));
run('ffmpeg', ['-v', 'error', '-y', '-i', video, '-vf', `fps=1/${every},scale=200:-2`, path.join(tmp, 'f%04d.png')]);
const frames = fs.readdirSync(tmp).filter((f) => f.endsWith('.png')).sort();
for (let s = 0; s * 24 < frames.length; s++) {
	const list = path.join(tmp, `l${s}.txt`);
	fs.writeFileSync(list, frames.slice(s * 24, (s + 1) * 24).map((f) => `file '${path.join(tmp, f)}'`).join('\n'));
	run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'tile=8x3:padding=4:color=0x202020', '-fps_mode', 'passthrough', '-frames:v', '1', '-update', '1', path.join(dir, `sheet-${s + 1}.png`)]);
}

// scene changes (hard cuts and big picture changes)
const sc = run('ffmpeg', ['-v', 'info', '-i', video, '-vf', "select='gt(scene,0.28)',showinfo", '-an', '-f', 'null', '-'], {capture: true, allowFail: true});
const cuts = [...(sc.stderr ?? '').matchAll(/pts_time:([\d.]+)/g)].map((m) => +parseFloat(m[1]).toFixed(2));
fs.writeFileSync(path.join(dir, 'cuts.json'), JSON.stringify(cuts));
// rhythm: visual events in the stage band (same measure as tools/review.mjs)
const ms = motionSeries(video);
const events = countEvents(ms.diff);
const held = heldStretches(ms.diff, ms.fps);

// transcript with word times
let words = [];
const model = whisperModel();
const hasAudio = run('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', video], {capture: true}).stdout.trim();
if (hasAudio && model && has('whisper-cli')) {
	const wav = path.join(tmp, 'a.wav');
	run('ffmpeg', ['-v', 'error', '-y', '-i', video, '-ar', '16000', '-ac', '1', wav]);
	run('whisper-cli', ['-m', model, '-f', wav, '-ml', '1', '-sow', '-oj', '-of', path.join(tmp, 'w'), '-np'], {capture: true, allowFail: true});
	try {
		const j = JSON.parse(fs.readFileSync(path.join(tmp, 'w.json'), 'utf8'));
		words = (j.transcription ?? []).map((s) => ({text: s.text.trim(), t0: s.offsets.from / 1000, t1: s.offsets.to / 1000})).filter((x) => x.text && !/^\[/.test(x.text));
	} catch {}
}
fs.writeFileSync(path.join(dir, 'words.json'), JSON.stringify(words, null, 1));
fs.rmSync(tmp, {recursive: true, force: true});

const text = words.map((x) => x.text).join(' ');
const sentences = text.split(/(?<=[.?!])\s+/).filter(Boolean);
const wpm = words.length ? (words.length / Math.max(1, words[words.length - 1].t1 - words[0].t0)) * 60 : 0;
const firstWord = words[0]?.t0 ?? null;
const study = [
	`# Study — ${name}`,
	'',
	`source: ${src}`,
	`video: ${w}x${h} @ ${rate}, ${dur.toFixed(1)} s`,
	`speech: ${words.length} words, ${wpm.toFixed(0)} wpm, ${sentences.length} sentences, first word at ${firstWord?.toFixed(2) ?? '—'} s`,
	`hard cuts (scene > 0.28): ${cuts.length}`,
	`visual events (stage band): ${events} → one every ${(dur / Math.max(1, events)).toFixed(1)} s · held > 1.2 s: ${held.length} · change median ${changeStats(ms.diff).median.toFixed(1)}, p90 ${changeStats(ms.diff).p90.toFixed(1)}`,
	'',
	'## Hook (first sentence)',
	sentences[0] ?? '—',
	'',
	'## Fill in after looking at hook.png and the sheets',
	'- Frame 0: what is on screen before the first word?',
	'- Caption: position (% from top), font feel, size vs width, words per line, colours of current/past/key word, how a word enters, how a line leaves',
	'- Layout: zones (caption / stage / presenter), margins, background (dark/light, texture)',
	'- Motion: what changes on which words (list 10 word → picture pairs), camera moves, transitions',
	'- Sources/interfaces shown, labels and honesty notes',
	'- Ending / CTA',
	'',
	'## Transcript',
	text,
	'',
].join('\n');
fs.writeFileSync(path.join(dir, 'study.md'), study);
ok(`context/refs/${name}/ — open hook.png, sheet-*.png and study.md (one visual event every ${(dur / Math.max(1, events)).toFixed(1)} s, ${cuts.length} hard cuts, ${wpm.toFixed(0)} wpm)`);
