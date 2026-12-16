#!/usr/bin/env node
// The product film: the pipeline told with a reel's own artifacts (1920x1080, 60 fps; scenes in src/film/).
// The hero reel plays live inside the film (its scenes are drawn at render time), so after the reel changes,
// run this again and the film shows the new scenes, script, sources, word timings and review.
//
//   node tools/film.mjs                          every registered reel, the first one tells the story → out/film.mp4
//   node tools/film.mjs --hero microwave-inside --reels microwave-inside,face-id --subjects "Microwave ovens,Face ID"
//   --out <file.mp4>   where to write (default out/film.mp4)
//   --draft            30 fps, half size: a fast check (out/film.draft.mp4)
//   --fresh            re-render the hero's draft and re-run its review first (otherwise only when the reel is newer)
//   --gif              also a README loop: <out>.gif, 960 px, 12 fps, the strongest beats
//   --stills           also full-size JPGs of the best beats: <out>-<beat>.jpg
//   --data             only refresh src/film/film.data.json (what Studio shows), no render
//   --max-mb 25        re-encode in two passes if the MP4 is bigger
//
// What it reads (nothing is typed in): facts.md (sources, facts), research.md (the question), script.md, words.json
// and voice.mp3 (through the reel itself), reel.tsx + scenes/ (the scene list, lines of code), review/report.md,
// SKILL.md and the plugin manifests (the install line).
import fs from 'node:fs';
import path from 'node:path';
import {ROOT, REELS, args, die, ffprobeDuration, info, ok, readJSON, run} from './lib/common.mjs';
import {render, stills} from './lib/remotion.mjs';
import {writeRegistry} from './registry.mjs';

const {flags} = args();
const slugs = writeRegistry();
if (!slugs.length) die('No reels yet: the film shows your reels. Make one first (npm run new).');
const list = flags.reels ? String(flags.reels).split(',').map((s) => s.trim()).filter(Boolean) : slugs;
for (const s of list) if (!slugs.includes(s)) die(`reel "${s}" is not registered (needs reels/${s}/reel.tsx and words.json)`);
const hero = String(flags.hero ?? list[0]);
if (!list.includes(hero)) list.unshift(hero);
const subjects = flags.subjects ? String(flags.subjects).split(',').map((s) => s.trim()) : [];
const draft = !!flags.draft;
const fps = parseInt(flags.fps ?? (draft ? '30' : '60'), 10);
const scale = parseFloat(flags.scale ?? (draft ? '0.5' : '1'));
const out = path.resolve(flags.out ? String(flags.out) : path.join(ROOT, 'out', draft ? 'film.draft.mp4' : 'film.mp4'));
const rel = (p) => path.relative(process.cwd(), p) || '.';

// ---------------------------------------------------------------- the hero's review must describe its current scenes
{
	const dir = path.join(REELS, hero);
	const report = path.join(dir, 'review', 'report.md');
	const sources = [path.join(dir, 'reel.tsx'), path.join(dir, 'words.json'), path.join(dir, 'voice.mp3'), ...listFiles(path.join(dir, 'scenes'))];
	const newest = Math.max(...sources.filter((f) => fs.existsSync(f)).map((f) => fs.statSync(f).mtimeMs));
	const stale = !fs.existsSync(report) || fs.statSync(report).mtimeMs < newest;
	if (flags.fresh || stale) {
		info(`${hero}: ${fs.existsSync(report) ? 'the reel changed since its review' : 'no review yet'}: draft render + review first`);
		run('node', [path.join(ROOT, 'tools', 'render.mjs'), hero, '--draft']);
		run('node', [path.join(ROOT, 'tools', 'review.mjs'), hero, '--draft'], {allowFail: true});
	}
}

// ---------------------------------------------------------------- collect the real artifacts
const data = {generated: new Date().toISOString().slice(0, 16), skill: skillMeta(), reels: {}};
for (const s of list) data.reels[s] = reelData(s);
const dataFile = path.join(ROOT, 'src', 'film', 'film.data.json');
const json = JSON.stringify(data, null, 1) + '\n';
if (!fs.existsSync(dataFile) || fs.readFileSync(dataFile, 'utf8').replace(/"generated": "[^"]*"/, '') !== json.replace(/"generated": "[^"]*"/, '')) fs.writeFileSync(dataFile, json);
const h = data.reels[hero];
ok(`data: ${hero}: ${h.sources.length} sources, ${h.facts} facts, ${h.script.length} script lines, ${h.code.scenes.length} scenes in ${h.code.lines} lines of code, review ${h.review ? h.review.verdict : 'missing'}`);
if (flags.data) process.exit(0);

// ---------------------------------------------------------------- render
const props = {hero, reels: list.map((slug, i) => ({slug, ...(subjects[i] ? {subject: subjects[i]} : {})})), fps};
fs.mkdirSync(path.dirname(out), {recursive: true});
const {comp, seconds} = await render('film', out, props, {scale, crf: draft ? 23 : 18, concurrency: flags.concurrency ? parseInt(flags.concurrency, 10) : undefined});
{
	// the reel's voice is mastered at -14 LUFS; UI ticks on top can push a peak over: a true-peak limiter on the mix
	const tmp = out.replace(/\.mp4$/, '.limit.mp4');
	run('ffmpeg', ['-v', 'error', '-y', '-i', out, '-c:v', 'copy', '-af', 'alimiter=limit=0.82:level=false:attack=1:release=60,aresample=48000', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', tmp]);
	fs.renameSync(tmp, out);
}
const maxMB = parseFloat(flags['max-mb'] ?? '0');
if (maxMB > 0 && fs.statSync(out).size / 1e6 > maxMB) {
	const dur = ffprobeDuration(out);
	const kbps = Math.floor(((maxMB * 0.94 * 8e6) / dur - 160e3) / 1000);
	info(`${(fs.statSync(out).size / 1e6).toFixed(1)} MB is over ${maxMB} MB: two-pass re-encode at ${kbps} kb/s`);
	const tmp = out.replace(/\.mp4$/, '.2pass.mp4');
	const log = path.join(path.dirname(out), 'film-2pass');
	const v = ['-c:v', 'libx264', '-preset', 'slow', '-b:v', `${kbps}k`, '-pix_fmt', 'yuv420p', '-passlogfile', log];
	run('ffmpeg', ['-v', 'error', '-y', '-i', out, ...v, '-pass', '1', '-an', '-f', 'mp4', '/dev/null']);
	run('ffmpeg', ['-v', 'error', '-y', '-i', out, ...v, '-pass', '2', '-c:a', 'copy', '-movflags', '+faststart', tmp]);
	fs.renameSync(tmp, out);
	for (const f of fs.readdirSync(path.dirname(out))) if (f.startsWith('film-2pass')) fs.rmSync(path.join(path.dirname(out), f));
}
const probe = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', out], {capture: true}).stdout.trim();
ok(`${rel(out)}  ${ffprobeDuration(out).toFixed(1)} s  ${probe}  ${(fs.statSync(out).size / 1e6).toFixed(1)} MB  rendered in ${(seconds / 60).toFixed(1)} min`);
const plan = comp.props.plan;

// ---------------------------------------------------------------- the README loop: the strongest beats, cut on dark frames
if (flags.gif) {
	const gif = out.replace(/\.mp4$/, '.gif');
	const segs = plan.gif; // [from, to] seconds, each starting and ending on a near-empty frame
	const parts = segs.map(([a, b], i) => `[0:v]trim=${a.toFixed(3)}:${b.toFixed(3)},setpts=PTS-STARTPTS,fps=12,scale=960:-2:flags=lanczos[s${i}]`);
	const graph = `${parts.join(';')};${segs.map((_, i) => `[s${i}]`).join('')}concat=n=${segs.length}:v=1:a=0,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
	run('ffmpeg', ['-v', 'error', '-y', '-i', out, '-filter_complex', graph, '-loop', '0', gif]);
	const len = segs.reduce((n, [a, b]) => n + b - a, 0);
	ok(`${rel(gif)}  ${len.toFixed(1)} s loop  ${(fs.statSync(gif).size / 1e6).toFixed(1)} MB`);
}

// ---------------------------------------------------------------- stills of the best beats, rendered sharp (not from the MP4)
if (flags.stills) {
	const tmp = path.join(path.dirname(out), 'film-stills');
	fs.mkdirSync(tmp, {recursive: true});
	const {outs} = await stills('film', plan.stills.map((s) => s.at * fps), tmp, props, 1);
	outs.forEach((o, i) => {
		const jpg = out.replace(/\.mp4$/, `-${plan.stills[i].name}.jpg`);
		run('ffmpeg', ['-v', 'error', '-y', '-i', o.output, '-q:v', '3', jpg]);
		ok(`${rel(jpg)}  ${(fs.statSync(jpg).size / 1e3).toFixed(0)} kB`);
	});
	fs.rmSync(tmp, {recursive: true, force: true});
}

// ================================================================= readers
function listFiles(dir) {
	return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(tsx?|jsx?)$/.test(f)).map((f) => path.join(dir, f)) : [];
}

function read(p) {
	return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
}

/** SKILL.md + the plugin manifests (present in the skill repo; a copied workspace falls back to the skill name). */
function skillMeta() {
	const skillMd = read(path.join(ROOT, '..', 'SKILL.md'));
	const fm = skillMd.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
	const name = fm.match(/^name:\s*(.+)$/m)?.[1].trim() ?? 'explainer-video';
	const description = fm.match(/^description:\s*(.+)$/m)?.[1].trim() ?? '';
	const manifest = path.join(ROOT, '..', '..', '..', '.claude-plugin');
	const plugin = readJSON(path.join(manifest, 'plugin.json'), null);
	const market = readJSON(path.join(manifest, 'marketplace.json'), null);
	return {
		name,
		description,
		install: plugin && market ? `/plugin install ${plugin.name}@${market.name}` : null,
		repo: market?.name ?? null,
	};
}

function reelData(slug) {
	const dir = path.join(REELS, slug);
	return {
		question: question(read(path.join(dir, 'research.md'))),
		...facts(read(path.join(dir, 'facts.md'))),
		script: script(read(path.join(dir, 'script.md'))),
		review: review(read(path.join(dir, 'review', 'report.md'))),
		code: code(dir),
	};
}

/** research.md → the viewer's question (the first quoted sentence under "## The question"). */
function question(md) {
	const sec = md.split(/^## /m).find((s) => /^the question/i.test(s));
	const m = sec?.match(/[“"]([^”"]{12,200})[”"]/);
	return m ? m[1].trim() : null;
}

/** facts.md → every source linked from the fact table (title, publisher, domain) and the number of facts. */
function facts(md) {
	const rows = md.split("\n").filter((l) => /^\|\s*F?\d+\s*\|/.test(l)); // "| F1 |" or "| 1 |"
	const sources = [];
	const seen = new Set();
	const clean = (s) => s.replace(/\*\*|⚠️?|`/g, '').replace(/\s+/g, ' ').trim();
	for (const row of rows) {
		const cells = row.split(/(?<!\\)\|/).map((c) => c.trim());
		const [, id, claim, , src] = cells;
		for (const seg of (src ?? '').split(' · ')) {
			const url = seg.match(/https?:\/\/[^\s)]+/)?.[0]?.replace(/[.,;]+$/, '');
			if (!url || seen.has(url)) continue;
			seen.add(url);
			const before = seg.slice(0, seg.indexOf(url));
			const t = before.match(/[“"]([^”"]+)[”"]|\*([^*]+)\*/);
			let title = t ? (t[1] ?? t[2]).trim() : '';
			let org = before.split(/,|:\s*$/)[0].replace(/\(.*$/, '').trim();
			if (!title) [title, org] = [org, ''];
			if (org === title || org.includes('"')) org = '';
			let domain = '';
			try {
				domain = new URL(url).hostname.replace(/^www\./, '');
			} catch {}
			sources.push({domain, title: title.replace(/[.,:;]+$/, ''), org, fact: id, claim: clean(claim)});
		}
	}
	return {sources, facts: rows.length};
}

/** script.md → its spoken lines, the [key] word markers kept (they become the boxed caption words). */
function script(md) {
	const body = md.replace(/^---\n[\s\S]*?\n---\n/, '');
	return body
		.split('\n')
		.filter((l) => l.trim() && !l.trim().startsWith('>') && !l.trim().startsWith('#'))
		.map((l) => l.replace(/\{[^}]*\}/g, '').replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim())
		.filter(Boolean);
}

/** review/report.md → its check lines (✔ ! ✖ •) and the verdict. */
function review(md) {
	if (!md) return null;
	const block = md.match(/```\n([\s\S]*?)\n```/)?.[1] ?? '';
	const level = {'✔': 'pass', '!': 'warn', '✖': 'fail', '•': 'info'};
	const lines = block
		.split('\n')
		.map((l) => {
			const m = l.match(/^([✔!✖•])\s+(frame 0|\S+)\s+(.*)$/);
			return m ? {level: level[m[1]], check: m[2], msg: m[3].trim()} : null;
		})
		.filter(Boolean);
	const verdict = md.match(/^\*\*(.+)\*\*\s*$/m)?.[1] ?? '';
	const file = md.match(/^`([^`]+)`/m)?.[1] ?? '';
	return {file, lines, verdict};
}

/** reel.tsx + scenes/ → lines of code and the scene list as written ({from: 'word', component: Scene, …}). */
function code(dir) {
	const files = [path.join(dir, 'reel.tsx'), ...listFiles(path.join(dir, 'scenes'))].filter((f) => fs.existsSync(f));
	const lines = files.reduce((n, f) => n + read(f).split('\n').length, 0);
	const src = read(path.join(dir, 'reel.tsx'));
	const list = src.slice(Math.max(0, src.search(/\bscenes:\s*\[/)));
	const scenes = [];
	for (const l of list.split('\n').slice(1)) {
		if (/^\s*\]/.test(l)) break;
		const from = l.match(/\bfrom:\s*('(?:[^'\\]|\\.)*'|"[^"]*"|\d+)/)?.[1];
		const component = l.match(/\bcomponent:\s*(\w+)/)?.[1];
		if (from && component) scenes.push({from, component, transition: l.match(/\btransition:\s*'(\w+)'/)?.[1] ?? null});
	}
	return {files: files.length, lines, scenes};
}
