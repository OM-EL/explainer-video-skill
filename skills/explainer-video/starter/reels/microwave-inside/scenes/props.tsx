import {noise2D} from '@remotion/noise';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {useVideoConfig} from 'remotion';
import {E, clamp01, mix, prog, rand, useAspect, useCue, useKit, useLook, useStage} from '../../../src/engine';
import type {WordRef} from '../../../src/engine';

/*
 * Reel-specific drawings for microwave-inside. Everything is drawn in a "world" (design px, a 1080-wide picture)
 * and placed into whichever frame is rendering (9:16, 4:5, 1:1, 16:9) by useCam(), so every aspect gets a full,
 * native composition. Labels and readouts are drawn in frame space (crisp, never zoomed) at points projected
 * from the world with cam.P().
 */

/* ============================================================ palette */

export const INK = '#0b0c0f';
export const PAPER = '#f4f5f7';
export const MUTED = '#9aa0aa';
export const GOLD = '#F5B53D';
export const GOLD_HI = '#FFE2A0';
export const HOT = '#FF6A3D';
export const RED = '#F05252';
export const BLUE = '#3B82F6';
export const ICE = '#8FD0FF';

/* ============================================================ clock */

/** Global time (s from frame 0) inside any scene: the turntable and steam run on it, so the last scene can land on
 *  frame 0's exact phase (g − total) and the reel loops. */
export const useClock = () => {
	const c = useCue();
	const {durationInFrames, fps} = useVideoConfig();
	return {g: (c.frame + c.scene.seqStart) / fps, total: durationInFrames / fps, gAt: (ref: WordRef) => (c.at(ref) + c.scene.seqStart) / fps};
};

/** turntable speed, rad/s (a real one turns about once every 10–12 s) */
export const SPIN = 0.55;

/* ============================================================ the picture band and the camera */

export type WBox = {x: number; y: number; w: number; h: number};
/** where the camera looks (world px) and how close: z (1 = the box fills the band) or fw × fh (this region fills it) */
export type Cam = {x: number; y: number; z?: number; fw?: number; fh?: number};
export type CamKey = Partial<Cam> & {at: WordRef; dur?: number; ease?: (t: number) => number; off?: number};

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
 * point looked at (x, y) and the zoom z on their words (log-space zoom, ease-in-out, like the engine's Camera).
 * Returns the CSS transform for world layers and P() to put frame-space labels on world points.
 */
export function useCam(box: WBox, initial: Cam, keys: CamKey[] = [], o: {drift?: number; float?: number; fit?: number; tilt?: number; persp?: number} = {}) {
	const c = useCue();
	const band = useBand();
	const k = Math.min(band.w / box.w, band.h / box.h) * (o.fit ?? 1);
	const zOf = (q: Partial<Cam>, prev: number) => (q.fw && q.fh ? Math.min(band.w / q.fw, band.h / q.fh) / k : q.z ?? prev);
	let st = {x: initial.x, y: initial.y, z: zOf(initial, 1)};
	for (const key of keys) {
		const f = c.at(key.at) - c.lead * 2 + (key.off ?? 0) * c.fps;
		const d = Math.max(1, Math.round((key.dur ?? 0.55) * c.fps));
		const q = prog(c.frame, f, d, key.ease ?? E.inOut);
		if (q <= 0) break;
		const to = {x: key.x ?? st.x, y: key.y ?? st.y, z: zOf(key, st.z)};
		st = {x: mix(st.x, to.x, q), y: mix(st.y, to.y, q), z: Math.exp(mix(Math.log(st.z), Math.log(to.z), q))};
	}
	const sceneP = clamp01(c.frame / Math.max(1, c.len));
	const z = st.z * (1 + (o.drift ?? 0.025) * sceneP);
	const fl = o.float ?? 4;
	const fx = fl ? noise2D('cx', c.scene.index, c.t * 0.2) * fl : 0;
	const fy = fl ? noise2D('cy', c.scene.index, c.t * 0.2) * fl : 0;
	const s = k * z;
	const ox = band.cx + fx;
	const oy = band.cy + fy;
	// an optional tilt (deg) leans the world plane back like a table seen from above-front: the far edge recedes
	const th = ((o.tilt ?? 0) * Math.PI) / 180;
	const dp = o.persp ?? 2600;
	const P = (x: number, y: number) => {
		const X = (x - st.x) * s;
		const Y = (y - st.y) * s;
		if (!th) return {x: ox + X, y: oy + Y};
		const f = dp / (dp - Y * Math.sin(th));
		return {x: ox + X * f, y: oy + Y * Math.cos(th) * f};
	};
	/** a layer at another depth: par > 1 is nearer (moves and zooms more), par < 1 farther */
	const tf = (par = 1) => {
		const sp = k * Math.pow(z, par);
		const lean = th ? ` perspective(${dp}px) rotateX(${o.tilt}deg)` : '';
		return `translate(${ox}px, ${oy}px)${lean} scale(${sp}) translate(${-st.x}px, ${-st.y}px)`;
	};
	return {band, k, s, z, x: st.x, y: st.y, P, tf};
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

/** A frame-space SVG (overlays: leaders, crosshairs, rulers). */
export const FSvg: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => {
	const {width, height} = useVideoConfig();
	return (
		<svg width={width} height={height} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', ...style}}>
			{children}
		</svg>
	);
};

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
					{strike > 0 && <div style={{position: 'absolute', left: -6, right: -6 + size * 0.16, top: '50%', height: Math.max(4, size * 0.16), marginTop: -2, borderRadius: 3, background: strikeColor, transform: `scaleX(${clamp01(strike)})`, transformOrigin: '0 50%', boxShadow: `0 0 12px ${strikeColor}`}} />}
				</div>
				{sub && <div style={{fontFamily: fonts.mono, fontWeight: 600, fontSize: size * 0.72, letterSpacing: '0.02em', color: MUTED, marginTop: 4}}>{sub}</div>}
			</div>
		</>
	);
};

/** The quiet honesty note, frame px. */
export const Honest: React.FC<{x: number; y: number; children: React.ReactNode; align?: 'left' | 'right' | 'center'; p?: number}> = ({x, y, children, align = 'left', p = 1}) => {
	const {fonts} = useKit();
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
				color: 'rgba(200,204,212,0.62)',
				whiteSpace: 'nowrap',
				opacity: clamp01(p),
			}}
		>
			{children}
		</div>
	);
};

/* ============================================================ thermal palette (ironbow) */

const IRON: [number, number, number, number][] = [
	[0.0, 2, 2, 10],
	[0.18, 18, 6, 60],
	[0.34, 60, 10, 120],
	[0.48, 140, 20, 130],
	[0.6, 205, 50, 85],
	[0.72, 240, 105, 30],
	[0.84, 253, 175, 45],
	[0.94, 255, 230, 130],
	[1.0, 255, 255, 235],
];
export const T_MIN = -5;
export const T_MAX = 90;
const LUT = (() => {
	const out = new Uint8ClampedArray(256 * 3);
	for (let i = 0; i < 256; i++) {
		const x = i / 255;
		let j = 1;
		while (j < IRON.length - 1 && IRON[j][0] < x) j++;
		const a = IRON[j - 1];
		const b = IRON[j];
		const t = clamp01((x - a[0]) / (b[0] - a[0]));
		out[i * 3] = mix(a[1], b[1], t);
		out[i * 3 + 1] = mix(a[2], b[2], t);
		out[i * 3 + 2] = mix(a[3], b[3], t);
	}
	return out;
})();
const tIdx = (T: number) => Math.max(0, Math.min(255, Math.round(((T - T_MIN) / (T_MAX - T_MIN)) * 255)));
export const iron = (T: number) => {
	const i = tIdx(T) * 3;
	return `rgb(${LUT[i]},${LUT[i + 1]},${LUT[i + 2]})`;
};
export const ironStops = IRON.map(([o, r, g, b]) => ({o, c: `rgb(${r},${g},${b})`}));

/** cheap deterministic hash noise in [-1, 1] */
const hash = (x: number, y: number, f: number) => {
	const n = Math.sin(x * 127.1 + y * 311.7 + f * 74.7) * 43758.5453;
	return (n - Math.floor(n)) * 2 - 1;
};

/* ============================================================ the bowl (front view of the oven) */

/**
 * One bowl of stew, 20 cm across, on a 29 cm glass turntable (23.4 world px per cm). The front view is a gentle
 * 2.5-D cheat (ellipse ratio e for everything horizontal); the cut face is the true profile.
 */
export const BW = {cx: 540, rimY: 1130, R: 235, t: 14, m: 2.6, Dout: 274, Din: 244, footY: 1400, footR: 112, footTop: 1388, y0: 1146, e: 0.24, pxcm: 23.4};
export const Y_IN = BW.rimY + BW.Din;
const supe = (u: number, m: number) => Math.pow(Math.max(0, 1 - Math.pow(clamp01(u), m)), 1 / m);
/** outer half-width of the bowl at height y */
export const wOut = (y: number) => BW.R * supe((y - BW.rimY) / BW.Dout, BW.m);
/** inner half-width (the food's edge) at height y */
export const wIn = (y: number) => (BW.R - BW.t) * supe((y - BW.rimY) / BW.Din, BW.m);
export const PLATE = {cx: 540, cy: 1406, rx: 340, ry: 82};
/** the 1–1½ in band, in world px (2.54–3.81 cm) */
export const BAND_IN = {a: 2.54 * BW.pxcm, b: 3.81 * BW.pxcm};

const profile = (fn: (y: number) => number, y0: number, y1: number, side: 1 | -1, n = 28) => {
	const pts: string[] = [];
	for (let i = 0; i <= n; i++) {
		const y = mix(y0, y1, i / n);
		pts.push(`${(BW.cx + side * fn(y)).toFixed(1)} ${y.toFixed(1)}`);
	}
	return pts;
};
const rev = (a: string[]) => [...a].reverse();

/** the bowl's outside, seen from the front and a little above */
export const bodyPath = () => {
	const L = profile(wOut, BW.rimY, BW.footTop, -1);
	const R = rev(profile(wOut, BW.rimY, BW.footTop, 1));
	const fry = BW.footR * BW.e;
	return `M ${L.join(' L ')} L ${BW.cx - BW.footR} ${BW.footY} A ${BW.footR} ${fry} 0 0 0 ${BW.cx + BW.footR} ${BW.footY} L ${R.join(' L ')} A ${BW.R} ${BW.R * BW.e} 0 0 1 ${BW.cx - BW.R} ${BW.rimY} Z`;
};
/** the ceramic, cut through its middle (a U), true profile */
export const ceramicCutPath = () => {
	const oL = profile(wOut, BW.rimY, BW.footTop, -1);
	const oR = rev(profile(wOut, BW.rimY, BW.footTop, 1));
	const iR = profile(wIn, BW.rimY, Y_IN, 1, 36);
	const iL = rev(profile(wIn, BW.rimY, Y_IN, -1, 36));
	const f = BW.footR;
	const base = BW.footTop - 2;
	return `M ${oL.join(' L ')} L ${BW.cx - f} ${BW.footY} L ${BW.cx - f + 20} ${BW.footY} L ${BW.cx - f + 22} ${base} L ${BW.cx + f - 22} ${base} L ${BW.cx + f - 20} ${BW.footY} L ${BW.cx + f} ${BW.footY} L ${oR.join(' L ')} L ${iR.join(' L ')} L ${iL.join(' L ')} Z`;
};
/** the food, cut through its middle */
export const foodCutPath = () => {
	const iR = profile(wIn, BW.y0, Y_IN, 1, 36);
	const iL = rev(profile(wIn, BW.y0, Y_IN, -1, 36));
	return `M ${iR.join(' L ')} L ${iL.join(' L ')} Z`;
};

type Piece = {r: number; a: number; kind: number; s: number; tilt: number; yy: number};
/** chunks in the stew: 0 carrot, 1 pea, 2 potato, 3 beef, 4 herb. yy = height in the cut (0 top … 1 bottom) */
const PIECES: Piece[] = Array.from({length: 34}, (_, i) => ({
	r: 0.1 + 0.82 * Math.sqrt(rand(i * 3.1 + 1)),
	a: rand(i * 7.7 + 2) * Math.PI * 2,
	kind: [0, 1, 2, 3, 0, 2, 3, 1, 4, 0, 2, 3][i % 12],
	s: 0.78 + rand(i * 2.9 + 4) * 0.5,
	tilt: rand(i * 4.4 + 9) * 90,
	yy: rand(i * 5.5 + 3),
}));
const CHUNK = [
	{top: '#E8822E', side: '#A94C15', hi: '#FFB466'},
	{top: '#6DB33F', side: '#3E7420', hi: '#C8F0A0'},
	{top: '#E2C68A', side: '#B08F52', hi: '#F6E6BC'},
	{top: '#6E3019', side: '#3F160A', hi: '#A45A3A'},
	{top: '#3F7F2A', side: '#2B5A1B', hi: '#7FBF5A'},
];

/** The stew's surface (an ellipse) with chunks turning with the plate. `half`: 'back' keeps only the far half. */
export const StewSurface: React.FC<{ang: number; id: string; half?: 'all' | 'back' | 'front'; cx?: number; cy?: number; rx?: number; ry?: number}> = ({ang, id, half = 'all', cx = BW.cx, cy = BW.y0, rx = wIn(BW.y0), ry = wIn(BW.y0) * BW.e}) => {
	const pts = PIECES.map((p) => {
		const a = p.a + ang;
		return {...p, x: cx + Math.cos(a) * p.r * rx * 0.9, y: cy + Math.sin(a) * p.r * ry * 0.9, d: Math.sin(a)};
	}).sort((p, q) => p.y - q.y);
	const k = rx / 221;
	return (
		<g>
			<defs>
				<radialGradient id={`${id}-sauce`} cx="0.62" cy="0.35" r="0.75">
					<stop offset="0" stopColor="#CF6634" />
					<stop offset="0.55" stopColor="#A9441E" />
					<stop offset="0.9" stopColor="#7A2A12" />
					<stop offset="1" stopColor="#5A1D0B" />
				</radialGradient>
				<clipPath id={`${id}-clip`}>
					{half === 'all' ? <ellipse cx={cx} cy={cy} rx={rx} ry={ry} /> : <path d={`M ${cx - rx} ${cy} A ${rx} ${ry} 0 0 ${half === 'back' ? 1 : 0} ${cx + rx} ${cy} Z`} />}
				</clipPath>
			</defs>
			<g clipPath={`url(#${id}-clip)`}>
				<rect x={cx - rx} y={cy - ry} width={rx * 2} height={ry * 2} fill={`url(#${id}-sauce)`} />
				{pts.map((p, i) => {
					const sz = 15 * p.s * (0.88 + 0.12 * p.d) * k;
					const C = CHUNK[p.kind];
					if (p.kind === 1)
						return (
							<g key={i}>
								<ellipse cx={p.x} cy={p.y + sz * 0.12} rx={sz * 0.5} ry={sz * 0.42} fill={C.side} />
								<ellipse cx={p.x} cy={p.y} rx={sz * 0.46} ry={sz * 0.38} fill={C.top} />
								<ellipse cx={p.x - sz * 0.12} cy={p.y - sz * 0.12} rx={sz * 0.14} ry={sz * 0.1} fill={C.hi} opacity={0.9} />
							</g>
						);
					if (p.kind === 4) return <ellipse key={i} cx={p.x} cy={p.y} rx={sz * 0.42} ry={sz * 0.13} fill={C.top} transform={`rotate(${p.tilt} ${p.x} ${p.y})`} />;
					const w = sz * (p.kind === 3 ? 1.15 : 1);
					const h = sz * 0.5;
					return (
						<g key={i} transform={`rotate(${(p.tilt - 45) * 0.4} ${p.x} ${p.y})`}>
							<rect x={p.x - w / 2} y={p.y - h / 2 + h * 0.42} width={w} height={h} rx={h * 0.28} fill={C.side} />
							<rect x={p.x - w / 2} y={p.y - h / 2} width={w} height={h} rx={h * 0.3} fill={C.top} />
							<rect x={p.x - w / 2 + w * 0.12} y={p.y - h / 2 + h * 0.14} width={w * 0.42} height={h * 0.26} rx={h * 0.13} fill={C.hi} opacity={0.55} />
						</g>
					);
				})}
				{/* the sauce wraps the chunks; glossy reflections of the oven lamp */}
				<ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="rgba(60,18,6,0.55)" strokeWidth={10 * k} />
				<ellipse cx={cx + rx * 0.32} cy={cy - ry * 0.34} rx={rx * 0.2} ry={ry * 0.13} fill="#fff" opacity={0.24} style={{filter: `blur(${4 * k}px)`}} />
				<ellipse cx={cx + rx * 0.5} cy={cy - ry * 0.1} rx={rx * 0.05} ry={ry * 0.05} fill="#fff" opacity={0.55} />
				<ellipse cx={cx + rx * 0.18} cy={cy - ry * 0.52} rx={rx * 0.035} ry={ry * 0.04} fill="#fff" opacity={0.5} />
			</g>
		</g>
	);
};

/** The bowl seen from the front: inside, the stew, the glazed body with its blue band turning with the plate. */
export const BowlFront: React.FC<{ang: number; id: string; front?: boolean; back?: boolean; half?: 'all' | 'front'}> = ({ang, id, front = true, back = true, half = 'all'}) => {
	const R = BW.R;
	const ri = R - BW.t;
	const ry = R * BW.e;
	const bandY = BW.rimY + 30;
	const bw = wOut(bandY);
	const dots = Array.from({length: 22}, (_, k) => {
		const a = (k / 22) * Math.PI * 2 + ang;
		const s = Math.sin(a);
		return {x: BW.cx + bw * Math.cos(a), y: bandY + bw * BW.e * s, s};
	}).filter((d) => d.s > 0.05);
	return (
		<g>
			<defs>
				<linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stopColor="#8C8172" />
					<stop offset="0.16" stopColor="#B8AD9C" />
					<stop offset="0.5" stopColor="#E6DDCF" />
					<stop offset="0.7" stopColor="#FBF6EC" />
					<stop offset="0.8" stopColor="#FFFDF7" />
					<stop offset="0.9" stopColor="#EADFCC" />
					<stop offset="1" stopColor="#BFAF96" />
				</linearGradient>
				<linearGradient id={`${id}-ao`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#000" stopOpacity="0" />
					<stop offset="0.55" stopColor="#3a2410" stopOpacity="0.05" />
					<stop offset="1" stopColor="#3a2410" stopOpacity="0.42" />
				</linearGradient>
				<linearGradient id={`${id}-bounce`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0.6" stopColor="#FFB45C" stopOpacity="0" />
					<stop offset="1" stopColor="#FFB45C" stopOpacity="0.28" />
				</linearGradient>
				<linearGradient id={`${id}-inner`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#F3EBDD" />
					<stop offset="0.6" stopColor="#D7CBB6" />
					<stop offset="1" stopColor="#A7987F" />
				</linearGradient>
				<clipPath id={`${id}-lip`}>
					<ellipse cx={BW.cx} cy={BW.rimY} rx={ri} ry={ri * BW.e} />
				</clipPath>
			</defs>
			{back && (
				<g>
					{/* the inside of the bowl, then the stew, seen through the rim */}
					{half === 'all' && <ellipse cx={BW.cx} cy={BW.rimY} rx={R} ry={ry} fill={`url(#${id}-inner)`} />}
					<g clipPath={`url(#${id}-lip)`}>
						<StewSurface ang={ang} id={`${id}-st`} half={half} />
					</g>
				</g>
			)}
			{front && (
				<g>
					<path d={bodyPath()} fill={`url(#${id}-body)`} />
					<path d={bodyPath()} fill={`url(#${id}-ao)`} />
					<path d={bodyPath()} fill={`url(#${id}-bounce)`} />
					{/* cobalt band and its dots: they turn with the plate */}
					<path d={`M ${BW.cx - bw + 3} ${bandY} A ${bw - 3} ${(bw - 3) * BW.e} 0 0 0 ${BW.cx + bw - 3} ${bandY}`} fill="none" stroke="#24508E" strokeWidth={4} opacity={0.85} />
					<path d={`M ${BW.cx - bw + 5} ${bandY + 26} A ${bw - 5} ${(bw - 5) * BW.e} 0 0 0 ${BW.cx + bw - 5} ${bandY + 26}`} fill="none" stroke="#24508E" strokeWidth={2.5} opacity={0.7} />
					{dots.map((d, i) => (
						<ellipse key={i} cx={d.x} cy={d.y + 13} rx={6 * Math.max(0.2, Math.sqrt(d.s))} ry={6} fill="#24508E" opacity={0.8} />
					))}
					{/* specular streak (lamp up and to the right) and a warm rim light on the left */}
					<path
						d={`M ${BW.cx + R * 0.58} ${BW.rimY + 52} Q ${BW.cx + R * 0.7} ${BW.rimY + 140} ${BW.cx + R * 0.5} ${BW.footTop - 50}`}
						fill="none"
						stroke="#fff"
						strokeWidth={16}
						strokeLinecap="round"
						opacity={0.75}
						style={{filter: 'blur(5px)'}}
					/>
					<path d={`M ${BW.cx - R + 6} ${BW.rimY + 26} Q ${BW.cx - R * 0.93} ${BW.rimY + 150} ${BW.cx - R * 0.56} ${BW.footTop - 30}`} fill="none" stroke="#FFD49A" strokeWidth={5} opacity={0.45} style={{filter: 'blur(2px)'}} />
					{/* the rim: a glazed lip catching the light */}
					<ellipse cx={BW.cx} cy={BW.rimY} rx={R - 3} ry={ry - 1} fill="none" stroke="#FFFCF4" strokeWidth={7} />
					<path d={`M ${BW.cx + R * 0.2} ${BW.rimY + ry * 0.98} A ${R - 3} ${ry - 1} 0 0 0 ${BW.cx + R - 3} ${BW.rimY}`} fill="none" stroke="#fff" strokeWidth={4} opacity={0.9} style={{filter: 'blur(1px)'}} />
					<ellipse cx={BW.cx} cy={BW.rimY} rx={ri + 2} ry={ri * BW.e + 1} fill="none" stroke="rgba(110,85,50,0.35)" strokeWidth={2} />
				</g>
			)}
		</g>
	);
};

/** soft steam wisps rising from (x, y); `t` is its clock */
const WISPS = Array.from({length: 8}, (_, i) => ({x: -1 + (i / 7) * 2 + (rand(i * 3.3) - 0.5) * 0.25, ph: rand(i * 8.1 + 5), w: 0.75 + rand(i * 2.2) * 0.6}));
export const Steam: React.FC<{x: number; y: number; t: number; amount?: number; spread?: number; k?: number; color?: string}> = ({x, y, t, amount = 1, spread = 150, k = 1, color = '#FFF4E2'}) =>
	amount <= 0 ? null : (
		<g style={{filter: `blur(${9 * k}px)`, mixBlendMode: 'screen'}} opacity={clamp01(amount)}>
			{WISPS.map((w, i) => {
				const ph = (((t * 0.3 + w.ph) % 1) + 1) % 1;
				const x0 = x + w.x * spread;
				const y0 = y - ph * 170 * k;
				const sway = Math.sin(t * 1.2 + i * 1.7) * 18 * k;
				const h = 250 * k;
				return (
					<path
						key={i}
						d={`M ${x0} ${y0} C ${x0 + 34 * k + sway} ${y0 - h * 0.3}, ${x0 - 36 * k - sway} ${y0 - h * 0.62}, ${x0 + sway * 0.7} ${y0 - h}`}
						fill="none"
						stroke={color}
						strokeWidth={24 * w.w * k * Math.max(1, Math.sqrt(amount))}
						strokeLinecap="round"
						opacity={Math.min(0.85, 0.5 * Math.max(1, amount)) * Math.sin(Math.PI * ph)}
					/>
				);
			})}
		</g>
	);

/* ============================================================ the oven, from the front */

/** one-point perspective: s = 1 at the door, 0.58 at the back wall */
const VP = {x: 540, y: 900};
const OPEN = {x0: -20, x1: 1100, y0: 500, y1: 1590};
const BACK = 0.58;
const persp = (x: number, y: number, s: number) => ({x: VP.x + (x - VP.x) * s, y: VP.y + (y - VP.y) * s});
const quad = (pts: {x: number; y: number}[]) => pts.map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
/** a point on the right wall: s = depth (1 door … BACK), v = height (0 ceiling … 1 floor) */
const rightWall = (s: number, v: number) => persp(OPEN.x1, mix(OPEN.y0, OPEN.y1, v), s);

/** The lit cavity: enamel walls in warm lamp light, the lamp grille, the waveguide cover, the turntable. */
export const Cavity: React.FC<{id: string; tb: number; light?: number}> = ({id, tb, light = 1}) => {
	const a = persp(OPEN.x0, OPEN.y0, 1);
	const b = persp(OPEN.x1, OPEN.y0, 1);
	const cc = persp(OPEN.x1, OPEN.y1, 1);
	const d = persp(OPEN.x0, OPEN.y1, 1);
	const A = persp(OPEN.x0, OPEN.y0, BACK);
	const B = persp(OPEN.x1, OPEN.y0, BACK);
	const C = persp(OPEN.x1, OPEN.y1, BACK);
	const D = persp(OPEN.x0, OPEN.y1, BACK);
	const lamp = rightWall(0.7, 0.12);
	const holes: {x: number; y: number}[] = [];
	for (let i = 0; i < 7; i++)
		for (let j = 0; j < 5; j++) {
			const s = mix(0.64, 0.77, i / 6);
			holes.push(rightWall(s, mix(0.06, 0.2, j / 4)));
		}
	const wg = [rightWall(0.62, 0.3), rightWall(0.84, 0.3), rightWall(0.84, 0.56), rightWall(0.62, 0.56)];
	const rollAng = tb * SPIN * 0.5;
	return (
		<g>
			<defs>
				<radialGradient id={`${id}-backw`} cx="0.66" cy="0.2" r="0.95">
					<stop offset="0" stopColor="#F6C878" />
					<stop offset="0.45" stopColor="#DFA352" />
					<stop offset="1" stopColor="#9C6127" />
				</radialGradient>
				<linearGradient id={`${id}-left`} x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stopColor="#B87632" />
					<stop offset="1" stopColor="#E9B465" />
				</linearGradient>
				<linearGradient id={`${id}-right`} x1="1" y1="0" x2="0" y2="0">
					<stop offset="0" stopColor="#7F4C1D" />
					<stop offset="1" stopColor="#C98A40" />
				</linearGradient>
				<linearGradient id={`${id}-ceil`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#A86D2E" />
					<stop offset="1" stopColor="#F2C77D" />
				</linearGradient>
				<radialGradient id={`${id}-floor`} cx="0.62" cy="0.1" r="1">
					<stop offset="0" stopColor="#EFBA68" />
					<stop offset="0.5" stopColor="#C98A3E" />
					<stop offset="1" stopColor="#7A471B" />
				</radialGradient>
				<radialGradient id={`${id}-bulb`}>
					<stop offset="0" stopColor="#FFF8E6" stopOpacity="1" />
					<stop offset="0.25" stopColor="#FFE7B0" stopOpacity="0.55" />
					<stop offset="1" stopColor="#FFC870" stopOpacity="0" />
				</radialGradient>
				<radialGradient id={`${id}-glass`} cx="0.5" cy="0.35" r="0.7">
					<stop offset="0" stopColor="#FFF6E2" stopOpacity="0.06" />
					<stop offset="0.8" stopColor="#FFF6E2" stopOpacity="0.16" />
					<stop offset="1" stopColor="#FFF6E2" stopOpacity="0.42" />
				</radialGradient>
			</defs>
			<g style={{filter: light !== 1 ? `brightness(${light})` : undefined}}>
				{/* walls */}
				<path d={quad([a, b, B, A])} fill={`url(#${id}-ceil)`} />
				<path d={quad([a, A, D, d])} fill={`url(#${id}-left)`} />
				<path d={quad([b, B, C, cc])} fill={`url(#${id}-right)`} />
				<path d={quad([D, C, cc, d])} fill={`url(#${id}-floor)`} />
				<path d={quad([A, B, C, D])} fill={`url(#${id}-backw)`} />
				{/* corner shading (ambient occlusion) */}
				<g stroke="#5A3412" fill="none" opacity={0.35} style={{filter: 'blur(6px)'}}>
					<path d={quad([A, B, C, D])} strokeWidth={22} />
					<line x1={a.x} y1={a.y} x2={A.x} y2={A.y} strokeWidth={20} />
					<line x1={b.x} y1={b.y} x2={B.x} y2={B.y} strokeWidth={20} />
					<line x1={cc.x} y1={cc.y} x2={C.x} y2={C.y} strokeWidth={26} />
					<line x1={d.x} y1={d.y} x2={D.x} y2={D.y} strokeWidth={26} />
				</g>
				{/* the waveguide cover (mica) on the right wall */}
				<path d={quad(wg)} fill="#D8C29A" opacity={0.55} stroke="rgba(90,60,25,0.45)" strokeWidth={2.5} />
				{/* the lamp behind its grille */}
				{holes.map((h, i) => (
					<circle key={i} cx={h.x} cy={h.y} r={4.2} fill="#FFF6DA" opacity={0.95} />
				))}
				<ellipse cx={lamp.x} cy={lamp.y} rx={210} ry={170} fill={`url(#${id}-bulb)`} style={{mixBlendMode: 'screen'}} />
				{/* the roller ring beneath the plate, blurred by it */}
				<g style={{filter: 'blur(2.5px)'}} opacity={0.75}>
					<ellipse cx={PLATE.cx} cy={PLATE.cy + 22} rx={232} ry={56} fill="none" stroke="#5B3916" strokeWidth={9} />
					{[0, 1, 2].map((i) => {
						const t = rollAng + (i * Math.PI * 2) / 3;
						const s = Math.sin(t);
						return <ellipse key={i} cx={PLATE.cx + Math.cos(t) * 232} cy={PLATE.cy + 22 + s * 56} rx={22} ry={13} fill="#3B2410" opacity={s > -0.2 ? 0.9 : 0.5} />;
					})}
				</g>
				{/* the glass turntable: tinted, a bright Fresnel rim, the raised ring, a highlight */}
				<ellipse cx={PLATE.cx} cy={PLATE.cy + 13} rx={PLATE.rx} ry={PLATE.ry} fill="rgba(255,236,200,0.22)" />
				<ellipse cx={PLATE.cx} cy={PLATE.cy} rx={PLATE.rx} ry={PLATE.ry} fill={`url(#${id}-glass)`} stroke="rgba(255,250,236,0.95)" strokeWidth={4} />
				<ellipse cx={PLATE.cx} cy={PLATE.cy} rx={PLATE.rx - 46} ry={PLATE.ry - 12} fill="none" stroke="rgba(255,250,236,0.3)" strokeWidth={3} />
				<path d={`M ${PLATE.cx - PLATE.rx + 30} ${PLATE.cy - 22} A ${PLATE.rx - 20} ${PLATE.ry - 6} 0 0 1 ${PLATE.cx - 60} ${PLATE.cy - PLATE.ry + 4}`} fill="none" stroke="#fff" strokeWidth={6} opacity={0.7} strokeLinecap="round" style={{filter: 'blur(1.5px)'}} />
				{/* the bowl's soft contact shadow on the glass (lamp up to the right) */}
				<ellipse cx={BW.cx - 34} cy={BW.footY + 8} rx={190} ry={40} fill="rgba(70,35,8,0.42)" style={{filter: 'blur(14px)'}} />
				<ellipse cx={BW.cx - 6} cy={BW.footY + 2} rx={BW.footR + 8} ry={BW.footR * BW.e + 4} fill="rgba(45,20,4,0.6)" style={{filter: 'blur(5px)'}} />
			</g>
		</g>
	);
};

/** The microwave's door around the window: a dark bezel, the glass, and the perforated screen. */
export const DOOR = {x0: -40, x1: 1120, y0: 482, y1: 1610, r: 34};
export const DoorFrame: React.FC<{id: string}> = ({id}) => (
	<g>
		<defs>
			<linearGradient id={`${id}-door`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#1C1D22" />
				<stop offset="0.5" stopColor="#111216" />
				<stop offset="1" stopColor="#0A0B0D" />
			</linearGradient>
			<mask id={`${id}-win`}>
				<rect x={-2000} y={-2000} width={6000} height={6000} fill="#fff" />
				<rect x={DOOR.x0} y={DOOR.y0} width={DOOR.x1 - DOOR.x0} height={DOOR.y1 - DOOR.y0} rx={DOOR.r} fill="#000" />
			</mask>
		</defs>
		<rect x={DOOR.x0 - 150} y={DOOR.y0 - 150} width={DOOR.x1 - DOOR.x0 + 300} height={DOOR.y1 - DOOR.y0 + 300} rx={60} fill={`url(#${id}-door)`} mask={`url(#${id}-win)`} />
		<rect x={DOOR.x0 - 150} y={DOOR.y0 - 150} width={DOOR.x1 - DOOR.x0 + 300} height={DOOR.y1 - DOOR.y0 + 300} rx={60} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={3} />
		<rect x={DOOR.x0} y={DOOR.y0} width={DOOR.x1 - DOOR.x0} height={DOOR.y1 - DOOR.y0} rx={DOOR.r} fill="none" stroke="#050506" strokeWidth={14} />
		<rect x={DOOR.x0 + 8} y={DOOR.y0 + 8} width={DOOR.x1 - DOOR.x0 - 16} height={DOOR.y1 - DOOR.y0 - 16} rx={DOOR.r - 6} fill="none" stroke="rgba(255,226,170,0.22)" strokeWidth={2} />
	</g>
);

/** The perforated metal screen in the door glass (we focus through it, so it is soft) + glass reflections. */
export const DoorGlass: React.FC<{id: string; p?: number; blur?: number}> = ({id, p = 1, blur = 1.9}) =>
	p <= 0 ? null : (
		<g opacity={clamp01(p)}>
			<defs>
				<pattern id={`${id}-holes`} width={15} height={15} patternUnits="userSpaceOnUse" patternTransform="rotate(0)">
					<path d="M 0 0 H 15 V 15 H 0 Z M 7.5 1.7 A 5.8 5.8 0 1 0 7.5 13.3 A 5.8 5.8 0 1 0 7.5 1.7 Z" fill="#0c0906" fillRule="evenodd" />
				</pattern>
				<linearGradient id={`${id}-refl`} x1="0" y1="0" x2="1" y2="1">
					<stop offset="0.28" stopColor="#fff" stopOpacity="0" />
					<stop offset="0.36" stopColor="#fff" stopOpacity="0.09" />
					<stop offset="0.44" stopColor="#fff" stopOpacity="0" />
					<stop offset="0.6" stopColor="#fff" stopOpacity="0" />
					<stop offset="0.64" stopColor="#fff" stopOpacity="0.05" />
					<stop offset="0.68" stopColor="#fff" stopOpacity="0" />
				</linearGradient>
				<radialGradient id={`${id}-edge`} cx="0.5" cy="0.5" r="0.72">
					<stop offset="0.6" stopColor="#000" stopOpacity="0" />
					<stop offset="1" stopColor="#000" stopOpacity="0.5" />
				</radialGradient>
				{/* the screen is only felt in the middle (we focus through it) and reads at the edges */}
				<radialGradient id={`${id}-mfade`} cx="0.5" cy="0.56" r="0.62">
					<stop offset="0" stopColor="#fff" stopOpacity="0.32" />
					<stop offset="0.55" stopColor="#fff" stopOpacity="0.5" />
					<stop offset="1" stopColor="#fff" stopOpacity="1" />
				</radialGradient>
				<mask id={`${id}-mmask`}>
					<rect x={DOOR.x0} y={DOOR.y0} width={DOOR.x1 - DOOR.x0} height={DOOR.y1 - DOOR.y0} fill={`url(#${id}-mfade)`} />
				</mask>
			</defs>
			<g mask={`url(#${id}-mmask)`}>
				<rect x={DOOR.x0} y={DOOR.y0} width={DOOR.x1 - DOOR.x0} height={DOOR.y1 - DOOR.y0} rx={DOOR.r} fill={`url(#${id}-holes)`} opacity={0.3} style={{filter: `blur(${blur}px)`}} />
			</g>
			<rect x={DOOR.x0} y={DOOR.y0} width={DOOR.x1 - DOOR.x0} height={DOOR.y1 - DOOR.y0} rx={DOOR.r} fill={`url(#${id}-edge)`} />
			<rect x={DOOR.x0} y={DOOR.y0} width={DOOR.x1 - DOOR.x0} height={DOOR.y1 - DOOR.y0} rx={DOOR.r} fill={`url(#${id}-refl)`} />
		</g>
	);

/** The warm haze of the lamp over everything inside (screen blend). */
export const Haze: React.FC<{id: string; p?: number}> = ({id, p = 1}) => (
	<g style={{mixBlendMode: 'screen'}} opacity={p}>
		<defs>
			<radialGradient id={`${id}-haze`} cx="0.7" cy="0.25" r="0.75">
				<stop offset="0" stopColor="#FFD58A" stopOpacity="0.32" />
				<stop offset="1" stopColor="#FFD58A" stopOpacity="0" />
			</radialGradient>
		</defs>
		<rect x={OPEN.x0} y={OPEN.y0} width={OPEN.x1 - OPEN.x0} height={OPEN.y1 - OPEN.y0} fill={`url(#${id}-haze)`} />
	</g>
);

/** window clip: the inside of the oven is only seen through the door window */
export const WindowClip: React.FC<{id: string}> = ({id}) => (
	<clipPath id={id}>
		<rect x={DOOR.x0} y={DOOR.y0} width={DOOR.x1 - DOOR.x0} height={DOOR.y1 - DOOR.y0} rx={DOOR.r} />
	</clipPath>
);

/* ============================================================ the cut face (true profile) */

/** food chunks as cut (squares/circles in the section), world px */
const CUTS = (() => {
	const out: {x: number; y: number; kind: number; s: number; rot: number; seed: number}[] = [];
	for (let i = 0; out.length < 40 && i < 600; i++) {
		const y = mix(BW.y0 + 14, Y_IN - 14, Math.sqrt(rand(i * 2.3 + 7)) * 0.97);
		const kind = [0, 2, 3, 1, 0, 3, 2, 0, 3, 2, 1, 4][i % 12];
		const s = kind === 1 ? 0.55 + rand(i * 1.9) * 0.2 : kind === 4 ? 0.6 : 0.7 + Math.pow(rand(i * 1.9), 1.6) * 0.75;
		const w = wIn(y) - 14 - s * 16;
		if (w < 10) continue;
		const x = BW.cx + (rand(i * 9.1 + 3) * 2 - 1) * w;
		// keep pieces apart (they are sections, they do not overlap)
		if (out.some((q) => Math.hypot(q.x - x, q.y - y) < (q.s + s) * 17)) continue;
		out.push({x, y, kind, s, rot: rand(i * 6.6) * 90, seed: i});
	}
	return out;
})();
/** a closed irregular blob (cut vegetable / meat section) */
const blob = (x: number, y: number, r: number, seed: number, n = 9, rough = 0.28, sq = 0) => {
	const pts: [number, number][] = [];
	for (let k = 0; k < n; k++) {
		const a = (k / n) * Math.PI * 2;
		// sq > 0 pushes the outline toward a rounded square (diced pieces)
		const box = sq ? 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) : 1;
		const rr = r * mix(1, box, sq) * (1 - rough / 2 + rough * rand(seed * 13.7 + k * 3.1));
		pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
	}
	let d = '';
	for (let k = 0; k < n; k++) {
		const p0 = pts[(k + n - 1) % n];
		const p1 = pts[k];
		const p2 = pts[(k + 1) % n];
		const m0 = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
		const m1 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
		d += `${k ? '' : `M ${m0[0].toFixed(1)} ${m0[1].toFixed(1)} `}Q ${p1[0].toFixed(1)} ${p1[1].toFixed(1)} ${m1[0].toFixed(1)} ${m1[1].toFixed(1)} `;
	}
	return d + 'Z';
};
const SPECKS = Array.from({length: 70}, (_, i) => {
	const y = mix(BW.y0 + 4, Y_IN - 4, rand(i * 3.7 + 1));
	const w = Math.max(0, wIn(y) - 6);
	return {x: BW.cx + (rand(i * 5.9 + 2) * 2 - 1) * w, y, r: 1 + rand(i * 8.3) * 2, k: i % 4};
});

/** The stew as cut: dark sauce, cut carrot, potato, beef and peas, a wet sheen. */
export const CutFace: React.FC<{id: string; dim?: number}> = ({id, dim = 0}) => (
	<g>
		<defs>
			<linearGradient id={`${id}-sauce`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#A8441E" />
				<stop offset="0.45" stopColor="#843115" />
				<stop offset="1" stopColor="#57200C" />
			</linearGradient>
			<radialGradient id={`${id}-sh`} gradientUnits="userSpaceOnUse" cx={BW.cx - 80} cy={BW.y0 + 30} r={320}>
				<stop offset="0" stopColor="#FFD9A8" stopOpacity="0.18" />
				<stop offset="1" stopColor="#FFD9A8" stopOpacity="0" />
			</radialGradient>
			<clipPath id={`${id}-food`}>
				<path d={foodCutPath()} />
			</clipPath>
			<linearGradient id={`${id}-cer`} x1="0" y1="0" x2="1" y2="0">
				<stop offset="0" stopColor="#CFC6B6" />
				<stop offset="0.5" stopColor="#F4EFE6" />
				<stop offset="1" stopColor="#D9D0C0" />
			</linearGradient>
			<filter id={`${id}-marb`} x="0" y="0" width="1" height="1">
				<feTurbulence type="fractalNoise" baseFrequency="0.018 0.045" numOctaves={3} seed={7} />
				<feColorMatrix values="0 0 0 0 0.25  0 0 0 0 0.07  0 0 0 0 0.02  0 0 0 1.6 -0.55" />
				<feComposite in2="SourceGraphic" operator="in" />
			</filter>
		</defs>
		<path d={foodCutPath()} fill={`url(#${id}-sauce)`} />
		<g clipPath={`url(#${id}-food)`}>
			<rect x={BW.cx - 260} y={BW.y0} width={520} height={Y_IN - BW.y0} fill="#000" filter={`url(#${id}-marb)`} opacity={0.55} />
			{SPECKS.map((q, i) => (
				<circle key={`s${i}`} cx={q.x} cy={q.y} r={q.r} fill={['#C4642E', '#5A220E', '#D9873E', '#3F6B22'][q.k]} opacity={0.7} />
			))}
			{CUTS.map((q, i) => {
				const C = CHUNK[q.kind];
				const r = 15 * q.s;
				if (q.kind === 1)
					return (
						<g key={i}>
							<circle cx={q.x} cy={q.y} r={r * 0.62} fill={C.side} />
							<circle cx={q.x} cy={q.y} r={r * 0.52} fill={C.top} />
							<circle cx={q.x - r * 0.15} cy={q.y - r * 0.15} r={r * 0.18} fill={C.hi} opacity={0.6} />
						</g>
					);
				if (q.kind === 4) return <path key={i} d={blob(q.x, q.y, r * 0.42, q.seed, 7, 0.6)} fill={C.top} opacity={0.9} />;
				if (q.kind === 3) {
					// beef: an irregular dark lump with a few grain lines
					const d = blob(q.x, q.y, r * 1.05, q.seed, 9, 0.42);
					return (
						<g key={i}>
							<path d={d} fill="#3A1408" transform="translate(1.5 2)" opacity={0.8} />
							<path d={d} fill={C.top} />
							<path d={blob(q.x - r * 0.15, q.y - r * 0.15, r * 0.55, q.seed + 2, 7, 0.4)} fill={C.hi} opacity={0.35} />
							{[0, 1].map((k) => <line key={k} x1={q.x - r * 0.55} y1={q.y - r * 0.2 + k * r * 0.42} x2={q.x + r * 0.5} y2={q.y - r * 0.32 + k * r * 0.42} stroke={C.side} strokeWidth={1.4} opacity={0.55} />)}
						</g>
					);
				}
				// carrot and potato: diced, so a cut shows rounded rectangles of different sizes and proportions
				const ar = 0.72 + rand(q.seed * 3.3) * 0.6;
				const w = r * 1.6 * ar;
				const h = (r * 1.6) / ar;
				return (
					<g key={i} transform={`rotate(${q.rot - 45} ${q.x} ${q.y})`}>
						<rect x={q.x - w / 2 + 1.2} y={q.y - h / 2 + 1.8} width={w} height={h} rx={Math.min(w, h) * 0.24} fill={C.side} opacity={0.85} />
						<rect x={q.x - w / 2} y={q.y - h / 2} width={w} height={h} rx={Math.min(w, h) * 0.24} fill={C.top} />
						<rect x={q.x - w * 0.3} y={q.y - h * 0.3} width={w * 0.6} height={h * 0.6} rx={Math.min(w, h) * 0.2} fill={C.hi} opacity={q.kind === 0 ? 0.32 : 0.4} />
					</g>
				);
			})}
			<rect x={BW.cx - 260} y={BW.y0} width={520} height={Y_IN - BW.y0} fill={`url(#${id}-sh)`} />
			<rect x={BW.cx - 260} y={BW.y0} width={520} height={10} fill="#fff" opacity={0.1} />
		</g>
		<path d={foodCutPath()} fill="none" stroke="rgba(40,12,4,0.5)" strokeWidth={3} />
		{/* the cut ceramic */}
		<path d={ceramicCutPath()} fill={`url(#${id}-cer)`} stroke="rgba(80,62,40,0.5)" strokeWidth={2} strokeLinejoin="round" />
		{dim > 0 && <path d={`${ceramicCutPath()} ${foodCutPath()}`} fill="#06070a" opacity={dim} />}
	</g>
);

/** The far half of the cut bowl: its inner wall above the food and the stew's surface behind the cut. */
export const CutBack: React.FC<{id: string; ang: number}> = ({id, ang}) => {
	const R = BW.R;
	const ri = R - BW.t;
	return (
		<g>
			<defs>
				<linearGradient id={`${id}-inner`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#F3EBDD" />
					<stop offset="1" stopColor="#C9BDA7" />
				</linearGradient>
			</defs>
			<path d={`M ${BW.cx - R} ${BW.rimY} A ${R} ${R * BW.e} 0 0 1 ${BW.cx + R} ${BW.rimY} L ${BW.cx + ri} ${BW.rimY} L ${BW.cx + ri} ${BW.y0} L ${BW.cx - ri} ${BW.y0} L ${BW.cx - ri} ${BW.rimY} Z`} fill={`url(#${id}-inner)`} />
			<StewSurface ang={ang} id={`${id}-st`} half="back" />
			<path d={`M ${BW.cx - R + 3} ${BW.rimY} A ${R - 3} ${R * BW.e - 1} 0 0 1 ${BW.cx + R - 3} ${BW.rimY}`} fill="none" stroke="#FFFCF4" strokeWidth={6} />
		</g>
	);
};

/* ============================================================ temperatures (computed, values illustrative) */

/**
 * The cut face sampled on a grid (2 world px per cell): for each food cell its depth below the top surface and
 * its distance to the bowl wall, in cm. The microwave power falls to ~1/e every centimetre or so (facts F3), so
 * the energy absorbed is e^(−d/δ) from each side, summed (edges and corners get it from two sides: F9).
 */
const GRID = (() => {
	const step = 2;
	const x0 = BW.cx - BW.R - 10;
	const x1 = BW.cx + BW.R + 10;
	const y0 = BW.rimY - 70;
	const y1 = BW.footY + 12;
	const nx = Math.round((x1 - x0) / step);
	const ny = Math.round((y1 - y0) / step);
	const kind = new Uint8Array(nx * ny); // 0 none, 1 food, 2 ceramic, 3 back stew surface, 4 back inner wall
	const dTop = new Float32Array(nx * ny);
	const dWall = new Float32Array(nx * ny);
	const wall: {x: number; y: number}[] = [];
	for (let i = 0; i <= 160; i++) {
		const y = mix(BW.y0, Y_IN, i / 160);
		wall.push({x: BW.cx - wIn(y), y}, {x: BW.cx + wIn(y), y});
	}
	const sx = wIn(BW.y0);
	const sy = sx * BW.e;
	const ri = BW.R - BW.t;
	for (let j = 0; j < ny; j++)
		for (let i = 0; i < nx; i++) {
			const x = x0 + (i + 0.5) * step;
			const y = y0 + (j + 0.5) * step;
			const n = j * nx + i;
			const dx = Math.abs(x - BW.cx);
			if (y >= BW.y0 && y <= Y_IN && dx <= wIn(y)) {
				kind[n] = 1;
				dTop[n] = (y - BW.y0) / BW.pxcm;
				let best = 1e9;
				for (const w of wall) {
					const d = (w.x - x) ** 2 + (w.y - y) ** 2;
					if (d < best) best = d;
				}
				dWall[n] = Math.sqrt(best) / BW.pxcm;
			} else if (y >= BW.rimY && ((y <= BW.footTop && dx <= wOut(y)) || (y > BW.footTop && y <= BW.footY && dx <= BW.footR && dx >= BW.footR - 22) || (y > BW.footTop - 2 && y <= BW.footTop + 2 && dx <= BW.footR))) {
				kind[n] = 2;
				dTop[n] = (y - BW.rimY) / BW.pxcm;
				dWall[n] = Math.max(0, dx - wIn(Math.min(y, Y_IN))) / BW.pxcm;
			} else if (y < BW.y0 && y >= BW.y0 - sy && ((x - BW.cx) / sx) ** 2 + ((y - BW.y0) / sy) ** 2 <= 1) {
				kind[n] = 3;
			} else if (y < BW.rimY && ((x - BW.cx) / BW.R) ** 2 + ((y - BW.rimY) / (BW.R * BW.e)) ** 2 <= 1) {
				kind[n] = 4;
			} else if (y >= BW.rimY && y < BW.y0 && dx <= ri) {
				kind[n] = 4;
			}
		}
	return {step, x0, y0, nx, ny, kind, dTop, dWall};
})();

/** δ: how far the power gets before falling to 1/e (cm) */
const DELTA = 0.95;
/** energy absorbed at a point, from the top and from the wall (normalised so a surface point ≈ 1) */
export const energyAt = (dT: number, dW: number, delta = DELTA) => Math.exp(-dT / delta) + 0.9 * Math.exp(-dW / delta);

/**
 * Temperature of the food (°C) after heating, as the heat seeps in. `seep` 0 = straight out of the oven (hot edges,
 * frozen middle), 1 = after standing (even). Values illustrative; the shape follows facts F1–F3, F8, F9, F18.
 */
export const foodTemp = (dT: number, dW: number, seep = 0) => {
	const tau = clamp01(seep);
	// u: how deep a point is, measured in "energy depth" (cm from the heated surfaces, both sides counted)
	const u = -DELTA * Math.log(Math.max(1e-6, energyAt(dT, dW)));
	// the hot band ends at a front ~2.3 cm in; standing time moves it inward, softens it, and the edge cools a little
	const Tedge = 84 - 18 * tau;
	const Tcold = -3 + 53 * Math.pow(tau, 2.2);
	const front = 2.3 + 3.5 * tau;
	const w = 0.45 + 1.3 * tau;
	const s = 1 / (1 + Math.exp(-(front - u) / w));
	const surf = 1 - 0.05 * Math.exp(-dT / 0.3);
	return Math.min(88, (Tcold + (Tedge - Tcold) * s) * surf);
};
/** the temperature at the middle of the cut face (the cold core), computed the same way */
export const CORE = {x: BW.cx, y: BW.y0 + (Y_IN - BW.y0) * 0.48};
export const coreTemp = (seep = 0) => {
	const dT = (CORE.y - BW.y0) / BW.pxcm;
	const dW = (Y_IN - CORE.y) / BW.pxcm;
	return foodTemp(dT, dW, seep);
};
export const EDGE = {x: BW.cx - wIn(BW.y0 + 30) + 12, y: BW.y0 + 30};
export const edgeTemp = (seep = 0) => foodTemp((EDGE.y - BW.y0) / BW.pxcm, 12 / BW.pxcm, seep);

/** A thermal-camera image of the cut bowl (ironbow false colour), drawn on a canvas in world space. */
export const ThermalBowl: React.FC<{seep?: number; frame: number; p?: number; ambient?: number}> = ({seep = 0, frame, p = 1, ambient = 26}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	const G = GRID;
	useLayoutEffect(() => {
		const cv = ref.current;
		if (!cv) return;
		const ctx = cv.getContext('2d')!;
		const img = ctx.createImageData(G.nx, G.ny);
		const D = img.data;
		const surfT = foodTemp(0.25, 3, seep);
		for (let n = 0; n < G.nx * G.ny; n++) {
			const kd = G.kind[n];
			if (!kd) continue;
			const i = n % G.nx;
			const j = (n - i) / G.nx;
			let T = ambient;
			if (kd === 1) T = foodTemp(G.dTop[n], G.dWall[n], seep);
			else if (kd === 2) {
				const ref2 = foodTemp(Math.max(0.2, G.dTop[n] - 0.6), 0.2, seep);
				T = mix(ambient + 6, ref2, 0.55 * Math.exp(-G.dWall[n] / 0.8));
			} else if (kd === 3) T = surfT - 3 + 4 * noise2D('sf', i * 0.05, j * 0.08);
			else if (kd === 4) T = mix(ambient + 10, surfT, 0.35);
			T += hash(i, j, frame) * 0.9 + noise2D('tn', i * 0.04, j * 0.04 + frame * 0.01) * 1.2;
			const c = tIdx(T) * 3;
			const o = n * 4;
			D[o] = LUT[c];
			D[o + 1] = LUT[c + 1];
			D[o + 2] = LUT[c + 2];
			D[o + 3] = 255;
		}
		ctx.putImageData(img, 0, 0);
	});
	return (
		<canvas
			ref={ref}
			width={G.nx}
			height={G.ny}
			style={{position: 'absolute', left: G.x0, top: G.y0, width: G.nx * G.step, height: G.ny * G.step, opacity: p, filter: 'blur(1.2px)'}}
		/>
	);
};

/** The microwave energy being absorbed in the food: gold, strongest at the surfaces, gone a few cm in. */
export const EnergyBowl: React.FC<{t: number; p?: number; delta?: number; flow?: number}> = ({t, p = 1, delta = DELTA, flow = 1}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	const G = GRID;
	useLayoutEffect(() => {
		const cv = ref.current;
		if (!cv) return;
		const ctx = cv.getContext('2d')!;
		const img = ctx.createImageData(G.nx, G.ny);
		const D = img.data;
		const lam = 1.36; // the wave inside watery food: 12.2 cm / ~9
		for (let n = 0; n < G.nx * G.ny; n++) {
			if (G.kind[n] !== 1) continue;
			const dT = G.dTop[n];
			const dW = G.dWall[n];
			const a = Math.exp(-dT / delta) * (0.72 + 0.28 * Math.cos(((dT / lam) * 2 - t * 3.2 * flow) * Math.PI));
			const b = 0.9 * Math.exp(-dW / delta) * (0.72 + 0.28 * Math.cos(((dW / lam) * 2 - t * 3.2 * flow) * Math.PI));
			const e = clamp01(a + b);
			const o = n * 4;
			D[o] = 255;
			D[o + 1] = 170 + 70 * e;
			D[o + 2] = 60 + 110 * e * e;
			D[o + 3] = Math.round(255 * Math.pow(e, 0.85) * p);
		}
		ctx.putImageData(img, 0, 0);
	});
	return <canvas ref={ref} width={G.nx} height={G.ny} style={{position: 'absolute', left: G.x0, top: G.y0, width: G.nx * G.step, height: G.ny * G.step, mixBlendMode: 'screen', filter: 'blur(1.5px)'}} />;
};

/** thermal colours for the oven around the bowl (the air and walls ~room temperature, the glass warmed under the bowl) */
export const ThermalRoom: React.FC<{id: string}> = ({id}) => (
	<g>
		<defs>
			<radialGradient id={`${id}-tp`} cx="0.5" cy="0.5" r="0.5">
				<stop offset="0" stopColor={iron(40)} />
				<stop offset="0.5" stopColor={iron(30)} />
				<stop offset="1" stopColor={iron(24)} stopOpacity="0" />
			</radialGradient>
			<linearGradient id={`${id}-tw`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor={iron(21)} />
				<stop offset="1" stopColor={iron(16)} />
			</linearGradient>
			<radialGradient id={`${id}-vg`} gradientUnits="userSpaceOnUse" cx={BW.cx} cy={BW.rimY + 80} r={720}>
				<stop offset="0.35" stopColor="#000" stopOpacity="0" />
				<stop offset="1" stopColor="#000" stopOpacity="0.72" />
			</radialGradient>
		</defs>
		<rect x={-1500} y={-600} width={4080} height={3600} fill={`url(#${id}-tw)`} />
		<ellipse cx={PLATE.cx} cy={PLATE.cy + 6} rx={PLATE.rx} ry={PLATE.ry} fill={iron(25)} />
		<ellipse cx={PLATE.cx} cy={PLATE.cy + 4} rx={260} ry={64} fill={`url(#${id}-tp)`} style={{filter: 'blur(10px)'}} />
		<rect x={-1500} y={-600} width={4080} height={3600} fill={`url(#${id}-vg)`} />
	</g>
);

/* ============================================================ thermal-camera interface (frame px) */

/** viewfinder corners, the scale bar and the mode tag of a generic thermal camera */
export const ThermalUI: React.FC<{band: Band; p: number; hi?: number; lo?: number}> = ({band, p, hi = T_MAX, lo = T_MIN}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	const q = clamp01(p);
	const ins = 26;
	const L = 46;
	const x0 = band.x0 + ins;
	const x1 = band.x1 - ins;
	const y0 = band.y0 + ins * 0.5;
	const y1 = band.y1 - ins;
	const barH = Math.min(420, band.h * 0.46);
	const bx = x1 - 30;
	const by = band.cy - barH / 2;
	const ticks = [90, 60, 30, 0];
	return (
		<div style={{position: 'absolute', inset: 0, opacity: q}}>
			<FSvg>
				<defs>
					<linearGradient id="tui-bar" x1="0" y1="1" x2="0" y2="0">
						{ironStops.map((s, i) => (
							<stop key={i} offset={s.o} stopColor={s.c} />
						))}
					</linearGradient>
				</defs>
				<g stroke="rgba(255,255,255,0.75)" strokeWidth={3} fill="none">
					<path d={`M ${x0} ${y0 + L} V ${y0} H ${x0 + L}`} />
					<path d={`M ${x1 - L} ${y0} H ${x1} V ${y0 + L}`} />
					<path d={`M ${x0} ${y1 - L} V ${y1} H ${x0 + L}`} />
					<path d={`M ${x1 - L} ${y1} H ${x1} V ${y1 - L}`} />
				</g>
				<rect x={bx} y={by} width={16} height={barH * q} fill="url(#tui-bar)" transform={`translate(0 ${barH * (1 - q)})`} stroke="rgba(255,255,255,0.5)" strokeWidth={1.5} />
				{ticks.map((t) => {
					const y = by + barH * (1 - (t - lo) / (hi - lo));
					return <line key={t} x1={bx - 8} y1={y} x2={bx} y2={y} stroke="rgba(255,255,255,0.7)" strokeWidth={2} />;
				})}
			</FSvg>
			{ticks.map((t) => {
				const y = by + barH * (1 - (t - lo) / (hi - lo));
				return (
					<div key={t} style={{position: 'absolute', left: bx - 14, top: y, transform: 'translate(-100%, -50%)', fontFamily: fonts.mono, fontSize: 20, fontWeight: 600, color: 'rgba(255,255,255,0.82)'}}>
						{t}°
					</div>
				);
			})}
			<div style={{position: 'absolute', left: x0 + 14, top: y0 + 14, fontFamily: fonts.caption, fontWeight: 800, fontSize: 21, letterSpacing: '0.18em', color: 'rgba(255,255,255,0.85)'}}>
				<span style={{display: 'inline-block', width: 10, height: 10, borderRadius: 5, background: RED, marginRight: 10, boxShadow: `0 0 10px ${RED}`}} />
				THERMAL · °C
			</div>
		</div>
	);
};

/** a spot-meter crosshair with its reading, frame px */
export const SpotMeter: React.FC<{x: number; y: number; T: number; p: number; label?: string; side?: 'left' | 'right'; cold?: boolean; below?: boolean}> = ({x, y, T, p, label, side = 'right', cold, below}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	const q = clamp01(p);
	const s = mix(1.6, 1, E.out(q));
	const g = 9;
	const L = 22 * s;
	const col = '#fff';
	const txt = `${T < 0 ? '−' : ''}${Math.abs(T).toFixed(1)} °C`;
	return (
		<>
			<FSvg>
				<g stroke={col} strokeWidth={3} opacity={q} style={{filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.9))'}}>
					<line x1={x - g - L} y1={y} x2={x - g} y2={y} />
					<line x1={x + g} y1={y} x2={x + g + L} y2={y} />
					<line x1={x} y1={y - g - L} x2={x} y2={y - g} />
					<line x1={x} y1={y + g} x2={x} y2={y + g + L} />
				</g>
				<circle cx={x} cy={y} r={2.5} fill={col} opacity={q} />
			</FSvg>
			<div
				style={{
					position: 'absolute',
					left: side === 'right' ? x + 40 : x - 40,
					top: below ? y + 22 : y - 52,
					transform: side === 'left' ? 'translateX(-100%)' : undefined,
					opacity: q,
					textAlign: side,
					whiteSpace: 'nowrap',
				}}
			>
				{label && <div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 20, letterSpacing: '0.18em', color: 'rgba(255,255,255,0.8)', textShadow: '0 1px 6px #000'}}>{label}</div>}
				<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 40, color: cold ? ICE : '#fff', fontVariantNumeric: 'tabular-nums', textShadow: '0 2px 10px rgba(0,0,0,0.9)'}}>{txt}</div>
			</div>
		</>
	);
};

/* ============================================================ the knife */

/** A chef's knife, flat to us, cutting edge down at y = 0 (blade spans x −250 … 300 around its origin). */
export const Knife: React.FC<{x: number; y: number; id: string; blur?: number}> = ({x, y, id, blur = 0}) => (
	<g transform={`translate(${x} ${y})`} style={{filter: blur > 0.3 ? `blur(${blur}px)` : undefined}}>
		<defs>
			<linearGradient id={`${id}-steel`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#7F868F" />
				<stop offset="0.12" stopColor="#E4E8ED" />
				<stop offset="0.55" stopColor="#AEB5BE" />
				<stop offset="0.82" stopColor="#D9DEE4" />
				<stop offset="0.9" stopColor="#FFFFFF" />
				<stop offset="1" stopColor="#8D949D" />
			</linearGradient>
			<linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="0">
				<stop offset="0.3" stopColor="#fff" stopOpacity="0" />
				<stop offset="0.45" stopColor="#fff" stopOpacity="0.55" />
				<stop offset="0.6" stopColor="#fff" stopOpacity="0" />
			</linearGradient>
			<linearGradient id={`${id}-handle`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#3A3B40" />
				<stop offset="0.4" stopColor="#1B1C20" />
				<stop offset="1" stopColor="#09090B" />
			</linearGradient>
		</defs>
		<path d="M -250 -130 L 210 -130 Q 300 -110 318 -2 L 300 0 L -250 0 Z" fill={`url(#${id}-steel)`} />
		<path d="M -250 -130 L 210 -130 Q 300 -110 318 -2 L 300 0 L -250 0 Z" fill={`url(#${id}-sheen)`} />
		<path d="M -250 -14 L 300 -14 L 318 -2 L 300 0 L -250 0 Z" fill="#F7F9FB" opacity={0.85} />
		<line x1={-250} y1={-129} x2={212} y2={-129} stroke="#5E646C" strokeWidth={3} />
		<rect x={-300} y={-136} width={54} height={140} rx={10} fill="#C3C9D0" stroke="#7D838B" strokeWidth={2} />
		<rect x={-610} y={-128} width={316} height={108} rx={46} fill={`url(#${id}-handle)`} />
		{[-560, -460, -360].map((rx) => (
			<circle key={rx} cx={rx} cy={-74} r={11} fill="#D4D9DF" stroke="#6D737B" strokeWidth={2} />
		))}
	</g>
);

/* ============================================================ microwaves arriving (gold) */

/** A wave travelling from (x0, y0) to (x1, y1): a glowing sine, drawn on with `grow`, fading after `fadeAt`. */
export const Wave: React.FC<{x0: number; y0: number; x1: number; y1: number; grow: number; fadeAt?: number; phase: number; amp?: number; wl?: number; width?: number; color?: string; op?: number}> = ({
	x0,
	y0,
	x1,
	y1,
	grow,
	fadeAt = 1,
	phase,
	amp = 9,
	wl = 58,
	width = 3,
	color = GOLD,
	op = 1,
}) => {
	if (grow <= 0) return null;
	const L = Math.hypot(x1 - x0, y1 - y0);
	const ux = (x1 - x0) / L;
	const uy = (y1 - y0) / L;
	const nx = -uy;
	const ny = ux;
	const segs = 40;
	const end = clamp01(grow);
	const lines: React.ReactNode[] = [];
	let px = x0;
	let py = y0;
	for (let i = 1; i <= segs; i++) {
		const f = (i / segs) * end;
		const s = f * L;
		const off = Math.sin((s / wl) * Math.PI * 2 - phase) * amp * Math.min(1, s / 50);
		const x = x0 + ux * s + nx * off;
		const y = y0 + uy * s + ny * off;
		const tail = clamp01(s / (L * 0.45)) ** 1.3;
		const o = (f < fadeAt ? 1 : clamp01(1 - (f - fadeAt) / Math.max(0.001, 1 - fadeAt)) ** 1.5) * tail;
		if (o > 0.01) lines.push(<line key={i} x1={px} y1={py} x2={x} y2={y} stroke={color} strokeWidth={width} strokeLinecap="round" opacity={o * op} />);
		px = x;
		py = y;
	}
	return <g style={{filter: `drop-shadow(0 0 5px ${color}) drop-shadow(0 0 14px ${color})`}}>{lines}</g>;
};

/* ============================================================ water molecules */

/** A lit water molecule: a red oxygen sphere, two white hydrogens (104.5°). `ang` = dipole direction (deg),
 *  `tilt` turns it about that axis (which hydrogen is nearer). Shaded for a light up and to the left. */
export const Molecule: React.FC<{x: number; y: number; ang: number; s?: number; tilt?: number; glow?: number; id: string}> = ({x, y, ang, s = 1, tilt = 0.4, glow = 0, id}) => {
	const half = (104.5 / 2) * (Math.PI / 180);
	const d = 40;
	const rO = 36;
	const rH = 22;
	const ct = Math.cos(tilt);
	// hydrogens in the molecule's frame (dipole along +y), tilt foreshortens their spread
	const hs = [
		{x: Math.sin(half) * d * ct, y: Math.cos(half) * d, z: Math.sin(half) * d * Math.sin(tilt)},
		{x: -Math.sin(half) * d * ct, y: Math.cos(half) * d, z: -Math.sin(half) * d * Math.sin(tilt)},
	];
	const a = (ang * Math.PI) / 180;
	const rot = (p: {x: number; y: number}) => ({x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a)});
	const H = hs.map((h) => ({...rot(h), z: h.z}));
	const atom = (cx: number, cy: number, r: number, fill: string, key: string) => (
		<g key={key}>
			<circle cx={cx} cy={cy} r={r} fill={`url(#${fill})`} />
			<circle cx={cx} cy={cy} r={r} fill="url(#mol-rim)" />
		</g>
	);
	const back = H.filter((h) => h.z < 0);
	const front = H.filter((h) => h.z >= 0);
	return (
		<g transform={`translate(${x} ${y}) scale(${s})`}>
			{glow > 0 && <circle cx={0} cy={0} r={95} fill="url(#mol-heat)" opacity={clamp01(glow)} />}
			{back.map((h, i) => atom(h.x, h.y, rH, 'mol-h', `b${i}${id}`))}
			{atom(0, 0, rO, 'mol-o', `o${id}`)}
			{front.map((h, i) => atom(h.x, h.y, rH, 'mol-h', `f${i}${id}`))}
		</g>
	);
};
/** the gradients the molecules use (put once in the scene's svg) */
export const MoleculeDefs: React.FC = () => (
	<defs>
		<radialGradient id="mol-o" cx="0.36" cy="0.32" r="0.72" fx="0.32" fy="0.27">
			<stop offset="0" stopColor="#FFE1DC" />
			<stop offset="0.16" stopColor="#FF8078" />
			<stop offset="0.5" stopColor="#E0313A" />
			<stop offset="0.86" stopColor="#7E0E16" />
			<stop offset="1" stopColor="#4E070D" />
		</radialGradient>
		<radialGradient id="mol-h" cx="0.36" cy="0.32" r="0.72" fx="0.32" fy="0.27">
			<stop offset="0" stopColor="#FFFFFF" />
			<stop offset="0.3" stopColor="#EEF1F5" />
			<stop offset="0.74" stopColor="#A9B1BC" />
			<stop offset="1" stopColor="#59616C" />
		</radialGradient>
		<radialGradient id="mol-rim" cx="0.34" cy="0.3" r="0.84">
			<stop offset="0.8" stopColor="#FFC56A" stopOpacity="0" />
			<stop offset="0.95" stopColor="#FFC56A" stopOpacity="0.55" />
			<stop offset="1" stopColor="#FFC56A" stopOpacity="0" />
		</radialGradient>
		<radialGradient id="mol-heat">
			<stop offset="0" stopColor="#FF7A3D" stopOpacity="0.75" />
			<stop offset="0.5" stopColor="#FF6A3D" stopOpacity="0.25" />
			<stop offset="1" stopColor="#FF6A3D" stopOpacity="0" />
		</radialGradient>
	</defs>
);

/* ============================================================ the back of a meal box */

/** EAN-13 bars for a number (a real encoding, so the code on the pack is a valid barcode). */
const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const EAN_R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const EAN_P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
export const ean13 = (d12: string) => {
	const ds = d12.split('').map(Number);
	const sum = ds.reduce((s, v, i) => s + v * (i % 2 ? 3 : 1), 0);
	const all = [...ds, (10 - (sum % 10)) % 10];
	const par = EAN_P[all[0]];
	let bits = '101';
	for (let i = 1; i <= 6; i++) bits += (par[i - 1] === 'L' ? EAN_L : EAN_G)[all[i]];
	bits += '01010';
	for (let i = 7; i <= 12; i++) bits += EAN_R[all[i]];
	bits += '101';
	return {bits, digits: all.join('')};
};

/** The back panel of an unbranded frozen meal (HTML, world px): the cooking instructions, LET STAND marked as said. */
export const MealBox: React.FC<{w: number; h: number; depth?: number; mark: number; glow?: number; rotY?: number; rotX?: number; sheen?: number}> = ({w, h, depth = 110, mark, glow = 0, rotY = -16, rotX = 9, sheen = 0}) => {
	const {fonts} = useKit();
	const code = ean13('500012345678');
	const steps: [string, string][] = [
		['1', 'Pierce film several times.'],
		['2', 'Cook on HIGH for 3 min.'],
		['3', 'Peel back film and stir.'],
		['4', 'Cook on HIGH for 1½ min.'],
	];
	const red = '#B3262B';
	return (
		<div style={{position: 'absolute', left: -w / 2, top: -h / 2, width: w, height: h, perspective: 2400, perspectiveOrigin: '50% 40%'}}>
			<div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`}}>
				{/* top face */}
				<div style={{position: 'absolute', left: 0, top: 0, width: w, height: depth, transformOrigin: '0 0', transform: 'rotateX(90deg) translateY(-100%)', background: `linear-gradient(180deg, #8F1D22, ${red})`}}>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(255,255,255,0.16), rgba(255,255,255,0))'}} />
				</div>
				{/* right side */}
				<div style={{position: 'absolute', left: w, top: 0, width: depth, height: h, transformOrigin: '0 0', transform: 'rotateY(90deg)', background: `linear-gradient(90deg, #6E1418, #8A1B20)`}}>
					<div style={{position: 'absolute', left: 18, top: 40, fontFamily: fonts.caption, fontWeight: 800, fontSize: 34, color: 'rgba(255,240,225,0.85)', writingMode: 'vertical-rl', letterSpacing: '0.12em'}}>BEEF STEW</div>
				</div>
				{/* the back panel */}
				<div style={{position: 'absolute', inset: 0, background: red, borderRadius: 4, overflow: 'hidden', boxShadow: 'inset 0 0 0 2px rgba(0,0,0,0.12)'}}>
					<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '22px 30px 14px', color: '#FFF4E8'}}>
						<div style={{fontFamily: fonts.serif, fontSize: 52, lineHeight: 1}}>Beef Stew</div>
						<div style={{fontFamily: fonts.ui, fontWeight: 600, fontSize: 21, opacity: 0.85}}>with vegetables · 400 g</div>
					</div>
					<div style={{display: 'flex', gap: 22, padding: '0 30px'}}>
						<div style={{flex: 1.5, background: '#FFFBF3', borderRadius: 6, overflow: 'hidden'}}>
							<div style={{background: '#16171A', color: '#fff', fontFamily: fonts.caption, fontWeight: 800, fontSize: 21, letterSpacing: '0.16em', padding: '10px 18px'}}>COOKING INSTRUCTIONS</div>
							<div style={{display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px 4px'}}>
								<svg width={58} height={38} viewBox="0 0 58 38">
									<rect x={2} y={2} width={54} height={34} rx={5} fill="none" stroke="#16171A" strokeWidth={3} />
									<rect x={7} y={7} width={32} height={24} rx={3} fill="none" stroke="#16171A" strokeWidth={2.5} />
									<circle cx={47} cy={12} r={3} fill="#16171A" />
									<circle cx={47} cy={22} r={3} fill="#16171A" />
								</svg>
								<div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 24, color: '#16171A'}}>MICROWAVE · 800 W</div>
							</div>
							{steps.map(([n, s]) => (
								<div key={n} style={{display: 'flex', gap: 12, padding: '5px 18px', fontFamily: fonts.ui, fontSize: 22, color: '#2A2A2E', fontWeight: 500}}>
									<span style={{fontWeight: 800, width: 16}}>{n}</span>
									<span>{s}</span>
								</div>
							))}
							<div style={{display: 'flex', gap: 12, padding: '8px 18px 4px', fontFamily: fonts.ui, fontSize: 31, color: '#111', fontWeight: 800, alignItems: 'baseline'}}>
								<span style={{fontSize: 22, width: 16}}>5</span>
								<span
									style={{
										backgroundImage: 'linear-gradient(rgba(255,214,0,0.92), rgba(255,214,0,0.92))',
										backgroundRepeat: 'no-repeat',
										backgroundSize: `${clamp01(mark) * 100}% 0.86em`,
										backgroundPosition: '0 62%',
										padding: '0 0.14em',
										borderRadius: 4,
										textShadow: glow > 0 ? `0 0 ${16 * glow}px rgba(255,200,60,${0.9 * glow})` : undefined,
									}}
								>
									LET STAND 3 MIN.
								</span>
							</div>
							<div style={{padding: '6px 18px 16px', fontFamily: fonts.ui, fontSize: 18, color: '#6A6A70'}}>Check it is piping hot throughout before serving.</div>
						</div>
						<div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 10}}>
							<div style={{background: '#FFFBF3', borderRadius: 6, padding: '10px 14px', fontFamily: fonts.ui, fontSize: 15, color: '#333'}}>
								<div style={{fontWeight: 800, fontSize: 17, marginBottom: 4}}>NUTRITION</div>
								{['Energy', 'Fat', 'Carbohydrate', 'Protein', 'Salt'].map((r, i) => (
									<div key={r} style={{display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #ddd', padding: '2px 0'}}>
										<span>{r}</span>
										<span style={{fontFamily: fonts.mono}}>{'—'}</span>
									</div>
								))}
							</div>
							<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 18, color: '#FFE9DA', letterSpacing: '0.1em'}}>KEEP FROZEN · −18 °C</div>
						</div>
					</div>
					<div style={{position: 'absolute', left: 30, bottom: 20, display: 'flex', flexDirection: 'column', gap: 6}}>
						{[260, 210, 240].map((ww, i) => (
							<div key={i} style={{width: ww, height: 7, borderRadius: 3, background: 'rgba(255,240,230,0.42)'}} />
						))}
					</div>
					<div style={{position: 'absolute', right: 28, bottom: 16, background: '#fff', padding: '8px 12px 4px', borderRadius: 4}}>
						<svg width={code.bits.length * 2.2} height={58}>
							{code.bits.split('').map((b, i) => (b === '1' ? <rect key={i} x={i * 2.2} y={0} width={2.2} height={[0, 1, 2, 46, 47, 48, 49, 50, 92, 93, 94].includes(i) ? 58 : 50} fill="#111" /> : null))}
						</svg>
						<div style={{fontFamily: fonts.mono, fontSize: 14, color: '#111', letterSpacing: '0.18em', textAlign: 'center'}}>{code.digits}</div>
					</div>
					{/* glossy print: light from the upper left, a sheen that slides */}
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0) 40%, rgba(0,0,0,0.16) 100%)'}} />
					<div style={{position: 'absolute', inset: 0, background: `linear-gradient(110deg, rgba(255,255,255,0) ${20 + sheen * 60}%, rgba(255,255,255,0.14) ${26 + sheen * 60}%, rgba(255,255,255,0) ${32 + sheen * 60}%)`}} />
				</div>
			</div>
		</div>
	);
};

/* ============================================================ looking down into the oven */

export const TOP = {cx: 540, cy: 1000, plateR: 340, bowlR: 168, path: 150, pxcm: 23.4};
/** neighbouring hot spots are half a wavelength apart: 12.24 cm / 2 = 6.12 cm (facts F6, F12) */
export const SPOT_S = 6.12 * TOP.pxcm;
/** the two spots the ruler measures (on the lattice, above the plate's centre) */
export const SPOT_A = {x: TOP.cx - SPOT_S / 2, y: TOP.cy - SPOT_S * 1.5};
export const SPOT_B = {x: TOP.cx + SPOT_S / 2, y: TOP.cy - SPOT_S * 1.5};
const FLOOR = {x0: TOP.cx - 400, x1: TOP.cx + 400, y0: TOP.cy - 400, y1: TOP.cy + 400};

/** standing-wave intensity at a floor point: a lattice of antinodes SPOT_S apart, uneven in strength (simplified) */
export const spotField = (x: number, y: number) => {
	const u = (x - SPOT_A.x) / SPOT_S;
	const v = (y - SPOT_A.y) / SPOT_S;
	const base = Math.cos(Math.PI * u) ** 2 * Math.cos(Math.PI * v) ** 2;
	const vary = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(Math.floor(u + 0.5) * 2.3 + Math.floor(v + 0.5) * 1.7));
	return Math.pow(base, 2.2) * vary;
};

/** The hot-spot pattern as a thermal overlay (canvas in world space over the oven floor). */
export const HotSpotMap: React.FC<{p: number; flash?: number; frame: number; t: number}> = ({p, flash = 0, frame, t}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	const step = 4;
	const nx = (FLOOR.x1 - FLOOR.x0) / step;
	const ny = (FLOOR.y1 - FLOOR.y0) / step;
	const field = useMemo(() => {
		const f = new Float32Array(nx * ny);
		for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[j * nx + i] = spotField(FLOOR.x0 + (i + 0.5) * step, FLOOR.y0 + (j + 0.5) * step);
		return f;
	}, [nx, ny]);
	useLayoutEffect(() => {
		const cv = ref.current;
		if (!cv) return;
		const ctx = cv.getContext('2d')!;
		const img = ctx.createImageData(nx, ny);
		const D = img.data;
		const pulse = 0.9 + 0.1 * Math.sin(t * 7) + flash * 0.35;
		for (let n = 0; n < nx * ny; n++) {
			const v = clamp01(field[n] * pulse);
			const T = mix(24, 92, v) + hash(n % nx, Math.floor(n / nx), frame) * 1.2;
			const c = tIdx(T) * 3;
			const o = n * 4;
			D[o] = LUT[c];
			D[o + 1] = LUT[c + 1];
			D[o + 2] = LUT[c + 2];
			D[o + 3] = Math.round(255 * clamp01(p) * clamp01(0.15 + v * 1.4));
		}
		ctx.putImageData(img, 0, 0);
	});
	return <canvas ref={ref} width={nx} height={ny} style={{position: 'absolute', left: FLOOR.x0, top: FLOOR.y0, width: nx * step, height: ny * step, filter: 'blur(2px)', mixBlendMode: 'screen'}} />;
};

/** Looking down into the oven: the dim cavity, the glass plate turning, the bowl riding on it off-centre. */
export const OvenFromAbove: React.FC<{id: string; plateAng: number; t: number; dim?: number}> = ({id, plateAng, t, dim = 0}) => {
	const P = TOP;
	const ba = plateAng - Math.PI * 0.75;
	const bx = P.cx + Math.cos(ba) * P.path;
	const by = P.cy + Math.sin(ba) * P.path;
	const rimO = {x0: P.cx - 560, x1: P.cx + 560, y0: P.cy - 560, y1: P.cy + 560};
	const F = FLOOR;
	return (
		<g>
			<defs>
				<radialGradient id={`${id}-fl`} cx="0.7" cy="0.28" r="0.95">
					<stop offset="0" stopColor="#9A6C3A" />
					<stop offset="0.45" stopColor="#5E3F20" />
					<stop offset="1" stopColor="#1E140A" />
				</radialGradient>
				<pattern id={`${id}-enam`} width={6} height={6} patternUnits="userSpaceOnUse">
					<circle cx={3} cy={3} r={0.9} fill="#000" opacity={0.25} />
				</pattern>
				<radialGradient id={`${id}-inner`} cx="0.62" cy="0.66" r="0.62">
					<stop offset="0" stopColor="#FFFBF2" />
					<stop offset="0.55" stopColor="#E7DCC8" />
					<stop offset="1" stopColor="#9C8F7A" />
				</radialGradient>
				<radialGradient id={`${id}-lip`} cx="0.5" cy="0.5" r="0.5">
					<stop offset="0.84" stopColor="#000" stopOpacity="0" />
					<stop offset="1" stopColor="#000" stopOpacity="0.38" />
				</radialGradient>
				<radialGradient id={`${id}-glass`} cx="0.5" cy="0.5" r="0.5">
					<stop offset="0" stopColor="#fff" stopOpacity="0.04" />
					<stop offset="0.85" stopColor="#fff" stopOpacity="0.1" />
					<stop offset="0.97" stopColor="#fff" stopOpacity="0.32" />
					<stop offset="1" stopColor="#fff" stopOpacity="0.1" />
				</radialGradient>
				<linearGradient id={`${id}-bowl`} x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#E6DDCF" />
					<stop offset="0.5" stopColor="#FBF6EC" />
					<stop offset="1" stopColor="#B9AD99" />
				</linearGradient>
			</defs>
			{/* walls from above (they lean out to the opening) */}
			<defs>
				<linearGradient id={`${id}-wt`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#140D07" />
					<stop offset="1" stopColor="#6A4826" />
				</linearGradient>
				<linearGradient id={`${id}-wb`} x1="0" y1="1" x2="0" y2="0">
					<stop offset="0" stopColor="#0E0905" />
					<stop offset="1" stopColor="#4A321A" />
				</linearGradient>
				<linearGradient id={`${id}-wl`} x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stopColor="#120C06" />
					<stop offset="1" stopColor="#5C3F22" />
				</linearGradient>
				<linearGradient id={`${id}-wr`} x1="1" y1="0" x2="0" y2="0">
					<stop offset="0" stopColor="#1A1108" />
					<stop offset="1" stopColor="#7A5530" />
				</linearGradient>
			</defs>
			<path d={quad([{x: rimO.x0, y: rimO.y0}, {x: rimO.x1, y: rimO.y0}, {x: F.x1, y: F.y0}, {x: F.x0, y: F.y0}])} fill={`url(#${id}-wt)`} />
			<path d={quad([{x: rimO.x0, y: rimO.y1}, {x: rimO.x1, y: rimO.y1}, {x: F.x1, y: F.y1}, {x: F.x0, y: F.y1}])} fill={`url(#${id}-wb)`} />
			<path d={quad([{x: rimO.x0, y: rimO.y0}, {x: F.x0, y: F.y0}, {x: F.x0, y: F.y1}, {x: rimO.x0, y: rimO.y1}])} fill={`url(#${id}-wl)`} />
			<path d={quad([{x: rimO.x1, y: rimO.y0}, {x: F.x1, y: F.y0}, {x: F.x1, y: F.y1}, {x: rimO.x1, y: rimO.y1}])} fill={`url(#${id}-wr)`} />
			{/* the lamp grille on the right wall */}
			{Array.from({length: 18}, (_, i) => {
				const u = (i % 6) / 5;
				const v = Math.floor(i / 6) / 2;
				return <circle key={i} cx={mix(F.x1 + 30, rimO.x1 - 40, v)} cy={mix(P.cy - 300, P.cy - 180, u)} r={4} fill="#FFE9B8" opacity={0.85} />;
			})}
			<rect x={F.x0} y={F.y0} width={F.x1 - F.x0} height={F.y1 - F.y0} fill={`url(#${id}-fl)`} />
			<rect x={F.x0} y={F.y0} width={F.x1 - F.x0} height={F.y1 - F.y0} fill={`url(#${id}-enam)`} />
			{/* the floor meets the walls in a soft dark corner */}
			<rect x={F.x0} y={F.y0} width={F.x1 - F.x0} height={F.y1 - F.y0} fill="none" stroke="#000" strokeOpacity={0.45} strokeWidth={30} style={{filter: 'blur(14px)'}} />
			{/* roller ring, seen through the glass */}
			<g style={{filter: 'blur(2px)'}} opacity={0.7}>
				<circle cx={P.cx} cy={P.cy} r={232} fill="none" stroke="#24170B" strokeWidth={10} />
				{[0, 1, 2].map((i) => {
					const a = plateAng * 0.5 + (i * Math.PI * 2) / 3;
					return <ellipse key={i} cx={P.cx + Math.cos(a) * 232} cy={P.cy + Math.sin(a) * 232} rx={22} ry={13} fill="#120B05" transform={`rotate(${(a * 180) / Math.PI} ${P.cx + Math.cos(a) * 232} ${P.cy + Math.sin(a) * 232})`} />;
				})}
				<circle cx={P.cx} cy={P.cy} r={30} fill="#1A1108" />
			</g>
			{/* the glass plate */}
			<g transform={`rotate(${(plateAng * 180) / Math.PI} ${P.cx} ${P.cy})`}>
				<circle cx={P.cx + 14} cy={P.cy + 18} r={P.plateR} fill="rgba(0,0,0,0.25)" style={{filter: 'blur(10px)'}} />
				<circle cx={P.cx} cy={P.cy} r={P.plateR} fill={`url(#${id}-glass)`} stroke="rgba(255,246,228,0.85)" strokeWidth={4} />
				<circle cx={P.cx} cy={P.cy} r={P.plateR - 46} fill="none" stroke="rgba(255,246,228,0.22)" strokeWidth={3} />
				<path d={`M ${P.cx - 40} ${P.cy + P.plateR - 24} L ${P.cx + 40} ${P.cy + P.plateR - 24}`} stroke="rgba(255,255,255,0.55)" strokeWidth={6} strokeLinecap="round" />
			</g>
			<path d={`M ${P.cx - P.plateR * 0.7} ${P.cy - P.plateR * 0.7} A ${P.plateR - 6} ${P.plateR - 6} 0 0 1 ${P.cx + P.plateR * 0.2} ${P.cy - P.plateR + 8}`} fill="none" stroke="#fff" strokeWidth={5} opacity={0.5} strokeLinecap="round" />
			{/* the bowl from above, riding on the plate */}
			<g transform={`translate(${bx} ${by})`}>
				{/* contact shadow + the long soft shadow from the lamp (upper right) */}
				<circle cx={-30} cy={34} r={P.bowlR + 20} fill="rgba(0,0,0,0.42)" style={{filter: 'blur(22px)'}} />
				<circle cx={-8} cy={10} r={P.bowlR + 2} fill="rgba(0,0,0,0.55)" style={{filter: 'blur(6px)'}} />
				<circle r={P.bowlR} fill={`url(#${id}-bowl)`} />
				{/* the inside wall going down to the stew: lit on the side away from the lamp */}
				<circle r={P.bowlR - 13} fill={`url(#${id}-inner)`} />
				<g transform={`rotate(${(plateAng * 180) / Math.PI})`}>
					<StewSurface ang={0} id={`${id}-st`} cx={0} cy={0} rx={P.bowlR - 40} ry={P.bowlR - 40} />
				</g>
				{/* the rim's shadow falling on the stew, and the lip catching the light */}
				<circle cx={6} cy={-6} r={P.bowlR - 40} fill={`url(#${id}-lip)`} />
				<circle r={P.bowlR - 2} fill="none" stroke="#24508E" strokeWidth={4} opacity={0.75} />
				<path d={`M ${-(P.bowlR - 6) * 0.2} ${-(P.bowlR - 6) * 0.98} A ${P.bowlR - 6} ${P.bowlR - 6} 0 0 1 ${(P.bowlR - 6) * 0.94} ${(P.bowlR - 6) * 0.34}`} fill="none" stroke="#FFFFFF" strokeWidth={5} opacity={0.85} strokeLinecap="round" />
				<circle r={P.bowlR - 1} fill="none" stroke="#FFFCF4" strokeWidth={2} opacity={0.6} />
			</g>
			{dim > 0 && <rect x={rimO.x0} y={rimO.y0} width={rimO.x1 - rimO.x0} height={rimO.y1 - rimO.y0} fill="#000" opacity={dim} />}
			<Steam x={bx} y={by - 20} t={t} amount={0.35} spread={90} k={0.55} />
		</g>
	);
};
/** where the bowl is on the plate (world px) */
export const bowlTop = (plateAng: number) => {
	const ba = plateAng - Math.PI * 0.75;
	return {x: TOP.cx + Math.cos(ba) * TOP.path, y: TOP.cy + Math.sin(ba) * TOP.path};
};

/** A clear acrylic ruler with real cm/mm ticks at the drawing's scale (TOP.pxcm), from (x, y) going right. */
export const Ruler: React.FC<{x: number; y: number; cm?: number; p?: number}> = ({x, y, cm = 9, p = 1}) => {
	const {fonts} = useKit();
	const L = cm * TOP.pxcm;
	const ticks: React.ReactNode[] = [];
	for (let mm = 0; mm <= cm * 10; mm++) {
		const tx = x + (mm / 10) * TOP.pxcm;
		const h = mm % 10 === 0 ? 22 : mm % 5 === 0 ? 15 : 9;
		ticks.push(<line key={mm} x1={tx} y1={y} x2={tx} y2={y + h} stroke="#fff" strokeWidth={mm % 10 === 0 ? 2.2 : 1.2} opacity={0.9} />);
	}
	return (
		<g opacity={clamp01(p)}>
			<rect x={x - 18} y={y - 4} width={L + 36} height={64} rx={6} fill="rgba(220,236,255,0.16)" stroke="rgba(255,255,255,0.7)" strokeWidth={2} />
			<rect x={x - 18} y={y - 4} width={L + 36} height={12} rx={4} fill="rgba(255,255,255,0.18)" />
			{ticks}
			{Array.from({length: cm + 1}, (_, i) => (
				<text key={i} x={x + i * TOP.pxcm} y={y + 44} fill="#fff" fontFamily={fonts.mono} fontSize={15} fontWeight={700} textAnchor="middle" opacity={0.92}>
					{i}
				</text>
			))}
		</g>
	);
};

/* ============================================================ the spoon */

/** A steel spoon dipped into the stew at (x, y) (the bowl of the spoon hidden under the surface), handle up-left. */
export const Spoon: React.FC<{x: number; y: number; ang?: number; p?: number; id: string}> = ({x, y, ang = -40, p = 1, id}) =>
	p <= 0 ? null : (
		<g transform={`translate(${x} ${y}) rotate(${ang})`} opacity={clamp01(p * 2)}>
			<defs>
				<linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stopColor="#6F767F" />
					<stop offset="0.35" stopColor="#F4F6F9" />
					<stop offset="0.6" stopColor="#C9CFD6" />
					<stop offset="1" stopColor="#7E858E" />
				</linearGradient>
			</defs>
			<path d="M -9 0 L -14 -360 Q 0 -384 14 -360 L 9 0 Z" fill={`url(#${id}-metal)`} />
			<path d="M -3 -10 L -5 -350" stroke="#fff" strokeWidth={3} opacity={0.75} />
			<ellipse cx={0} cy={2} rx={26} ry={8} fill="#7A2A12" opacity={0.9} />
		</g>
	);
