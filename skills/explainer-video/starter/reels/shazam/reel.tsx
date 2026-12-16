import {defineReel} from '../../src/engine';
import type {SceneDef, Sfx, Timeline} from '../../src/engine';
import pop from '../../assets/sfx/pop.wav';
import shimmer from '../../assets/sfx/shimmer.wav';
import swell from '../../assets/sfx/swell.wav';
import switchSfx from '../../assets/sfx/switch.wav';
import tick from '../../assets/sfx/tick.wav';
import unlock from '../../assets/sfx/unlock.wav';
import whoosh from '../../assets/sfx/whoosh.wav';
import {BarScene, Hook, StarMaps} from './scenes/a';
import {Database, NoiseStars, Pairs, Peaks, PictureScene} from './scenes/b';
import {Ending, Paper, Scatter, Strict, Y2002} from './scenes/c';
import voice from './voice.mp3';
import words from './words.json';

// soft sound, well under the voice (0.1–0.22), resolved word by word in order; no music
const sfx: Sfx[] = [
	{at: 'name', src: pop, volume: 0.18},
	{at: 'bar', src: swell, volume: 0.12},
	{at: 'throws', src: whoosh, volume: 0.15},
	{at: 'keep', src: shimmer, volume: 0.15},
	{at: 'sounds', src: tick, volume: 0.15},
	{at: 'maps', src: unlock, volume: 0.17},
	{at: 'Imagine', src: whoosh, volume: 0.12},
	{at: 'talking', src: tick, volume: 0.11},
	{at: 'clinking', src: tick, volume: 0.15},
	{at: 'records', src: switchSfx, volume: 0.13},
	{at: 'picture', src: whoosh, volume: 0.14},
	{at: 'bright', src: shimmer, volume: 0.13},
	{at: 'patch', src: tick, volume: 0.15},
	{at: 'point', src: pop, volume: 0.17},
	{at: 'away', src: whoosh, volume: 0.13},
	{at: 'sky', src: shimmer, volume: 0.16},
	{at: 'stars', src: tick, volume: 0.13},
	{at: 'were', src: tick, volume: 0.13},
	{at: 'links', src: whoosh, volume: 0.12},
	{at: 'number', src: pop, volume: 0.17},
	{at: 'between', src: tick, volume: 0.15},
	{at: 'ten', src: tick, volume: 0.15},
	{at: 'database', src: whoosh, volume: 0.13},
	{at: 'millions', src: swell, volume: 0.14},
	{at: 'scattered', src: tick, volume: 0.12},
	{at: 'diagonal@end', src: shimmer, volume: 0.16},
	{at: 'percent', src: tick, volume: 0.13},
	{at: 'up', src: unlock, volume: 0.17},
	{at: 'since', src: switchSfx, volume: 0.13},
	{at: '2580', src: tick, volume: 0.1},
	{at: '2580', src: tick, volume: 0.1, offset: 0.2},
	{at: '2580', src: tick, volume: 0.1, offset: 0.52},
	{at: '2580', src: tick, volume: 0.1, offset: 0.68},
	{at: 'text', src: pop, volume: 0.18},
	{at: 'matches', src: unlock, volume: 0.15},
	{at: 'recording', src: tick, volume: 0.17},
	{at: 'Its', src: whoosh, volume: 0.13},
	{at: 'concert', src: tick, volume: 0.12},
	{at: 'timing', src: tick, volume: 0.13},
	{at: 'lip-syncing', src: pop, volume: 0.18},
	{at: 'So', src: whoosh, volume: 0.13},
	{at: 'same', src: shimmer, volume: 0.14},
	{at: 'order', src: unlock, volume: 0.15},
];

// Every scene lays itself out for the frame it is rendered in (useCam() fits its world into that aspect's stage),
// so away from 9:16 they draw natively instead of being fitted as a vertical picture.
const native: SceneDef['variants'] = {'4:5': {fit: 'none'}, '1:1': {fit: 'none'}, '16:9': {fit: 'none'}};

// One picture keeps moving: the phone listening in a loud bar (frame 0) → its live spectrogram → the bar → the
// picture of the sound → the brightest points become a night sky → pairs → numbers → a wall of millions of songs →
// the scatter plot and its diagonal → (light) 2002, a candybar phone dialling 2580 → the exact-recording point →
// (light) Wang's 2003 paper → back into the bar, the phone finding the same stars in the same order, and its last
// frames hand back to frame 0 for the loop. Cuts between scenes that share a camera are hidden (same frame).
export default defineReel({
	slug: 'shazam',
	title: 'How Shazam finds your song in a [noisy] bar',
	timeline: words as unknown as Timeline,
	voice,
	sfx,
	scenes: [
		{from: 0, component: Hook, theme: 'dark', variants: native, note: 'frame 0: a phone held up in a dark, loud bar, its screen listening with a live spectrogram; "name" a match card; "bar" pull back into the room (speaker rings, talk, clinks); "five" a 5 s clock; "throws" a ragged sweep wipes almost all of the spectrogram, THROWN AWAY counts to 99.3 %; "keep" the survivors flare as gold stars'},
		{from: 'Because', component: StarMaps, theme: 'dark', transition: 'zoom', variants: native, note: 'two messy waveforms side by side, "sounds" ✕ (no compare); they become star maps; "maps" a clear-plastic strip of stars slides over the other and locks'},
		{from: 'Imagine', component: BarScene, theme: 'dark', transition: 'zoom', variants: native, note: 'the bar again, wide; "talking" TALKING callout on the people, "clinking" glasses clink, CLINK; "phone" push onto the phone; "records" REC 5 s; "mess" SONG + TALKING + CLINKS'},
		{from: 'First', component: PictureScene, theme: 'dark', transition: 'zoom', variants: native, note: 'the recording becomes a spectrogram sweep; "time" axis right, "pitch" axis up; "bright" LOUD = BRIGHT'},
		{from: 'Then', component: Peaks, theme: 'dark', transition: 'cut', variants: native, note: 'same picture: a grid on "every", zoom into one patch; "brightest" one cell ringed; "point" it flares; "away" the rest drops out everywhere; "sky" the picture turns into a night sky'},
		{from: 'Talking', component: NoiseStars, theme: 'dark', transition: 'cut', variants: native, note: 'same sky: talk and clink add cool extra stars (+38); "song\'s" the song stars turn gold; "stay" ghosts of the clean map sit on them; "were" 99 of 121 still in place'},
		{from: 'Next', component: Pairs, theme: 'dark', transition: 'cut', variants: native, note: 'same sky: one anchor star, its target zone, ten links; "pair" one link; a hash card fills field by field: pitch, pitch, Δt (0.500 s), one 30-bit number'},
		{from: 'Every', component: Database, theme: 'dark', transition: 'cut', variants: native, note: '"ten" ×10 numbers per star; "numbers" a ticker of hashes flies down into a receding wall of cover tiles; "built" the counter climbs to 1,800,000 tracks (2003)'},
		{from: 'Some', component: Scatter, theme: 'dark', transition: 'cut', variants: native, note: 'the wall above, two scatter plots below: a random song (scattered), the right song (a diagonal line, glowing on "line"); "percent" 19 of 1,235 survive · 1.5 %; "up" MATCH ✓'},
		{from: "It's been", component: Y2002, theme: 'light', transition: 'cut', variants: native, note: 'light chapter: the year counts back to 2002; a candybar phone dials 2 5 8 0 on the words, held up to a speaker, NO APPS; "text" the SMS: Jeepster, T. Rex'},
		{from: "And it's so", component: Strict, theme: 'dark', transition: 'cut', variants: native, note: 'the clip on plastic over the database strip; "matches" it locks; "exact" a live version jitters; "recording" ✕ NO MATCH'},
		{from: 'Its inventor', component: Paper, theme: 'light', transition: 'cut', variants: native, note: 'light chapter: Wang 2003, the paper tilts in; author, the live-concert anecdote, "timing" ± 0.001 s, "lip-syncing" the quote marked'},
		{from: 'So Shazam', component: Ending, theme: 'dark', transition: 'cut', variants: native, note: 'back in the bar, the phone; "clearly" the spectrogram blurs (NEVER CLEAR); "same" the match screen slides in and the stars light in order; the last frames cross-fade to frame 0 for the loop'},
	],
});
