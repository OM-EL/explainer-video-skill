#!/usr/bin/env node
// The repo's web page (GitHub Pages): every reel's real files → <out>/data.js + web-sized media.
// Nothing on the page is typed in: titles, transcripts, word times, facts, sources, review results
// and lines of code are read from each reel folder, the same way the product film reads them.
//
//   node tools/site.mjs --reels shazam,gps-clocks,face-id,microwave-inside --out ../../../site
//   --hero <slug>        the reel at the top of the page, with its live transcript (default: the first)
//   --subjects "A,B"     a short subject name per reel, in --reels order (default: the reel's title)
//   --elements <file>    building blocks to cut as loops (default <out>/elements.json)
//   --gallery <file>     finished videos made elsewhere with the same method (default <out>/gallery.json)
//   --gallery-src <dir>  where those videos are: <dir>/<id>.mp4. Without it, the copies already in <out>/media are kept
//   --film <mp4>         the product film (npm run film -- --fps 30): web-encoded, with its chapters from <mp4>.json
//   --film-poster 9      the second the film's poster is taken from
//   --force              re-encode every media file (otherwise only missing or older ones)
//
// Media: each finished render (<slug>.mp4 for 9:16, <slug>.4x5.mp4, <slug>.1x1.mp4, <slug>.16x9.mp4) is
// re-encoded at web size (short side 540–720 px, 30 fps) with a poster frame; elements are silent square loops.
import fs from 'node:fs';
import path from 'node:path';
import {REELS, args, die, ffprobeDuration, info, ok, readJSON, run, warn} from './lib/common.mjs';
import {ASPECT_IDS, tagOf} from './lib/aspects.mjs';
import {code, facts, question, read, review, script, skillMeta} from './lib/artifacts.mjs';

const {flags} = args();
if (!flags.out) die('--out <dir> is required (the site folder, e.g. ../../../site)');
const out = path.resolve(String(flags.out));
const media = path.join(out, 'media');
fs.mkdirSync(media, {recursive: true});
const list = String(flags.reels ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (!list.length) die('--reels a,b,c is required');
const subjects = flags.subjects ? String(flags.subjects).split(',').map((s) => s.trim()) : [];
const hero = String(flags.hero ?? list[0]);
const force = !!flags.force;
// paths in data.js are relative to the page, index.html, which sits in the folder above <out>
const pageDir = path.dirname(out);
const rel = (f) => path.relative(pageDir, f).split(path.sep).join('/');

// web sizes: the short side stays 540 px for the tall frames, 720 for the square, 960x540 for 16:9
const WEB = {'9:16': [540, 960], '4:5': [648, 810], '1:1': [720, 720], '16:9': [960, 540]};

function fresh(target, source) {
	return !force && fs.existsSync(target) && fs.statSync(target).mtimeMs >= fs.statSync(source).mtimeMs;
}

function size(file) {
	const [w, h] = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], {capture: true}).stdout.trim().split(',').map(Number);
	return {w, h};
}

/** The finished render for an aspect, or null. 9:16 is <slug>.mp4 (the design aspect) or <slug>.9x16.mp4. */
function renderFor(slug, id) {
	const dir = path.join(REELS, slug);
	const names = id === '9:16' ? [`${slug}.mp4`, `${slug}.9x16.mp4`] : [`${slug}.${tagOf(id)}.mp4`];
	for (const n of names) {
		const f = path.join(dir, n);
		if (!fs.existsSync(f)) continue;
		const {w, h} = size(f);
		const want = id.split(':').map(Number);
		if (Math.abs(w / h - want[0] / want[1]) < 0.02) return f;
	}
	return null;
}

/** [x, y, w, h] → ffmpeg's crop=w:h:x:y */
const cropF = ([x, y, w, h]) => `crop=${w}:${h}:${x}:${y}`;

function encode(src, dst, w, h, {from, dur, crop, audio = true, fade = false, crf = 28} = {}) {
	if (fresh(dst, src)) return;
	const vf = [crop ? cropF(crop) : null, `scale=${w}:${h}:flags=lanczos`, 'fps=30'].filter(Boolean).join(',');
	const pre = from != null ? ['-ss', from.toFixed(3)] : [];
	const len = dur != null ? ['-t', dur.toFixed(3)] : [];
	// a cut end gets a 40 ms audio fade, so a sound cut mid-way doesn't click
	const af = audio && fade && dur != null ? ['-af', `afade=t=out:st=${(dur - 0.04).toFixed(3)}:d=0.04`] : [];
	const a = audio ? [...af, '-c:a', 'aac', '-b:a', '96k'] : ['-an'];
	run('ffmpeg', ['-v', 'error', '-y', ...pre, '-i', src, ...len, '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p', ...a, '-movflags', '+faststart', dst]);
}

function poster(src, dst, at, w, h, crop) {
	if (fresh(dst, src)) return;
	const vf = [crop ? cropF(crop) : null, `scale=${w}:${h}:flags=lanczos`].filter(Boolean).join(',');
	run('ffmpeg', ['-v', 'error', '-y', '-ss', at.toFixed(3), '-i', src, '-frames:v', '1', '-vf', vf, '-q:v', '4', dst]);
}

/** reel.tsx → its title, the boxed word kept as [word]. */
function title(slug) {
	const src = read(path.join(REELS, slug, 'reel.tsx'));
	const m = src.match(/\btitle:\s*(['"`])((?:\\.|(?!\1).)*)\1/);
	return m ? m[2].replace(/\\(.)/g, '$1') : slug;
}

/** script.md front matter → cover_at (the poster frame), if set. */
function coverAt(slug) {
	const fm = read(path.join(REELS, slug, 'script.md')).match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
	const v = parseFloat(fm.match(/^cover_at:\s*([\d.]+)/m)?.[1] ?? '');
	return Number.isFinite(v) ? v : 1;
}

/** words.json → the transcript as the caption shows it: [text, t0, t1, key, line break before]. */
function transcript(slug) {
	const tl = readJSON(path.join(REELS, slug, 'words.json'), null);
	if (!tl) return null;
	const lineStart = new Set((tl.pages ?? []).flatMap((p) => (p.lines ?? []).map((l) => l[0])));
	const sentStart = new Set((tl.sentences ?? []).map((s) => s.w0));
	return {
		duration: tl.duration,
		words: tl.words.map((w) => [w.text, +w.t0.toFixed(3), +w.t1.toFixed(3), w.key ? 1 : 0, sentStart.has(w.i) ? 2 : lineStart.has(w.i) ? 1 : 0]),
	};
}

/** review/report.md (and its per-aspect copies) → verdict, events, seconds per event, warnings. */
function checks(slug) {
	const dir = path.join(REELS, slug, 'review');
	const r = review(read(path.join(dir, 'report.md')));
	if (!r) return null;
	const cad = r.lines.find((l) => l.check === 'cadence')?.msg ?? '';
	const m = cad.match(/(\d+) visual events in (\d+) s — one every ([\d.]+) s/);
	const lufs = r.lines.find((l) => l.check === 'loudness')?.msg.match(/(-?[\d.]+) LUFS/)?.[1];
	const other = {};
	for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
		const a = f.match(/^report\.(\d+x\d+)\.md$/)?.[1];
		if (a) other[a.replace('x', ':')] = review(read(path.join(dir, f)))?.verdict ?? null;
	}
	return {
		verdict: r.verdict,
		events: m ? +m[1] : null,
		every: m ? +m[3] : null,
		lufs: lufs ? +lufs : null,
		warnings: r.lines.filter((l) => l.level === 'warn' || l.level === 'fail').map((l) => `${l.check}: ${l.msg}`),
		lines: r.lines.filter((l) => l.level !== 'info').map((l) => [l.level, l.check, l.msg]),
		aspects: other,
	};
}

// ---------------------------------------------------------------- reels
const reels = [];
for (const [i, slug] of list.entries()) {
	if (!fs.existsSync(path.join(REELS, slug, 'words.json'))) die(`reels/${slug}/words.json is missing`);
	const f = facts(read(path.join(REELS, slug, 'facts.md')));
	const c = code(path.join(REELS, slug));
	const at = coverAt(slug);
	const files = {};
	for (const id of ASPECT_IDS) {
		const src = renderFor(slug, id);
		if (!src) continue;
		const [w, h] = WEB[id];
		const base = `${slug}.${tagOf(id)}`;
		encode(src, path.join(media, `${base}.mp4`), w, h);
		poster(src, path.join(media, `${base}.jpg`), Math.min(at, ffprobeDuration(src) - 0.1), w, h);
		files[id] = {video: rel(path.join(media, `${base}.mp4`)), poster: rel(path.join(media, `${base}.jpg`)), mb: +(fs.statSync(path.join(media, `${base}.mp4`)).size / 1e6).toFixed(1)};
	}
	if (!files['9:16']) warn(`${slug}: no finished 9:16 render (node tools/render.mjs ${slug})`);
	const t = transcript(slug);
	reels.push({
		slug,
		title: title(slug),
		subject: subjects[i] ?? null,
		seconds: +(t.duration + 0.6).toFixed(1),
		words: t.words.length,
		facts: f.facts,
		sources: f.sources.map((s) => ({domain: s.domain, title: s.title, org: s.org})),
		scenes: c.scenes.length,
		lines: c.lines,
		review: checks(slug),
		files,
		transcript: t.words,
		...(slug === hero
			? {
					question: question(read(path.join(REELS, slug, 'research.md'))),
					script: script(read(path.join(REELS, slug, 'script.md'))).slice(0, 3),
					sceneList: c.scenes.slice(0, 6),
				}
			: {}),
	});
	ok(`${slug}: ${Object.keys(files).join(' ') || 'no renders'}  ${f.facts} facts, ${f.sources.length} sources, ${c.scenes.length} scenes`);
}

// ---------------------------------------------------------------- gallery: finished videos made elsewhere with the same method
const galFile = path.resolve(String(flags.gallery ?? path.join(out, 'gallery.json')));
const galDir = flags['gallery-src'] ? path.resolve(String(flags['gallery-src'])) : null;
const gallerySource = (id) => {
	const f = galDir ? path.join(galDir, `${id}.mp4`) : null;
	return f && fs.existsSync(f) ? f : null;
};
const mb = (f) => +(fs.statSync(f).size / 1e6).toFixed(1);
const gallery = [];
for (const g of readJSON(galFile, {videos: []}).videos ?? []) {
	const dst = path.join(media, `g-${g.id}.mp4`);
	const pst = path.join(media, `g-${g.id}.jpg`);
	const src = gallerySource(g.id);
	if (src) {
		const end = g.to ?? ffprobeDuration(src);
		encode(src, dst, ...WEB['9:16'], {dur: g.to ?? null, fade: g.to != null});
		poster(src, pst, Math.min(g.poster ?? 1, end - 0.1), ...WEB['9:16']);
	} else if (!fs.existsSync(dst) || !fs.existsSync(pst)) {
		warn(`gallery "${g.id}": not in --gallery-src and no encoded copy in ${path.relative(process.cwd(), media)}, skipped`);
		continue;
	}
	const {id, subject, title, scenes, views = null, watched = null, views_on = null, posted = null} = g;
	gallery.push({id, subject, title, scenes, views, watched, views_on, posted, seconds: +ffprobeDuration(dst).toFixed(1), video: rel(dst), poster: rel(pst), mb: mb(dst)});
}
if (gallery.length) ok(`gallery: ${gallery.length} videos, ${gallery.reduce((n, g) => n + g.mb, 0).toFixed(1)} MB`);

// the link preview (og.jpg, 1200×630: four posters side by side) and the README's poster wall (wall.jpg, 4 across)
function posterGrid(files, dst, {cols, w, h, gap}) {
	const rows = Math.ceil(files.length / cols);
	const ins = files.flatMap((f) => ['-i', f]);
	const cells = files.map((_, i) => `[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}[c${i}]`);
	const layout = files.map((_, i) => `${(i % cols) * (w + gap)}_${Math.floor(i / cols) * (h + gap)}`).join('|');
	const fc = `${cells.join(';')};${files.map((_, i) => `[c${i}]`).join('')}xstack=inputs=${files.length}:layout=${layout}:fill=0x0a0c0e[o]`;
	run('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', fc, '-map', '[o]', '-frames:v', '1', '-q:v', '3', dst]);
	return {w: cols * w + (cols - 1) * gap, h: rows * h + (rows - 1) * gap};
}
const posters = gallery.map((g) => path.join(pageDir, g.poster));
if (posters.length >= 4) posterGrid(posters.slice(0, 4), path.join(media, 'og.jpg'), {cols: 4, w: 300, h: 630, gap: 0});
if (posters.length >= 4) posterGrid(posters.slice(0, posters.length - (posters.length % 4)), path.join(media, 'wall.jpg'), {cols: 4, w: 270, h: 480, gap: 10});

// ---------------------------------------------------------------- elements: silent square loops cut from the renders
// "reel": a reel of this starter; "video": a gallery video. Without a source the encoded copy is kept.
const elFile = path.resolve(String(flags.elements ?? path.join(out, 'elements.json')));
const elements = [];
for (const e of readJSON(elFile, [])) {
	const id = `el-${e.id}`;
	const dst = path.join(media, `${id}.mp4`);
	const pst = path.join(media, `${id}.jpg`);
	const src = e.video ? gallerySource(e.video) : renderFor(e.reel, e.aspect ?? '9:16');
	if (src) {
		const {w} = size(src);
		const s = w / 1080; // crops are written on the 1080-wide design canvas
		const crop = (e.crop ?? [0, 420, 1080, 1080]).map((v) => Math.round(v * s));
		const h = Math.round((480 * crop[3]) / crop[2]);
		encode(src, dst, 480, h, {from: e.from, dur: e.to - e.from, crop, audio: false, crf: 30});
		poster(src, pst, e.poster ?? e.from + (e.to - e.from) * 0.5, 480, h, crop);
	} else if (!fs.existsSync(dst) || !fs.existsSync(pst)) {
		warn(`element "${e.name}": no render of ${e.video ?? e.reel} yet, skipped`);
		continue;
	}
	const from = e.video ? gallery.find((g) => g.id === e.video)?.subject ?? e.video : e.reel;
	elements.push({id: e.id, name: e.name, what: e.what, code: e.code ?? null, kind: e.video ? '3d' : 'starter', from, video: rel(dst), poster: rel(pst)});
}

// ---------------------------------------------------------------- the product film (npm run film), with its chapters
// --film <mp4>: encoded at 1920x1080 (the film's interface text stays sharp) into <out>/media/film.mp4; the beats come from the film's own <film>.json.
// Without --film, a film already in media/ is kept.
let film = null;
{
	const dst = path.join(media, 'film.mp4');
	const pst = path.join(media, 'film.jpg');
	const side = path.join(media, 'film.json');
	if (flags.film) {
		const f = path.resolve(String(flags.film));
		if (!fs.existsSync(f)) die(`--film ${flags.film}: not found (npm run film -- --out ${flags.film})`);
		encode(f, dst, 1920, 1080, {crf: 26});
		poster(f, pst, parseFloat(flags['film-poster'] ?? '9'), 1920, 1080);
		const beats = readJSON(f.replace(/\.mp4$/, '.json'), null)?.beats ?? null;
		fs.writeFileSync(side, JSON.stringify({beats}) + '\n');
	}
	if (fs.existsSync(dst) && fs.existsSync(pst)) {
		film = {video: rel(dst), poster: rel(pst), seconds: +ffprobeDuration(dst).toFixed(1), mb: mb(dst), beats: readJSON(side, {}).beats ?? null};
	}
}

// ---------------------------------------------------------------- write
const skill = skillMeta();
const data = {generated: new Date().toISOString().slice(0, 10), skill, hero, reels, gallery, elements, film};
const js = `// generated by skills/explainer-video/starter/tools/site.mjs — do not edit by hand\nwindow.SITE = ${JSON.stringify(data)};\n`;
fs.writeFileSync(path.join(out, 'data.js'), js);
const total = fs.readdirSync(media).reduce((n, f) => n + fs.statSync(path.join(media, f)).size, 0);
ok(`${path.relative(process.cwd(), path.join(out, 'data.js'))}  ${reels.length} reels, ${gallery.length} gallery videos, ${elements.length} elements, media ${(total / 1e6).toFixed(1)} MB`);
info('Open index.html at the repo root to check it (GitHub Pages serves the repo root).');
