import {defineReel} from '../../src/engine';
import type {SceneDef, Sfx, Timeline} from '../../src/engine';
import pop from '../../assets/sfx/pop.wav';
import shimmer from '../../assets/sfx/shimmer.wav';
import swell from '../../assets/sfx/swell.wav';
import switchSfx from '../../assets/sfx/switch.wav';
import tick from '../../assets/sfx/tick.wav';
import unlock from '../../assets/sfx/unlock.wav';
import whoosh from '../../assets/sfx/whoosh.wav';
import {BoxScene, Choice, CutOpen, Hook, PlateScene, Reach, Seep, Twist} from './scenes/a';
import voice from './voice.mp3';
import words from './words.json';

// subtle sound, always under the voice (0.14–0.35), resolved word by word in order
const sfx: Sfx[] = [
	{at: 'microwave', src: swell, volume: 0.16},
	{at: 'food', src: whoosh, volume: 0.14},
	{at: 'inside', src: shimmer, volume: 0.15},
	{at: "doesn't", src: pop, volume: 0.26},
	{at: 'Cut', src: whoosh, volume: 0.2},
	{at: 'leftovers', src: whoosh, volume: 0.12},
	{at: 'hot', src: shimmer, volume: 0.16},
	{at: 'edges', src: tick, volume: 0.16},
	{at: 'cold', src: tick, volume: 0.16},
	{at: 'waves', src: swell, volume: 0.15},
	{at: 'inch', src: tick, volume: 0.2},
	{at: 'There', src: whoosh, volume: 0.18},
	{at: 'twist', src: switchSfx, volume: 0.14},
	{at: 'second', src: pop, volume: 0.2},
	{at: 'heat', src: swell, volume: 0.16},
	{at: 'middle', src: whoosh, volume: 0.14},
	{at: 'seeps', src: shimmer, volume: 0.15},
	{at: "That's", src: whoosh, volume: 0.16},
	{at: 'stand', src: tick, volume: 0.2},
	{at: 'for', src: unlock, volume: 0.2},
	{at: 'plate', src: whoosh, volume: 0.15},
	{at: 'hot', src: shimmer, volume: 0.16},
	{at: 'six', src: tick, volume: 0.2},
	{at: 'Stir', src: pop, volume: 0.2},
	{at: 'wait', src: tick, volume: 0.18},
	{at: 'which', src: whoosh, volume: 0.14},
];

// Every scene lays itself out for the frame it is rendered in (useCam() fits its world into that aspect's stage),
// so away from 9:16 they draw natively instead of being fitted as a vertical picture.
const native: SceneDef['variants'] = {'4:5': {fit: 'none'}, '1:1': {fit: 'none'}, '16:9': {fit: 'none'}};

// One picture keeps moving: the oven (0–9 s) → into the food's outer inch → the molecules → back out to the
// thermal section → the box → the oven from above → frame 0 again, so a replay loops cleanly. Reach → Twist is a
// hidden cut: Reach ends in a frame of gold light and Twist starts in the same light.
export default defineReel({
	slug: 'microwave-inside',
	title: "Your microwave cooks from the inside out. It [doesn't]",
	timeline: words as unknown as Timeline,
	voice,
	sfx,
	cover: {badge: 'MYTH', badgeColor: '#FF6A3D', titleY: 0.61, titleH: 0.25},
	scenes: [
		{from: 0, component: Hook, theme: 'dark', variants: native, note: 'frame 0: a lit oven through the soft door screen, a glazed bowl of stew turning on the glass plate, steam; "microwave" the lamp flares; "cooks" the steam puffs; "food" the camera pushes through the screen onto the bowl; "inside" heat rings from the centre (INSIDE → OUT, the myth); "doesn\'t" they collapse, the label is struck out'},
		{from: 'Cut', component: CutOpen, theme: 'dark', transition: 'cut', variants: native, note: 'same shot: a chef\'s knife comes down into the bowl; "leftovers" the front half falls away onto the cut face (diced carrot, potato, beef, peas); "open" a rim of light; "hot" a thermal camera wipes on (ironbow, scale bar); "edges" a spot meter reads the edge, "cold" the middle; "middle" the cold core outlined (computed, values illustrative)'},
		{from: 'The waves', component: Reach, theme: 'dark', transition: 'cut', variants: native, note: 'lights down on the same section: thin gold microwaves stream in from every side; "reach" the absorbed energy lights only the outer band (computed); "inch" a depth bracket 1–1½ in, "or" 2.5–3.8 cm · USDA; "in" the camera dives into the band and the frame fills with gold light'},
		{from: 'There', component: Twist, theme: 'dark', transition: 'cut', variants: native, note: 'out of the same gold light (a hidden cut): lit 3D water molecules at three depths of field; "twist" field lines + a gold field arrow swing them; "water" the camera finds one, labelled; "back"/"forth" the swing; a counter on a dark scrim lands 2,450,000,000 on "second" (2.45 GHz); "heat" they glow'},
		{from: 'The middle', component: Seep, theme: 'dark', transition: 'blur', variants: native, note: 'the camera pulls back out to the thermal section; "middle" a spot meter on the cold core; "warms" a fast-forward scrubber and the heating front creeping in (computed); "heat" conduction arrows; "inward" the camera closes on the core as its reading climbs'},
		{from: "That's what", component: BoxScene, theme: 'dark', transition: 'blur', variants: native, note: 'the back of a generic frozen-meal sleeve in 3D; "let" the camera drops onto LET STAND 3 MIN., marked as it is said; "stand" a stopwatch runs beside it (fast-forward); "box" pull back, the stopwatch moves under the box beside a small thermal section that evens out; "for" ✓ evened out'},
		{from: 'And your plate', component: PlateScene, theme: 'dark', transition: 'blur', variants: native, note: 'looking down into the oven, tilted back 24°: the glass plate turns, the bowl rides on it; "waves" a fixed standing-wave hot-spot pattern (false colour); "spots" labelled; "about" a real ruler; "six" ≈ 6 cm between two spots; "apart" the 12.2 cm wave drawn over it'},
		{from: 'Stir', component: Choice, theme: 'dark', transition: 'blur', variants: native, note: 'back to the frame-0 shot through the door: STIR (a spoon stirring) / WAIT (a countdown); they leave on "which" and the last frames are frame 0 again for the loop'},
	],
});
