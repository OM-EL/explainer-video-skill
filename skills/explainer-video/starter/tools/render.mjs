#!/usr/bin/env node
// Render the reel to MP4 (H.264, AAC) at its design aspect (9:16, 1080x1920, unless the reel says otherwise).
// The voice sets the length.
//   node tools/render.mjs <slug>            final: 60 fps, full size → reels/<slug>/<slug>.mp4
//   node tools/render.mjs <slug> --draft    fast check: 30 fps, half size → reels/<slug>/draft.mp4
//   node tools/render.mjs <slug> --platform youtube   the end card becomes the YouTube channel card
//                                            (src/account.ts → youtube) → reels/<slug>/<slug>.youtube.mp4
//   node tools/render.mjs <slug> --aspect 16:9          another frame: 16:9 | 1:1 | 4:5 | 9:16, a list (16:9,1:1) or all
//                                            → reels/<slug>/<slug>.16x9.mp4 (draft: draft.16x9.mp4)
//                                            scenes drawn for 9:16 are fitted into the new frame (see aspect.ts)
import fs from 'node:fs';
import path from 'node:path';
import {args, die, ffprobeDuration, ok, readJSON, reelDir, run} from './lib/common.mjs';
import {parseAspects, suffix} from './lib/aspects.mjs';
import {render} from './lib/remotion.mjs';
import {writeRegistry} from './registry.mjs';

const {pos, flags} = args();
const slug = pos[0];
const dir = reelDir(slug);
writeRegistry();
const draft = !!flags.draft;
const fps = parseInt(flags.fps ?? (draft ? '30' : '60'), 10);
const scale = parseFloat(flags.scale ?? (draft ? '0.5' : '1'));
const platform = flags.platform ?? 'instagram';
const aspects = parseAspects(flags.aspect);
if (flags.out && aspects.length > 1) die('--out takes one aspect at a time');
const tl = readJSON(path.join(dir, 'words.json'));
for (const aspect of aspects) {
const sx = suffix(aspect);
const out = flags.out ?? path.join(dir, draft ? `draft${sx}.mp4` : platform === 'instagram' ? `${slug}${sx}.mp4` : `${slug}.${platform}${sx}.mp4`);
const props = {slug, fps, safe: false, platform, ...(aspect ? {aspect} : {})};
const {seconds} = await render(slug, out, props, {scale, crf: draft ? 23 : 16, concurrency: flags.concurrency ? parseInt(flags.concurrency, 10) : undefined});
// the voice is mastered at -14 LUFS / -1.5 dBTP, but sound effects on top can push a peak over:
// a final true-peak limiter on the mix (video copied untouched)
{
	const tmp = out.replace(/\.mp4$/, '.limit.mp4');
	run('ffmpeg', ['-v', 'error', '-y', '-i', out, '-c:v', 'copy', '-af', 'alimiter=limit=0.82:level=false:attack=1:release=60,aresample=48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', tmp]);
	fs.renameSync(tmp, out);
}
const dur = ffprobeDuration(out);
const size = fs.statSync(out).size / 1e6;
const r = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', out], {capture: true});
ok(`${path.relative(process.cwd(), out)}  ${dur.toFixed(1)} s (voice ${tl.duration.toFixed(1)} s)  ${r.stdout.trim()}  ${size.toFixed(1)} MB  rendered in ${(seconds / 60).toFixed(1)} min`);
}
