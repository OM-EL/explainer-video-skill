import {noise2D, noise3D} from '@remotion/noise';
import WORDS from '../words.json';
import React, {useLayoutEffect, useRef} from 'react';
import {useVideoConfig} from 'remotion';
import {E, clamp01, mix, prog, rand, useAspect, useCue, useKit, useLook, useStage} from '../../../src/engine';
import type {WordRef} from '../../../src/engine';
import LAND from '../../../src/kit/data/land.json';

/*
 * Reel-specific drawings for gps-clocks. Pictures live in a "world" (design px, a 1080-wide picture) that useCam()
 * fits into whichever frame is rendering (9:16, 4:5, 1:1, 16:9), so every aspect gets a native composition.
 * The Earth is lit per pixel on a canvas the size of the frame (crisp at any zoom). Satellites, orbits and spheres
 * are real 3D geometry projected with the same view, so they line up with the planet. Labels and readouts are drawn
 * in frame space at points projected from the world with cam.P().
 */

/* ============================================================ palette */

export const INK = '#0b0c0f';
export const PAPER = '#f4f5f7';
export const MUTED = '#9aa0aa';
export const FAINT = '#6b717c';
export const GOLD = '#F5B53D';
export const GOLD_HI = '#FFE2A0';
export const SIGNAL = '#FFC861';
export const RED = '#F05252';
export const BLUE = '#3B82F6';
export const BLUE_HI = '#8CB8FF';
export const GREEN = '#34D399';
export const ICE = '#9CCBFF';

/* ============================================================ clock */

/** Global time (s from frame 0) inside any scene: the planet's turn and the orbits run on it, so the last scene
 *  can land on frame 0's exact phase (g − total) and the reel loops. */
export const useClock = () => {
	const c = useCue();
	const {durationInFrames, fps} = useVideoConfig();
	return {g: (c.frame + c.scene.seqStart) / fps, total: durationInFrames / fps, gAt: (ref: WordRef) => (c.at(ref) + c.scene.seqStart) / fps};
};

/** the time (s) a word is spoken, for words before the current scene (gAt only looks forward) */
export const tW = (norm: string, after = 0) => (WORDS.words as {norm: string; t0: number}[]).find((w) => w.norm === norm && w.t0 >= after)?.t0 ?? after;

/** light that overshoots on its word (+amount in ~5 frames, settled by ~20) */
export const flare = (c: ReturnType<typeof useCue>, ref: WordRef, amount = 0.4) => {
	const up = c.p(ref, c.sec(0.08), E.out);
	const down = c.p(ref, c.sec(0.32), E.inOut, c.sec(0.08));
	return 1 + amount * up * (1 - down);
};

/** a short decaying shake on an impact word (px) */
export const shakeOn = (c: ReturnType<typeof useCue>, ref: WordRef, amp = 8) => {
	const hit = c.p(ref, c.sec(0.3), E.out);
	return hit > 0 && hit < 1 ? Math.sin(c.t * 70) * amp * (1 - hit) : 0;
};

/* ============================================================ the picture band and the camera */

export type WBox = {x: number; y: number; w: number; h: number};
/** where the camera looks (world px) and how close: z (1 = the box fills the band) or fw × fh (this region fills it) */
export type Cam = {x: number; y: number; z?: number; fw?: number; fh?: number};
/** `zoomPath`: on a big zoom, pan in screen space (the point you leave, or the point you reach, stays in frame) */
export type CamKey = Partial<Cam> & {at: WordRef; dur?: number; ease?: (t: number) => number; off?: number; zoomPath?: boolean};

/** Where pictures go in the frame being rendered: the stage, without the caption band or the bottom UI. */
export const useBand = () => {
	const st = useStage();
	const look = useLook();
	const a = useAspect();
	const {width: W, height: H} = useVideoConfig();
	const m = look.layout.margin;
	const x0 = st.left - m;
	const x1 = st.right + m;
	const y0 = st.top + 14;
	const y1 = a.orientation === 'portrait' ? Math.min(st.bottom, H * (H / W > 1.6 ? 0.83 : 0.95)) : st.bottom - 8;
	return {x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, W, H, land: a.orientation === 'landscape', square: a.orientation === 'square', tall: H / W > 1.6};
};
export type Band = ReturnType<typeof useBand>;

/**
 * A word-driven camera over a world. `box` is the part of the world that must be visible at zoom 1; keys move the
 * point looked at (x, y) and the zoom z on their words (log-space zoom, ease-in-out).
 * Returns the CSS transform for world layers and P() to put frame-space labels on world points.
 */
/** a camera push on a word: [word, amount (0.07 = 7 % closer), offset s]; it eases back out over ~1.3 s */
export type Kick = WordRef | [WordRef, number?, number?];
export function useCam(box: WBox, initial: Cam, keys: CamKey[] = [], o: {drift?: number; float?: number; fit?: number; kicks?: Kick[]; kick?: number} = {}) {
	const c = useCue();
	const band = useBand();
	const k = Math.min(band.w / box.w, band.h / box.h) * (o.fit ?? 1);
	const zOf = (q: Partial<Cam>, prev: number) => (q.fw && q.fh ? Math.min(band.w / q.fw, band.h / q.fh) / k : q.z ?? prev);
	let st = {x: initial.x, y: initial.y, z: zOf(initial, 1)};
	let moving = 0;
	for (const key of keys) {
		const f = c.at(key.at) - c.lead * 2 + (key.off ?? 0) * c.fps;
		const d = Math.max(1, Math.round((key.dur ?? 0.55) * c.fps));
		const q = prog(c.frame, f, d, key.ease ?? E.inOut);
		if (q <= 0) break;
		if (q < 1) moving = Math.max(moving, Math.sin(q * Math.PI));
		const to = {x: key.x ?? st.x, y: key.y ?? st.y, z: zOf(key, st.z)};
		const zq = Math.exp(mix(Math.log(st.z), Math.log(to.z), q));
		// zooming out: the point left stays put on screen while the frame widens; zooming in: the point reached does
		const w = !key.zoomPath ? q : to.z < st.z ? q * (to.z / zq) : 1 - (1 - q) * (st.z / zq);
		st = {x: mix(st.x, to.x, w), y: mix(st.y, to.y, w), z: zq};
	}
	const sceneP = clamp01(c.frame / Math.max(1, c.len));
	// word pushes: in fast (0.2 s), back out slowly, so each reads as one event and the picture never stops moving
	let kz = 1;
	for (const kk of o.kicks ?? []) {
		const [ref, a, off] = Array.isArray(kk) ? kk : [kk];
		const f0 = c.at(ref) - c.lead + (off ?? 0) * c.fps;
		const up = prog(c.frame, f0, Math.round(0.2 * c.fps), E.out);
		if (up <= 0) continue;
		const back = prog(c.frame, f0 + Math.round(0.28 * c.fps), Math.round(1.3 * c.fps), E.inOut);
		kz *= 1 + (a ?? o.kick ?? 0.07) * (up - back);
	}
	const z = st.z * (1 + (o.drift ?? 0.025) * sceneP) * kz;
	const fl = o.float ?? 4;
	const fx = fl ? noise2D('cx', c.scene.index, c.t * 0.2) * fl : 0;
	const fy = fl ? noise2D('cy', c.scene.index, c.t * 0.2) * fl : 0;
	const s = k * z;
	const ox = band.cx + fx;
	const oy = band.cy + fy;
	const P = (x: number, y: number) => ({x: ox + (x - st.x) * s, y: oy + (y - st.y) * s});
	/** a layer at another depth: par > 1 is nearer (moves and zooms more), par < 1 farther */
	const tf = (par = 1) => {
		const sp = k * Math.pow(z, par);
		return `translate(${ox}px, ${oy}px) scale(${sp}) translate(${-st.x}px, ${-st.y}px)`;
	};
	return {band, k, s, z, x: st.x, y: st.y, P, tf, moving};
}
export type View = ReturnType<typeof useCam>;

/** A world layer: everything inside is in world px. */
export const World: React.FC<{v: View; par?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({v, par = 1, children, style}) => (
	<div style={{position: 'absolute', left: 0, top: 0, width: 1, height: 1, transformOrigin: '0 0', transform: v.tf(par), ...style}}>{children}</div>
);
/** An SVG in world px (a big canvas: the camera decides what shows). */
export const WSvg: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
	<svg width={5000} height={5000} viewBox="-1960 -1500 5000 5000" style={{position: 'absolute', left: -1960, top: -1500, overflow: 'visible', ...style}}>
		{children}
	</svg>
);

/** A frame-space SVG (overlays: leaders, orbits, spheres, rulers). */
export const FSvg: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => {
	const {width, height} = useVideoConfig();
	return (
		<svg width={width} height={height} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', ...style}}>
			{children}
		</svg>
	);
};

/** place frame-space HTML centred on a point */
export const At: React.FC<{x: number; y: number; children: React.ReactNode; s?: number; o?: number; ax?: number; ay?: number; style?: React.CSSProperties}> = ({x, y, children, s = 1, o = 1, ax = -50, ay = -50, style}) =>
	o <= 0 ? null : (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(${ax}%, ${ay}%) scale(${s})`, transformOrigin: `${-ax}% ${-ay}%`, opacity: clamp01(o), whiteSpace: 'nowrap', ...style}}>{children}</div>
	);

/* ============================================================ labels */

/** Small letter-spaced caps on a thin leader line. Frame px. `p` draws it on. */
export const Callout: React.FC<{
	x: number;
	y: number;
	lx: number;
	ly: number;
	text: React.ReactNode;
	sub?: React.ReactNode;
	p: number;
	color?: string;
	size?: number;
	align?: 'center' | 'left' | 'right';
	dot?: boolean;
	strike?: number;
	strikeColor?: string;
}> = ({x, y, lx, ly, text, sub, p, color = PAPER, size = 26, align = 'center', dot = true, strike = 0, strikeColor = RED}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	const line = clamp01(p * 1.7);
	const txt = clamp01((p - 0.3) / 0.7);
	const ex = mix(x, lx, line);
	const ey = mix(y, ly, line);
	const up = ly < y;
	const tx = align === 'center' ? '-50%' : align === 'right' ? '-100%' : '0%';
	return (
		<>
			<FSvg>
				<line x1={x} y1={y} x2={ex} y2={ey} stroke={color} strokeOpacity={0.7} strokeWidth={2} />
				{dot && <circle cx={x} cy={y} r={5.5 * clamp01(p * 3)} fill={color} />}
				{dot && <circle cx={x} cy={y} r={12 * clamp01(p * 3)} fill="none" stroke={color} strokeOpacity={0.35} strokeWidth={1.5} />}
			</FSvg>
			<div
				style={{
					position: 'absolute',
					left: lx,
					top: ly,
					transform: `translate(${tx}, ${up ? 'calc(-100% - 12px)' : '12px'}) translateY(${(1 - txt) * (up ? 8 : -8)}px)`,
					opacity: txt,
					textAlign: align,
					whiteSpace: 'nowrap',
				}}
			>
				<div style={{position: 'relative', display: 'inline-block', fontFamily: fonts.caption, fontWeight: 800, fontSize: size, letterSpacing: '0.16em', color, textShadow: '0 2px 14px rgba(0,0,0,0.85)'}}>
					{text}
					{strike > 0 && <div style={{position: 'absolute', left: -6, right: -6 + size * 0.16, top: '50%', height: Math.max(4, size * 0.14), marginTop: -2, borderRadius: 3, background: strikeColor, transform: `scaleX(${clamp01(strike)})`, transformOrigin: '0 50%'}} />}
				</div>
				{sub && <div style={{fontFamily: fonts.mono, fontWeight: 600, fontSize: size * 0.74, letterSpacing: '0.02em', color: MUTED, marginTop: 4}}>{sub}</div>}
			</div>
		</>
	);
};

/** The quiet honesty note, frame px. */
export const Honest: React.FC<{x: number; y: number; children: React.ReactNode; align?: 'left' | 'right' | 'center'; p?: number}> = ({x, y, children, align = 'left', p = 1}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y,
				transform: align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : undefined,
				fontFamily: fonts.ui,
				fontWeight: 500,
				fontSize: 22,
				color: 'rgba(200,204,212,0.6)',
				whiteSpace: 'nowrap',
				opacity: clamp01(p),
			}}
		>
			{children}
		</div>
	);
};

/** the honesty note in the band's lower-left corner */
export const BandNote: React.FC<{v: {band: Band}; p?: number; children: React.ReactNode}> = ({v, p = 1, children}) => (
	<Honest x={v.band.x0 + (v.band.land ? 24 : 40)} y={v.band.y1 - 46} p={p}>
		{children}
	</Honest>
);

/** A small glass readout pinned to a thing: a caps label over tabular mono digits. Frame px, anchored at its
 *  left-middle (or right-middle with `right`). */
export const Readout: React.FC<{label: React.ReactNode; value: React.ReactNode; color?: string; size?: number; p?: number; right?: boolean; sub?: React.ReactNode; tone?: string}> = ({label, value, color = PAPER, size = 34, p = 1, right, sub, tone}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	return (
		<div
			style={{
				display: 'inline-block',
				padding: `${size * 0.32}px ${size * 0.5}px ${size * 0.36}px`,
				borderRadius: size * 0.34,
				background: 'linear-gradient(180deg, rgba(26,29,36,0.92), rgba(12,13,17,0.92))',
				boxShadow: `0 ${size * 0.4}px ${size * 1.1}px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.10), inset 0 0 0 1px ${tone ?? 'rgba(255,255,255,0.10)'}`,
				textAlign: right ? 'right' : 'left',
				opacity: clamp01(p * 1.6),
				whiteSpace: 'nowrap',
			}}
		>
			<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: size * 0.48, letterSpacing: '0.18em', color: MUTED, marginBottom: size * 0.12}}>{label}</div>
			<div style={{fontFamily: fonts.mono, fontWeight: 700, fontSize: size, color, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em', lineHeight: 1.05}}>{value}</div>
			{sub && <div style={{fontFamily: fonts.mono, fontWeight: 600, fontSize: size * 0.5, color: MUTED, marginTop: size * 0.14}}>{sub}</div>}
		</div>
	);
};

/** hh:mm:ss.ffffff for a clock that reads `t` seconds after noon (deterministic, every digit live) */
export const clockText = (t: number, digits = 6) => {
	const tt = Math.max(0, t);
	const s = Math.floor(tt);
	const f = Math.floor((tt - s) * 10 ** digits);
	const hh = 12 + Math.floor(s / 3600);
	const mm = Math.floor((s % 3600) / 60);
	const ss = s % 60;
	return `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(f).padStart(digits, '0')}`;
};

/** a deterministic random in [0,1) */
export const rnd = rand;
export {noise3D};

/* ============================================================ the Earth: textures (built once per page) */

const RAD = Math.PI / 180;
const TW = 2048;
const TH = 1024;
const CW = 1024;
const CH = 512;
type Tex = {land: Float32Array; lights: Float32Array; cloud: Float32Array; tint: Uint8ClampedArray};
let TEX: Tex | null = null;

/** major metro areas [lat, lon, weight]: the night lights cluster around them (positions approximate) */
const CITIES: [number, number, number][] = [
	[51.5, -0.12, 9], [48.86, 2.35, 9], [40.42, -3.7, 7], [41.39, 2.17, 5], [38.72, -9.14, 4], [41.15, -8.61, 3], [41.9, 12.5, 6], [45.46, 9.19, 7], [40.85, 14.27, 4],
	[52.52, 13.4, 6], [53.55, 10, 4], [48.14, 11.58, 5], [50.11, 8.68, 5], [51.45, 7.01, 8], [52.37, 4.9, 6], [50.85, 4.35, 5], [48.2, 16.37, 5], [50.08, 14.43, 4],
	[52.23, 21.01, 5], [47.5, 19.04, 4], [44.43, 26.1, 4], [37.98, 23.73, 5], [41.01, 28.98, 8], [50.45, 30.52, 5], [55.76, 37.62, 9], [59.93, 30.34, 6], [59.33, 18.07, 4],
	[59.91, 10.75, 3], [55.68, 12.57, 4], [60.17, 24.94, 3], [53.35, -6.26, 4], [53.48, -2.24, 6], [55.86, -4.25, 3], [45.76, 4.84, 4], [43.3, 5.37, 4], [47.38, 8.54, 4],
	[44.79, 20.45, 3], [42.7, 23.32, 3], [53.9, 27.57, 3], [30.04, 31.24, 9], [31.2, 29.92, 5], [32.09, 34.78, 4], [24.71, 46.68, 5], [25.2, 55.27, 5], [35.69, 51.39, 7],
	[33.31, 44.36, 5], [6.52, 3.38, 7], [-4.44, 15.27, 5], [-26.2, 28.05, 6], [-33.92, 18.42, 4], [-1.29, 36.82, 4], [9.03, 38.74, 4], [33.57, -7.59, 4], [36.75, 3.06, 4],
	[5.6, -0.19, 3], [15.5, 32.56, 3], [-8.84, 13.23, 3], [14.72, -17.47, 3], [28.61, 77.21, 10], [19.08, 72.88, 9], [22.57, 88.36, 8], [23.81, 90.41, 8], [24.86, 67.0, 7],
	[31.55, 74.34, 7], [12.97, 77.59, 7], [13.08, 80.27, 6], [17.39, 78.49, 6], [23.02, 72.57, 5], [18.52, 73.86, 5], [26.45, 80.33, 5], [25.59, 85.14, 5], [6.93, 79.86, 3],
	[27.72, 85.32, 3], [39.9, 116.4, 9], [39.34, 117.36, 6], [31.23, 121.47, 10], [23.13, 113.26, 9], [22.54, 114.06, 8], [22.32, 114.17, 6], [29.56, 106.55, 6], [30.57, 104.07, 6],
	[30.59, 114.31, 6], [34.34, 108.94, 5], [32.06, 118.8, 5], [30.27, 120.16, 5], [41.81, 123.43, 5], [45.8, 126.53, 4], [34.75, 113.63, 5], [36.07, 120.38, 4], [37.57, 126.98, 9],
	[35.18, 129.08, 5], [35.68, 139.69, 10], [34.69, 135.5, 8], [35.18, 136.91, 6], [33.59, 130.4, 4], [43.06, 141.35, 3], [25.03, 121.57, 6], [14.6, 120.98, 7], [13.76, 100.5, 7],
	[21.03, 105.85, 5], [10.82, 106.63, 6], [-6.21, 106.85, 9], [-7.25, 112.75, 5], [3.14, 101.69, 5], [1.35, 103.82, 5], [-33.87, 151.21, 5], [-37.81, 144.96, 5], [-27.47, 153.03, 3],
	[-31.95, 115.86, 3], [-36.85, 174.76, 3], [40.71, -74.0, 10], [39.95, -75.17, 6], [42.36, -71.06, 6], [38.9, -77.04, 6], [39.29, -76.61, 4], [41.88, -87.63, 8], [42.33, -83.05, 5],
	[43.65, -79.38, 6], [45.5, -73.57, 5], [33.75, -84.39, 6], [25.76, -80.19, 6], [28.54, -81.38, 4], [29.76, -95.37, 7], [32.78, -96.8, 7], [29.42, -98.49, 4], [39.74, -104.99, 5],
	[33.45, -112.07, 6], [36.17, -115.14, 4], [34.05, -118.24, 9], [32.72, -117.16, 5], [37.77, -122.42, 7], [47.61, -122.33, 5], [49.28, -123.12, 4], [44.98, -93.27, 4], [38.63, -90.2, 4],
	[39.1, -94.58, 3], [36.16, -86.78, 3], [35.23, -80.84, 4], [40.44, -79.99, 3], [41.5, -81.69, 3], [40.76, -111.89, 3], [45.52, -122.68, 3], [29.95, -90.07, 3], [19.43, -99.13, 10],
	[20.66, -103.35, 5], [25.69, -100.32, 5], [23.11, -82.37, 3], [-23.55, -46.63, 10], [-22.91, -43.17, 8], [-19.92, -43.94, 5], [-15.79, -47.88, 4], [-12.97, -38.5, 4], [-8.05, -34.88, 4],
	[-3.73, -38.53, 4], [-30.03, -51.23, 4], [-25.43, -49.27, 4], [-34.6, -58.38, 9], [-33.45, -70.67, 6], [-12.05, -77.04, 7], [4.71, -74.07, 7], [6.24, -75.58, 4], [10.48, -66.9, 5],
	[-0.18, -78.47, 3], [-34.9, -56.16, 3],
];

const gauss = (x: number, s: number) => Math.exp(-(x * x) / (2 * s * s));
/** dry regions (0..1): tan land instead of green */
const DESERTS: [number, number, number, number, number][] = [
	[22, 12, 9, 20, 1], [24, 46, 7, 10, 1], [-24, 132, 7, 13, 0.9], [43, 103, 5, 12, 0.8], [-23, 20, 5, 6, 0.7], [34, -112, 4, 6, 0.6], [39, 62, 5, 10, 0.7], [27, 70, 4, 5, 0.6], [-24, -68, 6, 3, 0.6],
];
const dryAt = (lat: number, lon: number) => {
	let d = 0;
	for (const [la, lo, sa, so, w] of DESERTS) d = Math.max(d, w * gauss(lat - la, sa) * gauss(((lon - lo + 540) % 360) - 180, so));
	return d;
};

function buildTex(): Tex {
	const mk = (w: number, h: number) => {
		const cv = document.createElement('canvas');
		cv.width = w;
		cv.height = h;
		return cv;
	};
	const px = (lon: number) => ((lon + 180) / 360) * TW;
	const py = (lat: number) => ((90 - lat) / 180) * TH;
	// land mask: a disc per land sample, blurred and thresholded into smooth coasts
	const a = mk(TW, TH);
	const ax = a.getContext('2d')!;
	ax.fillStyle = '#000';
	ax.fillRect(0, 0, TW, TH);
	ax.fillStyle = '#fff';
	const r0 = (1.62 / 360) * TW;
	for (const [lat, lon] of LAND as [number, number][]) {
		const sx = 1 / Math.max(0.18, Math.cos(lat * RAD));
		for (const wrap of [-TW, 0, TW]) {
			const x = px(lon) + wrap;
			if (x < -40 || x > TW + 40) continue;
			ax.beginPath();
			ax.ellipse(x, py(lat), r0 * sx, r0, 0, 0, Math.PI * 2);
			ax.fill();
		}
	}
	const b = mk(TW, TH);
	const bx = b.getContext('2d')!;
	bx.filter = 'blur(5px)';
	bx.drawImage(a, 0, 0);
	const landD = bx.getImageData(0, 0, TW, TH).data;
	const land = new Float32Array(TW * TH);
	// the samples are ~2° apart, so the coast is drawn by noise: a fractal edge instead of a row of discs
	for (let y = 0; y < TH; y++) {
		const la = (90 - ((y + 0.5) / TH) * 180) * RAD;
		const cl = Math.cos(la);
		const sl = Math.sin(la);
		for (let x = 0; x < TW; x++) {
			const lo = (((x + 0.5) / TW) * 360 - 180) * RAD;
			const X = cl * Math.sin(lo);
			const Z = cl * Math.cos(lo);
			const v = landD[(y * TW + x) * 4] / 255;
			const nz = v > 0.08 && v < 0.92 ? noise3D('k1', X * 22, sl * 22, Z * 22) * 0.17 + noise3D('k2', X * 61, sl * 61, Z * 61) * 0.08 : 0;
			land[y * TW + x] = v + nz;
		}
	}
	const isLand = (lat: number, lon: number) => {
		const x = Math.floor(px(((lon + 540) % 360) - 180)) % TW;
		const y = Math.max(0, Math.min(TH - 1, Math.floor(py(lat))));
		return land[y * TW + x] > 0.45;
	};
	// night lights: clusters around metro areas, a faint rural scatter, nothing on the sea
	const L = mk(TW, TH);
	const lx = L.getContext('2d')!;
	lx.fillStyle = '#000';
	lx.fillRect(0, 0, TW, TH);
	lx.globalCompositeOperation = 'lighter';
	const dot = (lat: number, lon: number, rr: number, al: number) => {
		if (!isLand(lat, lon)) return;
		const sx = 1 / Math.max(0.25, Math.cos(lat * RAD));
		lx.fillStyle = `rgba(255,255,255,${al})`;
		lx.beginPath();
		lx.ellipse(px(((lon + 540) % 360) - 180), py(lat), rr * sx, rr, 0, 0, Math.PI * 2);
		lx.fill();
	};
	let seed = 1;
	const R = () => rand(seed++ * 1.618);
	for (const [la, lo, w] of CITIES) {
		const n = Math.round(30 + w * 34);
		const sg = 0.16 + w * 0.06;
		dot(la, lo, 0.9 + w * 0.09, 0.95);
		for (let k = 0; k < n; k++) {
			const u = Math.max(1e-6, R());
			const g = Math.sqrt(-2 * Math.log(u)) * sg;
			const th = R() * Math.PI * 2;
			const dd = g * (k % 4 === 0 ? 2.4 : 1);
			dot(la + Math.sin(th) * dd, lo + (Math.cos(th) * dd) / Math.max(0.3, Math.cos(la * RAD)), 0.4 + R() * 0.55, (0.3 + 0.6 * R()) * Math.exp(-dd / (sg * 3.2)));
		}
	}
	for (const [lat, lon] of LAND as [number, number][]) {
		let dens = 0;
		for (const [la, lo, w] of CITIES) {
			const dl = Math.abs(lat - la);
			if (dl > 14) continue;
			const dn = (((lon - lo + 540) % 360) - 180) * Math.cos(lat * RAD);
			dens += w * gauss(Math.hypot(dl, dn), 4.2);
		}
		const n = Math.min(10, Math.floor(dens * 1.4));
		for (let k = 0; k < n; k++) dot(lat + (R() - 0.5) * 2.2, lon + (R() - 0.5) * 2.2, 0.5 + R() * 0.5, 0.12 + 0.3 * R());
	}
	const L2 = mk(TW, TH);
	const l2 = L2.getContext('2d')!;
	l2.drawImage(L, 0, 0);
	l2.globalCompositeOperation = 'lighter';
	l2.filter = 'blur(2px)';
	l2.globalAlpha = 0.75;
	l2.drawImage(L, 0, 0);
	const ld = l2.getImageData(0, 0, TW, TH).data;
	const lights = new Float32Array(TW * TH);
	for (let i = 0; i < TW * TH; i++) lights[i] = Math.min(1.6, ld[i * 4] / 255);
	// clouds: fractal noise on the sphere (no seam), more of them away from the subtropical highs
	const cloud = new Float32Array(CW * CH);
	const tint = new Uint8ClampedArray(CW * CH * 3);
	for (let y = 0; y < CH; y++) {
		const lat = 90 - ((y + 0.5) / CH) * 180;
		const cl = Math.cos(lat * RAD);
		const sl = Math.sin(lat * RAD);
		const band = 0.5 + 0.28 * Math.cos(lat * RAD * 4.2) - 0.18 * gauss(Math.abs(lat) - 25, 7);
		for (let x = 0; x < CW; x++) {
			const lon = ((x + 0.5) / CW) * 360 - 180;
			const X = cl * Math.sin(lon * RAD);
			const Z = cl * Math.cos(lon * RAD);
			const wx = noise3D('w', X * 1.6, sl * 1.6, Z * 1.6) * 0.35;
			let f = 0;
			let amp = 0.5;
			let fr = 2.6;
			for (let o = 0; o < 6; o++) {
				f += amp * Math.abs(noise3D('c' + o, X * fr + wx, sl * fr * 1.4, Z * fr - wx)) * (o === 0 ? 1 : 1.15);
				amp *= 0.52;
				fr *= 2.1;
			}
			cloud[y * CW + x] = f + band * 0.42;
			// land colour by dryness and latitude
			const dry = dryAt(lat, lon);
			const nz = 0.5 + 0.5 * noise3D('t', X * 9, sl * 9, Z * 9);
			const ice = clamp01((Math.abs(lat) - (lat > 0 ? 66 : 62)) / 6) + 0.95 * clamp01(1.7 * Math.exp(-(((lat - 74) / 10) ** 2) - (((lon + 41) / 17) ** 2)) - 0.25);
			let r = mix(46, 92, nz * 0.6);
			let g = mix(70, 96, nz * 0.5);
			let bb = mix(36, 52, nz * 0.5);
			r = mix(r, mix(172, 206, nz), dry);
			g = mix(g, mix(134, 168, nz), dry);
			bb = mix(bb, mix(88, 118, nz), dry);
			const ic = clamp01(ice);
			r = mix(r, 204, ic);
			g = mix(g, 214, ic);
			bb = mix(bb, 224, ic);
			const k = (y * CW + x) * 3;
			tint[k] = r;
			tint[k + 1] = g;
			tint[k + 2] = bb;
		}
	}
	return {land, lights, cloud, tint};
}
const tex = () => (TEX ??= buildTex());

/* ============================================================ the Earth: view + projection */

/** How the planet is seen: centre (cx, cy) and radius r in frame px, the point at the disc centre (lat0, lon0),
 *  the planet's own turn (spin°), and the sun (az° in the picture plane, 0 = from the right; el° toward the viewer). */
export type EarthView = {cx: number; cy: number; r: number; lat0: number; lon0: number; spin?: number; sunAz?: number; sunEl?: number};

export type V3 = {x: number; y: number; z: number};
/** world (Earth-centred, y = north pole, radius 1 = the Earth) → view (x right, y up, z toward the viewer) */
export const toView = (p: V3, e: EarthView): V3 => {
	const b = e.lon0 * RAD;
	const a = e.lat0 * RAD;
	const x1 = p.x * Math.cos(b) - p.z * Math.sin(b);
	const z1 = p.x * Math.sin(b) + p.z * Math.cos(b);
	return {x: x1, y: p.y * Math.cos(a) - z1 * Math.sin(a), z: p.y * Math.sin(a) + z1 * Math.cos(a)};
};
/** a place on the turning planet → world vector (alt in Earth radii above the surface) */
export const geo = (lat: number, lon: number, spin = 0, alt = 0): V3 => {
	const R = 1 + alt;
	const la = lat * RAD;
	const lo = (lon + spin) * RAD;
	return {x: R * Math.cos(la) * Math.sin(lo), y: R * Math.sin(la), z: R * Math.cos(la) * Math.cos(lo)};
};
/** world → frame px; `vis` is false behind the planet */
export const project = (p: V3, e: EarthView) => {
	const v = toView(p, e);
	const d2 = v.x * v.x + v.y * v.y;
	return {x: e.cx + e.r * v.x, y: e.cy - e.r * v.y, z: v.z, vis: v.z > 0 || d2 > 1};
};
export const sunVec = (e: EarthView): V3 => {
	const az = (e.sunAz ?? 0) * RAD;
	const el = (e.sunEl ?? 0) * RAD;
	return {x: Math.cos(el) * Math.cos(az), y: Math.cos(el) * Math.sin(az), z: Math.sin(el)};
};
export const v3 = (x: number, y: number, z: number): V3 => ({x, y, z});
export const add3 = (a: V3, b: V3): V3 => ({x: a.x + b.x, y: a.y + b.y, z: a.z + b.z});
export const sub3 = (a: V3, b: V3): V3 => ({x: a.x - b.x, y: a.y - b.y, z: a.z - b.z});
export const mul3 = (a: V3, s: number): V3 => ({x: a.x * s, y: a.y * s, z: a.z * s});
export const dot3 = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross3 = (a: V3, b: V3): V3 => ({x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x});
export const len3 = (a: V3) => Math.sqrt(dot3(a, a));
export const norm3 = (a: V3) => mul3(a, 1 / (len3(a) || 1));
export const lerp3 = (a: V3, b: V3, t: number) => add3(a, mul3(sub3(b, a), t));

const sampleB = (arr: Float32Array, W: number, H: number, u: number, v: number) => {
	const x = u * W - 0.5;
	const y = Math.max(0, Math.min(H - 1.001, v * H - 0.5));
	const x0 = Math.floor(x);
	const y0 = Math.floor(y);
	const fx = x - x0;
	const fy = y - y0;
	const xa = ((x0 % W) + W) % W;
	const xb = (xa + 1) % W;
	const r0 = y0 * W;
	const r1 = r0 + W;
	return (arr[r0 + xa] * (1 - fx) + arr[r0 + xb] * fx) * (1 - fy) + (arr[r1 + xa] * (1 - fx) + arr[r1 + xb] * fx) * fy;
};

/**
 * The planet, lit per pixel: day side (oceans with a sun glint, land, clouds), a soft terminator with a warm twilight,
 * the night side's city lights, and a thin atmosphere on the limb. Drawn on a canvas the size of the frame, so it is
 * sharp at any zoom. `lights` scales the city lights, `res` the canvas resolution (1 = frame px).
 */
export const Earth: React.FC<{e: EarthView; lights?: number; res?: number; dim?: number; clouds?: number}> = ({e, lights = 1, res = 1, dim = 0, clouds = 1}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	const {width, height} = useVideoConfig();
	const W = Math.round(width * res);
	const H = Math.round(height * res);
	useLayoutEffect(() => {
		const cv = ref.current;
		if (!cv) return;
		const ctx = cv.getContext('2d')!;
		const T = tex();
		const img = ctx.createImageData(W, H);
		const d = img.data;
		const cx = e.cx * res;
		const cy = e.cy * res;
		const r = e.r * res;
		const halo = 1.045;
		const S = sunVec(e);
		const Hn = norm3({x: S.x, y: S.y, z: S.z + 1});
		const b = e.lon0 * RAD;
		const a = -e.lat0 * RAD;
		const cb = Math.cos(b);
		const sb = Math.sin(b);
		const ca = Math.cos(a);
		const sa = Math.sin(a);
		const spin = e.spin ?? 0;
		const lg = lights * (1 - dim);
		const yA = Math.max(0, Math.floor(cy - r * halo));
		const yB = Math.min(H - 1, Math.ceil(cy + r * halo));
		for (let py = yA; py <= yB; py++) {
			const ny = (cy - (py + 0.5)) / r;
			const span = halo * halo - ny * ny;
			if (span <= 0) continue;
			const half = Math.sqrt(span) * r;
			const xA = Math.max(0, Math.floor(cx - half));
			const xB = Math.min(W - 1, Math.ceil(cx + half));
			for (let px = xA; px <= xB; px++) {
				const nx = (px + 0.5 - cx) / r;
				const rr = nx * nx + ny * ny;
				const k = (py * W + px) * 4;
				if (rr > 1) {
					// the atmosphere just outside the limb, brighter where the sun is behind it
					const q = Math.sqrt(rr);
					if (q > halo) continue;
					const t = (q - 1) / (halo - 1);
					const facing = clamp01(((nx / q) * S.x + (ny / q) * S.y) * 0.7 + 0.45 + S.z * 0.2);
					const al = (1 - t) * (1 - t) * (0.12 + 0.88 * facing) * (1 - dim);
					d[k] = 96;
					d[k + 1] = 158;
					d[k + 2] = 255;
					d[k + 3] = Math.round(al * 235);
					continue;
				}
				const nz = Math.sqrt(1 - rr);
				// view → world
				const y1 = ny * ca - nz * sa;
				const z1 = ny * sa + nz * ca;
				const wx = nx * cb + z1 * sb;
				const wz = -nx * sb + z1 * cb;
				const lat = Math.asin(Math.max(-1, Math.min(1, y1)));
				let lon = Math.atan2(wx, wz) / RAD - spin;
				lon = ((((lon + 180) % 360) + 360) % 360) - 180;
				const u = (lon + 180) / 360;
				const vv = (90 - lat / RAD) / 180;
				const lr = sampleB(T.land, TW, TH, u, vv);
				const lq = clamp01((lr - 0.44) / 0.07);
				const ld = lq * lq * (3 - 2 * lq);
				const cr = clamp01((sampleB(T.cloud, CW, CH, u, vv) - 0.6) / 0.3);
				const cl = cr * cr * (3 - 2 * cr) * 0.88 * clouds;
				const li = ld > 0.05 ? sampleB(T.lights, TW, TH, u, vv) : 0;
				const ti = (Math.min(CH - 1, Math.floor(vv * CH)) * CW + Math.min(CW - 1, Math.floor(u * CW))) * 3;
				const lam = nx * S.x + ny * S.y + nz * S.z;
				const lit = Math.max(0, lam);
				const day = clamp01((lam + 0.06) / 0.26);
				const twi = Math.exp(-((lam - 0.02) * (lam - 0.02)) / 0.006);
				// day surface
				const ol = Math.pow(lit, 0.8);
				let R = mix(6 + 18 * ol, T.tint[ti] * (0.07 + 0.93 * lit), ld);
				let G = mix(20 + 60 * ol, T.tint[ti + 1] * (0.07 + 0.93 * lit), ld);
				let B = mix(48 + 108 * ol, T.tint[ti + 2] * (0.07 + 0.93 * lit), ld);
				// sun glint on open water
				const sp = nx * Hn.x + ny * Hn.y + nz * Hn.z;
				if (sp > 0.9) {
					const g = Math.pow(sp, 90) * (1 - ld) * (1 - cl) * 120;
					R += g;
					G += g * 0.95;
					B += g * 0.85;
				}
				// clouds
				const cw = 0.04 + 0.96 * lit;
				R = mix(R, 238 * cw, cl);
				G = mix(G, 242 * cw, cl);
				B = mix(B, 248 * cw, cl);
				// twilight warmth
				R += twi * 70 * (0.4 + cl);
				G += twi * 30 * (0.4 + cl);
				B += twi * 6;
				// night side: city lights under the clouds
				const n = 1 - day;
				const L = li * lg * (1 - 0.7 * cl) * n;
				const nr = 4 + ld * 3 + cl * 7 + L * 255 + Math.max(0, L - 0.55) * 160;
				const ng = 8 + ld * 2 + cl * 9 + L * 178 + Math.max(0, L - 0.55) * 150;
				const nb = 20 - ld * 6 + cl * 13 + L * 92 + Math.max(0, L - 0.55) * 120;
				R = mix(R, nr, n);
				G = mix(G, ng, n);
				B = mix(B, nb, n);
				// limb: the blue of the atmosphere seen edge-on
				const limb = Math.pow(1 - nz, 2.4);
				const af = 0.18 + 0.82 * clamp01(lam * 1.4 + 0.45);
				R += limb * 70 * af;
				G += limb * 120 * af;
				B += limb * 210 * af;
				const dm = 1 - dim;
				d[k] = R * dm;
				d[k + 1] = G * dm;
				d[k + 2] = B * dm;
				d[k + 3] = 255;
			}
		}
		ctx.putImageData(img, 0, 0);
	});
	return <canvas ref={ref} width={W} height={H} style={{position: 'absolute', left: 0, top: 0, width, height}} />;
};

/* ============================================================ orbits, satellites in 3D */

/** a circular orbit (display radius a, in Earth radii), inclination i°, node Ω°, argument u° → world */
export const orbitPos = (a: number, i: number, om: number, u: number): V3 => {
	const I = i * RAD;
	const O = om * RAD;
	const U = u * RAD;
	const cu = Math.cos(U);
	const su = Math.sin(U);
	return {x: a * (Math.cos(O) * cu - Math.sin(O) * su * Math.cos(I)), y: a * su * Math.sin(I), z: a * (Math.sin(O) * cu + Math.cos(O) * su * Math.cos(I))};
};

/** the 24-slot constellation: six planes 60° apart, inclined 55°, four satellites each (display radius `a`) */
export const constellation = (g: number, a = 2.1, speed = 3.2) => {
	const out: {p: V3; plane: number; k: number}[] = [];
	for (let pl = 0; pl < 6; pl++) for (let j = 0; j < 4; j++) out.push({p: orbitPos(a, 55, pl * 60 + 12, j * 90 + pl * 22 + g * speed), plane: pl, k: pl * 4 + j});
	return out;
};

/** an orbit drawn as a path in frame px: the arc behind the planet is hidden, the far half dimmer */
export const OrbitPath: React.FC<{e: EarthView; a: number; i: number; om: number; p?: number; color?: string; width?: number; op?: number; from?: number}> = ({e, a, i, om, p = 1, color = 'rgba(190,210,255,1)', width = 2, op = 0.5, from = 0}) => {
	if (p <= 0) return null;
	const segs: React.ReactNode[] = [];
	const N = 120;
	let prev: ReturnType<typeof project> | null = null;
	for (let s = 0; s <= Math.round(N * p); s++) {
		const q = project(orbitPos(a, i, om, from + (s / N) * 360), e);
		if (prev && q.vis && prev.vis) {
			const front = (q.z + prev.z) / 2 > 0;
			segs.push(<line key={s} x1={prev.x} y1={prev.y} x2={q.x} y2={q.y} stroke={color} strokeOpacity={op * (front ? 1 : 0.4)} strokeWidth={width} strokeLinecap="round" />);
		}
		prev = q;
	}
	return <g>{segs}</g>;
};

/* ============================================================ a GPS satellite (lit, drawn in code) */

const CRINKLE = Array.from({length: 14}, (_, i) => {
	const pts: string[] = [];
	let x = -38 + rand(i * 3.1) * 76;
	let y = -42 + rand(i * 5.7) * 30;
	for (let k = 0; k < 5; k++) {
		pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
		x += (rand(i * 7 + k) - 0.5) * 18;
		y += 6 + rand(i * 11 + k) * 9;
	}
	return pts.join(' ');
});

/**
 * A GPS satellite: a gold-foil bus, an Earth-facing panel of helix antennas, two solar wings on a yoke. Lit from the
 * left; `glint` slides a sun sheen across the wings. Centre (0,0) in its own units; `s` scales (wingspan ≈ 430·s).
 */
export const GpsSat: React.FC<{x: number; y: number; s?: number; rot?: number; id: string; glint?: number; tilt?: number; op?: number; blur?: number}> = ({x, y, s = 1, rot = 0, id, glint = 0.3, tilt = 1, op = 1, blur = 0}) => (
	<g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rot.toFixed(2)}) scale(${s.toFixed(4)})`} opacity={op} style={{filter: blur > 0.2 ? `blur(${blur}px)` : undefined}}>
		<defs>
			<linearGradient id={`${id}-cell`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#24427F" />
				<stop offset="0.45" stopColor="#132650" />
				<stop offset="1" stopColor="#0A142D" />
			</linearGradient>
			<linearGradient id={`${id}-gl`} x1="0" y1="0" x2="1" y2="0.3">
				<stop offset={Math.max(0, glint - 0.18)} stopColor="#fff" stopOpacity="0" />
				<stop offset={glint} stopColor="#DCE8FF" stopOpacity="0.55" />
				<stop offset={Math.min(1, glint + 0.18)} stopColor="#fff" stopOpacity="0" />
			</linearGradient>
			<linearGradient id={`${id}-foil`} x1="0" y1="0" x2="1" y2="1">
				<stop offset="0" stopColor="#F6D98A" />
				<stop offset="0.28" stopColor="#C8922E" />
				<stop offset="0.55" stopColor="#E9BF5A" />
				<stop offset="0.8" stopColor="#8A5E1B" />
				<stop offset="1" stopColor="#5C3B0D" />
			</linearGradient>
			<linearGradient id={`${id}-met`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#E8ECF2" />
				<stop offset="1" stopColor="#7C848F" />
			</linearGradient>
		</defs>
		{[-1, 1].map((side) => (
			<g key={side} transform={`scale(1 ${tilt.toFixed(3)})`}>
				<rect x={side < 0 ? -214 : 54} y={-31} width={160} height={62} rx={3} fill={`url(#${id}-cell)`} stroke="#AEB7C4" strokeWidth={2.2} />
				{[1, 2, 3, 4, 5].map((k) => (
					<line key={k} x1={side < 0 ? -214 + k * 26.7 : 54 + k * 26.7} y1={-31} x2={side < 0 ? -214 + k * 26.7 : 54 + k * 26.7} y2={31} stroke="#6E86B8" strokeOpacity={0.55} strokeWidth={1.2} />
				))}
				<line x1={side < 0 ? -214 : 54} y1={0} x2={side < 0 ? -54 : 214} y2={0} stroke="#6E86B8" strokeOpacity={0.5} strokeWidth={1.2} />
				<rect x={side < 0 ? -214 : 54} y={-31} width={160} height={62} rx={3} fill={`url(#${id}-gl)`} />
				<rect x={side < 0 ? -54 : 40} y={-3.5} width={14} height={7} fill={`url(#${id}-met)`} />
			</g>
		))}
		{/* bus: top face, side face, front face in gold foil */}
		<path d="M -40 -44 L -28 -56 L 50 -56 L 40 -44 Z" fill="#F3DA95" />
		<path d="M 40 -44 L 50 -56 L 50 34 L 40 46 Z" fill="#7E5517" />
		<rect x={-40} y={-44} width={80} height={90} fill={`url(#${id}-foil)`} />
		{CRINKLE.map((pts, i) => (
			<polyline key={i} points={pts} fill="none" stroke={i % 3 ? '#FFF0BE' : '#6B4610'} strokeOpacity={i % 3 ? 0.45 : 0.5} strokeWidth={1.3} />
		))}
		<line x1={-40} y1={-44} x2={-40} y2={46} stroke="#FFF6D6" strokeWidth={2.4} strokeOpacity={0.85} />
		<line x1={-40} y1={-44} x2={40} y2={-44} stroke="#FFF6D6" strokeWidth={1.6} strokeOpacity={0.7} />
		{/* Earth-facing antenna panel */}
		<rect x={-36} y={46} width={72} height={13} rx={2} fill="#D9DEE6" stroke="#8D95A1" strokeWidth={1.2} />
		{[-26, -13, 0, 13, 26].map((ax) => (
			<g key={ax}>
				<rect x={ax - 3.2} y={59} width={6.4} height={13} rx={2} fill="#EEF1F5" stroke="#9AA2AE" strokeWidth={0.8} />
				<circle cx={ax} cy={73} r={3.6} fill="#C9CFD8" />
			</g>
		))}
		<rect x={-10} y={-70} width={20} height={14} rx={3} fill="#D4D9E1" stroke="#8D95A1" strokeWidth={1} />
	</g>
);

/* ============================================================ a city at night, seen from above (km space) */

type CityLights = {x: Float32Array; y: Float32Array; b: Float32Array; c: Uint8Array; n: number};
let CITY: CityLights | null = null;
export const RIVER = (x: number) => 2.2 * Math.sin(x * 0.21 + 0.6) + 0.9 * Math.sin(x * 0.53) - 1.2;
type Road = {pts: [number, number][]; cls: number};
let ROADS: Road[] | null = null;
/** the road network (km): radial highways, ring roads, a dense street grid downtown, towns along the highways */
export const cityRoads = (): Road[] => {
	if (ROADS) return ROADS;
	const out: Road[] = [];
	for (let i = 0; i < 8; i++) {
		const a0 = (i / 8) * Math.PI * 2 + 0.3 + (rand(i * 4.4) - 0.5) * 0.3;
		const pts: [number, number][] = [];
		for (let k = 0; k <= 60; k++) {
			const r = 0.4 + k * 0.5;
			const a = a0 + Math.sin(r * 0.11 + i) * 0.12;
			pts.push([Math.cos(a) * r, Math.sin(a) * r]);
		}
		out.push({pts, cls: 0});
	}
	for (const R of [3.4, 8.5, 15.5]) {
		const pts: [number, number][] = [];
		for (let k = 0; k <= 160; k++) {
			const a = (k / 160) * Math.PI * 2;
			const rr = R * (1 + 0.07 * Math.sin(a * 3 + R));
			pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.92]);
		}
		out.push({pts, cls: R < 4 ? 1 : 0});
	}
	// street grids, slightly rotated and bent per district, clipped to an irregular blob (no square waffles)
	let gid = 0;
	const grid = (cx: number, cy: number, half: number, step: number, rot: number, cls: number) => {
		const c = Math.cos(rot);
		const s = Math.sin(rot);
		const id = 'd' + gid++;
		const inside = (lx: number, ly: number) => {
			const r = Math.hypot(lx, ly) / half;
			const a = Math.atan2(ly, lx);
			return r < 0.72 + 0.34 * noise2D(id, Math.cos(a) * 1.4, Math.sin(a) * 1.4);
		};
		const put = (lx: number, ly: number): [number, number] => {
			const bx = lx + 0.06 * half * Math.sin(ly * (2.2 / half) + gid);
			const by = ly + 0.06 * half * Math.sin(lx * (1.9 / half) - gid);
			return [cx + bx * c - by * s, cy + bx * s + by * c];
		};
		for (let u = -half; u <= half + 1e-6; u += step)
			for (const dir of [0, 1]) {
				let pts: [number, number][] = [];
				for (let w = -half; w <= half + 1e-6; w += step / 2) {
					const lx = dir ? u : w;
					const ly = dir ? w : u;
					if (inside(lx, ly)) pts.push(put(lx, ly));
					else if (pts.length) {
						if (pts.length > 1) out.push({pts, cls});
						pts = [];
					}
				}
				if (pts.length > 1) out.push({pts, cls});
			}
	};
	grid(0, 0, 3.2, 0.32, 0.12, 2);
	grid(-5.5, 2.5, 2.2, 0.36, -0.2, 3);
	grid(5.2, -3.4, 2.4, 0.38, 0.35, 3);
	grid(4.6, 4.8, 2.0, 0.4, -0.05, 3);
	grid(-4.4, -5.0, 2.0, 0.4, 0.5, 3);
	for (let i = 0; i < 16; i++) {
		const a = rand(i * 9.1) * Math.PI * 2;
		const r = 10 + rand(i * 3.3) * 16;
		grid(Math.cos(a) * r, Math.sin(a) * r, 0.7 + rand(i * 2.7) * 1.2, 0.34, rand(i) * 1.5, 3);
	}
	ROADS = out;
	return out;
};
const cityLights = (): CityLights => {
	if (CITY) return CITY;
	const xs: number[] = [];
	const ys: number[] = [];
	const bs: number[] = [];
	const cs: number[] = [];
	let sd = 3;
	for (const road of cityRoads()) {
		const sp = road.cls === 0 ? 0.07 : road.cls === 1 ? 0.08 : 0.06;
		for (let k = 1; k < road.pts.length; k++) {
			const [x0, y0] = road.pts[k - 1];
			const [x1, y1] = road.pts[k];
			const L = Math.hypot(x1 - x0, y1 - y0);
			const n = Math.max(1, Math.round(L / sp));
			for (let j = 0; j < n; j++) {
				const t = j / n;
				const x = mix(x0, x1, t);
				const y = mix(y0, y1, t);
				if (Math.abs(y - RIVER(x)) < 0.32 && road.cls > 1) continue;
				const r = Math.hypot(x, y);
				const fall = road.cls === 0 ? 0.55 + 0.45 * Math.exp(-r / 22) : Math.exp(-r / (road.cls === 2 ? 9 : 14));
				const b = fall * (road.cls === 0 ? 1 : road.cls === 1 ? 0.85 : 0.6) * (0.65 + 0.35 * rand(sd++));
				if (b < 0.06) continue;
				xs.push(x + (rand(sd++) - 0.5) * 0.02);
				ys.push(y + (rand(sd++) - 0.5) * 0.02);
				bs.push(b);
				cs.push(rand(sd++) < (road.cls === 2 ? 0.25 : 0.08) ? 1 : 0);
			}
		}
	}
	CITY = {x: Float32Array.from(xs), y: Float32Array.from(ys), b: Float32Array.from(bs), c: Uint8Array.from(cs), n: xs.length};
	return CITY;
};

/** The city at night from above. (cx, cy) = frame px of the city centre, k = px per km. */
export const CityNight: React.FC<{cx: number; cy: number; k: number; op?: number; res?: number}> = ({cx, cy, k, op = 1, res = 1}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	const {width, height} = useVideoConfig();
	const W = Math.round(width * res);
	const H = Math.round(height * res);
	useLayoutEffect(() => {
		const cv = ref.current;
		if (!cv) return;
		const ctx = cv.getContext('2d')!;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, W, H);
		const C = cityLights();
		const kk = k * res;
		const ox = cx * res;
		const oy = cy * res;
		// the ground: a faint glow under the city, the river darker
		const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, 26 * kk);
		g.addColorStop(0, 'rgba(70,46,22,0.55)');
		g.addColorStop(0.4, 'rgba(34,24,14,0.35)');
		g.addColorStop(1, 'rgba(10,10,12,0)');
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, W, H);
		ctx.strokeStyle = 'rgba(8,14,26,0.95)';
		ctx.lineWidth = Math.max(2, 0.5 * kk);
		ctx.beginPath();
		for (let x = -40; x <= 40; x += 0.25) {
			const X = ox + x * kk;
			const Y = oy + RIVER(x) * kk;
			if (x === -40) ctx.moveTo(X, Y);
			else ctx.lineTo(X, Y);
		}
		ctx.stroke();
		const r = Math.max(0.6, Math.min(3.2, kk * 0.022));
		for (let i = 0; i < C.n; i++) {
			const X = ox + C.x[i] * kk;
			const Y = oy + C.y[i] * kk;
			if (X < -10 || Y < -10 || X > W + 10 || Y > H + 10) continue;
			const b = C.b[i];
			ctx.fillStyle = C.c[i] ? `rgba(225,236,255,${Math.min(1, b * 1.1)})` : `rgba(255,${Math.round(168 + 50 * b)},${Math.round(80 + 40 * b)},${Math.min(1, b * 1.15)})`;
			ctx.fillRect(X - r, Y - r, r * 2, r * 2);
		}
		// glow
		ctx.globalCompositeOperation = 'lighter';
		ctx.filter = `blur(${Math.max(3, Math.min(14, kk * 0.06)) * res}px)`;
		ctx.globalAlpha = 0.85;
		ctx.drawImage(cv, 0, 0);
		ctx.filter = 'none';
		ctx.globalAlpha = 1;
		ctx.globalCompositeOperation = 'source-over';
	});
	return <canvas ref={ref} width={W} height={H} style={{position: 'absolute', left: 0, top: 0, width, height, opacity: clamp01(op)}} />;
};

/** The blue dot of a maps app: a white-rimmed blue disc with a soft accuracy halo. Frame px. */
export const BlueDot: React.FC<{x: number; y: number; size?: number; p?: number; halo?: number; t?: number; color?: string}> = ({x, y, size = 34, p = 1, halo = 1, t = 0, color = '#2F7BFF'}) => {
	if (p <= 0) return null;
	const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
	const sc = mix(0.4, 1, E.back(clamp01(p)));
	return (
		<div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, opacity: clamp01(p * 2)}}>
			<div style={{position: 'absolute', left: -size * 2.2 * halo, top: -size * 2.2 * halo, width: size * 4.4 * halo, height: size * 4.4 * halo, borderRadius: '50%', background: `radial-gradient(circle, rgba(47,123,255,${0.32 + 0.12 * pulse}) 0%, rgba(47,123,255,0.12) 45%, rgba(47,123,255,0) 70%)`}} />
			<div style={{position: 'absolute', left: (-size / 2) * sc, top: (-size / 2) * sc, width: size * sc, height: size * sc, borderRadius: '50%', background: color, border: `${size * 0.14 * sc}px solid #fff`, boxSizing: 'border-box', boxShadow: '0 2px 10px rgba(0,0,0,0.6)'}} />
		</div>
	);
};

/** A dark-mode maps screen: the same road network as lines, the blue dot at the centre. In phone-screen px. */
export const MapScreen: React.FC<{w: number; h: number; k?: number; ox?: number; oy?: number; t?: number; grey?: number; dx?: number; dy?: number; dot?: number; children?: React.ReactNode}> = ({w, h, k = 46, ox = 0.6, oy = -0.4, t = 0, grey = 0, dx = 0, dy = 0, dot = 1, children}) => {
	const roads = cityRoads();
	const path = (cls: number) =>
		roads
			.filter((r) => r.cls === cls)
			.map((r) => r.pts.map(([x, y], i) => `${i ? 'L' : 'M'} ${(w / 2 + (x - ox) * k).toFixed(1)} ${(h * 0.52 + (y - oy) * k).toFixed(1)}`).join(' '))
			.join(' ');
	const rv: string[] = [];
	for (let x = -12; x <= 12; x += 0.2) rv.push(`${x === -12 ? 'M' : 'L'} ${(w / 2 + (x - ox) * k).toFixed(1)} ${(h * 0.52 + (RIVER(x) - oy) * k).toFixed(1)}`);
	// close in (street level) the map gets city blocks and wider streets; far out it is just the road network
	const near = clamp01((k - 120) / 200);
	const cell = 0.11 * k;
	const ax = w / 2 - ox * k;
	const ay = h * 0.52 - oy * k;
	return (
		<div style={{position: 'absolute', inset: 0, background: '#1B1E24', filter: grey ? `saturate(${1 - 0.85 * grey}) brightness(${1 - 0.08 * grey})` : undefined}}>
			<svg width={w} height={h} style={{position: 'absolute', left: 0, top: 0}}>
				<rect x={0} y={0} width={w} height={h} fill="#1C1F25" />
				{near > 0 && (
					<>
						<defs>
							<pattern id="map-blocks" width={cell} height={cell} patternUnits="userSpaceOnUse" patternTransform={`translate(${ax} ${ay}) rotate(6.9)`}>
								<rect x={cell * 0.09} y={cell * 0.09} width={cell * 0.82} height={cell * 0.82} rx={cell * 0.05} fill="#262A32" />
							</pattern>
						</defs>
						<rect x={0} y={0} width={w} height={h} fill="url(#map-blocks)" opacity={near} />
						{[
							[-0.55, -0.42, 0.26, 0.18],
							[0.42, 0.36, 0.2, 0.3],
							[-0.2, 0.62, 0.34, 0.14],
						].map(([x, y, pw, phh], i) => (
							<rect key={i} x={ax + x * k} y={ay + y * k} width={pw * k} height={phh * k} rx={0.03 * k} fill="#1F2D25" opacity={near} transform={`rotate(6.9 ${ax} ${ay})`} />
						))}
					</>
				)}
				<path d={rv.join(' ')} fill="none" stroke="#1F3550" strokeWidth={k * mix(0.42, 0.15, near)} strokeLinecap="round" />
				<path d={path(3)} fill="none" stroke="#2C3039" strokeWidth={mix(2, 0.03 * k, near)} />
				<path d={path(2)} fill="none" stroke="#3A3F4A" strokeWidth={mix(2.4, 0.034 * k, near)} />
				<path d={path(1)} fill="none" stroke="#4A505C" strokeWidth={mix(5, 0.05 * k, near)} />
				<path d={path(0)} fill="none" stroke="#6B5A3A" strokeWidth={mix(6.5, 0.06 * k, near)} />
			</svg>
			{children}
			<BlueDot x={w / 2 + dx * k} y={h * 0.52 + dy * k} size={w * 0.07} t={t} p={dot} />
		</div>
	);
};

/** A stopwatch app: big running digits, Lap / Stop buttons. In phone-screen px. */
export const StopwatchScreen: React.FC<{w: number; h: number; sec: number; p?: number}> = ({w, h, sec, p = 1}) => {
	const {fonts} = useKit();
	const cs = Math.floor(sec * 100);
	const mm = Math.floor(cs / 6000);
	const ss = Math.floor((cs % 6000) / 100);
	const cc = cs % 100;
	return (
		<div style={{position: 'absolute', inset: 0, background: '#000', opacity: clamp01(p * 1.5)}}>
			<div style={{position: 'absolute', left: 0, right: 0, top: h * 0.26, textAlign: 'center', fontFamily: fonts.ui, fontWeight: 300, fontSize: w * 0.215, color: '#fff', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em'}}>
				{`${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')},${String(cc).padStart(2, '0')}`}
			</div>
			{[
				['Lap', '#333336', '#fff', 0.24],
				['Stop', '#3A1414', '#FF5A4E', 0.76],
			].map(([label, bg, fg, fx]) => (
				<div key={label as string} style={{position: 'absolute', left: w * (fx as number), top: h * 0.56, width: w * 0.27, height: w * 0.27, transform: 'translate(-50%, -50%)', borderRadius: '50%', background: bg as string, boxShadow: `0 0 0 ${w * 0.008}px #000, 0 0 0 ${w * 0.014}px ${bg as string}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.ui, fontSize: w * 0.055, color: fg as string}}>
					{label as string}
				</div>
			))}
			<div style={{position: 'absolute', left: w * 0.08, right: w * 0.08, top: h * 0.7, borderTop: '1px solid #2a2a2c'}} />
			<div style={{position: 'absolute', left: 0, right: 0, bottom: h * 0.06, display: 'flex', justifyContent: 'space-around', fontFamily: fonts.ui, fontSize: w * 0.034, color: '#8e8e93'}}>
				{['World Clock', 'Alarms', 'Stopwatch', 'Timers'].map((s) => (
					<span key={s} style={{color: s === 'Stopwatch' ? '#FF9F0A' : undefined}}>
						{s}
					</span>
				))}
			</div>
		</div>
	);
};

/* ============================================================ the field at night (a world-px SVG group) */

const STARS = Array.from({length: 150}, (_, i) => ({x: -400 + rand(i * 2.1) * 1880, y: -300 + rand(i * 5.3) * 1700, r: 0.8 + rand(i * 7.7) ** 3 * 2.6, a: 0.25 + rand(i * 1.9) * 0.6, ph: rand(i * 3.7) * 6}));
export const Stars: React.FC<{t: number; op?: number; maxY?: number}> = ({t, op = 1, maxY = 99999}) => (
	<g opacity={op}>
		{STARS.filter((s) => s.y < maxY).map((s, i) => (
			<circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#E8EEFF" opacity={s.a * (0.65 + 0.35 * Math.sin(t * 1.3 + s.ph))} />
		))}
	</g>
);

/** a dark field in perspective: horizon at hy, the near edge at y1; grid lines converge, grass tufts in front */
export const FieldGround: React.FC<{id: string; hy: number; y1: number; cx: number; t: number}> = ({id, hy, y1, cx, t}) => {
	const lines: React.ReactNode[] = [];
	const depth = (k: number) => hy + (y1 - hy) / Math.pow(1.38, k);
	for (let k = 0; k < 14; k++) {
		const y = depth(k);
		lines.push(<line key={`h${k}`} x1={-900} y1={y} x2={1980} y2={y} stroke="#9FB4D8" strokeOpacity={0.05 + 0.13 * ((y - hy) / (y1 - hy))} strokeWidth={1.6} />);
	}
	for (let i = -18; i <= 18; i++) {
		const xb = cx + i * 150;
		lines.push(<line key={`v${i}`} x1={cx + (xb - cx) * 0.02} y1={hy} x2={cx + (xb - cx) * 1.6} y2={y1 + 200} stroke="#9FB4D8" strokeOpacity={0.12} strokeWidth={1.6} />);
	}
	const tufts: React.ReactNode[] = [];
	for (let i = 0; i < 110; i++) {
		const d = rand(i * 4.7);
		const y = hy + (y1 + 120 - hy) * Math.pow(d, 1.8);
		const sc = (y - hy) / (y1 - hy);
		const x = cx + (rand(i * 8.1) - 0.5) * 2600 * sc;
		const hgt = 8 + 34 * sc;
		const sway = Math.sin(t * 1.1 + i) * 2 * sc;
		tufts.push(<path key={i} d={`M ${x - 6 * sc} ${y} Q ${x - 3 * sc + sway} ${y - hgt * 0.6} ${x - 8 * sc + sway} ${y - hgt} M ${x} ${y} Q ${x + sway} ${y - hgt * 0.7} ${x + 3 * sc + sway} ${y - hgt * 1.1} M ${x + 5 * sc} ${y} Q ${x + 6 * sc + sway} ${y - hgt * 0.5} ${x + 11 * sc + sway} ${y - hgt * 0.8}`} stroke="#3B4A3E" strokeOpacity={0.35 + 0.4 * sc} strokeWidth={1 + 1.6 * sc} fill="none" strokeLinecap="round" />);
	}
	return (
		<g>
			<defs>
				<linearGradient id={`${id}-gr`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#141B22" />
					<stop offset="1" stopColor="#080A0D" />
				</linearGradient>
				<linearGradient id={`${id}-hz`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#E8A460" stopOpacity="0" />
					<stop offset="0.75" stopColor="#E8A460" stopOpacity="0.16" />
					<stop offset="1" stopColor="#E8A460" stopOpacity="0.02" />
				</linearGradient>
			</defs>
			<rect x={-900} y={hy - 220} width={2880} height={222} fill={`url(#${id}-hz)`} />
			<rect x={-900} y={hy} width={2880} height={y1 - hy + 900} fill={`url(#${id}-gr)`} />
			{lines}
			<line x1={-900} y1={hy} x2={1980} y2={hy} stroke="#C8D2E6" strokeOpacity={0.28} strokeWidth={2} />
			{tufts}
		</g>
	);
};

/** a phone lying screen-up on the ground, seen from a low angle (world px), its screen the map with the blue dot */
export const PhoneOnGround: React.FC<{x: number; y: number; s?: number; id: string; glow?: number}> = ({x, y, s = 1, id, glow = 1}) => (
	<g transform={`translate(${x} ${y}) scale(${s})`}>
		<defs>
			<radialGradient id={`${id}-sh`}>
				<stop offset="0" stopColor="#000" stopOpacity="0.75" />
				<stop offset="1" stopColor="#000" stopOpacity="0" />
			</radialGradient>
			<radialGradient id={`${id}-gw`}>
				<stop offset="0" stopColor="#6FA3FF" stopOpacity={0.35 * glow} />
				<stop offset="1" stopColor="#6FA3FF" stopOpacity="0" />
			</radialGradient>
		</defs>
		<ellipse cx={0} cy={8} rx={120} ry={30} fill={`url(#${id}-sh)`} />
		<ellipse cx={0} cy={-6} rx={190} ry={60} fill={`url(#${id}-gw)`} />
		<path d="M -74 18 L 74 18 L 52 -34 L -52 -34 Z" fill="#2B2E35" stroke="#5A606B" strokeWidth={2} />
		<path d="M -66 13 L 66 13 L 47 -29 L -47 -29 Z" fill="#171A20" />
		<path d="M -66 13 L 66 13 L 47 -29 L -47 -29 Z" fill="#2A3140" opacity={0.6} />
		<path d="M -60 1 L 60 6 M -40 -20 L 50 -12 M -20 13 L -6 -29 M 22 13 L 18 -29" stroke="#4A505C" strokeWidth={2} />
		<ellipse cx={0} cy={-6} rx={9} ry={5} fill="#2F7BFF" stroke="#fff" strokeWidth={2.2} />
		<path d="M -74 18 L 74 18 L 74 23 L -74 23 Z" fill="#1A1C21" />
	</g>
);

/* ============================================================ the signal: wavefronts from a satellite */

/** gold wavefronts expanding from S (world px), drawn as arcs below it; `rate` fronts per second */
export const Wavefronts: React.FC<{sx: number; sy: number; t: number; p: number; maxR: number; rate?: number; speed?: number; spread?: number; width?: number}> = ({sx, sy, t, p, maxR, rate = 1.6, speed = 520, spread = 62, width = 4}) => {
	if (p <= 0) return null;
	const arcs: React.ReactNode[] = [];
	const life = maxR / speed;
	const n = Math.ceil(life * rate) + 1;
	for (let i = 0; i < n; i++) {
		const age = ((t * rate + i) % n) / rate;
		const R = 30 + age * speed;
		if (R > maxR) continue;
		const fade = (1 - R / maxR) * clamp01(age * 4) * p;
		const a0 = ((90 - spread) * Math.PI) / 180;
		const a1 = ((90 + spread) * Math.PI) / 180;
		arcs.push(<path key={i} d={`M ${sx + Math.cos(a0) * R} ${sy + Math.sin(a0) * R} A ${R} ${R} 0 0 1 ${sx + Math.cos(a1) * R} ${sy + Math.sin(a1) * R}`} fill="none" stroke={SIGNAL} strokeOpacity={0.85 * fade} strokeWidth={width} strokeLinecap="round" />);
	}
	return <g style={{filter: `drop-shadow(0 0 10px ${SIGNAL})`}}>{arcs}</g>;
};

/* ============================================================ a stopwatch (lit steel) */

/** A mechanical stopwatch: steel case, crown, black dial with a red sweep hand reading `sec` (60 s per turn, or
 *  `scale` s per turn), a big tabular readout under the dial. Frame px, centred. */
export const Stopwatch: React.FC<{size: number; sec: number; scale?: number; text?: string; color?: string; id: string}> = ({size, sec, scale = 0.1, text, color = '#FF6A3D', id}) => {
	const {fonts} = useKit();
	const r = size / 2;
	const a = -Math.PI / 2 + ((sec / scale) % 1) * Math.PI * 2;
	const sweep = Math.min(0.999, sec / scale);
	return (
		<div style={{position: 'relative', width: size, height: size * 1.18}}>
			<svg width={size} height={size * 1.18} viewBox={`0 ${-size * 0.18} ${size} ${size * 1.18}`} style={{overflow: 'visible'}}>
				<defs>
					<radialGradient id={`${id}-case`} cx="0.35" cy="0.3" r="0.8">
						<stop offset="0" stopColor="#F4F6F9" />
						<stop offset="0.45" stopColor="#A9B0BA" />
						<stop offset="0.8" stopColor="#5D646E" />
						<stop offset="1" stopColor="#2E3238" />
					</radialGradient>
					<radialGradient id={`${id}-dial`} cx="0.45" cy="0.4" r="0.75">
						<stop offset="0" stopColor="#1C1F25" />
						<stop offset="1" stopColor="#07080A" />
					</radialGradient>
					<linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
						<stop offset="0" stopColor="#fff" stopOpacity="0.22" />
						<stop offset="0.4" stopColor="#fff" stopOpacity="0" />
					</linearGradient>
				</defs>
				<ellipse cx={r} cy={size * 1.0} rx={r * 0.9} ry={r * 0.12} fill="#000" opacity={0.55} style={{filter: 'blur(6px)'}} />
				<rect x={r - size * 0.07} y={-size * 0.16} width={size * 0.14} height={size * 0.12} rx={size * 0.025} fill={`url(#${id}-case)`} />
				<rect x={r - size * 0.04} y={-size * 0.05} width={size * 0.08} height={size * 0.08} fill="#8C939D" />
				<g transform={`rotate(38 ${r} ${r})`}>
					<rect x={r - size * 0.03} y={-size * 0.06} width={size * 0.06} height={size * 0.08} rx={size * 0.012} fill={`url(#${id}-case)`} />
				</g>
				<circle cx={r} cy={r} r={r} fill={`url(#${id}-case)`} />
				<circle cx={r} cy={r} r={r * 0.86} fill={`url(#${id}-dial)`} stroke="#1a1c20" strokeWidth={2} />
				{sweep > 0.002 && <path d={`M ${r} ${r} L ${r} ${r - r * 0.78} A ${r * 0.78} ${r * 0.78} 0 ${sweep > 0.5 ? 1 : 0} 1 ${r + Math.cos(-Math.PI / 2 + sweep * Math.PI * 2) * r * 0.78} ${r + Math.sin(-Math.PI / 2 + sweep * Math.PI * 2) * r * 0.78} Z`} fill={color} opacity={0.22} />}
				{Array.from({length: 50}, (_, i) => {
					const t = (i / 50) * Math.PI * 2 - Math.PI / 2;
					const big = i % 5 === 0;
					return <line key={i} x1={r + Math.cos(t) * r * 0.8} y1={r + Math.sin(t) * r * 0.8} x2={r + Math.cos(t) * r * (big ? 0.68 : 0.74)} y2={r + Math.sin(t) * r * (big ? 0.68 : 0.74)} stroke="#E6E9EE" strokeOpacity={big ? 0.95 : 0.5} strokeWidth={big ? size * 0.011 : size * 0.005} strokeLinecap="round" />;
				})}
				<line x1={r - Math.cos(a) * r * 0.14} y1={r - Math.sin(a) * r * 0.14} x2={r + Math.cos(a) * r * 0.76} y2={r + Math.sin(a) * r * 0.76} stroke={color} strokeWidth={size * 0.014} strokeLinecap="round" />
				<circle cx={r} cy={r} r={size * 0.03} fill={color} />
				<circle cx={r} cy={r} r={r * 0.86} fill={`url(#${id}-glass)`} />
			</svg>
			{text && (
				<div style={{position: 'absolute', left: 0, right: 0, top: r + r * 0.28, textAlign: 'center', fontFamily: fonts.mono, fontWeight: 700, fontSize: size * 0.13, color: '#fff', fontVariantNumeric: 'tabular-nums'}}>{text}</div>
			)}
		</div>
	);
};

/* ============================================================ spheres of possible positions */

/** a glassy sphere shell (frame px): soft rim, faint latitude rings, a highlight */
export const Shell: React.FC<{cx: number; cy: number; r: number; p: number; id: string; color?: string; hot?: number; tilt?: number}> = ({cx, cy, r, p, id, color = '#9CC2FF', hot = 0, tilt = 0.32}) => {
	if (p <= 0 || r < 2) return null;
	const R = r * mix(0.05, 1, E.out(clamp01(p)));
	const op = clamp01(p * 2);
	return (
		<g opacity={op}>
			<defs>
				<radialGradient id={`${id}-f`} cx="0.5" cy="0.5" r="0.5">
					<stop offset="0.62" stopColor={color} stopOpacity={0.015} />
					<stop offset="0.92" stopColor={color} stopOpacity={0.09 + 0.08 * hot} />
					<stop offset="1" stopColor={color} stopOpacity={0.22 + 0.12 * hot} />
				</radialGradient>
				<radialGradient id={`${id}-h`} cx="0.32" cy="0.26" r="0.35">
					<stop offset="0" stopColor="#fff" stopOpacity={0.16} />
					<stop offset="1" stopColor="#fff" stopOpacity="0" />
				</radialGradient>
			</defs>
			<circle cx={cx} cy={cy} r={R} fill={`url(#${id}-f)`} />
			{[-0.55, 0, 0.55].map((q) => (
				<ellipse key={q} cx={cx} cy={cy + q * R} rx={R * Math.sqrt(1 - q * q)} ry={R * Math.sqrt(1 - q * q) * tilt} fill="none" stroke={color} strokeOpacity={0.1 + 0.05 * hot} strokeWidth={1.4} />
			))}
			<ellipse cx={cx} cy={cy} rx={R * tilt} ry={R} fill="none" stroke={color} strokeOpacity={0.08} strokeWidth={1.4} />
			<circle cx={cx} cy={cy} r={R} fill={`url(#${id}-h)`} />
			<circle cx={cx} cy={cy} r={R} fill="none" stroke={color} strokeOpacity={0.45 + 0.4 * hot} strokeWidth={2 + hot} />
		</g>
	);
};

/** points of a 3D circle (centre c, normal n, radius r) */
export const circle3 = (c: V3, n: V3, r: number, N = 96) => {
	const a = norm3(Math.abs(n.y) < 0.9 ? cross3(n, v3(0, 1, 0)) : cross3(n, v3(1, 0, 0)));
	const b = cross3(n, a);
	return Array.from({length: N + 1}, (_, i) => {
		const t = (i / N) * Math.PI * 2;
		return add3(c, add3(mul3(a, Math.cos(t) * r), mul3(b, Math.sin(t) * r)));
	});
};
/** the circle where two spheres meet */
export const meet2 = (c1: V3, r1: number, c2: V3, r2: number) => {
	const d = len3(sub3(c2, c1));
	const n = mul3(sub3(c2, c1), 1 / d);
	const x = (d * d - r2 * r2 + r1 * r1) / (2 * d);
	return {c: add3(c1, mul3(n, x)), n, r: Math.sqrt(Math.max(0, r1 * r1 - x * x))};
};

/* ============================================================ the phone's quartz crystal */

/** a quartz crystal in its metal can (HC-49 style) on two legs, lit from the left. Frame px, centred. */
export const QuartzCan: React.FC<{w: number; id: string}> = ({w, id}) => {
	const h = w * 0.42;
	return (
		<svg width={w} height={h * 1.9} viewBox={`0 0 ${w} ${h * 1.9}`} style={{overflow: 'visible'}}>
			<defs>
				<linearGradient id={`${id}-m`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#F7F9FB" />
					<stop offset="0.35" stopColor="#BFC6CF" />
					<stop offset="0.7" stopColor="#7E8792" />
					<stop offset="1" stopColor="#A9B1BB" />
				</linearGradient>
				<linearGradient id={`${id}-s`} x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stopColor="#fff" stopOpacity="0" />
					<stop offset="0.3" stopColor="#fff" stopOpacity="0.55" />
					<stop offset="0.42" stopColor="#fff" stopOpacity="0" />
				</linearGradient>
			</defs>
			<ellipse cx={w / 2} cy={h * 1.86} rx={w * 0.46} ry={h * 0.06} fill="#000" opacity={0.5} />
			<line x1={w * 0.3} y1={h * 1.05} x2={w * 0.3} y2={h * 1.82} stroke="#C9CFD7" strokeWidth={w * 0.025} strokeLinecap="round" />
			<line x1={w * 0.7} y1={h * 1.05} x2={w * 0.7} y2={h * 1.82} stroke="#C9CFD7" strokeWidth={w * 0.025} strokeLinecap="round" />
			<rect x={w * 0.02} y={h * 0.92} width={w * 0.96} height={h * 0.16} rx={h * 0.05} fill="#5E6670" />
			<rect x={w * 0.05} y={0} width={w * 0.9} height={h} rx={h * 0.48} fill={`url(#${id}-m)`} />
			<rect x={w * 0.05} y={0} width={w * 0.9} height={h} rx={h * 0.48} fill={`url(#${id}-s)`} />
		</svg>
	);
};

/* ============================================================ the atomic clock: a cesium beam tube, cut open */

/** A cesium beam tube, cut away: oven (left) → atoms → microwave cavity → detector (right). World px around (0,0),
 *  ~860 × 260. `beam` lights the stream of atoms (the invisible thing glows), `t` moves them. */
export const CesiumTube: React.FC<{id: string; t: number; beam: number; open?: number}> = ({id, t, beam, open = 1}) => {
	const L = 430;
	const Rr = 118;
	const atoms: React.ReactNode[] = [];
	if (beam > 0)
		for (let i = 0; i < 70; i++) {
			const ph = (rand(i * 3.3) + t * (0.35 + rand(i * 1.7) * 0.25)) % 1;
			const x = -L + 120 + ph * (2 * L - 230);
			const y = (rand(i * 7.1) - 0.5) * 26 * (0.4 + ph) + Math.sin(ph * 9 + i) * 2;
			const inCav = x > -150 && x < 190;
			atoms.push(<circle key={i} cx={x} cy={y} r={3.4 + rand(i * 2.9) * 2.2} fill={inCav ? '#FFE7A6' : GOLD} opacity={beam * (0.55 + 0.45 * Math.sin(ph * Math.PI))} />);
		}
	return (
		<g>
			<defs>
				<linearGradient id={`${id}-sh`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#E9EDF2" />
					<stop offset="0.3" stopColor="#A6AEB9" />
					<stop offset="0.75" stopColor="#4D545E" />
					<stop offset="1" stopColor="#7B838E" />
				</linearGradient>
				<linearGradient id={`${id}-in`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#0B0D11" />
					<stop offset="0.5" stopColor="#161A21" />
					<stop offset="1" stopColor="#0B0D11" />
				</linearGradient>
				<linearGradient id={`${id}-cu`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#F0B98A" />
					<stop offset="0.5" stopColor="#B86E3C" />
					<stop offset="1" stopColor="#6E3A1A" />
				</linearGradient>
				<radialGradient id={`${id}-ov`}>
					<stop offset="0" stopColor="#FFD39A" />
					<stop offset="0.5" stopColor="#FF8A3D" />
					<stop offset="1" stopColor="#7A2E0E" />
				</radialGradient>
			</defs>
			<ellipse cx={0} cy={Rr + 36} rx={L * 1.02} ry={26} fill="#000" opacity={0.6} style={{filter: 'blur(10px)'}} />
			{/* the shell */}
			<rect x={-L} y={-Rr} width={L * 2} height={Rr * 2} rx={34} fill={`url(#${id}-sh)`} />
			<ellipse cx={-L + 8} cy={0} rx={22} ry={Rr} fill="#C3CAD3" />
			<ellipse cx={L - 8} cy={0} rx={22} ry={Rr} fill="#5D646E" />
			{/* the cut window */}
			<g opacity={open}>
				<rect x={-L + 60} y={-Rr + 26} width={L * 2 - 120} height={Rr * 2 - 52} rx={16} fill={`url(#${id}-in)`} stroke="#2A2F37" strokeWidth={3} />
				{/* oven */}
				<rect x={-L + 78} y={-34} width={64} height={68} rx={10} fill={`url(#${id}-ov)`} opacity={0.5 + 0.5 * beam} />
				{/* magnets */}
				<rect x={-L + 190} y={-80} width={40} height={42} rx={4} fill="#4A515B" />
				<rect x={-L + 190} y={38} width={40} height={42} rx={4} fill="#4A515B" />
				<rect x={L - 232} y={-80} width={40} height={42} rx={4} fill="#4A515B" />
				<rect x={L - 232} y={38} width={40} height={42} rx={4} fill="#4A515B" />
				{/* the microwave cavity (a U of copper) */}
				<path d={`M -150 -40 L -150 -84 L 190 -84 L 190 -40`} fill="none" stroke={`url(#${id}-cu)`} strokeWidth={22} strokeLinejoin="round" />
				<rect x={-162} y={-40} width={24} height={80} rx={4} fill={`url(#${id}-cu)`} opacity={0.9} />
				<rect x={178} y={-40} width={24} height={80} rx={4} fill={`url(#${id}-cu)`} opacity={0.9} />
				{/* detector */}
				<rect x={L - 140} y={-46} width={40} height={92} rx={6} fill="#9AA3AE" />
				<g style={{filter: beam > 0 ? `drop-shadow(0 0 8px ${GOLD})` : undefined}}>{atoms}</g>
			</g>
		</g>
	);
};

/* ============================================================ a clock dial (lit) */

/** an analog clock face reading `sec` seconds past noon; `tint` colours the bezel light. Frame px, centred. */
export const Dial: React.FC<{size: number; sec: number; id: string; tint?: string; glow?: number}> = ({size, sec, id, tint = '#C9D2E0', glow = 0}) => {
	const r = size / 2;
	const hA = ((sec / 3600 / 12) % 1) * 360 + 0;
	const mA = ((sec / 3600) % 1) * 360;
	const sA = ((sec / 60) % 1) * 360;
	const hand = (ang: number, len: number, w: number, color: string) => {
		const a = ((ang - 90) * Math.PI) / 180;
		return <line x1={r - Math.cos(a) * len * 0.15} y1={r - Math.sin(a) * len * 0.15} x2={r + Math.cos(a) * len} y2={r + Math.sin(a) * len} stroke={color} strokeWidth={w} strokeLinecap="round" />;
	};
	return (
		<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{overflow: 'visible', filter: glow > 0 ? `drop-shadow(0 0 ${18 * glow}px ${tint})` : undefined}}>
			<defs>
				<radialGradient id={`${id}-b`} cx="0.35" cy="0.3" r="0.85">
					<stop offset="0" stopColor="#F2F4F7" />
					<stop offset="0.5" stopColor="#8D959F" />
					<stop offset="1" stopColor="#2F343B" />
				</radialGradient>
				<radialGradient id={`${id}-d`} cx="0.45" cy="0.4" r="0.8">
					<stop offset="0" stopColor="#1D2027" />
					<stop offset="1" stopColor="#08090B" />
				</radialGradient>
			</defs>
			<circle cx={r} cy={r} r={r} fill={`url(#${id}-b)`} />
			<circle cx={r} cy={r} r={r * 0.9} fill={`url(#${id}-d)`} />
			<circle cx={r} cy={r} r={r * 0.9} fill="none" stroke={tint} strokeOpacity={0.5 + 0.5 * glow} strokeWidth={size * 0.012} />
			{Array.from({length: 60}, (_, i) => {
				const t = (i / 60) * Math.PI * 2;
				const big = i % 5 === 0;
				return <line key={i} x1={r + Math.cos(t) * r * 0.84} y1={r + Math.sin(t) * r * 0.84} x2={r + Math.cos(t) * r * (big ? 0.72 : 0.79)} y2={r + Math.sin(t) * r * (big ? 0.72 : 0.79)} stroke="#E8EBF0" strokeOpacity={big ? 0.9 : 0.4} strokeWidth={big ? size * 0.014 : size * 0.006} strokeLinecap="round" />;
			})}
			{hand(hA, r * 0.45, size * 0.032, '#E8EBF0')}
			{hand(mA, r * 0.66, size * 0.022, '#E8EBF0')}
			{hand(sA, r * 0.74, size * 0.01, tint)}
			<circle cx={r} cy={r} r={size * 0.028} fill={tint} />
		</svg>
	);
};

/* ============================================================ gravity: the rubber-sheet picture */

/** A warped perspective grid around a mass at the centre (frame px). (cx, cy) is the well's rim centre, w its width;
 *  `depth` scales the dip; `p` draws it. */
export const GravityGrid: React.FC<{cx: number; cy: number; w: number; depth?: number; p: number; hi?: number; hiX?: number; t?: number}> = ({cx, cy, w, depth = 1, p, hi = 0, hiX = 0.4, t = 0}) => {
	if (p <= 0) return null;
	const N = 22;
	const f = (u: number, v: number) => {
		const r = Math.hypot(u, v);
		const dip = (depth * 0.34) / (r * 4 + 0.55);
		return {x: cx + u * w * 0.5, y: cy + v * w * 0.17 + dip * w * 0.5};
	};
	const lines: React.ReactNode[] = [];
	for (let i = 0; i <= N; i++) {
		const a = -1 + (2 * i) / N;
		const ptsU: string[] = [];
		const ptsV: string[] = [];
		for (let k = 0; k <= 60; k++) {
			const b = -1 + (2 * k) / 60;
			const q1 = f(a, b);
			const q2 = f(b, a);
			ptsU.push(`${k ? 'L' : 'M'} ${q1.x.toFixed(1)} ${q1.y.toFixed(1)}`);
			ptsV.push(`${k ? 'L' : 'M'} ${q2.x.toFixed(1)} ${q2.y.toFixed(1)}`);
		}
		const near = Math.abs(a - hiX) < 0.12 ? hi : 0;
		lines.push(<path key={`u${i}`} d={ptsU.join(' ')} fill="none" stroke={near ? GOLD_HI : '#8FB0E6'} strokeOpacity={(0.16 + 0.5 * near) * p} strokeWidth={1.6 + near} />);
		lines.push(<path key={`v${i}`} d={ptsV.join(' ')} fill="none" stroke="#8FB0E6" strokeOpacity={0.16 * p} strokeWidth={1.6} />);
	}
	void t;
	return (
		<g
			style={{
				maskImage: 'radial-gradient(closest-side, black 55%, transparent 100%)',
			}}
		>
			{lines}
		</g>
	);
};

/* ============================================================ a frequency readout */

/** An instrument readout: caps label, digits that land one by one (`land[i]` 0→1 per character), a unit.
 *  Frame px. */
export const FreqDisplay: React.FC<{label: React.ReactNode; digits: string; land?: number[]; unit?: string; size?: number; color?: string; dimColor?: string; p?: number; strike?: number; sub?: React.ReactNode; hiFrom?: number}> = ({
	label,
	digits,
	land,
	unit = 'MHz',
	size = 92,
	color = PAPER,
	dimColor = 'rgba(244,245,247,0.22)',
	p = 1,
	strike = 0,
	sub,
	hiFrom = 99,
}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	return (
		<div style={{display: 'inline-block', position: 'relative', opacity: clamp01(p * 1.6), whiteSpace: 'nowrap'}}>
			<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: size * 0.27, letterSpacing: '0.2em', color: MUTED, marginBottom: size * 0.12}}>{label}</div>
			<div style={{position: 'relative', display: 'inline-flex', alignItems: 'baseline', fontFamily: fonts.mono, fontWeight: 700, fontSize: size, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.03em', lineHeight: 1}}>
				{digits.split('').map((ch, i) => {
					const q = land ? clamp01(land[i] ?? 1) : 1;
					return (
						<span key={i} style={{display: 'inline-block', color: q > 0.02 ? (i >= hiFrom ? GOLD_HI : color) : dimColor, transform: `translateY(${(1 - E.out(q)) * -0.18 * size}px)`, opacity: 0.25 + 0.75 * q, width: ch === '.' ? '0.42em' : undefined, textAlign: 'center'}}>
							{q > 0.02 || !land ? ch : ch === '.' ? '.' : '0'}
						</span>
					);
				})}
				<span style={{fontFamily: fonts.caption, fontWeight: 700, fontSize: size * 0.36, color: MUTED, marginLeft: size * 0.18, letterSpacing: '0.04em'}}>{unit}</span>
				{strike > 0 && <div style={{position: 'absolute', left: -size * 0.06, right: size * 0.9, top: '52%', height: Math.max(4, size * 0.05), background: RED, borderRadius: 3, transform: `scaleX(${clamp01(strike)})`, transformOrigin: '0 50%'}} />}
			</div>
			{sub && <div style={{fontFamily: fonts.mono, fontWeight: 600, fontSize: size * 0.26, color: MUTED, marginTop: size * 0.16}}>{sub}</div>}
		</div>
	);
};

/* ============================================================ the off switch */

/** a guarded toggle switch on a brushed plate; `on` 0→1 throws the lever. Frame px, centred. */
export const ToggleSwitch: React.FC<{size: number; on: number; id: string; label?: string}> = ({size, on, id, label = 'CORRECTION'}) => {
	const {fonts} = useKit();
	const w = size;
	const h = size * 1.3;
	const ang = mix(32, -32, E.inOut(clamp01(on)));
	const cx = w / 2;
	const cy = h * 0.5;
	const lit = on > 0.5;
	return (
		<div style={{position: 'relative', width: w, height: h}}>
			<svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{overflow: 'visible'}}>
				<defs>
					<linearGradient id={`${id}-pl`} x1="0" y1="0" x2="1" y2="1">
						<stop offset="0" stopColor="#3A3F47" />
						<stop offset="0.5" stopColor="#24272D" />
						<stop offset="1" stopColor="#15171B" />
					</linearGradient>
					<linearGradient id={`${id}-bat`} x1="0" y1="0" x2="1" y2="0">
						<stop offset="0" stopColor="#7D858F" />
						<stop offset="0.35" stopColor="#F4F6F9" />
						<stop offset="0.7" stopColor="#A9B0BA" />
						<stop offset="1" stopColor="#59606A" />
					</linearGradient>
					<radialGradient id={`${id}-nut`} cx="0.35" cy="0.3" r="0.8">
						<stop offset="0" stopColor="#EEF1F5" />
						<stop offset="1" stopColor="#4F565F" />
					</radialGradient>
				</defs>
				<rect x={0} y={0} width={w} height={h} rx={w * 0.08} fill={`url(#${id}-pl)`} stroke="rgba(255,255,255,0.12)" strokeWidth={2} />
				{[
					[w * 0.08, h * 0.06],
					[w * 0.92, h * 0.06],
					[w * 0.08, h * 0.94],
					[w * 0.92, h * 0.94],
				].map(([x, y], i) => (
					<circle key={i} cx={x} cy={y} r={w * 0.028} fill="#5C636D" stroke="#1A1C20" strokeWidth={1.5} />
				))}
				<text x={cx} y={h * 0.15} textAnchor="middle" fontFamily={fonts.caption} fontWeight={800} fontSize={w * 0.085} letterSpacing="0.16em" fill={lit ? GREEN : '#D8DCE2'} opacity={lit ? 1 : 0.55}>
					ON
				</text>
				<text x={cx} y={h * 0.92} textAnchor="middle" fontFamily={fonts.caption} fontWeight={800} fontSize={w * 0.085} letterSpacing="0.16em" fill={lit ? '#D8DCE2' : RED} opacity={lit ? 0.55 : 1}>
					OFF
				</text>
				<polygon points={Array.from({length: 6}, (_, i) => `${cx + Math.cos((i * Math.PI) / 3) * w * 0.17},${cy + Math.sin((i * Math.PI) / 3) * w * 0.17}`).join(' ')} fill={`url(#${id}-nut)`} />
				<circle cx={cx} cy={cy} r={w * 0.1} fill="#2B2F35" />
				<g transform={`rotate(${ang} ${cx} ${cy})`}>
					<rect x={cx - w * 0.045} y={cy - h * 0.34} width={w * 0.09} height={h * 0.34} rx={w * 0.045} fill={`url(#${id}-bat)`} />
					<circle cx={cx} cy={cy - h * 0.34} r={w * 0.06} fill={`url(#${id}-bat)`} />
				</g>
			</svg>
			<div style={{position: 'absolute', left: 0, right: 0, top: h + w * 0.06, textAlign: 'center', fontFamily: fonts.caption, fontWeight: 800, fontSize: w * 0.075, letterSpacing: '0.18em', color: MUTED}}>{label}</div>
		</div>
	);
};

/* ============================================================ NTS-2 (1977), simplified */

/** a 1970s navigation test satellite: a squat octagonal body, a ring of helix antennas, four solar paddles. */
export const TestSat: React.FC<{x: number; y: number; s?: number; rot?: number; id: string}> = ({x, y, s = 1, rot = 0, id}) => (
	<g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
		<defs>
			<linearGradient id={`${id}-b`} x1="0" y1="0" x2="1" y2="0">
				<stop offset="0" stopColor="#F1F3F6" />
				<stop offset="0.45" stopColor="#B7BEC8" />
				<stop offset="1" stopColor="#4E555F" />
			</linearGradient>
			<linearGradient id={`${id}-c`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#2B3F72" />
				<stop offset="1" stopColor="#0D1630" />
			</linearGradient>
		</defs>
		{[-1, 1].map((sd) => (
			<g key={sd}>
				<line x1={sd * 70} y1={0} x2={sd * 110} y2={0} stroke="#BFC6CF" strokeWidth={5} />
				<rect x={sd < 0 ? -250 : 110} y={-44} width={140} height={40} fill={`url(#${id}-c)`} stroke="#B7BEC8" strokeWidth={2} />
				<rect x={sd < 0 ? -250 : 110} y={4} width={140} height={40} fill={`url(#${id}-c)`} stroke="#B7BEC8" strokeWidth={2} />
				{[1, 2, 3].map((k) => (
					<line key={k} x1={(sd < 0 ? -250 : 110) + k * 35} y1={-44} x2={(sd < 0 ? -250 : 110) + k * 35} y2={44} stroke="#6E86B8" strokeOpacity={0.5} strokeWidth={1.2} />
				))}
			</g>
		))}
		<path d="M -70 -60 L -40 -86 L 40 -86 L 70 -60 L 70 60 L 40 86 L -40 86 L -70 60 Z" fill={`url(#${id}-b)`} stroke="#3B4149" strokeWidth={2} />
		<path d="M -70 -20 L 70 -20 M -70 20 L 70 20" stroke="#59606A" strokeWidth={2} />
		{[-45, -15, 15, 45].map((ax) => (
			<g key={ax}>
				<rect x={ax - 6} y={86} width={12} height={34} rx={3} fill="#E6E9EE" stroke="#8D95A1" strokeWidth={1} />
				<path d={`M ${ax - 6} 94 L ${ax + 6} 98 M ${ax - 6} 102 L ${ax + 6} 106 M ${ax - 6} 110 L ${ax + 6} 114`} stroke="#8D95A1" strokeWidth={1.4} />
			</g>
		))}
		<line x1={-70} y1={-60} x2={-70} y2={60} stroke="#fff" strokeOpacity={0.8} strokeWidth={2.4} />
	</g>
);

/* ============================================================ the 1977 run, as a chart */

/** clock offset (µs) on day d: +442.5 parts in 10¹² measured (Ashby 1997) until the switch, flat after */
export const offsetUs = (d: number, rate = 442.5e-12, off = 20) => Math.min(d, off) * 86400 * rate * 1e6;

export const DriftChart: React.FC<{w: number; h: number; days: number; p: number; pred?: number; on?: number; id: string; t?: number}> = ({w, h, days, p, pred = 0, on = 0, id, t = 0}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	const X0 = 96;
	const Y0 = h - 64;
	const X1 = w - 30;
	const Y1 = 30;
	const D = 26;
	const Ymax = 900;
	const X = (d: number) => mix(X0, X1, d / D);
	const Y = (us: number) => mix(Y0, Y1, us / Ymax);
	const meas: string[] = [];
	const N = 80;
	for (let i = 0; i <= N; i++) {
		const d = (i / N) * days;
		meas.push(`${i ? 'L' : 'M'} ${X(d).toFixed(1)} ${Y(offsetUs(d)).toFixed(1)}`);
	}
	const end = {x: X(days), y: Y(offsetUs(days))};
	return (
		<svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{overflow: 'visible', opacity: clamp01(p * 2)}}>
			<defs>
				<linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor={on > 0.5 ? GREEN : GOLD} stopOpacity="0.28" />
					<stop offset="1" stopColor={on > 0.5 ? GREEN : GOLD} stopOpacity="0" />
				</linearGradient>
			</defs>
			{[0, 200, 400, 600, 800].map((v) => (
				<g key={v}>
					<line x1={X0} y1={Y(v)} x2={X1} y2={Y(v)} stroke="rgba(255,255,255,0.08)" strokeWidth={1.5} />
					<text x={X0 - 14} y={Y(v) + 8} textAnchor="end" fontFamily={fonts.mono} fontSize={22} fill={MUTED}>
						{v}
					</text>
				</g>
			))}
			{[0, 5, 10, 15, 20, 25].map((d) => (
				<text key={d} x={X(d)} y={Y0 + 38} textAnchor="middle" fontFamily={fonts.mono} fontSize={22} fill={MUTED}>
					{d}
				</text>
			))}
			<line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="rgba(255,255,255,0.35)" strokeWidth={2} />
			<text x={X1} y={Y0 + 38} textAnchor="end" fontFamily={fonts.caption} fontWeight={800} fontSize={18} letterSpacing="0.16em" fill={MUTED} dx={0} dy={26}>
				DAYS IN ORBIT
			</text>
			<text x={X0} y={Y1 - 12} fontFamily={fonts.caption} fontWeight={800} fontSize={18} letterSpacing="0.16em" fill={MUTED}>
				CLOCK AHEAD OF THE GROUND · µs
			</text>
			{pred > 0 && <line x1={X(0)} y1={Y(0)} x2={X(mix(0, 20, pred))} y2={Y(offsetUs(mix(0, 20, pred), 446.5e-12))} stroke={PAPER} strokeOpacity={0.9} strokeWidth={3} strokeDasharray="10 9" strokeDashoffset={-t * 30} />}
			<path d={`${meas.join(' ')} L ${end.x} ${Y0} L ${X0} ${Y0} Z`} fill={`url(#${id}-a)`} />
			<path d={meas.join(' ')} fill="none" stroke={days > 20.01 ? GREEN : GOLD} strokeWidth={5} strokeLinecap="round" />
			{days > 20 && <path d={`M ${X(0)} ${Y(0)} L ${X(20)} ${Y(offsetUs(20))}`} fill="none" stroke={GOLD} strokeWidth={5} strokeLinecap="round" />}
			<circle cx={end.x} cy={end.y} r={9} fill={days > 20.01 ? GREEN : GOLD} />
		</svg>
	);
};

/* ============================================================ a source, redrawn */

/** a printed page excerpt: a source line, then the quote with marked words (frame px) */
export const SourceCard: React.FC<{w: number; source: string; before: string; mark: string; after: string; markP: number; p?: number}> = ({w, source, before, mark, after, markP, p = 1}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	const c = 'rgba(245,181,61,0.55)';
	return (
		<div style={{width: w, padding: '40px 46px 46px', borderRadius: 14, background: 'linear-gradient(180deg, #FBF8F1, #F1ECE1)', boxShadow: '0 40px 90px rgba(0,0,0,0.6), 0 8px 24px rgba(0,0,0,0.4)', color: '#1C1C1C', boxSizing: 'border-box'}}>
			<div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 21, letterSpacing: '0.08em', color: '#8A1C1C', textTransform: 'uppercase', marginBottom: 22}}>{source}</div>
			<div style={{fontFamily: fonts.serif, fontSize: 40, lineHeight: 1.38}}>
				{before}
				<span style={{backgroundImage: `linear-gradient(${c}, ${c})`, backgroundRepeat: 'no-repeat', backgroundSize: `${clamp01(markP) * 100}% 0.92em`, backgroundPosition: '0 75%', padding: '0 0.06em'}}>{mark}</span>
				{after}
			</div>
		</div>
	);
};
