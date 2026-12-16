import {defineReel} from '../../src/engine';
import type {Sfx, Timeline} from '../../src/engine';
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
	{at: 'inside', src: shimmer, volume: 0.16},
	{at: "doesn't", src: pop, volume: 0.26},
	{at: 'Cut', src: whoosh, volume: 0.2},
	{at: 'open', src: pop, volume: 0.18},
	{at: 'cold', src: tick, volume: 0.16},
	{at: 'waves', src: whoosh, volume: 0.15},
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

// The last 2.7 s ("Stir it or wait: which are you?") resolve back into the frame-0 picture, so a replay loops cleanly.
export default defineReel({
	slug: 'microwave-inside',
	title: 'Your microwave cooks from the inside out. It [doesn\'t]',
	timeline: words as unknown as Timeline,
	voice,
	sfx,
	cover: {badge: 'MYTH', badgeColor: '#FF6A3D', titleY: 0.625, titleH: 0.235},
	scenes: [
		{from: 0, component: Hook, theme: 'light', bleed: true, note: 'frame 0: inside a lit microwave, a bowl of stew turning on the glass plate, steam; "inside" heat rings radiate out (THE MYTH card), "doesn\'t" a red ✕ stamps INSIDE → OUT'},
		{from: 'Cut', component: CutOpen, theme: 'light', bleed: true, transition: 'zoom', note: 'knife through the bowl, the front falls away: thermal cross-section; hot edges 82/79 °C, cold middle −2 °C with ice (values illustrative)'},
		{from: 'The waves', component: Reach, theme: 'dark', transition: 'fade', note: 'lights down, same section: wave squiggles from all sides fade out inside the outer band; bracket ≈ 1–1½ in, 2.5–3.8 cm (USDA)'},
		{from: 'There', component: Twist, theme: 'dark', transition: 'zoom', note: 'zoom into the band: water molecules twist back and forth with the field arrow; counter 2,450,000,000 lands on "second"; they glow on "heat"'},
		{from: 'The middle', component: Seep, theme: 'dark', transition: 'blur', note: 'back to the section: the orange front creeps inward, arrows inward, the blue core shrinks to nothing'},
		{from: "That's what", component: BoxScene, theme: 'light', transition: 'rise', note: 'generic frozen-meal box back panel; LET STAND marked; a timer runs fast-forward while a mini section finishes warming; ✓'},
		{from: 'And your plate', component: PlateScene, theme: 'light', transition: 'blur', note: 'top view into the oven: the plate turns, fixed hot spots appear, ruler ≈ 6 cm between neighbours (half of the 12.2 cm wave)'},
		{from: 'Stir', component: Choice, theme: 'light', bleed: true, transition: 'zoom', note: 'frame-0 picture with STIR (spoon stirring) / WAIT (timer); they leave on "which" and the last frames are frame 0 for the loop'},
	],
});
