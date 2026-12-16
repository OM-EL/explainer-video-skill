// Shared helpers for the onword tools. Node >= 20, no dependencies beyond Remotion.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const REELS = path.join(ROOT, 'reels');

export function reelDir(slug) {
	if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) die(`Give a reel slug (lowercase, dashes), e.g. "qr-codes". Got: ${slug ?? '(none)'}`);
	return path.join(REELS, slug);
}

export function die(msg, code = 1) {
	console.error(`\n✖ ${msg}\n`);
	process.exit(code);
}

export function info(msg) {
	console.log(`• ${msg}`);
}

export function ok(msg) {
	console.log(`✔ ${msg}`);
}

export function warn(msg) {
	console.log(`! ${msg}`);
}

export function run(cmd, args, opts = {}) {
	const r = spawnSync(cmd, args, {stdio: opts.capture ? 'pipe' : 'inherit', encoding: opts.encoding === 'buffer' ? undefined : 'utf8', cwd: opts.cwd ?? ROOT, env: {...process.env, ...(opts.env ?? {})}, maxBuffer: 1 << 28});
	if (r.error) {
		if (opts.allowFail) return r;
		die(`${cmd} failed to start: ${r.error.message}`);
	}
	if (r.status !== 0 && !opts.allowFail) die(`${cmd} ${args.slice(0, 4).join(' ')} … exited ${r.status}\n${r.stderr ?? ''}`);
	return r;
}

export function has(cmd) {
	return spawnSync('sh', ['-c', `command -v ${cmd}`], {encoding: 'utf8'}).status === 0;
}

export function readJSON(p, fallback) {
	try {
		return JSON.parse(fs.readFileSync(p, 'utf8'));
	} catch {
		if (fallback !== undefined) return fallback;
		die(`Cannot read ${path.relative(ROOT, p)}`);
	}
}

export function writeJSON(p, v) {
	fs.mkdirSync(path.dirname(p), {recursive: true});
	fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
}

/** .env in the pack root, then the environment. Never printed.
 *  ONWORD_ENV_FILE=/path/to/another/.env lets keys stay in the one file they already live in. */
export function loadEnv() {
	const read = (p) => {
		if (!p || !fs.existsSync(p)) return;
		for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
			const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
			if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
		}
	};
	read(path.join(ROOT, '.env'));
	read(process.env.ONWORD_ENV_FILE);
	return process.env;
}

export function args(argv = process.argv.slice(2)) {
	const pos = [];
	const flags = {};
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a.startsWith('--')) {
			const [k, v] = a.slice(2).split('=');
			if (v !== undefined) flags[k] = v;
			else if (argv[i + 1] && !argv[i + 1].startsWith('--')) flags[k] = argv[++i];
			else flags[k] = true;
		} else pos.push(a);
	}
	return {pos, flags};
}

export function look(name = 'default') {
	const base = readJSON(path.join(ROOT, 'looks', 'default.json'));
	if (name === 'default') return base;
	const over = readJSON(path.join(ROOT, 'looks', `${name}.json`), {});
	const out = {...base};
	for (const [k, v] of Object.entries(over)) out[k] = v && typeof v === 'object' && !Array.isArray(v) ? {...base[k], ...v} : v;
	return out;
}

export function ffprobeDuration(file) {
	const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {capture: true});
	return parseFloat(r.stdout.trim());
}

export function whisperModel() {
	const candidates = [
		process.env.ONWORD_WHISPER_MODEL,
		path.join(ROOT, 'tools', 'whisper', 'ggml-small.en.bin'),
		path.join(process.env.HOME ?? '', '.cache', 'onword', 'ggml-small.en.bin'),
	].filter(Boolean);
	return candidates.find((p) => fs.existsSync(p));
}
