#!/usr/bin/env node
// Checks the machine and fixes what it can.   node tools/doctor.mjs [--fix] [--smoke]
// Never prints a key's value — only whether it is set.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {ROOT, args, has, loadEnv, run, whisperModel} from './lib/common.mjs';

const {flags} = args();
const fix = !!flags.fix;
const mac = process.platform === 'darwin';
const win = process.platform === 'win32';
const env = loadEnv();
let problems = 0;
const line = (okay, what, hint = '') => {
	if (!okay) problems++;
	console.log(`${okay ? '✔' : '✖'} ${what}${!okay && hint ? `\n    → ${hint}` : ''}`);
};
const tryFix = (label, cmd, a, opts = {}) => {
	if (!fix) return false;
	console.log(`  … fixing: ${label}`);
	const r = run(cmd, a, {allowFail: true, ...opts});
	return r.status === 0;
};

// node
const major = parseInt(process.versions.node.split('.')[0], 10);
line(major >= 20, `Node ${process.versions.node}`, 'install Node 20+ from nodejs.org');

// packages
let pkgs = fs.existsSync(path.join(ROOT, 'node_modules', 'remotion'));
if (!pkgs) pkgs = tryFix('npm install', 'npm', ['install', '--no-audit', '--no-fund']) && fs.existsSync(path.join(ROOT, 'node_modules', 'remotion'));
line(pkgs, 'npm packages (Remotion)', 'run: npm install');

// ffmpeg / ffprobe
let ff = has('ffmpeg') && has('ffprobe');
if (!ff && mac && has('brew')) ff = tryFix('brew install ffmpeg', 'brew', ['install', 'ffmpeg']) && has('ffmpeg');
if (!ff && win && has('winget')) ff = tryFix('winget install ffmpeg', 'winget', ['install', '-e', '--id', 'Gyan.FFmpeg']) && has('ffmpeg');
line(ff, 'ffmpeg + ffprobe', mac ? 'brew install ffmpeg' : win ? 'winget install Gyan.FFmpeg' : 'install ffmpeg with your package manager');

// whisper.cpp
let wc = has('whisper-cli');
if (!wc && mac && has('brew')) wc = tryFix('brew install whisper-cpp', 'brew', ['install', 'whisper-cpp']) && has('whisper-cli');
line(wc, 'whisper.cpp (word timing)', mac ? 'brew install whisper-cpp' : 'build whisper.cpp (github.com/ggml-org/whisper.cpp) and put whisper-cli on PATH');
let model = whisperModel();
if (!model && fix) {
	const dest = path.join(ROOT, 'tools', 'whisper', 'ggml-small.en.bin');
	fs.mkdirSync(path.dirname(dest), {recursive: true});
	tryFix('download ggml-small.en.bin (466 MB)', 'curl', ['-L', '--fail', '-o', dest, 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.en.bin']);
	model = whisperModel();
}
line(!!model, `whisper model${model ? ` (${path.relative(ROOT, model)})` : ''}`, 'npm run doctor -- --fix (downloads ggml-small.en.bin)');

// local voice (Kokoro)
const venvPy = path.join(ROOT, 'tools', 'tts', '.venv', win ? 'Scripts' : 'bin', win ? 'python.exe' : 'python');
const models = path.join(ROOT, 'tools', 'tts', 'models');
let kok = fs.existsSync(venvPy) && fs.existsSync(path.join(models, 'kokoro-v1.0.onnx')) && fs.existsSync(path.join(models, 'voices-v1.0.bin'));
if (!kok && fix) {
	if (has('uv')) {
		tryFix('python venv', 'uv', ['venv', '-q', path.join(ROOT, 'tools', 'tts', '.venv'), '--python', '3.11']);
		tryFix('kokoro-onnx', 'uv', ['pip', 'install', '-q', '--python', venvPy, 'kokoro-onnx==0.4.9', 'soundfile']);
	} else if (has('python3')) {
		tryFix('python venv', 'python3', ['-m', 'venv', path.join(ROOT, 'tools', 'tts', '.venv')]);
		tryFix('kokoro-onnx', venvPy, ['-m', 'pip', 'install', '-q', 'kokoro-onnx==0.4.9', 'soundfile']);
	}
	fs.mkdirSync(models, {recursive: true});
	for (const f of ['kokoro-v1.0.onnx', 'voices-v1.0.bin'])
		if (!fs.existsSync(path.join(models, f))) tryFix(`download ${f}`, 'curl', ['-L', '--fail', '-o', path.join(models, f), `https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/${f}`]);
	kok = fs.existsSync(venvPy) && fs.existsSync(path.join(models, 'kokoro-v1.0.onnx'));
}
line(kok, 'local voice (Kokoro-82M, free)', 'npm run doctor -- --fix   (or use --provider elevenlabs with a key)');

// renderer browser
const b = run('npx', ['remotion', 'browser', 'ensure'], {capture: true, allowFail: true});
line(b.status === 0, 'Remotion render browser', 'npx remotion browser ensure');

// disk
let freeGB = NaN;
try {
	const s = fs.statfsSync(ROOT);
	freeGB = (s.bavail * s.bsize) / 1e9;
} catch {}
line(!(freeGB < 10), `disk: ${Number.isNaN(freeGB) ? '?' : freeGB.toFixed(0)} GB free`, 'free up space: a final render needs ~1 GB, the pack ~3 GB');
console.log(`• ${os.cpus().length} CPU threads, ${(os.totalmem() / 1e9).toFixed(0)} GB RAM`);

// keys (presence only)
for (const k of ['ELEVENLABS_API_KEY', 'OPENAI_API_KEY', 'FISH_API_KEY']) console.log(`${env[k] ? '•' : '·'} ${k} ${env[k] ? 'set' : 'not set (optional)'}`);

if (flags.smoke && problems === 0) {
	console.log('… smoke test: rendering one kit still');
	const r = run(process.execPath, [path.join(ROOT, 'tools', 'still.mjs'), '--kit', '--at', '0.5', '--scale', '0.25'], {allowFail: true, capture: true});
	line(r.status === 0, 'render smoke test', (r.stderr ?? '').slice(-400));
}
console.log(problems ? `\n${problems} problem(s). ${fix ? 'Fix the rest by hand, then run again.' : 'Run: npm run doctor -- --fix'}` : '\nAll good. Make your first reel: /explainer-reel <subject>');
process.exit(problems ? 1 : 0);
