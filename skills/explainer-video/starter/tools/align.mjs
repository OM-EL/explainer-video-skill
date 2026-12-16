#!/usr/bin/env node
// voice.mp3 + markup.json → words.json: when every word is said, the sentences, and the
// caption pages (short lines broken by meaning, one boxed key word at most per line).
//
//   node tools/align.mjs <slug> [--look default]
//
// Timing source, best first:
//   1. voice.alignment.json — ElevenLabs per-character timing (exact)
//   2. voice.spans.json     — sentence spans from the local voice; whisper.cpp runs per sentence (accurate)
//   3. whisper.cpp on the whole file, with the script as prompt (good)
// The SCRIPT's words are kept (spelling, names, punctuation); speech recognition only supplies times.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {args, die, ffprobeDuration, info, look, ok, readJSON, reelDir, run, warn, whisperModel, writeJSON} from './lib/common.mjs';
import {bare, buildTimeline, toSrt} from './lib/captions.mjs';
export {whisper};

function lev(a, b) {
	if (a === b) return 0;
	const m = a.length;
	const n = b.length;
	if (!m) return n;
	if (!n) return m;
	let prev = Array.from({length: n + 1}, (_, j) => j);
	for (let i = 1; i <= m; i++) {
		const cur = [i];
		for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		prev = cur;
	}
	return prev[n];
}
const sim = (a, b) => {
	if (!a || !b) return 0;
	if (a === b) return 1;
	return 1 - lev(a, b) / Math.max(a.length, b.length);
};

/** Align script tokens S to recognised words R (each {text,t0,t1}). Returns per-S times or null. */
function alignTimes(S, R) {
	const s = S.map((t) => bare(t.text));
	const r = R.map((w) => bare(w.text));
	const n = s.length;
	const m = r.length;
	const NEG = -1e9;
	const score = Array.from({length: n + 1}, () => new Float64Array(m + 1).fill(NEG));
	const back = Array.from({length: n + 1}, () => new Int8Array(m + 1));
	score[0][0] = 0;
	const G = -0.7;
	for (let i = 0; i <= n; i++)
		for (let j = 0; j <= m; j++) {
			const cur = score[i][j];
			if (cur === NEG) continue;
			const up = (ii, jj, v, op) => {
				if (ii <= n && jj <= m && cur + v > score[ii][jj]) {
					score[ii][jj] = cur + v;
					back[ii][jj] = op;
				}
			};
			if (i < n && j < m) {
				const q = sim(s[i], r[j]);
				up(i + 1, j + 1, q >= 0.999 ? 2 : q >= 0.6 ? 1 : -0.9, 1);
			}
			if (i < n) up(i + 1, j, G, 2); // script word with no recognised word
			if (j < m) up(i, j + 1, G, 3); // recognised word not in script
			if (i < n && j + 1 < m && sim(s[i], r[j] + r[j + 1]) >= 0.8) up(i + 1, j + 2, 1.6, 4); // real-time ↔ real time
			if (i + 1 < n && j < m && sim(s[i] + s[i + 1], r[j]) >= 0.8) up(i + 2, j + 1, 1.6, 5); // T. I. ↔ TI
		}
	// backtrack
	const t0 = new Array(n).fill(null);
	const t1 = new Array(n).fill(null);
	let i = n;
	let j = m;
	while (i > 0 || j > 0) {
		const op = back[i][j];
		if (op === 1) {
			t0[i - 1] = R[j - 1].t0;
			t1[i - 1] = R[j - 1].t1;
			i--;
			j--;
		} else if (op === 2) i--;
		else if (op === 3) j--;
		else if (op === 4) {
			t0[i - 1] = R[j - 2].t0;
			t1[i - 1] = R[j - 1].t1;
			i--;
			j -= 2;
		} else if (op === 5) {
			const mid = (R[j - 1].t0 + R[j - 1].t1) / 2;
			t0[i - 2] = R[j - 1].t0;
			t1[i - 2] = mid;
			t0[i - 1] = mid;
			t1[i - 1] = R[j - 1].t1;
			i -= 2;
			j--;
		} else break;
	}
	return {t0, t1};
}

/** Script tokens → the words actually spoken: each `> say:` pronunciation replaces its written
 *  form ("10.23" → "ten point two three"), so spoken timing can be matched word for word.
 *  Returns the spoken tokens and, for each, the index of the script token it belongs to. */
function expandSay(S, say = []) {
	const rules = say.map(([from, to]) => ({from: from.split(/\s+/).map(bare).filter(Boolean), to: to.split(/\s+/).filter(Boolean)})).filter((r) => r.from.length && r.to.length);
	const out = [];
	const owner = [];
	for (let i = 0; i < S.length; ) {
		const rule = rules.find((r) => r.from.every((f, k) => i + k < S.length && bare(S[i + k].text) === f));
		if (!rule) {
			out.push(S[i]);
			owner.push([i]);
			i++;
			continue;
		}
		const n = rule.from.length;
		rule.to.forEach((w, k) => {
			out.push({text: w});
			// spread the script tokens over the spoken words (1:1 when the counts match)
			const a = Math.floor((k * n) / rule.to.length);
			owner.push([i + a]);
		});
		i += n;
	}
	return {spokenTokens: out, owner};
}

/** Times of spoken tokens → times of script tokens (first start, last end of each owner). */
function collapseTimes(n, owner, t0s, t1s) {
	const t0 = new Array(n).fill(null);
	const t1 = new Array(n).fill(null);
	owner.forEach(([i], k) => {
		if (t0s[k] !== null && (t0[i] === null || t0s[k] < t0[i])) t0[i] = t0s[k];
		if (t1s[k] !== null && (t1[i] === null || t1s[k] > t1[i])) t1[i] = t1s[k];
	});
	return {t0, t1};
}

/** Fill unmatched words by spreading the gap between their timed neighbours by length. */
function fillGaps(S, t0, t1, start, end) {
	const n = S.length;
	let i = 0;
	while (i < n) {
		if (t0[i] !== null) {
			i++;
			continue;
		}
		let k = i;
		while (k < n && t0[k] === null) k++;
		const a = i > 0 ? t1[i - 1] : start;
		const b = k < n ? t0[k] : end;
		const lens = S.slice(i, k).map((t) => Math.max(2, bare(t.text).length));
		const tot = lens.reduce((x, y) => x + y, 0);
		let c = a;
		for (let q = i; q < k; q++) {
			const d = ((b - a) * lens[q - i]) / tot;
			t0[q] = c;
			t1[q] = c + d;
			c += d;
		}
		i = k;
	}
	// monotonic, no overlaps, minimum length
	for (let q = 0; q < n; q++) {
		if (q > 0 && t0[q] < t0[q - 1] + 0.03) t0[q] = t0[q - 1] + 0.03;
		if (t1[q] < t0[q] + 0.06) t1[q] = t0[q] + 0.06;
		if (q > 0 && t1[q - 1] > t0[q]) t1[q - 1] = t0[q];
	}
}

function whisper(wav, prompt, outBase) {
	const model = whisperModel();
	if (!model) die('No whisper model. Run: npm run doctor -- --fix');
	const a = ['-m', model, '-f', wav, '-ml', '1', '-sow', '-oj', '-of', outBase, '-t', String(Math.min(8, os.cpus().length)), '-np'];
	if (/small\.en/.test(model)) a.push('--dtw', 'small.en');
	if (prompt) a.push('--prompt', prompt.slice(0, 600));
	const r = run('whisper-cli', a, {capture: true, allowFail: true});
	if (r.status !== 0) {
		// DTW is optional — retry without it
		const b = a.filter((x, i) => !(x === '--dtw' || a[i - 1] === '--dtw'));
		run('whisper-cli', b, {capture: true});
	}
	const j = readJSON(`${outBase}.json`);
	const out = [];
	for (const seg of j.transcription ?? []) {
		const text = (seg.text ?? '').trim();
		if (!text || /^\[.*\]$/.test(text)) continue;
		const pieces = text.split(/\s+/);
		const f = seg.offsets.from / 1000;
		const t = seg.offsets.to / 1000;
		pieces.forEach((p, k) => out.push({text: p, t0: f + ((t - f) * k) / pieces.length, t1: f + ((t - f) * (k + 1)) / pieces.length}));
	}
	return out;
}

async function main() {
	const {pos, flags} = args();
	const slug = pos[0];
	const dir = reelDir(slug);
	const L = look(flags.look ?? 'default');
	const markup = readJSON(path.join(dir, 'markup.json'));
	const S = markup.tokens;
	const {spokenTokens: SP, owner} = expandSay(S, markup.say);
	const alignScript = (R) => {
		const r = alignTimes(SP, R);
		return collapseTimes(S.length, owner, r.t0, r.t1);
	};
	const mp3 = path.join(dir, 'voice.mp3');
	if (!fs.existsSync(mp3)) die(`No voice.mp3 — run "npm run voice ${slug}" first.`);
	const duration = ffprobeDuration(mp3);
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'onword-align-'));
	let t0;
	let t1;
	let source;

	const elAlign = path.join(dir, 'voice.alignment.json');
	const spansFile = path.join(dir, 'voice.spans.json');
	if (fs.existsSync(elAlign)) {
		source = 'elevenlabs';
		const a = readJSON(elAlign);
		const R = [];
		let curW = null;
		a.characters.forEach((ch, k) => {
			if (/\s/.test(ch)) {
				if (curW) R.push(curW);
				curW = null;
			} else {
				if (!curW) curW = {text: '', t0: a.character_start_times_seconds[k], t1: a.character_end_times_seconds[k]};
				curW.text += ch;
				curW.t1 = a.character_end_times_seconds[k];
			}
		});
		if (curW) R.push(curW);
		({t0, t1} = alignScript(R));
	} else if (fs.existsSync(spansFile)) {
		source = 'whisper per sentence';
		const spans = readJSON(spansFile).sentences;
		const wav = path.join(tmp, 'all.wav');
		run('ffmpeg', ['-v', 'error', '-y', '-i', mp3, '-ar', '16000', '-ac', '1', wav]);
		const R = [];
		info(`aligning ${spans.length} sentences with whisper.cpp…`);
		spans.forEach((sp, k) => {
			const a = Math.max(0, sp.t0 - 0.04);
			const b = sp.t1 + 0.06;
			const cw = path.join(tmp, `s${k}.wav`);
			run('ffmpeg', ['-v', 'error', '-y', '-ss', a.toFixed(3), '-to', b.toFixed(3), '-i', wav, '-af', 'apad=pad_dur=0.6', cw]);
			const words = whisper(cw, sp.text, path.join(tmp, `s${k}`));
			for (const w of words) R.push({text: w.text, t0: Math.min(sp.t1, a + w.t0), t1: Math.min(sp.t1 + 0.02, a + w.t1)});
			process.stdout.write(`\r  ${k + 1}/${spans.length}`);
		});
		process.stdout.write('\n');
		({t0, t1} = alignScript(R));
	} else {
		source = 'whisper';
		const wav = path.join(tmp, 'all.wav');
		run('ffmpeg', ['-v', 'error', '-y', '-i', mp3, '-ar', '16000', '-ac', '1', wav]);
		const R = whisper(wav, SP.map((t) => t.text).join(' '), path.join(tmp, 'all'));
		({t0, t1} = alignScript(R));
	}
	const matched = t0.filter((x) => x !== null).length;
	fillGaps(S, t0, t1, 0.05, duration - 0.1);

	// Calibrate against the sound itself: speech recognisers place word starts early
	// (whisper ≈ 0.2 s on our tests). Measure the true onset of every word that follows a
	// pause, and shift all times by the median error (ElevenLabs timing is already exact).
	let calib = 0;
	if (source !== 'elevenlabs' && !flags['no-calibrate']) {
		const pcm = run('ffmpeg', ['-v', 'error', '-i', mp3, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], {capture: true, encoding: 'buffer'});
		const buf = pcm.stdout;
		const smp = new Int16Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 2));
		const env = [];
		for (let i = 0; i + 160 <= smp.length; i += 160) {
			let e = 0;
			for (let k = 0; k < 160; k++) e += (smp[i + k] / 32768) ** 2;
			env.push(Math.sqrt(e / 160));
		}
		const errs = [];
		for (let i = 1; i < S.length; i++) {
			if (t0[i] - t1[i - 1] < 0.08) continue;
			const a = Math.max(0, Math.floor((t1[i - 1] - 0.05) * 100));
			const z = Math.min(env.length - 2, Math.floor((t0[i] + 0.5) * 100));
			let on = -1;
			for (let f = a; f < z; f++) if (env[f] > 0.02 && env[f + 1] > 0.02) {
				on = f / 100;
				break;
			}
			if (on >= 0 && Math.abs(t0[i] - on) < 0.6) errs.push(t0[i] - on);
		}
		if (errs.length >= 5) {
			errs.sort((x, y) => x - y);
			const med = errs[Math.floor(errs.length / 2)];
			// aim to land ~0.03 s before the sound, never move more than 0.35 s
			calib = Math.max(-0.35, Math.min(0.35, med + 0.03));
			if (Math.abs(calib) > 0.02) for (let i = 0; i < S.length; i++) {
				t0[i] = Math.max(0, t0[i] - calib);
				t1[i] = Math.max(t0[i] + 0.06, t1[i] - calib);
			}
		}
	}

	const tokens = S.map((tok, i) => ({text: tok.text, t0: t0[i], t1: t1[i], key: tok.key, emoji: tok.emoji, br: tok.br || (tok.para && i > 0)}));
	const out = buildTimeline(tokens, duration, L, source);
	const {words, sentences, pages} = out;
	writeJSON(path.join(dir, 'words.json'), out);
	fs.writeFileSync(path.join(dir, 'captions.srt'), toSrt(out));
	fs.rmSync(tmp, {recursive: true, force: true});

	const keys = words.filter((w) => w.key).length;
	ok(`words.json  ${words.length} words (${matched} matched by ${source}), ${sentences.length} sentences, ${pages.length} caption lines, ${keys} boxed${calib ? ` · onset-calibrated: times moved ${-calib >= 0 ? 'later' : 'earlier'} by ${Math.abs(Math.round(calib * 1000))} ms` : ''}`);
	if (matched / words.length < 0.85) warn(`only ${Math.round((100 * matched) / words.length)}% of words matched the speech — listen for skipped or mispronounced words`);
	const longest = pages.reduce((a, p) => Math.max(a, p.t1 - p.t0), 0);
	if (longest > 3) warn(`a caption line stays ${longest.toFixed(1)} s — the voice may pause there`);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => die(e.stack ?? String(e)));
