import {defineReel} from '../../src/engine';
import type {SceneDef, Sfx, Timeline} from '../../src/engine';
import pop from '../../assets/sfx/pop.wav';
import shimmer from '../../assets/sfx/shimmer.wav';
import swell from '../../assets/sfx/swell.wav';
import switchSfx from '../../assets/sfx/switch.wav';
import tick from '../../assets/sfx/tick.wav';
import unlock from '../../assets/sfx/unlock.wav';
import whoosh from '../../assets/sfx/whoosh.wav';
import {Delay, Drift, FieldScene, Hook, PhoneScene, Why} from './scenes/a';
import {Atomic, Fourth, Lands, Micro, Points, Spheres} from './scenes/b';
import {Callback, Chart, Frequency, Gravity, Launch, LightCovers, On, Relativity, Switch, Together} from './scenes/c';
import voice from './voice.mp3';
import words from './words.json';

// soft sound, always well under the voice (0.12–0.3), resolved word by word in order; no music
const sfx: Sfx[] = [
	{at: 'GPS', src: swell, volume: 0.14},
	{at: 'wrong', src: pop, volume: 0.22},
	{at: 'blue', src: whoosh, volume: 0.16},
	{at: 'off', src: tick, volume: 0.2},
	{at: 'why', src: whoosh, volume: 0.14},
	{at: 'wrong', src: pop, volume: 0.2},
	{at: 'map', src: switchSfx, volume: 0.13},
	{at: 'stopwatch', src: tick, volume: 0.2},
	{at: 'field', src: whoosh, volume: 0.13},
	{at: 'shouting', src: shimmer, volume: 0.13},
	{at: 'late', src: tick, volume: 0.2},
	{at: 'light', src: shimmer, volume: 0.13},
	{at: 'distance', src: pop, volume: 0.18},
	{at: 'sphere', src: swell, volume: 0.14},
	{at: 'circle', src: shimmer, volume: 0.14},
	{at: 'points', src: pop, volume: 0.18},
	{at: 'space', src: tick, volume: 0.18},
	{at: 'fixes', src: unlock, volume: 0.18},
	{at: 'cheap', src: tick, volume: 0.16},
	{at: 'atomic', src: shimmer, volume: 0.16},
	{at: 'millionth', src: tick, volume: 0.2},
	{at: 'lands', src: whoosh, volume: 0.14},
	{at: 'here', src: whoosh, volume: 0.12},
	{at: 'fast', src: whoosh, volume: 0.14},
	{at: 'weaker', src: swell, volume: 0.14},
	{at: '38', src: pop, volume: 0.2},
	{at: 'kilometers', src: shimmer, volume: 0.14},
	{at: 'slow', src: tick, volume: 0.18},
	{at: 'purpose', src: swell, volume: 0.12},
	{at: 'instead', src: pop, volume: 0.16},
	{at: '1977', src: whoosh, volume: 0.14},
	{at: 'doubted', src: tick, volume: 0.14},
	{at: 'switch', src: switchSfx, volume: 0.3},
	{at: 'predicted', src: shimmer, volume: 0.14},
	{at: 'on', src: switchSfx, volume: 0.3},
	{at: 'wrong', src: pop, volume: 0.2},
	{at: 'right', src: unlock, volume: 0.2},
];

// Every scene lays itself out for the frame it is rendered in (useCam() fits its world into that aspect's stage), so
// away from 9:16 they draw natively instead of being fitted as a vertical picture.
const native: SceneDef['variants'] = {'4:5': {fit: 'none'}, '1:1': {fit: 'none'}, '16:9': {fit: 'none'}};

// Three continuing pictures, joined by hidden cuts: the planet in space (hook → the city 11 km off → back up to the
// clock), the field at night (the shout, the delay, the distance), the planet again for the spheres and the clocks.
// The planet and the satellites turn on one global clock; the last scene runs it to 0 so the last frame is frame 0.
export default defineReel({
	slug: 'gps-clocks',
	title: 'Why GPS clocks are set [wrong] on purpose',
	timeline: words as unknown as Timeline,
	voice,
	sfx,
	scenes: [
		{from: 0, component: Hook, theme: 'dark', variants: native, note: 'frame 0: the planet big and low, Europe lit at night, a gold-foil GPS satellite crossing in front on its orbit; "clocks" its on-board clock readout; "GPS" pull back to the whole constellation (24 slots, six planes); "satellites" they appear one by one; "wrong" red rings on every one, the readout turns SET SLOW; "purpose" "on purpose · before launch"'},
		{from: 'If', component: Drift, theme: 'dark', transition: 'cut', variants: native, note: 'same shot: "weren\'t" the camera heads for Paris; "blue" a blue dot; "dot" a dive from orbit to the city at night (streets, river, suburbs: one continuous zoom); "11" the dot drifts along a highway, counter to 11.0 km; "off" YOU in green where you really are; "tomorrow" "after one day uncorrected"'},
		{from: 'So why', component: Why, theme: 'dark', transition: 'cut', variants: native, note: 'the dive reversed back up to frame-0 framing; "clock" in close on the satellite, its clock readout grows; "wrong" its last digits race and turn red, SET WRONG'},
		{from: 'Because', component: PhoneScene, theme: 'dark', transition: 'blur', variants: native, note: 'a phone (dark maps app, the same city); "find" a locating ring; "map" the map greys, MAP struck through; "stopwatch" a stopwatch app slides up over it and runs'},
		{from: 'Imagine', component: FieldScene, theme: 'dark', transition: 'blur', variants: native, note: 'a field at night, the phone on the grass (perspective grid, stars); "field" pull back; "satellite" the satellite high above, a ruler counts 20,200 km ("rounded to 20,000"); "shouting" gold wavefronts; "time" time stamps ride the fronts'},
		{from: 'Your phone hears', component: Delay, theme: 'dark', transition: 'cut', variants: native, note: 'same field: "hears" SENT AT / HEARD AT; "0.07" a steel stopwatch sweeps to 0.0674 s; "late" it turns red; "signal" one pulse travels the path; "light" 299,792 km/s; "delay" the stopwatch moves beside the path; "distance" the path becomes a ruler: 20,200 km = 0.0674 s × 299,792 km/s'},
		{from: 'That puts', component: Spheres, theme: 'dark', transition: 'blur', variants: native, note: 'the planet in space again, from a little south so Paris is on the top limb; "sphere" a glass sphere grows round the first satellite, radius = its distance to the phone (computed every frame); "second" another satellite; "sphere" its sphere; "cross"→"circle" their circle of intersection draws out of the phone in gold'},
		{from: 'A third', component: Points, theme: 'dark', transition: 'cut', variants: native, note: 'same shot: "third" a third satellite; "cuts" its sphere; "points" two gold points on the circle; "one" the camera moves onto them: YOU on the ground; "space" the other, out in space, gets a red ✕ (the phone mirrored through the satellites\' plane)'},
		{from: 'A fourth', component: Fourth, theme: 'dark', transition: 'cut', variants: native, note: 'same shot: "fourth" a fourth satellite and sphere; "fixes" all four lock on the phone, FOUR SIGNALS SOLVE FOR x · y · z · time; "clock" a dive to the phone: YOUR PHONE\'S CLOCK against GPS time; "cheap" a quartz crystal can; "wrong" the phone\'s digits turn red'},
		{from: "That's why", component: Atomic, theme: 'dark', transition: 'cut', variants: native, note: 'same shot: "every" the camera flies to one satellite; "carries" a cutaway opens under it; "atomic" a cesium beam tube, the atom stream lights up (simplified)'},
		{from: 'Be off', component: Micro, theme: 'dark', transition: 'cut', variants: native, note: 'same shot: "off" OFF BY 0.000000 s; the zeros land on "one", the 1 on "millionth"; "second" "one microsecond · 1 µs"'},
		{from: 'and your dot', component: Lands, theme: 'dark', transition: 'blur', variants: native, note: 'the phone again, the map at street level (blocks, parks, the river); "dot" the blue dot; "lands" it slides away, YOU stays in green; "300" a dashed circle and a counter to 300 m; "away" 1 µs × 299,792 km/s = 299.8 m'},
		{from: 'But up', component: Relativity, theme: 'dark', transition: 'blur', variants: native, note: 'side view: the planet low, one satellite on a schematic orbit; "up" a clock UP THERE; "here" a clock DOWN HERE on Paris; "fast" a speed arrow, ≈ 14,000 km/h; "slows" the satellite clock tints blue and slows (exaggerated); "down" −7 µs / day'},
		{from: 'Gravity', component: Gravity, theme: 'dark', transition: 'cut', variants: native, note: 'same shot: Earth\'s gravity as a soft glow with pull arrows that shrink with height; "weaker" the orbit ring lights gold, WEAKER GRAVITY; "speeds" the clock turns gold and runs fast; "up" +45 µs / day'},
		{from: 'Together', component: Together, theme: 'dark', transition: 'cut', variants: native, note: 'same shot, dimmed: a ledger SPEED −7 µs, GRAVITY +45 µs; "38" NET counts to +38 µs; "day" "/ day"'},
		{from: 'Light covers', component: LightCovers, theme: 'dark', transition: 'blur', variants: native, note: 'the city at night again; "Light" a light pulse leaves YOU; "11" the blue dot 11 km away, a gold ruler with km ticks and a counter to 11.4 km; "time" 38 µs × 299,792 km/s'},
		{from: 'So the clocks were', component: Frequency, theme: 'dark', transition: 'blur', variants: native, note: 'the side view again: "clocks" in on the satellite, ON-BOARD CLOCK; "slow" SET TO TICK SLOW in red; "purpose" a readout: every digit of 10.22999999543 lands as it is spoken; "megahertz" MHz; "instead" INSTEAD OF; "10.23" 10.23 MHz, 0.00457 Hz slower'},
		{from: 'In 1977', component: Launch, theme: 'dark', transition: 'blur', variants: native, note: '"1977" the year lands; "test" NTS-2 rises off the limb (GPS test satellite · June 1977); "went" it climbs to orbit; "some" the source, redrawn on paper (Ashby 1997); "doubted" the words are highlighted as they are said'},
		{from: 'So the correction', component: Switch, theme: 'dark', transition: 'blur', variants: native, note: 'a guarded toggle, RELATIVITY CORRECTION; "switch" thrown to OFF'},
		{from: 'For 20', component: Chart, theme: 'dark', transition: 'cut', variants: native, note: '"For" the switch docks at the top, a chart comes in; "20" days count to 20 and the gold line climbs to +765 µs (computed from +442.5 × 10⁻¹²); "fast" measured; "predicted" the dashed prediction (+446.5 × 10⁻¹²) draws over it'},
		{from: 'Then they', component: On, theme: 'dark', transition: 'cut', variants: native, note: '"switched" the lever flips; "on" ON lights green and the line goes flat'},
		{from: 'So the clocks above', component: Callback, theme: 'dark', transition: 'blur', variants: native, note: 'the constellation from the hook; "wrong" red rings again; "dot" in on Paris, the blue dot; "right" a green ring, RIGHT HERE (within ≈ 4.9 m, open sky); the camera settles on frame 0\'s framing while the global clock runs to 0: the last frame is frame 0'},
	],
});
