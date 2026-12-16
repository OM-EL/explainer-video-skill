#!/usr/bin/env node
// A small, subtle sound-effect set, synthesised with ffmpeg (no samples, no licences):
//   node tools/sfx.mjs        → assets/sfx/{whoosh,tick,pop,shimmer,unlock,switch,swell}.wav
// Use under the voice at 0.12–0.3 volume (reel.tsx: sfx: [{at: 'word', src: whoosh, volume: 0.2}]).
import fs from 'node:fs';
import path from 'node:path';
import {ROOT, ok, run} from './lib/common.mjs';

const out = path.join(ROOT, 'assets', 'sfx');
fs.mkdirSync(out, {recursive: true});
const make = (name, args) => run('ffmpeg', ['-v', 'error', '-y', ...args, '-ar', '48000', '-ac', '2', path.join(out, `${name}.wav`)]);
// soft air whoosh: pink noise, band-limited, fast in, slow out
make('whoosh', ['-f', 'lavfi', '-i', 'anoisesrc=color=pink:duration=0.55:amplitude=0.7', '-af', 'highpass=f=250,lowpass=f=4200,afade=t=in:st=0:d=0.16,afade=t=out:st=0.16:d=0.39,volume=0.9']);
// tick: a tiny bright click
make('tick', ['-f', 'lavfi', '-i', "aevalsrc='0.7*sin(2*PI*2300*t)*exp(-180*t)':d=0.05"]);
// pop: a short rising blip
make('pop', ['-f', 'lavfi', '-i', "aevalsrc='0.65*sin(2*PI*(420+2600*t)*t)*exp(-26*t)':d=0.13"]);
// shimmer: airy sparkle for dots / light
make('shimmer', ['-f', 'lavfi', '-i', 'anoisesrc=color=white:duration=0.9:amplitude=0.5', '-af', 'highpass=f=5200,tremolo=f=22:d=0.7,afade=t=in:st=0:d=0.12,afade=t=out:st=0.3:d=0.6,volume=0.6']);
// unlock: two soft clicks
make('unlock', ['-f', 'lavfi', '-i', "aevalsrc='0.55*sin(2*PI*1700*t)*exp(-140*t)+0.45*sin(2*PI*1150*(t-0.07))*exp(-140*(t-0.07))*gte(t,0.07)':d=0.16"]);
// switch: a low mechanical click
make('switch', ['-f', 'lavfi', '-i', "aevalsrc='0.8*sin(2*PI*620*t)*exp(-90*t)+0.3*sin(2*PI*2900*t)*exp(-260*t)':d=0.09"]);
// swell: a soft low rise into a reveal
make('swell', ['-f', 'lavfi', '-i', "aevalsrc='0.5*sin(2*PI*(110+90*t)*t)*min(1,t*2.5)*exp(-1.6*t)':d=0.9", '-af', 'lowpass=f=900']);
ok(`sfx: ${fs.readdirSync(out).join(', ')}`);
