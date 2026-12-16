import {defineReel} from '../../src/engine';
import type {Sfx, Timeline} from '../../src/engine';
import pop from '../../assets/sfx/pop.wav';
import shimmer from '../../assets/sfx/shimmer.wav';
import swell from '../../assets/sfx/swell.wav';
import switchSfx from '../../assets/sfx/switch.wav';
import tick from '../../assets/sfx/tick.wav';
import unlock from '../../assets/sfx/unlock.wav';
import whoosh from '../../assets/sfx/whoosh.wav';
import {BedroomScene, Bends, DarkCamera, Hook, NotPhoto, OwnLight, Parts, SpectrumScene, Wall} from './scenes/a';
import {Attention, CTA, Callback, Enclave, Learning, Numbers, Odds, Photo, Twins} from './scenes/b';
import voice from './voice.mp3';
import words from './words.json';

// subtle sound, always under the voice (0.14–0.4), resolved word by word in order
const sfx: Sfx[] = [
	{at: 'fires', src: shimmer, volume: 0.22},
	{at: 'infrared', src: whoosh, volume: 0.14},
	{at: 'measuring', src: pop, volume: 0.2},
	{at: 'off', src: switchSfx, volume: 0.4},
	{at: 'light', src: swell, volume: 0.3},
	{at: 'illuminator', src: tick, volume: 0.25},
	{at: 'projector', src: tick, volume: 0.25},
	{at: 'camera', src: tick, volume: 0.25},
	{at: 'wall', src: whoosh, volume: 0.15},
	{at: 'map', src: swell, volume: 0.26},
	{at: 'flat', src: pop, volume: 0.24},
	{at: 'numbers', src: tick, volume: 0.22},
	{at: 'Enclave', src: switchSfx, volume: 0.24},
	{at: 'screen', src: unlock, volume: 0.32},
	{at: '1,000,000', src: whoosh, volume: 0.18},
	{at: '50,000', src: pop, volume: 0.22},
	{at: 'twins', src: pop, volume: 0.2},
	{at: 'beard', src: shimmer, volume: 0.16},
	{at: 'out', src: unlock, volume: 0.26},
	{at: 'measured', src: swell, volume: 0.3},
	{at: 'twin', src: pop, volume: 0.25},
];

export default defineReel({
	slug: 'face-id',
	title: "How Face ID knows it's you in the [dark]",
	timeline: words as unknown as Timeline,
	voice,
	sfx,
	scenes: [
		{from: 'Every', component: Hook, theme: 'dark', note: 'a face in the dark; dots fly from the phone, land, vanish'},
		{from: 'Because', component: SpectrumScene, theme: 'dark', note: 'spectrum: visible vs infrared; the eye cannot see it'},
		{from: "And they're not", component: NotPhoto, theme: 'dark', note: 'not a photo (struck) — a depth measurement'},
		// 16:9: frame the wide bedroom (design px y 500–1380) instead of the whole portrait stage, so it fills the picture column
		{from: 'Imagine', component: BedroomScene, theme: 'dark', transition: 'zoom', note: 'bed, lamp goes off on "off"', variants: {'16:9': {box: {x: 0, y: 500, w: 1080, h: 880}}}},
		{from: 'A normal camera', component: DarkCamera, theme: 'dark', note: 'camera app sees only noise'},
		{from: "Face ID doesn't", component: OwnLight, theme: 'dark', note: 'infrared flood: the face appears'},
		{from: 'Next', component: Parts, theme: 'light', note: 'TrueDepth parts light on their words; flood, dots, read'},
		{from: 'On a flat', component: Wall, theme: 'dark', transition: 'zoom', note: 'dots on a flat wall stay even'},
		{from: 'On your face', component: Bends, theme: 'dark', note: 'pattern bends on nose/cheeks/eyes → depth map turns'},
		{from: "That's why", component: Photo, theme: 'light', note: 'a photo is flat: locked, flat depth map, no nose/sockets/depth'},
		{from: 'Then a neural', component: Numbers, theme: 'dark', note: 'map → network → numbers; saved at setup; match'},
		{from: 'That happens', component: Enclave, theme: 'dark', note: 'Secure Enclave; never leaves the phone'},
		{from: 'It even checks', component: Attention, theme: 'light', note: 'Require Attention; eyes open, looking → unlock'},
		{from: 'The chance', component: Odds, theme: 'dark', note: '1,000 dots × 1,000 people vs Touch ID 50 dots'},
		{from: 'The odds of', component: Twins, theme: 'light', note: 'twins, sibling, under 13'},
		{from: 'And it keeps', component: Learning, theme: 'dark', note: 'a beard grows, it still unlocks'},
		{from: 'So in the dark', component: Callback, theme: 'dark', note: 'the face goes dark; it was measured'},
		{from: 'Follow', component: CTA, theme: 'dark', note: 'follow + send to the friend with a twin'},
	],
});
