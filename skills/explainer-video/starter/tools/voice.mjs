#!/usr/bin/env node
// Make the voice FIRST. Everything on screen is timed to it afterwards.
//
//   node tools/voice.mjs <slug> [--provider kokoro|elevenlabs|openai|fish|say|file] [--voice ID] [--speed 1.1]
//                               [--model eleven_v4] [--direction "Fast-paced, confident"] [--stability 0.5] [--seed 7]
//                               [--recut]   redo the pause cuts on the saved take (voice.source.mp3), no new voice
//
// kokoro      local and free (Kokoro-82M, Apache-2.0) — the default, no key needed
// elevenlabs  ELEVENLABS_API_KEY (+ ELEVENLABS_VOICE_ID) — returns exact per-character timing.
//             eleven_v4 / v3 are acted: each paragraph gets the look's stage direction in [brackets]
// openai      OPENAI_API_KEY — gpt-4o-mini-tts with acting instructions
// fish        FISH_API_KEY (+ FISH_VOICE_ID)
// say         macOS built-in voice (placeholder quality)
// file        your own recording: reels/<slug>/recording.(wav|mp3|m4a)
//
// Output: reels/<slug>/voice.mp3 (loudness -14 LUFS, true peak -1.5 dB) and, when the
// provider gives timing, voice.alignment.json / voice.spans.json for tools/align.mjs.
import fs from 'node:fs';
import path from 'node:path';
import {ROOT, args, die, ffprobeDuration, has, info, loadEnv, look, ok, readJSON, reelDir, run, warn, writeJSON} from './lib/common.mjs';

const {pos, flags} = args();
const slug = pos[0];
const dir = reelDir(slug);
const env = loadEnv();
const L = look(flags.look ?? 'default');
const markup = readJSON(path.join(dir, 'markup.json'), null);
if (!markup) die(`Run "npm run script ${slug}" first (needs script.md).`);
const tts = fs.readFileSync(path.join(dir, 'tts.txt'), 'utf8').trim();
let provider = String(flags.provider ?? markup.meta.voice_provider ?? L.voice.provider ?? 'kokoro');
if (provider === 'elevenlabs' && !env.ELEVENLABS_API_KEY && !flags.provider) {
	warn('ELEVENLABS_API_KEY not found: falling back to the local voice (kokoro). Point ONWORD_ENV_FILE in the project .env at the file that holds the key.');
	provider = 'kokoro';
}
const speed = parseFloat(flags.speed ?? markup.meta.speed ?? L.voice.speed ?? 1.1);
const rawWav = path.join(dir, 'voice.raw.wav');
const outMp3 = path.join(dir, 'voice.mp3');
for (const f of ['voice.alignment.json', 'voice.raw.spans.json', 'voice.spans.json']) fs.rmSync(path.join(dir, f), {force: true});

/** Dialogue timing → plain text timing: drop [stage directions], put a space between paragraphs.
 *  Also returns `segStarts`: the index of the first spoken character of every paragraph. */
function cleanAlignment(al, segments) {
	const starts = new Set(segments.map((g) => g.character_start_index).filter((i) => i > 0));
	const out = {characters: [], character_start_times_seconds: [], character_end_times_seconds: []};
	const segStarts = [];
	let markNext = true;
	const push = (c, a, b) => {
		if (markNext && !/\s/.test(c)) {
			segStarts.push(out.characters.length);
			markNext = false;
		}
		out.characters.push(c);
		out.character_start_times_seconds.push(a);
		out.character_end_times_seconds.push(b);
	};
	let inTag = false;
	let afterTag = false;
	al.characters.forEach((c, k) => {
		const a = al.character_start_times_seconds[k];
		const b = al.character_end_times_seconds[k];
		if (starts.has(k)) {
			push(' ', a, a);
			markNext = true;
		}
		if (c === '[') inTag = true;
		if (inTag) {
			if (c === ']') {
				inTag = false;
				afterTag = true;
			}
			return;
		}
		if (afterTag && /\s/.test(c)) return;
		afterTag = false;
		push(c, a, b);
	});
	return {al: out, segStarts};
}

/** Loudness of the take, 10 ms at a time (dBFS), read from the audio itself. */
function envelope(file) {
	const pcm = run('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], {capture: true, encoding: 'buffer'});
	const buf = pcm.stdout;
	const smp = new Int16Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 2));
	const db = [];
	for (let i = 0; i + 160 <= smp.length; i += 160) {
		let e = 0;
		for (let k = 0; k < 160; k++) e += (smp[i + k] / 32768) ** 2;
		db.push(10 * Math.log10(Math.max(1e-12, e / 160)));
	}
	return db;
}

/**
 * Shorten long pauses WITHOUT ever cutting into a word. Pauses are found in the sound (frames
 * quieter than `silence` dB), not in the timing the provider returns: at paragraph joins that
 * timing can be off by 0.2 s, and a cut placed from it chopped the start of "Imagine" and "Next".
 * Each pause longer than `maxGap` keeps `keep` seconds of its own silence; every splice gets a
 * 6 ms fade so it cannot click. Paragraph starts are also snapped to where the voice really
 * starts, so captions and pictures land on the sound.
 */
function tighten(src, al, segStarts, {maxGap, keep, silence, lead}) {
	const db = envelope(src);
	const F = 0.01;
	const runs = [];
	for (let i = 0; i < db.length; ) {
		if (db[i] >= silence) {
			i++;
			continue;
		}
		let j = i;
		while (j < db.length && db[j] < silence) j++;
		runs.push({s: i * F, e: j * F});
		i = j;
	}
	// snap each paragraph's first word to the end of the silence before it
	const st = [...al.character_start_times_seconds];
	const en = [...al.character_end_times_seconds];
	const fixes = [];
	for (const k of segStarts.slice(1)) {
		const a = st[k];
		const cand = runs.filter((r) => r.e - r.s >= 0.08 && r.e > a - 0.45 && r.e < a + 0.3).sort((x, y) => Math.abs(x.e - a) - Math.abs(y.e - a))[0];
		if (!cand) continue;
		const delta = cand.e - a;
		if (Math.abs(delta) < 0.025) continue;
		// move the first word only (its start, and its end if the start passed it)
		let w = k;
		while (w < al.characters.length && !/\s/.test(al.characters[w])) w++;
		for (let q = k; q < w; q++) {
			st[q] = Math.max(cand.e, st[q] + (q === k ? delta : 0));
			if (q === k) st[q] = cand.e;
			if (en[q] < st[q]) en[q] = st[q] + 0.02;
		}
		fixes.push({at: cand.e, delta});
	}
	// cut the middle out of every long silence
	const cuts = runs.filter((r) => r.e - r.s > maxGap && r.s > 0.05 && r.e < db.length * F - 0.05).map((r) => [r.s + keep / 2, r.e - keep / 2]);
	const removedBefore = (t) => cuts.reduce((s0, [a, b]) => s0 + (t >= b ? b - a : t > a ? t - a : 0), 0);
	const map = (t) => +(lead + t - removedBefore(t)).toFixed(4);
	const fixed = {characters: al.characters, character_start_times_seconds: st.map(map), character_end_times_seconds: en.map(map)};
	return {fixed, cuts, fixes};
}

/** Assemble the take with the cuts made, a 6 ms fade at every splice, and `lead` s of silence first. */
function assemble(src, cuts, out, lead) {
	const total = ffprobeDuration(src);
	const keepParts = [];
	let at = 0;
	for (const [a, b] of cuts) {
		keepParts.push([at, a]);
		at = b;
	}
	keepParts.push([at, total]);
	const FADE = 0.006;
	const fc =
		keepParts
			.map(([a, b], i) => {
				const len = b - a;
				const fin = i > 0 ? `,afade=t=in:st=0:d=${FADE}` : '';
				const fout = i < keepParts.length - 1 ? `,afade=t=out:st=${Math.max(0, len - FADE).toFixed(4)}:d=${FADE}` : '';
				return `[0:a]atrim=start=${a.toFixed(4)}:end=${b.toFixed(4)},asetpts=PTS-STARTPTS${fin}${fout}[s${i}]`;
			})
			.join(';') + `;${keepParts.map((_, i) => `[s${i}]`).join('')}concat=n=${keepParts.length}:v=0:a=1,adelay=${Math.round(lead * 1000)}|${Math.round(lead * 1000)}[out]`;
	run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-filter_complex', fc, '-map', '[out]', out]);
}

async function main() {
	info(`voice: ${provider}, ${tts.length} characters`);
	if (provider === 'kokoro') {
		const py = path.join(ROOT, 'tools', 'tts', '.venv', 'bin', 'python');
		if (!fs.existsSync(py)) die('Local voice not installed. Run: npm run doctor -- --fix');
		const voice = String(flags.voice ?? markup.meta.voice ?? L.voice.voice ?? 'am_michael');
		const txt = path.join(dir, '.tts.tmp.txt');
		fs.writeFileSync(txt, tts);
		run(py, ['-I', path.join(ROOT, 'tools', 'tts', 'kokoro_tts.py'), '--text-file', txt, '--out', rawWav, '--voice', voice, '--speed', String(speed)]);
		fs.rmSync(txt, {force: true});
		const spans = path.join(dir, 'voice.raw.spans.json');
		if (fs.existsSync(spans)) fs.renameSync(spans, path.join(dir, 'voice.spans.json'));
	} else if (provider === 'elevenlabs') {
		// the untouched take and its timing are kept, so cuts can be redone without paying again
		const srcMp3 = path.join(dir, 'voice.source.mp3');
		const srcJson = path.join(dir, 'voice.source.json');
		let al;
		let segStarts = [0];
		if (flags.recut) {
			if (!fs.existsSync(srcMp3) || !fs.existsSync(srcJson)) die('No saved take to re-cut (voice.source.mp3): run once without --recut.');
			({alignment: al, segStarts} = readJSON(srcJson));
			info('re-cutting the saved take (no new voice is made)');
		} else {
			const key = env.ELEVENLABS_API_KEY;
			if (!key) die('ELEVENLABS_API_KEY missing (put it in the project .env, or source your env file before running). Or use --provider kokoro.');
			const voiceId = String(flags.voice ?? markup.meta.voice_id ?? env.ELEVENLABS_VOICE_ID ?? L.voice.voice_id ?? 'bIHbv24MWmeRgasZH58o');
			const model = String(flags.model ?? markup.meta.model ?? L.voice.model ?? 'eleven_v4');
			const stability = parseFloat(flags.stability ?? markup.meta.stability ?? L.voice.stability ?? 0.5);
			// v3 / v4 are the expressive models: they take a stage direction in [brackets] per paragraph
			// (never spoken) and go through the dialogue endpoint, which also returns character timing.
			const expressive = /^eleven_v[34]/.test(model);
			if (expressive) {
				const direction = String(flags.direction ?? markup.meta.direction ?? L.voice.direction ?? '').trim();
				const paras = tts.split(/\n\s*\n/).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
				const body = {inputs: paras.map((t) => ({text: direction ? `[${direction}] ${t}` : t, voice_id: voiceId})), model_id: model, settings: {stability}};
				if (flags.seed) body.seed = parseInt(flags.seed, 10);
				const res = await fetch('https://api.elevenlabs.io/v1/text-to-dialogue/with-timestamps?output_format=mp3_44100_192', {
					method: 'POST',
					headers: {'xi-api-key': key, 'content-type': 'application/json'},
					body: JSON.stringify(body),
				});
				if (!res.ok) die(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 400)}`);
				const j = await res.json();
				fs.writeFileSync(srcMp3, Buffer.from(j.audio_base64, 'base64'));
				({al, segStarts} = cleanAlignment(j.alignment ?? j.normalized_alignment, j.voice_segments ?? []));
				info(`ElevenLabs ${model}, ${paras.length} paragraphs${direction ? `, direction "${direction}"` : ''}`);
			} else {
				const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_192`, {
					method: 'POST',
					headers: {'xi-api-key': key, 'content-type': 'application/json'},
					body: JSON.stringify({
						text: tts,
						model_id: model,
						voice_settings: {stability: parseFloat(flags.stability ?? L.voice.stability ?? 0.45), similarity_boost: 0.8, style: 0.18, use_speaker_boost: true, speed: Math.min(1.2, Math.max(0.7, speed))},
					}),
				});
				if (!res.ok) die(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 400)}`);
				const j = await res.json();
				fs.writeFileSync(srcMp3, Buffer.from(j.audio_base64, 'base64'));
				al = j.alignment ?? j.normalized_alignment;
			}
			writeJSON(srcJson, {alignment: al, segStarts, seed: flags.seed ? parseInt(flags.seed, 10) : null});
		}
		// shorten long pauses from the SOUND (never inside a word), add a short lead
		const LEAD = 0.15;
		const {fixed, cuts, fixes} = tighten(srcMp3, al, segStarts, {
			maxGap: flags['no-tighten'] ? 99 : parseFloat(flags['max-gap'] ?? '0.3'),
			keep: parseFloat(flags.keep ?? '0.2'),
			silence: parseFloat(flags.silence ?? '-45'),
			lead: LEAD,
		});
		fs.writeFileSync(path.join(dir, 'voice.alignment.json'), JSON.stringify(fixed));
		// where each splice lands in the finished voice (for checks): source time → output time
		let removed = 0;
		writeJSON(path.join(dir, 'voice.cuts.json'), cuts.map(([x, y]) => {
			const at = +(LEAD + x - removed).toFixed(4);
			removed += y - x;
			return {from: +x.toFixed(4), to: +y.toFixed(4), at};
		}));
		assemble(srcMp3, cuts, rawWav, LEAD);
		const saved = cuts.reduce((s0, [x, y]) => s0 + y - x, 0);
		info(`ElevenLabs: ${cuts.length} pauses tightened inside real silence (−${saved.toFixed(1)} s), 6 ms fades; ${fixes.length} paragraph start(s) re-timed to the sound${fixes.length ? ` (${fixes.map((f) => `${f.delta > 0 ? '+' : ''}${Math.round(f.delta * 1000)} ms`).join(', ')})` : ''}`);
	} else if (provider === 'openai') {
		const key = env.OPENAI_API_KEY;
		if (!key) die('OPENAI_API_KEY missing (put it in the project .env). Or use --provider kokoro.');
		const res = await fetch('https://api.openai.com/v1/audio/speech', {
			method: 'POST',
			headers: {authorization: `Bearer ${key}`, 'content-type': 'application/json'},
			body: JSON.stringify({
				model: String(flags.model ?? 'gpt-4o-mini-tts'),
				voice: String(flags.voice ?? markup.meta.voice ?? 'ash'),
				input: tts,
				instructions:
					'Energetic, curious science explainer on a short video. Talk, do not read: quick, warm, confident, with real emphasis on the last word of each claim. Short natural pauses only at full stops.',
				response_format: 'wav',
				speed,
			}),
		});
		if (!res.ok) die(`OpenAI ${res.status}: ${(await res.text()).slice(0, 400)}`);
		fs.writeFileSync(rawWav, Buffer.from(await res.arrayBuffer()));
	} else if (provider === 'fish') {
		const key = env.FISH_API_KEY;
		if (!key) die('FISH_API_KEY missing (put it in the project .env). Or use --provider kokoro.');
		const res = await fetch('https://api.fish.audio/v1/tts', {
			method: 'POST',
			headers: {authorization: `Bearer ${key}`, 'content-type': 'application/json', model: String(flags.model ?? 's1')},
			body: JSON.stringify({text: tts, reference_id: flags.voice ?? env.FISH_VOICE_ID, format: 'wav', prosody: {speed}}),
		});
		if (!res.ok) die(`Fish ${res.status}: ${(await res.text()).slice(0, 400)}`);
		fs.writeFileSync(rawWav, Buffer.from(await res.arrayBuffer()));
	} else if (provider === 'say') {
		if (!has('say')) die('"say" is macOS only. Use --provider kokoro.');
		const aiff = path.join(dir, 'voice.aiff');
		const txt = path.join(dir, '.tts.tmp.txt');
		fs.writeFileSync(txt, tts);
		run('say', ['-v', String(flags.voice ?? 'Samantha'), '-r', String(Math.round(185 * speed)), '-o', aiff, '-f', txt]);
		run('ffmpeg', ['-v', 'error', '-y', '-i', aiff, rawWav]);
		fs.rmSync(aiff, {force: true});
		fs.rmSync(txt, {force: true});
	} else if (provider === 'file') {
		const src = ['recording.wav', 'recording.mp3', 'recording.m4a', 'recording.aiff'].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));
		if (!src) die('Put your recording at reels/<slug>/recording.wav (or .mp3/.m4a)');
		run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-ac', '1', rawWav]);
	} else die(`Unknown provider "${provider}"`);

	// loudness for reels: gentle speech compression, then measured gain + true-peak limit,
	// repeated until the file measures -14 LUFS (±0.5). loudnorm alone undershoots on TTS.
	const lead = provider === 'kokoro' || provider === 'elevenlabs' ? '' : 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.02,adelay=120|120,';
	const lufs = (file) => {
		const r = run('ffmpeg', ['-v', 'info', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], {capture: true});
		return parseFloat(((r.stderr ?? '').match(/I:\s+(-?[\d.]+) LUFS/g) ?? []).pop()?.match(/-?[\d.]+/)?.[0] ?? 'NaN');
	};
	const stage = path.join(dir, 'voice.stage.wav');
	run('ffmpeg', ['-v', 'error', '-y', '-i', rawWav, '-af', `${lead}highpass=f=70,acompressor=threshold=0.1:ratio=2.6:attack=6:release=110:knee=4`, '-ar', '48000', '-ac', '2', stage]);
	let cur = stage;
	for (let pass = 0; pass < 3; pass++) {
		const I = lufs(cur);
		if (Number.isNaN(I) || Math.abs(I + 14) < 0.5) break;
		const next = path.join(dir, `voice.pass${pass}.wav`);
		run('ffmpeg', ['-v', 'error', '-y', '-i', cur, '-af', `volume=${Math.max(-20, Math.min(20, -14 - I)).toFixed(2)}dB,alimiter=limit=0.84:level=false:attack=1.5:release=50`, next]);
		if (cur !== stage) fs.rmSync(cur, {force: true});
		cur = next;
	}
	run('ffmpeg', ['-v', 'error', '-y', '-i', cur, '-b:a', '192k', outMp3]);
	for (const f of fs.readdirSync(dir)) if (/^voice\.(stage|pass\d)\.wav$/.test(f)) fs.rmSync(path.join(dir, f), {force: true});
	if (lead) fs.rmSync(path.join(dir, 'voice.spans.json'), {force: true});
	const dur = ffprobeDuration(outMp3);
	const words = tts.split(/\s+/).length;
	ok(`voice.mp3  ${dur.toFixed(1)} s  ·  ${Math.round((words / dur) * 60)} words/min${provider === 'elevenlabs' ? '  ·  exact timing from ElevenLabs' : ''}`);
	if ((words / dur) * 60 < 185) warn('pace is slow for a reel (posted reels ran 185–225 wpm) — try --speed 1.15');
	if (dur > 180) warn('over 3 minutes: Instagram stops recommending reels this long to new audiences');
}
main().catch((e) => die(e.stack ?? String(e)));
