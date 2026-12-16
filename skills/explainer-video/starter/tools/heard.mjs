#!/usr/bin/env node
// Did the voice say the script? Expressive voices are acted, so now and then a word comes
// out wrong ("menu" → "mail"). This transcribes voice.mp3 with whisper.cpp in short windows
// (a whole file can silently drop a passage) and lists every place it differs from tts.txt.
//
//   node tools/heard.mjs <slug>          exit code 1 when real differences remain
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {args, die, ffprobeDuration, has, ok, reelDir, run, warn, whisperModel} from './lib/common.mjs';

const {pos, flags} = args();
const dir = reelDir(pos[0]);
const voice = path.join(dir, 'voice.mp3');
if (!fs.existsSync(voice)) die('No voice.mp3 yet: npm run voice -- <slug>');
const model = whisperModel();
if (!model || !has('whisper-cli')) die('whisper.cpp is missing. Run: npm run doctor -- --fix');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'onword-heard-'));
const wav = path.join(tmp, 'v.wav');
run('ffmpeg', ['-v', 'error', '-y', '-i', voice, '-ac', '1', '-ar', '16000', wav]);
const dur = ffprobeDuration(wav);
const WIN = parseFloat(flags.window ?? '25');
// cut at pauses, never inside a word: windows of ~WIN s ending in the silence nearest the mark
const sil = run('ffmpeg', ['-v', 'info', '-i', wav, '-af', 'silencedetect=n=-38dB:d=0.08', '-f', 'null', '-'], {capture: true});
const gaps = [];
for (const m of (sil.stderr ?? '').matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)) gaps.push((parseFloat(m[1]) + parseFloat(m[2])) / 2);
const cuts = [0];
while (dur - cuts[cuts.length - 1] > WIN * 1.2) {
	const last = cuts[cuts.length - 1];
	const near = gaps.filter((g) => g > last + WIN * 0.6 && g < last + WIN * 1.2).sort((a, b) => Math.abs(a - last - WIN) - Math.abs(b - last - WIN))[0];
	cuts.push(near ?? last + WIN);
}
cuts.push(dur + 0.5);
let heard = '';
for (let k = 0; k + 1 < cuts.length; k++) {
	const seg = path.join(tmp, 's.wav');
	run('ffmpeg', ['-v', 'error', '-y', '-ss', cuts[k].toFixed(3), '-t', (cuts[k + 1] - cuts[k]).toFixed(3), '-i', wav, seg]);
	const r = run('whisper-cli', ['-m', model, '-f', seg, '-np', '-nt'], {capture: true, allowFail: true});
	heard += ' ' + (r.stdout ?? '');
}
fs.rmSync(tmp, {recursive: true, force: true});

// Spoken numbers and digits must compare equal: "zero point zero seven" = "0.07",
// "nineteen seventy-seven" = "1977", "twenty thousand" = "20,000", "Q R" = "QR".
const UNITS = {zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9};
const TEENS = {ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19};
const TENS = {twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90};
const MULT = {hundred: 100, thousand: 1000, million: 1e6, billion: 1e9};
const isNumWord = (w) => w in UNITS || w in TEENS || w in TENS || w in MULT;
/** one run of number words → digits (years read as two pairs, decimals after "point") */
function spoken(run) {
	const groups = []; // two-digit-ish groups, concatenated (19|77) unless a multiplier joins them
	let total = 0;
	let cur = null;
	let decimals = '';
	let inDec = false;
	for (const w of run) {
		if (w === 'point') {
			inDec = true;
			continue;
		}
		if (inDec) {
			if (w in MULT) break; // "2.45 billion": the scale word is compared as a word, not a digit
			decimals += String(UNITS[w] ?? TEENS[w] ?? TENS[w] ?? '');
			continue;
		}
		if (w in MULT) {
			const v = (cur ?? 1) * MULT[w];
			if (MULT[w] >= 1000) {
				total += v;
				cur = null;
			} else cur = v;
		} else if (w in TENS) {
			if (cur !== null && cur % 100 === 0 && cur >= 100) cur += TENS[w];
			else {
				if (cur !== null) groups.push(cur);
				cur = TENS[w];
			}
		} else {
			const v = UNITS[w] ?? TEENS[w];
			if (cur !== null && ((cur >= 20 && cur % 10 === 0 && cur < 100 && v < 10) || (cur >= 100 && cur % 100 === 0))) cur += v;
			else {
				if (cur !== null) groups.push(cur);
				cur = v;
			}
		}
	}
	if (cur !== null) groups.push(cur);
	let int = total ? String(total + groups.reduce((s, g) => s + g, 0)) : groups.map((g, i) => (i && g < 10 && groups[i - 1] >= 20 ? String(g) : String(g))).join('');
	if (groups.length === 2 && groups[0] >= 10 && groups[0] < 100 && groups[1] < 100 && !total) int = String(groups[0]) + String(groups[1]).padStart(2, '0');
	return int + decimals;
}
const SAME = {ghz: 'gigahertz', mhz: 'megahertz', khz: 'kilohertz', hz: 'hertz', km: 'kilometers', cm: 'centimeters', mm: 'millimeters', kg: 'kilograms'};
const norm = (s) => {
	const raw = s
		.replace(/\$\s?(\d[\d,.]*)/g, '$1 dollars')
		.toLowerCase()
		.replace(/(\d),(?=\d{3})/g, '$1')
		.replace(/(\d)\.(\d)/g, '$1$2')
		.replace(/(\d)\s+(?=\d)/g, '$1')
		.replace(/-/g, ' ')
		.replace(/[^a-z0-9' ]+/g, ' ')
		.split(/\s+/)
		.filter(Boolean);
	for (let i = 0; i < raw.length; i++) raw[i] = SAME[raw[i]] ?? raw[i];
	const out = [];
	for (let i = 0; i < raw.length; ) {
		// a lone scale word right after a number ("245 billion") stays a word on both sides
		if (raw[i] in MULT && /^\d+$/.test(out[out.length - 1] ?? '')) {
			out.push(raw[i++]);
			continue;
		}
		if (isNumWord(raw[i]) && !(raw[i] === 'one' && !isNumWord(raw[i + 1] ?? '') && raw[i + 1] !== 'point' && /^[a-z]/.test(raw[i + 1] ?? '') && false)) {
			const run = [];
			let sawPoint = false;
			while (i < raw.length && (isNumWord(raw[i]) || (raw[i] === 'point' && isNumWord(raw[i + 1] ?? '')))) {
				if (raw[i] === 'point') sawPoint = true;
				if (sawPoint && raw[i] in MULT) break;
				run.push(raw[i++]);
			}
			out.push(spoken(run));
		} else if (raw[i] === 'percent') i++;
		else out.push(raw[i++]);
	}
	// glue spelled letters ("q r" → "qr", "g p s" → "gps") and split digit runs the same way on both sides
	const glued = [];
	for (const w of out) {
		const prev = glued[glued.length - 1];
		if (w.length === 1 && /[a-z]/.test(w) && w !== 'a' && w !== 'i' && prev && /^[a-z]+$/.test(prev) && prev.length <= 3 && glued.__letters) glued[glued.length - 1] = prev + w;
		else glued.push(w);
		glued.__letters = w.length === 1 && /[a-z]/.test(w) && w !== 'a' && w !== 'i';
	}
	return glued.map((w) => (/^\d+$/.test(w) ? w : w));
};
const a = norm(fs.readFileSync(path.join(dir, 'tts.txt'), 'utf8'));
const b = norm(heard);

// longest common subsequence, then read the gaps
const n = a.length;
const m = b.length;
const L = Array.from({length: n + 1}, () => new Uint16Array(m + 1));
for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
const diffs = [];
let i = 0;
let j = 0;
let cur = null;
const flush = () => {
	if (cur) diffs.push(cur);
	cur = null;
};
while (i < n || j < m) {
	if (i < n && j < m && a[i] === b[j]) {
		flush();
		i++;
		j++;
	} else {
		cur ??= {at: i, script: [], heard: []};
		if (j < m && (i === n || L[i][j + 1] >= L[i + 1][j])) cur.heard.push(b[j++]);
		else cur.script.push(a[i++]);
	}
}
flush();
// "den so" heard as "denso", "1 07" as "107": the same sounds once joined
const real = diffs.filter((d) => d.script.join('') !== d.heard.join(''));
const pct = Math.round((L[0][0] / Math.max(1, n)) * 100);
if (!real.length) ok(`heard: all ${n} words of the script are in the voice (${pct} % matched word for word)`);
else {
	warn(`heard: ${real.length} place(s) where the voice may not say the script (${pct} % matched):`);
	for (const d of real) console.log(`   …${a.slice(Math.max(0, d.at - 3), d.at).join(' ')} [${d.script.join(' ') || '∅'}] → heard [${d.heard.join(' ') || '∅'}]`);
	console.log('   Speech recognition also mishears: check each one, then re-voice with another --seed if it is real.');
	process.exitCode = 1;
}
