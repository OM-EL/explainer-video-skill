#!/usr/bin/env node
// cover.jpg: a frame of the reel itself (caption hidden) under the reel's question.
//   node tools/cover.mjs <slug> [--at 1.2] [--title "How a torn QR code still opens the [menu]"]
import fs from 'node:fs';
import path from 'node:path';
import {args, ok, readJSON, reelDir, run} from './lib/common.mjs';
import {stills} from './lib/remotion.mjs';
import {writeRegistry} from './registry.mjs';

const {pos, flags} = args();
const slug = pos[0];
const dir = reelDir(slug);
writeRegistry();
const markup = readJSON(path.join(dir, 'markup.json'), {meta: {}});
const title = String(flags.title ?? markup.meta.title ?? slug);
const at = parseFloat(flags.at ?? markup.meta.cover_at ?? '1.6');
const tmp = path.join(dir, 'review', 'cover');
fs.mkdirSync(tmp, {recursive: true});
const {outs} = await stills(`${slug}-cover`, [0], tmp, {slug, title, at});
const out = path.join(dir, 'cover.jpg');
run('ffmpeg', ['-v', 'error', '-y', '-i', outs[0].output, '-q:v', '2', out]);
// the profile grid shows a 3:4 centre crop — save it too, to check nothing important is cut
run('ffmpeg', ['-v', 'error', '-y', '-i', outs[0].output, '-vf', 'crop=1080:1440:0:240', '-q:v', '3', path.join(dir, 'review', 'cover-grid-3x4.jpg')]);
ok(`cover.jpg (frame at ${at} s, title "${title}") — grid crop preview in review/cover-grid-3x4.jpg`);
