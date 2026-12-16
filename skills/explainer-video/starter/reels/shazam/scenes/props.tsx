import {noise2D} from '@remotion/noise';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {useVideoConfig} from 'remotion';
import {E, clamp01, mix, prog, rand, useAspect, useCue, useKit, useLook, useStage} from '../../../src/engine';
import type {WordRef} from '../../../src/engine';

/*
 * Reel-specific drawings for shazam. Every picture is drawn in a "world" (design px, 1080 wide) and placed into the
 * frame being rendered (9:16, 4:5, 1:1, 16:9) by useCam(), so each aspect gets a native composition. Labels and
 * readouts are drawn in frame space (crisp, never zoomed) at points projected from the world with v.P().
 *
 * One synthesised song (makeSong) drives everything: the phone's live picture, the spectrogram, its peaks (the stars),
 * the noise stars, the pairs, the hashes (packed exactly as in Wang 2003: 10 + 10 + 10 bits) and the match counts.
 */

/* ============================================================ palette */

export const INK = '#0b0c0f';
export const PAPER = '#f4f5f7';
export const MUTED = '#9aa0aa';
export const GOLD = '#F5B53D';
export const GOLD_HI = '#FFE2A0';
export const BLUE = '#3B82F6';
export const BLUE_HI = '#93C5FD';
export const GREEN = '#34D399';
export const RED = '#F05252';
export const COOL = '#AFC0DC';
export const WARM = '#FFB766';

/* ============================================================ clock */

/** Global time (s from frame 0): the live picture on the phone runs on it, so the last scene lands on frame 0. */
export const useClock = () => {
	const c = useCue();
	const {durationInFrames, fps} = useVideoConfig();
	return {g: (c.frame + c.scene.seqStart) / fps, total: durationInFrames / fps, gAt: (ref: WordRef) => (c.at(ref) + c.scene.seqStart) / fps};
};

/** light that overshoots on its word (+amount in ~5 frames, settled by ~20) */
export const flare = (c: ReturnType<typeof useCue>, ref: WordRef, amount = 0.4) => {
	const up = c.p(ref, c.sec(0.08), E.out);
	const down = c.p(ref, c.sec(0.36), E.inOut, c.sec(0.08));
	return 1 + amount * up * (1 - down);
};

/** shake on an impact word */
export const shakeAt = (c: ReturnType<typeof useCue>, ref: WordRef, amp = 9) => {
	const hit = c.p(ref, c.sec(0.3), E.out);
	return hit > 0 && hit < 1 ? Math.sin(c.t * 70) * amp * (1 - hit) : 0;
};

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
 * point looked at (x, y) and the zoom z on their words (log-space zoom, ease-in-out). Returns the CSS transform for
 * world layers and P() to put frame-space labels on world points.
 */
export function useCam(box: WBox, initial: Cam, keys: CamKey[] = [], o: {drift?: number; float?: number; fit?: number} = {}) {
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
	// breathing and float run on the global clock with whole cycles over the reel, so a cut between two scenes that
	// share a camera is seamless and the last frame matches frame 0 (the loop)
	const {durationInFrames} = useVideoConfig();
	const gl = (c.frame + c.scene.seqStart) / Math.max(1, durationInFrames);
	const TAU = Math.PI * 2;
	const sceneP = clamp01(c.frame / Math.max(1, c.len));
	const z = st.z * (1 + (o.drift ?? 0) * sceneP) * (1 + 0.012 * Math.sin(TAU * gl * 17));
	const fl = o.float ?? 4;
	const fx = fl ? (Math.sin(TAU * gl * 11 + 1) * 0.65 + Math.sin(TAU * gl * 23 + 2) * 0.35) * fl : 0;
	const fy = fl ? (Math.sin(TAU * gl * 13 + 4) * 0.65 + Math.sin(TAU * gl * 29 + 5) * 0.35) * fl : 0;
	const s = k * z;
	const ox = band.cx + fx;
	const oy = band.cy + fy;
	const P = (x: number, y: number) => ({x: ox + (x - st.x) * s, y: oy + (y - st.y) * s});
	/** a layer at another depth: par > 1 is nearer (moves and zooms more), par < 1 farther */
	const tf = (par = 1) => {
		const sp = k * Math.pow(z, par);
		return `translate(${ox}px, ${oy}px) scale(${sp}) translate(${-st.x}px, ${-st.y}px)`;
	};
	/** P() for a layer at depth `par` */
	const Pp = (x: number, y: number, par = 1) => {
		const sp = k * Math.pow(z, par);
		return {x: ox + (x - st.x) * sp, y: oy + (y - st.y) * sp};
	};
	return {band, k, s, z, x: st.x, y: st.y, P, Pp, tf};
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
/** A frame-space SVG (overlays: leaders, brackets). */
export const FSvg: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => {
	const {width, height} = useVideoConfig();
	return (
		<svg width={width} height={height} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', ...style}}>
			{children}
		</svg>
	);
};
/** HTML at a world point (world px inside a World layer). */
export const At: React.FC<{x: number; y: number; w?: number; h?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({x, y, w, h, children, style}) => (
	<div style={{position: 'absolute', left: x, top: y, width: w, height: h, ...style}}>{children}</div>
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
	ink?: string;
}> = ({x, y, lx, ly, text, sub, p, color = PAPER, size = 26, align = 'center', dot = true, strike = 0, strikeColor = RED, ink}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	const line = clamp01(p * 1.7);
	const txt = clamp01((p - 0.3) / 0.7);
	const ex = mix(x, lx, line);
	const ey = mix(y, ly, line);
	const up = ly < y;
	const tx = align === 'center' ? '-50%' : align === 'right' ? '-100%' : '0%';
	const dark = (ink ?? color) !== PAPER && ink !== undefined;
	return (
		<>
			<FSvg>
				<line x1={x} y1={y} x2={ex} y2={ey} stroke={color} strokeOpacity={0.75} strokeWidth={2} />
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
				<div style={{position: 'relative', display: 'inline-block', fontFamily: fonts.caption, fontWeight: 800, fontSize: size, letterSpacing: '0.16em', color: ink ?? color, textShadow: dark ? 'none' : '0 2px 14px rgba(0,0,0,0.85)'}}>
					{text}
					{strike > 0 && <div style={{position: 'absolute', left: -6, right: -6 + size * 0.16, top: '50%', height: Math.max(4, size * 0.16), marginTop: -2, borderRadius: 3, background: strikeColor, transform: `scaleX(${clamp01(strike)})`, transformOrigin: '0 50%'}} />}
				</div>
				{sub && <div style={{fontFamily: fonts.mono, fontWeight: 600, fontSize: size * 0.74, letterSpacing: '0.02em', color: dark ? '#4b505a' : '#C6CBD5', textShadow: dark ? 'none' : '0 2px 10px rgba(0,0,0,0.9), 0 0 3px rgba(0,0,0,0.8)', marginTop: 4, fontVariantNumeric: 'tabular-nums'}}>{sub}</div>}
			</div>
		</>
	);
};

/** The quiet honesty note, frame px. */
export const Honest: React.FC<{x: number; y: number; children: React.ReactNode; align?: 'left' | 'right' | 'center'; p?: number; light?: boolean}> = ({x, y, children, align = 'left', p = 1, light}) => {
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
				color: light ? 'rgba(60,64,72,0.62)' : 'rgba(200,204,212,0.62)',
				whiteSpace: 'nowrap',
				opacity: clamp01(p),
			}}
		>
			{children}
		</div>
	);
};

/** The honesty note in the band's lower-left corner (any aspect). */
export const BandNote: React.FC<{v: View; children: React.ReactNode; p?: number; light?: boolean}> = ({v, children, p = 1, light}) => (
	<Honest x={v.band.x0 + (v.band.land ? 70 : 72)} y={v.band.y1 - 40} p={p} light={light}>
		{children}
	</Honest>
);

/** A dark readout plate (frame px): mono digits, tabular. */
export const Readout: React.FC<{x: number; y: number; p: number; children: React.ReactNode; align?: 'center' | 'left' | 'right'; light?: boolean; style?: React.CSSProperties}> = ({x, y, p, children, align = 'center', light, style}) => {
	if (p <= 0) return null;
	const tx = align === 'center' ? '-50%' : align === 'right' ? '-100%' : '0%';
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y,
				transform: `translate(${tx}, -50%) scale(${mix(0.9, 1, p)})`,
				opacity: clamp01(p * 1.4),
				padding: '16px 24px',
				borderRadius: 18,
				background: light ? 'rgba(255,255,255,0.92)' : 'rgba(12,14,19,0.82)',
				border: light ? '1px solid rgba(10,12,20,0.1)' : '1px solid rgba(255,255,255,0.09)',
				boxShadow: light ? '0 18px 40px rgba(20,24,40,0.14)' : '0 18px 50px rgba(0,0,0,0.55)',
				backdropFilter: 'blur(6px)',
				whiteSpace: 'nowrap',
				...style,
			}}
		>
			{children}
		</div>
	);
};

/* ============================================================ the song, computed */

/** the clip: 5 s × 0–4 kHz, 40 columns a second, 96 frequency rows */
export const T = 200;
export const F = 96;
export const SEC = 5 / T;
export const HZ = 4000 / F;
/** a patch (where only the brightest point is kept): 10 columns × 12 rows */
export const PT = 10;
export const PF = 12;
export const SONG = {title: 'Neon Harbor', artist: 'The Late Arrivals'};

function rng(seed: number) {
	let a = seed >>> 0;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export type Star = {t: number; f: number; e: number};
export type Song = {
	clean: Float32Array;
	noise: Float32Array;
	talk: Float32Array;
	max: number;
	stars: Star[];
	noisy: Star[];
	kept: boolean[];
	extra: Star[];
	extraTalk: Star[];
	extraClink: Star[];
	clinks: number[];
	hashes: number;
};

/** A short pop song in a noisy bar, as a spectrogram: kick, snare, hats, bass, a melody with harmonics, a pad; and,
 *  separately, the bar: chatter (syllables with formants) and two glass clinks. */
export function makeSong(seed = 11): Song {
	const r = rng(seed);
	const clean = new Float32Array(T * F);
	const noise = new Float32Array(T * F);
	const talk = new Float32Array(T * F);
	const add = (buf: Float32Array, t: number, f: number, v: number) => {
		if (t < 0 || t >= T || f < 0 || f >= F) return;
		buf[t * F + f] += v;
		if (f + 1 < F) buf[t * F + f + 1] += v * 0.32;
		if (f > 0) buf[t * F + f - 1] += v * 0.32;
	};
	const bass = [4, 4, 5, 3, 4, 4, 6, 5, 4, 5];
	const scale = [15, 17, 20, 22, 24, 27, 29, 32];
	let mi = 3;
	for (let b = 0; b < 10; b++) {
		const t0 = b * 20;
		for (let dt = 0; dt < 5; dt++) for (let f = 0; f < 6; f++) add(clean, t0 + dt, f, 1.4 * Math.exp(-dt / 1.5) * Math.exp(-f / 2.4));
		if (b % 2 === 1) for (let dt = 0; dt < 3; dt++) for (let f = 8; f < 70; f++) add(clean, t0 + dt, f, 0.24 * Math.exp(-dt / 1) * (0.5 + 0.5 * r()));
		for (const h of [0, 10]) for (let dt = 0; dt < 2; dt++) for (let f = 72; f < F; f++) add(clean, t0 + h + dt, f, 0.17 * (0.4 + 0.6 * r()));
		for (let dt = 0; dt < 19; dt++) {
			add(clean, t0 + dt, bass[b], 1.0 * Math.exp(-dt / 15));
			add(clean, t0 + dt, bass[b] * 2, 0.4 * Math.exp(-dt / 12));
		}
		for (const h of [0, 10]) {
			mi = Math.max(0, Math.min(scale.length - 1, mi + Math.round((r() - 0.5) * 3)));
			const f0 = scale[mi];
			const len = 7 + Math.floor(r() * 3);
			for (let dt = 0; dt < len; dt++) {
				const env = Math.min(1, dt / 1.5) * Math.exp(-dt / 11);
				const vib = dt > 4 && dt % 3 < 1 ? 1 : 0;
				[1, 2, 3, 4].forEach((kk, i) => add(clean, t0 + h + dt, f0 * kk + vib, [1.0, 0.55, 0.32, 0.18][i] * env));
			}
		}
		for (const pr of [11, 14, 16]) for (let dt = 0; dt < 20; dt++) add(clean, t0 + dt, pr + (b % 4 === 2 ? 1 : 0), 0.08);
	}
	// the bar: chatter and two glass clinks
	for (let k = 0; k < 34; k++) {
		const t0 = Math.floor(r() * T);
		const d = 3 + Math.floor(r() * 6);
		const a = 0.14 + r() * 0.3;
		const fo = [6 + Math.floor(r() * 4), 17 + Math.floor(r() * 7), 29 + Math.floor(r() * 9)];
		for (let dt = 0; dt < d; dt++)
			fo.forEach((f, i) => {
				add(noise, t0 + dt, f, a * [1, 0.7, 0.4][i] * Math.sin((Math.PI * (dt + 0.5)) / d));
				add(talk, t0 + dt, f, a * [1, 0.7, 0.4][i] * Math.sin((Math.PI * (dt + 0.5)) / d));
			});
	}
	const clinks = [48, 131];
	for (const tc of clinks) {
		for (let f = 33; f < F; f++) add(noise, tc, f, 0.75 * (0.6 + 0.4 * r()));
		for (const p of [46, 64, 78, 91]) for (let dt = 0; dt < 30; dt++) add(noise, tc + dt, p, 0.62 * Math.exp(-dt / 9));
	}
	let max = 0;
	for (let i = 0; i < clean.length; i++) max = Math.max(max, clean[i] + noise[i]);
	const peaks = (get: (i: number) => number) => {
		const out: Star[] = [];
		for (let a = 0; a < T; a += PT)
			for (let b = 0; b < F; b += PF) {
				let best = -1;
				let bt = 0;
				let bf = 0;
				for (let t = a; t < Math.min(T, a + PT); t++)
					for (let f = b; f < Math.min(F, b + PF); f++) {
						const v = get(t * F + f);
						if (v > best) {
							best = v;
							bt = t;
							bf = f;
						}
					}
				if (best > max * 0.06) out.push({t: bt, f: bf, e: best / max});
			}
		return out;
	};
	const stars = peaks((i) => clean[i]);
	const noisy = peaks((i) => clean[i] + noise[i]);
	const near = (a: Star, b: Star) => Math.abs(a.t - b.t) <= 1 && Math.abs(a.f - b.f) <= 1;
	const kept = stars.map((s) => noisy.some((n) => near(n, s)));
	const extra = noisy.filter((n) => !stars.some((s) => near(n, s)));
	const isClink = (s: Star) => clinks.some((tc) => s.t >= tc - 1 && s.t <= tc + 30) && s.f >= 33;
	const extraClink = extra.filter(isClink);
	const extraTalk = extra.filter((s) => !isClink(s));
	let hashes = 0;
	for (const a of stars) hashes += targets(stars, a).length;
	return {clean, noise, talk, max, stars, noisy, kept, extra, extraTalk, extraClink, clinks, hashes};
}

let SONG_CACHE: Song | null = null;
export const getSong = () => (SONG_CACHE ??= makeSong(11));
export const useSong = () => useMemo(() => getSong(), []);

/** The target zone: up to `fan` stars 1–60 columns later (≤ 1.5 s), within ±32 rows (Wang §2.2, fan-out F = 10). */
export function targets(stars: Star[], a: Star, fan = 10) {
	return stars
		.filter((s) => s.t > a.t + 1 && s.t < a.t + 60 && Math.abs(s.f - a.f) < 32)
		.sort((x, y) => x.t - y.t)
		.slice(0, fan);
}
/** Wang's hash: two frequencies and the time between them, 10 bits each, packed into one 32-bit number. */
export const hashOf = (a: Star, b: Star) => (((a.f & 0x3ff) << 20) | ((b.f & 0x3ff) << 10) | ((b.t - a.t) & 0x3ff)) >>> 0;
export const hex = (n: number) => '0x' + n.toString(16).toUpperCase().padStart(8, '0');
export const hzOf = (f: number) => Math.round((f + 0.5) * HZ);

/* ============================================================ the spectrogram (loud = bright) */

/** gold heat: black → amber → gold → white */
const HEAT: [number, number, number, number][] = [
	[0.0, 7, 8, 11],
	[0.16, 22, 17, 12],
	[0.36, 78, 46, 14],
	[0.58, 176, 104, 24],
	[0.78, 242, 178, 64],
	[0.92, 255, 226, 160],
	[1.0, 255, 250, 236],
];
const LUT = (() => {
	const out = new Uint8ClampedArray(256 * 3);
	for (let i = 0; i < 256; i++) {
		const u = i / 255;
		let k = 0;
		while (k < HEAT.length - 2 && u > HEAT[k + 1][0]) k++;
		const [o0, r0, g0, b0] = HEAT[k];
		const [o1, r1, g1, b1] = HEAT[k + 1];
		const q = clamp01((u - o0) / (o1 - o0));
		out[i * 3] = r0 + (r1 - r0) * q;
		out[i * 3 + 1] = g0 + (g1 - g0) * q;
		out[i * 3 + 2] = b0 + (b1 - b0) * q;
	}
	return out;
})();
export const heatCss = (u: number) => {
	const i = Math.max(0, Math.min(255, Math.round(u * 255))) * 3;
	return `rgb(${LUT[i]},${LUT[i + 1]},${LUT[i + 2]})`;
};

/** the brightness of one cell, 0…1 (gamma so quiet sounds still show) */
export const cell = (song: Song, t: number, f: number, noise = 1) => {
	const v = (song.clean[t * F + f] + noise * song.noise[t * F + f]) / song.max;
	return Math.pow(clamp01(v), 0.5);
};

/**
 * The spectrogram on a canvas: `reveal` sweeps it in left → right, `noise` mixes the bar in, `gain` overshoots light,
 * `cut` (0…1) throws away every cell but the peaks (a sweep with a ragged edge), `pixel` shows the cells as blocks.
 */
export const Spectro: React.FC<{
	x: number;
	y: number;
	w: number;
	h: number;
	reveal?: number;
	noise?: number;
	gain?: number;
	cut?: number;
	pixel?: boolean;
	opacity?: number;
	keepAll?: boolean;
	style?: React.CSSProperties;
	hot?: {t0: number; t1: number; f0: number; f1: number; amt: number};
}> = ({x, y, w, h, reveal = 1, noise = 1, gain = 1, cut = 0, pixel = false, opacity = 1, style, hot}) => {
	const song = useSong();
	const ref = useRef<HTMLCanvasElement>(null);
	const peakSet = useMemo(() => {
		const s = new Set<number>();
		for (const st of song.noisy) s.add(st.t * F + st.f);
		return s;
	}, [song]);
	useLayoutEffect(() => {
		const cv = ref.current;
		if (!cv) return;
		const ctx = cv.getContext('2d')!;
		const img = ctx.createImageData(T, F);
		const D = img.data;
		const tr = reveal * (T + 12);
		for (let t = 0; t < T; t++) {
			const rv = clamp01((tr - t) / 12);
			for (let f = 0; f < F; f++) {
				let u = cell(song, t, f, noise) * gain * rv;
				if (hot && t >= hot.t0 && t < hot.t1 && f >= hot.f0 && f < hot.f1) u *= 1 + hot.amt;
				if (cut > 0 && !peakSet.has(t * F + f)) {
					// ragged sweep: each cell leaves when the sweep passes it (+ a random delay)
					const k = clamp01((cut * 1.35 - (t / T) * 0.6 - rand(t * 131 + f * 7) * 0.35) / 0.12);
					u *= 1 - k;
				}
				const c = Math.max(0, Math.min(255, Math.round(clamp01(u) * 255))) * 3;
				const o = ((F - 1 - f) * T + t) * 4;
				D[o] = LUT[c];
				D[o + 1] = LUT[c + 1];
				D[o + 2] = LUT[c + 2];
				D[o + 3] = 255;
			}
		}
		ctx.putImageData(img, 0, 0);
	});
	return (
		<canvas
			ref={ref}
			width={T}
			height={F}
			style={{position: 'absolute', left: x, top: y, width: w, height: h, opacity, imageRendering: pixel ? 'pixelated' : 'auto', ...style}}
		/>
	);
};

/** star centre in a panel */
export const starXY = (s: {t: number; f: number}, x: number, y: number, w: number, h: number) => ({x: x + ((s.t + 0.5) / T) * w, y: y + h - ((s.f + 0.5) / F) * h});

/** the gradients the stars use (once per svg) */
export const StarDefs: React.FC<{id: string}> = ({id}) => (
	<defs>
		<radialGradient id={`${id}-g`}>
			<stop offset="0" stopColor="#FFF6DC" stopOpacity="1" />
			<stop offset="0.25" stopColor={GOLD_HI} stopOpacity="0.85" />
			<stop offset="0.6" stopColor={GOLD} stopOpacity="0.25" />
			<stop offset="1" stopColor={GOLD} stopOpacity="0" />
		</radialGradient>
		<radialGradient id={`${id}-c`}>
			<stop offset="0" stopColor="#F1F5FF" stopOpacity="0.95" />
			<stop offset="0.3" stopColor={COOL} stopOpacity="0.6" />
			<stop offset="1" stopColor={COOL} stopOpacity="0" />
		</radialGradient>
		<radialGradient id={`${id}-w`}>
			<stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
			<stop offset="0.35" stopColor="#FFFFFF" stopOpacity="0.5" />
			<stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
		</radialGradient>
	</defs>
);

/** one star: a soft halo + a core; kind 'g' gold (the song), 'c' cool (noise), 'w' white (neutral) */
export const StarDot: React.FC<{x: number; y: number; r: number; id: string; kind?: 'g' | 'c' | 'w'; o?: number; tw?: number; spike?: number}> = ({x, y, r, id, kind = 'g', o = 1, tw = 1, spike = 0}) => {
	if (o <= 0.003) return null;
	const core = kind === 'g' ? '#FFF8E6' : kind === 'c' ? '#EEF3FF' : '#FFFFFF';
	return (
		<g opacity={o}>
			<circle cx={x} cy={y} r={r * 3.4 * tw} fill={`url(#${id}-${kind})`} />
			{spike > 0 && (
				<g stroke={core} strokeOpacity={0.55 * spike} strokeWidth={1.4} strokeLinecap="round">
					<line x1={x - r * 5 * spike} y1={y} x2={x + r * 5 * spike} y2={y} />
					<line x1={x} y1={y - r * 5 * spike} x2={x} y2={y + r * 5 * spike} />
				</g>
			)}
			<circle cx={x} cy={y} r={r * 0.62} fill={core} />
		</g>
	);
};

/* ============================================================ the bar (world px, 1080 wide) */

/** the bar's lamps: out-of-focus highlights (bokeh) behind the back bar */
const BOKEH = Array.from({length: 26}, (_, i) => ({
	x: rand(i * 4.1) * 1180 - 50,
	y: 470 + rand(i * 9.7) * 520,
	r: 26 + rand(i * 2.3) * 58,
	o: 0.1 + rand(i * 5.9) * 0.22,
	c: rand(i * 1.7) > 0.72 ? '#FFD8A0' : rand(i * 3.3) > 0.5 ? '#FF9F4A' : '#FFC170',
}));
type Bottle = {x: number; w: number; h: number; neck: number; tint: string; label: number; shape: number};
const SHELVES = [700, 900, 1100];
const BOTTLES: Bottle[][] = SHELVES.map((_, s) => {
	const out: Bottle[] = [];
	let x = -30 + rand(s * 9) * 30;
	let i = 0;
	while (x < 1110) {
		const shape = Math.floor(rand(s * 71 + i * 3.7) * 4);
		const w = shape === 1 ? 64 : shape === 2 ? 46 : 52 + rand(i + s * 5) * 10;
		const h = shape === 1 ? 128 : shape === 2 ? 170 : 150 + rand(i * 2 + s) * 26;
		const tints = ['#7a3a0c', '#2f4a1c', '#8a6a2a', '#3a2010', '#9aa6a0', '#5a1a12', '#b07a2a'];
		out.push({x, w, h, neck: shape === 1 ? 0.18 : shape === 2 ? 0.42 : 0.34, tint: tints[Math.floor(rand(s * 13 + i * 5.1) * tints.length)], label: rand(i * 7 + s), shape});
		x += w + 10 + rand(i * 11 + s) * 16;
		i++;
	}
	return out;
});

const bottlePath = (b: Bottle, base: number) => {
	const {x, w, h, neck} = b;
	const nw = w * (b.shape === 1 ? 0.42 : 0.3);
	const top = base - h;
	const sh = top + h * neck;
	const cx = x + w / 2;
	const r = b.shape === 1 ? 6 : w * 0.18;
	return `M ${x} ${base} L ${x} ${sh + r} Q ${x} ${sh} ${x + r} ${sh - r * 0.4} L ${cx - nw / 2} ${top + h * neck * 0.55} L ${cx - nw / 2} ${top + 8} L ${cx - nw / 2 - 2} ${top} L ${cx + nw / 2 + 2} ${top} L ${cx + nw / 2} ${top + 8} L ${cx + nw / 2} ${top + h * neck * 0.55} L ${x + w - r} ${sh - r * 0.4} Q ${x + w} ${sh} ${x + w} ${sh + r} L ${x + w} ${base} Z`;
};

/** The back bar: a warm wall, three lit shelves of bottles, lamps out of focus. Drawn far (blurred by the caller). */
export const BackBar: React.FC<{id: string; glow?: number}> = ({id, glow = 1}) => (
	<g>
		<defs>
			<linearGradient id={`${id}-wall`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#3a2414" />
				<stop offset="0.5" stopColor="#6e4424" />
				<stop offset="1" stopColor="#3c2413" />
			</linearGradient>
			<linearGradient id={`${id}-led`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#FFC37A" stopOpacity="0" />
				<stop offset="0.7" stopColor="#FFB45E" stopOpacity="0.32" />
				<stop offset="1" stopColor="#FFD9A6" stopOpacity="0.85" />
			</linearGradient>
			<linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="0">
				<stop offset="0" stopColor="#ffffff" stopOpacity="0.0" />
				<stop offset="0.16" stopColor="#ffffff" stopOpacity="0.38" />
				<stop offset="0.26" stopColor="#ffffff" stopOpacity="0.04" />
				<stop offset="0.8" stopColor="#ffffff" stopOpacity="0.0" />
				<stop offset="0.92" stopColor="#ffffff" stopOpacity="0.18" />
				<stop offset="1" stopColor="#ffffff" stopOpacity="0" />
			</linearGradient>
			<radialGradient id={`${id}-bk`}>
				<stop offset="0" stopColor="#fff" stopOpacity="1" />
				<stop offset="0.7" stopColor="#fff" stopOpacity="0.85" />
				<stop offset="1" stopColor="#fff" stopOpacity="0" />
			</radialGradient>
			<radialGradient id={`${id}-pool`} cx="0.5" cy="0.4" r="0.6">
				<stop offset="0" stopColor="#FFBE78" stopOpacity="0.7" />
				<stop offset="1" stopColor="#FFB566" stopOpacity="0" />
			</radialGradient>
		</defs>
		<rect x={-400} y={380} width={1900} height={900} fill={`url(#${id}-wall)`} />
		{/* warm pools of light on the wall */}
		{[180, 540, 900].map((x, i) => (
			<ellipse key={i} cx={x} cy={760} rx={300} ry={420} fill={`url(#${id}-pool)`} opacity={0.75 * glow} />
		))}
		{SHELVES.map((sy, s) => (
			<g key={s}>
				{/* shelf back glow + LED strip */}
				<rect x={-400} y={sy - 210} width={1900} height={210} fill={`url(#${id}-led)`} opacity={0.6 * glow} />
				{BOTTLES[s].map((b, i) => (
					<g key={i}>
						<path d={bottlePath(b, sy)} fill={b.tint} opacity={0.92} />
						<path d={bottlePath(b, sy)} fill={`url(#${id}-glass)`} />
						{b.label > 0.35 && <rect x={b.x + b.w * 0.14} y={sy - b.h * 0.46} width={b.w * 0.72} height={b.h * 0.22} rx={3} fill={b.label > 0.7 ? '#e9dcc0' : '#1c1410'} opacity={0.85} />}
						<path d={bottlePath(b, sy)} fill="none" stroke="#FFD49A" strokeOpacity={0.35} strokeWidth={2} />
					</g>
				))}
				{/* the shelf itself */}
				<rect x={-400} y={sy} width={1900} height={14} fill="#3a2414" />
				<rect x={-400} y={sy} width={1900} height={3} fill="#FFD9A6" opacity={0.75 * glow} />
				<rect x={-400} y={sy + 14} width={1900} height={30} fill="#000" opacity={0.35} />
			</g>
		))}
		{/* lamps out of focus */}
		{BOKEH.map((b, i) => (
			<circle key={i} cx={b.x} cy={b.y} r={b.r} fill={b.c} opacity={b.o * glow} style={{mixBlendMode: 'screen'}} />
		))}
	</g>
);

/** The bar counter: dark wood in perspective with the back bar's lights reflected in it. */
export const Counter: React.FC<{id: string}> = ({id}) => (
	<g>
		<defs>
			<linearGradient id={`${id}-top`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#4a2814" />
				<stop offset="0.35" stopColor="#74431f" />
				<stop offset="1" stopColor="#2e180b" />
			</linearGradient>
			<linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#2a170c" />
				<stop offset="1" stopColor="#100906" />
			</linearGradient>
			<linearGradient id={`${id}-spec`} x1="0" y1="0" x2="1" y2="0">
				<stop offset="0" stopColor="#FFD9A6" stopOpacity="0" />
				<stop offset="0.3" stopColor="#FFD9A6" stopOpacity="0.55" />
				<stop offset="0.55" stopColor="#FFE9C8" stopOpacity="0.7" />
				<stop offset="0.8" stopColor="#FFD9A6" stopOpacity="0.4" />
				<stop offset="1" stopColor="#FFD9A6" stopOpacity="0" />
			</linearGradient>
		</defs>
		<path d="M -400 1180 L 1480 1180 L 1700 1330 L -620 1330 Z" fill={`url(#${id}-top)`} />
		<rect x={-400} y={1184} width={1880} height={7} fill={`url(#${id}-spec)`} />
		<rect x={-500} y={1232} width={2080} height={16} fill={`url(#${id}-spec)`} opacity={0.35} style={{filter: 'blur(5px)'}} />
		<rect x={-620} y={1330} width={2320} height={700} fill={`url(#${id}-front)`} />
		<rect x={-620} y={1330} width={2320} height={4} fill="#FFC88A" opacity={0.4} />
	</g>
);

/** Two people at the bar, in silhouette, rim-lit by the back bar. `talk` moves their heads a little. */
export const People: React.FC<{x: number; y: number; t: number; talk?: number}> = ({x, y, t, talk = 0}) => {
	const nod = (k: number) => Math.sin(t * (5.5 + k) + k * 2) * 3 * talk;
	const head = (cx: number, cy: number, flip: number, k: number) => {
		const s = flip;
		return `M ${cx - 46 * s} ${cy + 40} C ${cx - 54 * s} ${cy - 10}, ${cx - 40 * s} ${cy - 64}, ${cx + 4 * s} ${cy - 68 + nod(k)} C ${cx + 44 * s} ${cy - 70}, ${cx + 60 * s} ${cy - 34}, ${cx + 58 * s} ${cy - 4} L ${cx + 70 * s} ${cy + 18} L ${cx + 58 * s} ${cy + 24} C ${cx + 58 * s} ${cy + 46}, ${cx + 40 * s} ${cy + 58}, ${cx + 20 * s} ${cy + 60} L ${cx + 22 * s} ${cy + 86} L ${cx - 30 * s} ${cy + 90} Z`;
	};
	const body = (cx: number, cy: number, flip: number) =>
		`M ${cx - 130 * flip} ${cy + 420} C ${cx - 132 * flip} ${cy + 200}, ${cx - 100 * flip} ${cy + 110}, ${cx - 20 * flip} ${cy + 96} C ${cx + 60 * flip} ${cy + 92}, ${cx + 110 * flip} ${cy + 140}, ${cx + 120 * flip} ${cy + 220} L ${cx + 126 * flip} ${cy + 420} Z`;
	return (
		<g style={{filter: 'drop-shadow(-3px -2px 0 rgba(255,190,110,0.55)) drop-shadow(3px -2px 0 rgba(255,170,90,0.3))'}}>
			<path d={body(x, y, 1)} fill="#060506" />
			<path d={head(x, y, 1, 0)} fill="#060506" />
			<path d={body(x + 250, y + 22, -1)} fill="#070607" />
			<path d={head(x + 250, y + 22, -1, 1)} fill="#070607" />
		</g>
	);
};

/** A pint glass of beer (world px), base at (x, y). */
export const Pint: React.FC<{x: number; y: number; s?: number; rot?: number; id: string; spark?: number}> = ({x, y, s = 1, rot = 0, id}) => (
	<g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
		<defs>
			<linearGradient id={`${id}-beer`} x1="0" y1="0" x2="1" y2="0">
				<stop offset="0" stopColor="#7a3f08" />
				<stop offset="0.35" stopColor="#d88a1c" />
				<stop offset="0.6" stopColor="#f3b23f" />
				<stop offset="1" stopColor="#8a4a0c" />
			</linearGradient>
			<linearGradient id={`${id}-hl`} x1="0" y1="0" x2="1" y2="0">
				<stop offset="0" stopColor="#fff" stopOpacity="0" />
				<stop offset="0.18" stopColor="#fff" stopOpacity="0.6" />
				<stop offset="0.3" stopColor="#fff" stopOpacity="0.05" />
				<stop offset="0.85" stopColor="#fff" stopOpacity="0.05" />
				<stop offset="0.93" stopColor="#fff" stopOpacity="0.4" />
				<stop offset="1" stopColor="#fff" stopOpacity="0" />
			</linearGradient>
		</defs>
		<path d="M -44 -170 L 44 -170 L 36 0 L -36 0 Z" fill={`url(#${id}-beer)`} opacity={0.95} />
		<path d="M -46 -196 L 46 -196 L 44 -168 L -44 -168 Z" fill="#fff4e0" opacity={0.95} />
		<ellipse cx={0} cy={-196} rx={46} ry={7} fill="#fffaf0" />
		{Array.from({length: 9}, (_, i) => (
			<circle key={i} cx={-26 + rand(i * 3.1) * 52} cy={-20 - rand(i * 7.3) * 140} r={1.4 + rand(i) * 1.6} fill="#fff3d0" opacity={0.6} />
		))}
		<path d="M -48 -210 L 48 -210 L 38 0 L -38 0 Z" fill={`url(#${id}-hl)`} />
		<path d="M -48 -210 L 48 -210 L 38 0 L -38 0 Z" fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
		<ellipse cx={0} cy={0} rx={38} ry={5} fill="#fff" opacity={0.25} />
	</g>
);

/** A hand (silhouette, from below) holding something at (x, y). */
export const Fist: React.FC<{x: number; y: number; flip?: number; s?: number}> = ({x, y, flip = 1, s = 1}) => (
	<g transform={`translate(${x} ${y}) scale(${flip * s} ${s})`} style={{filter: 'drop-shadow(-2px -2px 0 rgba(255,190,110,0.45))'}}>
		<path d="M -70 260 C -64 160, -60 90, -52 40 C -48 10, -40 -14, -20 -22 C 4 -30, 30 -26, 44 -10 C 58 6, 62 36, 58 70 C 54 120, 60 190, 66 260 Z" fill="#0a0808" />
		{[0, 1, 2, 3].map((i) => (
			<rect key={i} x={-52 + i * 2} y={-18 + i * 26} width={30} height={24} rx={11} fill="#0d0a0a" transform={`translate(${-6 + i * 2} 0)`} />
		))}
	</g>
);

/** A wall speaker (world px), centre (x, y), with its cone moving to the beat. */
export const Speaker: React.FC<{x: number; y: number; t: number; id: string; on?: number}> = ({x, y, t, id, on = 1}) => {
	const pump = 1 + 0.04 * on * Math.max(0, Math.sin(t * Math.PI * 4)) ** 4;
	return (
		<g transform={`translate(${x} ${y})`}>
			<defs>
				<linearGradient id={`${id}-box`} x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#2b2a2e" />
					<stop offset="1" stopColor="#0c0c0e" />
				</linearGradient>
				<radialGradient id={`${id}-cone`}>
					<stop offset="0" stopColor="#3b3b40" />
					<stop offset="0.6" stopColor="#141416" />
					<stop offset="1" stopColor="#2a2a2e" />
				</radialGradient>
			</defs>
			<rect x={-78} y={-120} width={156} height={240} rx={14} fill={`url(#${id}-box)`} stroke="#FFC88A" strokeOpacity={0.3} strokeWidth={2} />
			<circle cx={0} cy={-62} r={24} fill={`url(#${id}-cone)`} stroke="#000" strokeWidth={3} />
			<circle cx={0} cy={34} r={58 * pump} fill={`url(#${id}-cone)`} stroke="#000" strokeWidth={4} />
			<circle cx={0} cy={34} r={18 * pump} fill="#1d1d21" />
		</g>
	);
};

/**
 * Sound leaving a source: rings that spread and fade. `kind`: 'song' (gold, smooth, glows: the invisible thing made
 * visible), 'talk' (cool grey, wobbly), 'clink' (white, sharp, one burst). `t` = clock (s).
 */
export const SoundRings: React.FC<{x: number; y: number; t: number; kind: 'song' | 'talk' | 'clink'; p?: number; n?: number; reach?: number; period?: number; arc?: [number, number]; burst?: number}> = ({
	x,
	y,
	t,
	kind,
	p = 1,
	n = 4,
	reach = 420,
	period = 1.6,
	arc,
	burst,
}) => {
	if (p <= 0) return null;
	const col = kind === 'song' ? GOLD : kind === 'talk' ? COOL : '#ffffff';
	const els: React.ReactNode[] = [];
	for (let k = 0; k < n; k++) {
		const ph = burst !== undefined ? burst * (1 + 0.12 * (n - 1)) - k * 0.12 : (t / period + k / n) % 1;
		if (ph <= 0 || ph >= 1) continue;
		const r = 20 + ph * reach;
		const op = p * (1 - ph) * (kind === 'clink' ? 1 : 0.85);
		const w = kind === 'song' ? 5 : kind === 'talk' ? 3.5 : 3;
		let d: string;
		if (kind === 'talk') {
			const pts: string[] = [];
			const a0 = arc ? arc[0] : 0;
			const a1 = arc ? arc[1] : Math.PI * 2;
			for (let i = 0; i <= 40; i++) {
				const a = a0 + ((a1 - a0) * i) / 40;
				const rr = r + Math.sin(a * 9 + t * 6 + k) * 6;
				pts.push(`${i ? 'L' : 'M'} ${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`);
			}
			d = pts.join(' ');
		} else if (arc) {
			const [a0, a1] = arc;
			d = `M ${x + Math.cos(a0) * r} ${y + Math.sin(a0) * r} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x + Math.cos(a1) * r} ${y + Math.sin(a1) * r}`;
		} else d = `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`;
		els.push(<path key={k} d={d} fill="none" stroke={col} strokeWidth={w} strokeOpacity={op} strokeLinecap="round" />);
	}
	return <g style={kind === 'song' ? {filter: `drop-shadow(0 0 8px ${GOLD})`} : undefined}>{els}</g>;
};

/** the clink: a short white flash where two glasses touch */
export const Spark: React.FC<{x: number; y: number; p: number}> = ({x, y, p}) => {
	if (p <= 0 || p >= 1) return null;
	const a = Math.sin(Math.PI * p);
	return (
		<g opacity={a} style={{filter: 'drop-shadow(0 0 10px #fff)'}}>
			{[0, 45, 90, 135].map((ang) => (
				<line key={ang} x1={x} y1={y} x2={x} y2={y - 46 * (ang % 90 ? 0.6 : 1) * (0.4 + p)} stroke="#fff" strokeWidth={3} strokeLinecap="round" transform={`rotate(${ang} ${x} ${y})`} />
			))}
			{[0, 45, 90, 135].map((ang) => (
				<line key={`b${ang}`} x1={x} y1={y} x2={x} y2={y + 46 * (ang % 90 ? 0.6 : 1) * (0.4 + p)} stroke="#fff" strokeWidth={3} strokeLinecap="round" transform={`rotate(${ang} ${x} ${y})`} />
			))}
			<circle cx={x} cy={y} r={9} fill="#fff" />
		</g>
	);
};

/* ============================================================ the phone (world px, HTML) */

export const PH = {x: 540, y: 1080, w: 380, h: 790};
export const phoneScreen = (w: number, h: number) => {
	const inset = w * 0.045;
	return {x: inset, y: inset, w: w - inset * 2, h: h - inset * 2, r: w * 0.13};
};

/** A modern phone, no brand: a dark titanium frame rim-lit by the bar, glass, a punch-hole camera. Centre (x, y). */
export const Phone: React.FC<{x: number; y: number; w?: number; h?: number; children?: React.ReactNode; rim?: number; tilt?: number; shadow?: boolean}> = ({x, y, w = PH.w, h = PH.h, children, rim = 1, tilt = 0, shadow = true}) => {
	const sc = phoneScreen(w, h);
	return (
		<div style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, transform: tilt ? `rotate(${tilt}deg)` : undefined}}>
			{/* side buttons */}
			<div style={{position: 'absolute', left: -5, top: h * 0.22, width: 6, height: h * 0.07, borderRadius: 3, background: '#3a3c42'}} />
			<div style={{position: 'absolute', left: -5, top: h * 0.32, width: 6, height: h * 0.1, borderRadius: 3, background: '#3a3c42'}} />
			<div style={{position: 'absolute', right: -5, top: h * 0.27, width: 6, height: h * 0.13, borderRadius: 3, background: '#3a3c42'}} />
			<div
				style={{
					position: 'absolute',
					inset: 0,
					borderRadius: w * 0.16,
					background: 'linear-gradient(145deg, #5b5f68 0%, #23252a 18%, #0e0f12 50%, #1b1c20 82%, #4b4f57 100%)',
					boxShadow: [
						shadow ? '0 40px 90px rgba(0,0,0,0.75)' : '',
						shadow ? '0 12px 28px rgba(0,0,0,0.6)' : '',
						`inset 3px 0 0 rgba(255,200,140,${0.55 * rim})`,
						`inset -2px 0 0 rgba(255,210,170,${0.25 * rim})`,
						'inset 0 2px 0 rgba(255,255,255,0.18)',
					]
						.filter(Boolean)
						.join(', '),
				}}
			/>
			<div style={{position: 'absolute', inset: w * 0.018, borderRadius: w * 0.145, background: '#030304'}} />
			<div style={{position: 'absolute', left: sc.x, top: sc.y, width: sc.w, height: sc.h, borderRadius: sc.r, overflow: 'hidden', background: '#000'}}>
				{children}
			</div>
			{/* punch-hole camera */}
			<div style={{position: 'absolute', left: w / 2 - w * 0.03, top: sc.y + w * 0.04, width: w * 0.06, height: w * 0.06, borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, #2a3550 0%, #05060a 60%)', boxShadow: '0 0 0 2px #000'}} />
			{/* glass reflection */}
			<div style={{position: 'absolute', inset: w * 0.018, borderRadius: w * 0.145, background: 'linear-gradient(118deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.03) 26%, rgba(255,255,255,0) 40%, rgba(255,255,255,0) 78%, rgba(255,220,180,0.06) 100%)', pointerEvents: 'none'}} />
		</div>
	);
};

/** procedural album art (illustrative): a gradient night harbour with a sun */
export const AlbumArt: React.FC<{size: number; dim?: number}> = ({size, dim = 0}) => (
	<div style={{position: 'relative', width: size, height: size, borderRadius: size * 0.06, overflow: 'hidden', boxShadow: '0 18px 40px rgba(0,0,0,0.5)', filter: dim ? `brightness(${1 - dim * 0.6})` : undefined}}>
		<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, #1b2440 0%, #3d2a5a 38%, #c4563a 62%, #f2a54a 70%, #12172a 71%, #0a0d18 100%)'}} />
		<div style={{position: 'absolute', left: size * 0.32, top: size * 0.4, width: size * 0.36, height: size * 0.36, borderRadius: '50%', background: 'radial-gradient(circle, #ffe0a0 0%, #ff9c4a 60%, rgba(255,140,60,0) 72%)'}} />
		<div style={{position: 'absolute', left: 0, right: 0, top: size * 0.705, height: size * 0.3, background: 'repeating-linear-gradient(180deg, rgba(255,170,90,0.35) 0 2px, transparent 2px 9px)'}} />
		<div style={{position: 'absolute', left: size * 0.08, bottom: size * 0.08, fontFamily: 'JetBrains Mono', fontSize: size * 0.07, letterSpacing: '0.2em', color: 'rgba(255,240,220,0.8)'}}>NEON HARBOR</div>
	</div>
);

/** status bar of the phone screen */
/** the phone's UI is light mode: the brightest thing in the dark bar is the hero (frame 0 needs the light) */
export const UI_BG = 'linear-gradient(180deg, #f7f5f0 0%, #ebe8e1 100%)';
export const UI_INK = '#15171c';
export const UI_GOLD = '#C98512';

export const StatusBar: React.FC<{w: number; time?: string; ink?: string}> = ({w, time = '23:14', ink = UI_INK}) => (
	<div style={{position: 'absolute', left: 0, top: w * 0.03, width: w, display: 'flex', justifyContent: 'space-between', padding: `0 ${w * 0.1}px`, boxSizing: 'border-box', fontFamily: 'Inter', fontWeight: 600, fontSize: w * 0.05, color: ink}}>
		<span>{time}</span>
		<span style={{display: 'flex', gap: w * 0.015, alignItems: 'center'}}>
			{[0.35, 0.55, 0.75, 1].map((hh, i) => (
				<span key={i} style={{display: 'inline-block', width: w * 0.012, height: w * 0.04 * hh, background: ink, borderRadius: 1}} />
			))}
			<span style={{display: 'inline-block', marginLeft: w * 0.02, width: w * 0.07, height: w * 0.034, border: `1.5px solid ${ink}`, borderRadius: 3, position: 'relative'}}>
				<span style={{position: 'absolute', left: 1.5, top: 1.5, bottom: 1.5, width: '70%', background: ink, borderRadius: 1}} />
			</span>
		</span>
	</div>
);

/**
 * The listening screen: a live spectrogram of what the mic hears (the song + the bar), a 5-second clock and a
 * progress ring. `rec` 0…1 = how much of the 5 s is recorded. `result` slides the match card up.
 */
export const ListenScreen: React.FC<{sw: number; sh: number; rec: number; result?: number; live?: number; label?: string; noise?: number; cut?: number; labelO?: number; clockO?: number}> = ({sw, sh, rec, result = 0, live = 1, label = 'Listening…', noise = 1, cut = 0, labelO = 1, clockO = 1}) => {
	const {fonts} = useKit();
	const pw = sw * 0.86;
	const ph = sh * 0.36;
	const px = (sw - pw) / 2;
	const py = sh * 0.2;
	const secs = Math.min(5, rec * 5);
	return (
		<div style={{position: 'absolute', inset: 0, background: UI_BG}}>
			<StatusBar w={sw} />
			<div style={{position: 'absolute', left: px, top: py - sw * 0.1, opacity: labelO, fontFamily: fonts.ui, fontWeight: 700, fontSize: sw * 0.058, color: UI_INK}}>{label}</div>
			<div style={{position: 'absolute', left: px, top: py, width: pw, height: ph, borderRadius: sw * 0.05, overflow: 'hidden', background: '#07080b', boxShadow: '0 6px 18px rgba(0,0,0,0.18), inset 0 0 0 1px rgba(255,255,255,0.08)'}}>
				<Spectro x={0} y={0} w={pw} h={ph} reveal={rec * live} noise={noise} cut={cut} />
				{rec < 1 && <div style={{position: 'absolute', left: rec * pw - 1, top: 0, width: 2, height: ph, background: 'rgba(255,255,255,0.8)', boxShadow: '0 0 10px rgba(255,220,160,0.9)'}} />}
			</div>
			{/* the 5-second clock */}
			<div style={{position: 'absolute', left: 0, right: 0, top: py + ph + sh * 0.06, textAlign: 'center', opacity: clockO}}>
				<div style={{fontFamily: fonts.mono, fontWeight: 700, fontSize: sw * 0.13, color: UI_INK, fontVariantNumeric: 'tabular-nums'}}>0:0{secs.toFixed(1)}</div>
				<div style={{margin: `${sw * 0.03}px auto 0`, width: pw, height: sw * 0.018, borderRadius: 9, background: 'rgba(0,0,0,0.1)', overflow: 'hidden'}}>
					<div style={{width: `${rec * 100}%`, height: '100%', background: UI_GOLD}} />
				</div>
				<div style={{marginTop: sw * 0.025, fontFamily: fonts.ui, fontSize: sw * 0.045, color: 'rgba(21,23,28,0.5)'}}>of 5 s</div>
			</div>
			{/* the match slides up */}
			{result > 0 && (
				<div style={{position: 'absolute', left: sw * 0.06, right: sw * 0.06, bottom: sw * 0.07, transform: `translateY(${(1 - result) * sh * 0.5}px)`, opacity: clamp01(result * 2), borderRadius: sw * 0.07, padding: sw * 0.05, background: '#ffffff', boxShadow: '0 -6px 30px rgba(0,0,0,0.16), inset 0 0 0 1px rgba(0,0,0,0.06)', display: 'flex', gap: sw * 0.045, alignItems: 'center'}}>
					<AlbumArt size={sw * 0.26} />
					<div>
						<div style={{fontFamily: fonts.ui, fontWeight: 600, fontSize: sw * 0.04, color: UI_GOLD, letterSpacing: '0.12em'}}>MATCH</div>
						<div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: sw * 0.068, color: UI_INK, marginTop: 4}}>{SONG.title}</div>
						<div style={{fontFamily: fonts.ui, fontWeight: 500, fontSize: sw * 0.05, color: 'rgba(21,23,28,0.6)', marginTop: 2}}>{SONG.artist}</div>
					</div>
				</div>
			)}
		</div>
	);
};

/** a recording screen: the waveform piling up as the mic records (song + talking + clinks), a red REC dot, a timer */
export const RecordScreen: React.FC<{sw: number; sh: number; rec: number; t: number; mess?: number; blur?: number}> = ({sw, sh, rec, t, mess = 0, blur = 0}) => {
	const {fonts} = useKit();
	const song = useSong();
	const n = 90;
	const bars: React.ReactNode[] = [];
	const ww = sw * 0.84;
	for (let i = 0; i < n; i++) {
		const u = i / n;
		if (u > rec) break;
		const tc = Math.floor(u * T);
		let e = 0;
		let ns = 0;
		for (let f = 0; f < F; f += 3) {
			e += song.clean[tc * F + f];
			ns += song.noise[tc * F + f];
		}
		const a = clamp01((e * 0.09 + ns * 0.12 * (0.35 + 0.65 * mess)) / 1.4);
		const hh = 10 + a * sh * 0.3;
		bars.push(<div key={i} style={{position: 'absolute', left: (sw - ww) / 2 + u * ww, top: sh * 0.42 - hh / 2, width: ww / n - 2, height: hh, borderRadius: 3, background: mess > 0.5 ? '#3a3e48' : '#22252c'}} />);
	}
	const secs = rec * 5;
	return (
		<div style={{position: 'absolute', inset: 0, background: UI_BG}}>
			<StatusBar w={sw} />
			<div style={{position: 'absolute', left: sw * 0.08, top: sh * 0.12, display: 'flex', alignItems: 'center', gap: sw * 0.03, fontFamily: fonts.ui, fontWeight: 700, fontSize: sw * 0.055, color: UI_INK}}>
				<span style={{width: sw * 0.05, height: sw * 0.05, borderRadius: '50%', background: RED, opacity: 0.5 + 0.5 * (Math.sin(t * 6) > 0 ? 1 : 0.4), boxShadow: `0 0 8px ${RED}`}} />
				REC
			</div>
			<div style={{position: 'absolute', inset: 0, filter: blur ? `blur(${blur}px)` : undefined}}>{bars}</div>
			<div style={{position: 'absolute', left: (sw - ww) / 2 + Math.min(rec, 1) * ww, top: sh * 0.22, width: 2, height: sh * 0.4, background: RED, opacity: rec < 1 ? 1 : 0}} />
			<div style={{position: 'absolute', left: 0, right: 0, top: sh * 0.7, textAlign: 'center', fontFamily: fonts.mono, fontWeight: 700, fontSize: sw * 0.14, color: UI_INK, fontVariantNumeric: 'tabular-nums'}}>0:0{Math.min(5, secs).toFixed(1)}</div>
		</div>
	);
};

/* ============================================================ star strips (the paper's strip chart + clear plastic) */

/** A strip chart of stars (world px). `stars` are positioned by their (t, f) in a T×F space of width w, height h. */
export const StarStrip: React.FC<{x: number; y: number; w: number; h: number; stars: {t: number; f: number; e?: number}[]; id: string; kind?: 'g' | 'c' | 'w'; o?: number; size?: number; ring?: (i: number) => number; ringColor?: string; tspan?: number}> = ({
	x,
	y,
	w,
	h,
	stars,
	id,
	kind = 'g',
	o = 1,
	size = 1,
	ring,
	ringColor = GREEN,
	tspan = T,
}) => (
	<g>
		{stars.map((s, i) => {
			const px = x + ((s.t + 0.5) / tspan) * w;
			const py = y + h - ((s.f + 0.5) / F) * h;
			if (px < x - 10 || px > x + w + 10) return null;
			const rr = ring ? ring(i) : 0;
			return (
				<g key={i}>
					<StarDot x={px} y={py} r={(3.2 + (s.e ?? 0.5) * 4) * size} id={id} kind={kind} o={o} />
					{rr > 0 && <circle cx={px} cy={py} r={9 + 8 * (1 - rr)} fill="none" stroke={ringColor} strokeWidth={3} opacity={rr} />}
				</g>
			);
		})}
	</g>
);

/** a sheet of clear plastic (world px), with a soft sheen and a thin edge */
export const Plastic: React.FC<{x: number; y: number; w: number; h: number; o?: number; id: string; label?: string}> = ({x, y, w, h, o = 1, id, label}) => (
	<g opacity={o}>
		<defs>
			<linearGradient id={`${id}-sh`} x1="0" y1="0" x2="1" y2="1">
				<stop offset="0" stopColor="#fff" stopOpacity="0.12" />
				<stop offset="0.35" stopColor="#fff" stopOpacity="0.03" />
				<stop offset="0.5" stopColor="#fff" stopOpacity="0.09" />
				<stop offset="0.62" stopColor="#fff" stopOpacity="0.02" />
				<stop offset="1" stopColor="#fff" stopOpacity="0.06" />
			</linearGradient>
		</defs>
		<rect x={x} y={y} width={w} height={h} rx={14} fill={`url(#${id}-sh)`} stroke="#E6EEFF" strokeOpacity={0.45} strokeWidth={2} />
		<rect x={x + 3} y={y + 3} width={w - 6} height={4} rx={2} fill="#fff" opacity={0.18} />
		{label && (
			<text x={x + 18} y={y + 34} fontFamily="Plus Jakarta Sans" fontWeight={800} fontSize={20} letterSpacing="0.16em" fill="#E6EEFF" opacity={0.85}>
				{label}
			</text>
		)}
	</g>
);

/** a waveform ribbon (world px) of the clip: `mess` adds the bar's noise; `clean` draws a crisp line */
export const Waveform: React.FC<{x: number; y: number; w: number; h: number; mess?: number; color?: string; o?: number; seed?: number; shift?: number; reveal?: number}> = ({x, y, w, h, mess = 0, color = '#E9EDF3', o = 1, seed = 1, shift = 0, reveal = 1}) => {
	const song = useSong();
	const n = 260;
	const top: string[] = [];
	const bot: string[] = [];
	for (let i = 0; i <= n * reveal; i++) {
		const u = i / n;
		const tc = Math.min(T - 1, Math.max(0, Math.floor(u * T + shift)));
		let e = 0;
		let ns = 0;
		for (let f = 0; f < F; f += 4) {
			e += song.clean[tc * F + f];
			ns += song.noise[tc * F + f];
		}
		const wob = 0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + seed * 3) * Math.sin(i * 0.43 + seed));
		const a = clamp01(((e * 0.08 + ns * 0.16 * mess) / 1.3) * wob + mess * 0.12 * rand(i * 13 + seed));
		const px = x + u * w;
		top.push(`${i ? 'L' : 'M'} ${px.toFixed(1)} ${(y - a * h * 0.5).toFixed(1)}`);
		bot.unshift(`L ${px.toFixed(1)} ${(y + a * h * 0.5).toFixed(1)}`);
	}
	return <path d={top.join(' ') + ' ' + bot.join(' ') + ' Z'} fill={color} opacity={o} />;
};

/* ============================================================ the hash readout (frame px, HTML) */

/** f1 · f2 · Δt → one 32-bit number. `fill` 0…3 fields shown, `num` 0…1 the packed number lands. */
export const HashCard: React.FC<{x: number; y: number; p: number; f1: number; f2: number; dt: number; fill: number; num: number; scale?: number}> = ({x, y, p, f1, f2, dt, fill, num, scale = 1}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	const h = (((f1 & 0x3ff) << 20) | ((f2 & 0x3ff) << 10) | (dt & 0x3ff)) >>> 0;
	const field = (on: number, label: string, value: string, sub: string, col: string) => (
		<div style={{flex: 1, padding: '12px 14px', borderRadius: 12, background: on > 0 ? 'rgba(59,130,246,0.14)' : 'rgba(255,255,255,0.04)', border: `1.5px solid ${on > 0 ? col : 'rgba(255,255,255,0.1)'}`, opacity: 0.45 + 0.55 * clamp01(on), transform: `translateY(${(1 - clamp01(on)) * 6}px)`}}>
			<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 17, letterSpacing: '0.16em', color: MUTED}}>{label}</div>
			<div style={{fontFamily: fonts.mono, fontWeight: 700, fontSize: 30, color: on > 0 ? '#fff' : 'rgba(255,255,255,0.25)', marginTop: 4, fontVariantNumeric: 'tabular-nums'}}>{on > 0 ? value : '—'}</div>
			<div style={{fontFamily: fonts.mono, fontSize: 15, color: on > 0 ? MUTED : 'transparent', marginTop: 2}}>{sub}</div>
		</div>
	);
	return (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${scale * mix(0.92, 1, p)})`, opacity: clamp01(p * 1.5), width: 640, padding: 22, borderRadius: 22, background: 'rgba(12,14,19,0.9)', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 24px 60px rgba(0,0,0,0.6)'}}>
			<div style={{display: 'flex', gap: 12}}>
				{field(clamp01(fill), 'PITCH 1', `${fmtInt(hzOf(f1))} Hz`, `row ${f1} · 10 bits`, GOLD)}
				{field(clamp01(fill - 1), 'PITCH 2', `${fmtInt(hzOf(f2))} Hz`, `row ${f2} · 10 bits`, GOLD)}
				{field(clamp01(fill - 2), 'TIME GAP', `${(dt * SEC).toFixed(3)} s`, `Δ ${dt} · 10 bits`, BLUE)}
			</div>
			<div style={{marginTop: 16, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', opacity: 0.25 + 0.75 * num}}>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 18, letterSpacing: '0.16em', color: MUTED}}>ONE NUMBER</div>
				<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 40, color: num > 0.5 ? '#fff' : 'rgba(255,255,255,0.35)', fontVariantNumeric: 'tabular-nums'}}>{num > 0 ? fmtInt(Math.round(h * clamp01(num * 1.1))) : '—'}</div>
			</div>
			<div style={{textAlign: 'right', fontFamily: fonts.mono, fontSize: 18, color: num > 0.9 ? BLUE_HI : 'transparent', marginTop: 2}}>{hex(h)} · 32-bit</div>
		</div>
	);
};
export const fmtInt = (n: number) => Math.round(n).toLocaleString('en-US');

/* ============================================================ the database: millions of songs, as a wall of covers */

/** colour pair for a procedural cover */
const coverColors = (i: number) => {
	const hues = [18, 32, 205, 220, 350, 140, 45, 260, 190, 8];
	const h1 = hues[Math.floor(rand(i * 3.7) * hues.length)];
	const h2 = (h1 + 30 + rand(i * 1.3) * 80) % 360;
	// muted, so the blue chance hits and the one gold tile are the only saturated things on the wall
	const l = 17 + rand(i * 5.1) * 21;
	return [`hsl(${h1} ${16 + rand(i) * 20}% ${l}%)`, `hsl(${h2} ${12 + rand(i * 2) * 18}% ${Math.max(9, l - 9)}%)`];
};

/**
 * The index: a wall of song covers going back into the dark under perspective (HTML, world px). `hits` lights some
 * tiles blue (chance matches), `gold` lights the right song. `count` 0…1 rolls the track counter.
 */
export const CoverWall: React.FC<{x: number; y: number; w: number; h: number; p: number; hits?: number; gold?: number; t: number; cols?: number; rows?: number; recede?: number}> = ({x, y, w, h, p, hits = 0, gold = 0, t, cols = 14, rows = 9, recede = 1}) => {
	const tiles: React.ReactNode[] = [];
	const cw = w / cols;
	const chh = h / rows;
	for (let r = 0; r < rows; r++)
		for (let c = 0; c < cols; c++) {
			const i = r * cols + c;
			const [c1, c2] = coverColors(i + 7);
			const appear = clamp01((p * 1.6 - (c / cols) * 0.5 - rand(i * 9.3) * 0.4) / 0.25);
			const isHit = rand(i * 17.1) < 0.09 && i !== GOLD_TILE;
			const hitOn = isHit ? clamp01((hits * 1.4 - rand(i * 4.4) * 0.5) / 0.2) : 0;
			const g = i === GOLD_TILE ? gold : 0;
			const flick = 0.85 + 0.15 * Math.sin(t * 3 + i);
			tiles.push(
				<div
					key={i}
					style={{
						position: 'absolute',
						left: c * cw + 4,
						top: r * chh + 4,
						width: cw - 8,
						height: chh - 8,
						borderRadius: 6,
						background: `linear-gradient(${135 + rand(i) * 90}deg, ${c1}, ${c2})`,
						opacity: appear * (g > 0 ? 1 : 1 - 0.5 * gold),
						transform: `scale(${mix(0.6, 1, appear) * (1 + 0.12 * g)})`,
						boxShadow: g > 0 ? `0 0 0 ${3 * g}px ${GOLD}, 0 0 ${30 * g}px rgba(245,181,61,${0.8 * g})` : hitOn > 0 ? `0 0 0 ${3 * hitOn}px ${BLUE}, 0 0 ${18 * hitOn * flick}px rgba(59,130,246,${0.7 * hitOn})` : 'inset 0 0 0 1px rgba(255,255,255,0.08)',
						overflow: 'hidden',
					}}
				>
					<div style={{position: 'absolute', left: '18%', top: '22%', width: '44%', height: '44%', borderRadius: rand(i * 2.2) > 0.5 ? '50%' : 4, background: `rgba(255,255,255,${0.1 + rand(i * 6.6) * 0.25})`}} />
				</div>,
			);
		}
	return (
		<div style={{position: 'absolute', left: x, top: y, width: w, height: h, perspective: 1100, perspectiveOrigin: '50% 30%'}}>
			<div
				style={{
					position: 'absolute',
					inset: 0,
					transformOrigin: '50% 0%',
					transform: `rotateX(${mix(0, 58, recede)}deg)`,
					maskImage: 'linear-gradient(to bottom, black 0%, black 35%, transparent 100%)',
					WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 35%, transparent 100%)',
				}}
			>
				{tiles}
			</div>
		</div>
	);
};
export const GOLD_TILE = 3 * 14 + 8;

/* ============================================================ the match chart (world px) */

export type Dot = {x: number; y: number; o?: number; c?: string; r?: number};
/** time in your clip (x) against time in the song (y), world px; `line` draws the diagonal */
export const MatchChart: React.FC<{x: number; y: number; w: number; h: number; dots: Dot[]; line?: number; glow?: number; title: React.ReactNode; tone?: 'gold' | 'grey'; ylab?: string; p?: number}> = ({x, y, w, h, dots, line = 0, glow = 0, title, tone = 'grey', ylab = 'TIME IN THE SONG', p = 1}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	const ax = 70;
	const ay = 56;
	const gx = x + ax;
	const gy = y + 70;
	const gw = w - ax - 20;
	const gh = h - ay - 90;
	return (
		<div style={{position: 'absolute', left: x, top: y, width: w, height: h, opacity: clamp01(p * 1.4), transform: `translateY(${(1 - p) * 30}px)`}}>
			<div style={{position: 'absolute', inset: 0, borderRadius: 22, background: 'linear-gradient(180deg, rgba(22,24,30,0.95), rgba(12,13,17,0.95))', border: `1px solid ${tone === 'gold' ? 'rgba(245,181,61,0.35)' : 'rgba(255,255,255,0.09)'}`, boxShadow: '0 30px 70px rgba(0,0,0,0.55)'}} />
			<div style={{position: 'absolute', left: 26, top: 20, fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.14em', color: tone === 'gold' ? GOLD : '#cfd3da'}}>{title}</div>
			<svg width={w} height={h} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
				{/* grid */}
				{Array.from({length: 6}, (_, i) => (
					<line key={`v${i}`} x1={ax + (gw * i) / 5} y1={70} x2={ax + (gw * i) / 5} y2={70 + gh} stroke="#fff" strokeOpacity={0.06} />
				))}
				{Array.from({length: 5}, (_, i) => (
					<line key={`h${i}`} x1={ax} y1={70 + (gh * i) / 4} x2={ax + gw} y2={70 + (gh * i) / 4} stroke="#fff" strokeOpacity={0.06} />
				))}
				<line x1={ax} y1={70 + gh} x2={ax + gw} y2={70 + gh} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
				<line x1={ax} y1={70} x2={ax} y2={70 + gh} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
				{line > 0 && (
					<line x1={ax + gw * 0.02} y1={70 + gh * 0.94} x2={ax + gw * mix(0.02, 0.98, line)} y2={70 + gh * mix(0.94, 0.06, line)} stroke={GOLD} strokeWidth={4 + 3 * glow} strokeLinecap="round" opacity={0.9} style={{filter: `drop-shadow(0 0 ${6 + 14 * glow}px ${GOLD})`}} />
				)}
				{dots.map((d, i) =>
					(d.o ?? 1) > 0.01 ? (
						<circle key={i} cx={ax + d.x * gw} cy={70 + (1 - d.y) * gh} r={d.r ?? 6} fill={d.c ?? '#cfd3da'} opacity={d.o ?? 1} style={d.c === GOLD ? {filter: `drop-shadow(0 0 6px ${GOLD})`} : undefined} />
					) : null,
				)}
			</svg>
			<div style={{position: 'absolute', left: ax, top: 70 + gh + 14, width: gw, display: 'flex', justifyContent: 'space-between', fontFamily: fonts.mono, fontSize: 18, color: MUTED}}>
				<span>0 s</span>
				<span style={{fontFamily: fonts.caption, fontWeight: 800, letterSpacing: '0.14em', fontSize: 17}}>TIME IN YOUR CLIP →</span>
				<span>5 s</span>
			</div>
			<div style={{position: 'absolute', left: 30, top: 70 + gh / 2, transform: 'translate(-50%, -50%) rotate(-90deg)', whiteSpace: 'nowrap', fontFamily: fonts.caption, fontWeight: 800, letterSpacing: '0.14em', fontSize: 17, color: MUTED}}>{ylab} →</div>
		</div>
	);
};
/** where a chart point lands in world px (for labels) */
export const chartXY = (x: number, y: number, w: number, h: number, u: number, v: number) => ({x: x + 70 + u * (w - 90), y: y + 70 + (1 - v) * (h - 56 - 90)});

/* ============================================================ 2002: a candybar phone with a monochrome screen */

/** The 2002 phone (HTML, world px), centre (x, y): plastic body, LCD, keypad. `pressed` lights a key. */
export const RetroPhone: React.FC<{x: number; y: number; s?: number; rot?: number; pressed?: string | null; press?: number; children?: React.ReactNode}> = ({x, y, s = 1, rot = 0, pressed = null, press = 0, children}) => {
	const W = 300;
	const H = 690;
	const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
	return (
		<div style={{position: 'absolute', left: x - W / 2, top: y - H / 2, width: W, height: H, transform: `rotate(${rot}deg) scale(${s})`, transformOrigin: '50% 60%'}}>
			<div style={{position: 'absolute', inset: 0, borderRadius: '110px 110px 90px 90px / 70px 70px 60px 60px', background: 'linear-gradient(100deg, #3c4656 0%, #6c7a8e 18%, #9aa8bb 34%, #7a889c 60%, #3a4454 100%)', boxShadow: '0 50px 80px rgba(20,24,40,0.35), 0 18px 30px rgba(20,24,40,0.25), inset 0 3px 0 rgba(255,255,255,0.35), inset 0 -6px 12px rgba(0,0,0,0.25)'}} />
			{/* earpiece */}
			<div style={{position: 'absolute', left: W / 2 - 40, top: 40, width: 80, height: 10, borderRadius: 5, background: 'repeating-linear-gradient(90deg, #1d222b 0 5px, #4a5566 5px 9px)'}} />
			{/* screen surround + LCD */}
			<div style={{position: 'absolute', left: 30, top: 74, width: W - 60, height: 230, borderRadius: 28, background: 'linear-gradient(180deg, #1c2029, #2b313c)', boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.6)'}} />
			<div style={{position: 'absolute', left: 48, top: 92, width: W - 96, height: 194, borderRadius: 10, background: 'linear-gradient(180deg, #b9caa0 0%, #a6b98c 100%)', boxShadow: 'inset 0 0 18px rgba(40,60,20,0.35)', overflow: 'hidden', fontFamily: 'JetBrains Mono', color: '#1f2a12'}}>{children}</div>
			{/* nav + call keys */}
			<div style={{position: 'absolute', left: W / 2 - 46, top: 322, width: 92, height: 50, borderRadius: 25, background: 'linear-gradient(180deg, #d9e0ea, #8c98aa)', boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.6), 0 3px 6px rgba(0,0,0,0.25)'}} />
			<div style={{position: 'absolute', left: 36, top: 330, width: 64, height: 34, borderRadius: 17, background: 'linear-gradient(180deg, #7fd38a, #3c8f4a)', boxShadow: '0 3px 6px rgba(0,0,0,0.25)'}} />
			<div style={{position: 'absolute', right: 36, top: 330, width: 64, height: 34, borderRadius: 17, background: 'linear-gradient(180deg, #f08a8a, #b03a3a)', boxShadow: '0 3px 6px rgba(0,0,0,0.25)'}} />
			{keys.map((k, i) => {
				const cx = 52 + (i % 3) * 72;
				const cy = 392 + Math.floor(i / 3) * 66;
				const on = pressed === k ? press : 0;
				return (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: cx,
							top: cy,
							width: 60,
							height: 50,
							borderRadius: 22,
							background: on > 0 ? `linear-gradient(180deg, #ffffff, #cfe0ff)` : 'linear-gradient(180deg, #eef2f7, #b5c0cf)',
							boxShadow: on > 0 ? `0 0 0 3px ${BLUE}, 0 1px 2px rgba(0,0,0,0.3)` : 'inset 0 2px 0 rgba(255,255,255,0.8), 0 3px 5px rgba(0,0,0,0.28)',
							transform: `translateY(${on * 3}px)`,
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							fontFamily: 'Inter',
							fontWeight: 700,
							fontSize: 26,
							color: '#26303d',
						}}
					>
						{k}
					</div>
				);
			})}
			{/* mic */}
			<div style={{position: 'absolute', left: W / 2 - 6, bottom: 22, width: 12, height: 6, borderRadius: 3, background: '#1d222b'}} />
		</div>
	);
};
export const RETRO = {W: 300, H: 690, lcd: {x: 48, y: 92, w: 204, h: 194}};

/* ============================================================ the paper (light chapter) */

export const PAPER_W = 860;
/** Wang 2003, page 1 and §3.3, redrawn (HTML, world px). `marks` draw highlights on quoted words. */
export const PaperPage: React.FC<{x: number; y: number; marks: Record<string, number>; sec?: number}> = ({x, y, marks, sec = 1}) => {
	const {fonts} = useKit();
	const M: React.FC<{k: string; children: React.ReactNode; color?: string}> = ({k, children, color = 'rgba(250,204,21,0.6)'}) => (
		<span style={{backgroundImage: `linear-gradient(${color}, ${color})`, backgroundRepeat: 'no-repeat', backgroundSize: `${clamp01(marks[k] ?? 0) * 100}% 0.92em`, backgroundPosition: '0 75%', padding: '0 2px', borderRadius: 3}}>{children}</span>
	);
	const body: React.CSSProperties = {fontFamily: fonts.serif, fontSize: 31, lineHeight: 1.42, color: '#222'};
	return (
		<div style={{position: 'absolute', left: x, top: y, width: PAPER_W, padding: '64px 70px 70px', boxSizing: 'border-box', background: '#fffefb', borderRadius: 6, boxShadow: '0 40px 90px rgba(20,24,40,0.18), 0 10px 24px rgba(20,24,40,0.1)'}}>
			<div style={{fontFamily: fonts.serif, fontSize: 50, lineHeight: 1.12, color: '#111', textAlign: 'center'}}>An Industrial-Strength Audio Search Algorithm</div>
			<div style={{fontFamily: fonts.serif, fontSize: 32, color: '#222', textAlign: 'center', marginTop: 18}}>
				<M k="author" color="rgba(59,130,246,0.25)">Avery Li-Chun Wang</M>
			</div>
			<div style={{fontFamily: fonts.serif, fontSize: 25, color: '#555', textAlign: 'center', marginTop: 6}}>Shazam Entertainment, Ltd. · ISMIR 2003</div>
			<div style={{...body, fontSize: 25, color: '#555', marginTop: 34, textAlign: 'justify'}}>
				We have developed and commercially deployed a flexible audio search engine. The algorithm is noise and distortion resistant, computationally efficient, and massively scalable, capable of quickly identifying a short segment of music captured through a cellphone microphone in the presence of foreground voices and other dominant noise…
			</div>
			<div style={{height: 1, background: 'rgba(0,0,0,0.12)', margin: '40px 0 34px', opacity: sec}} />
			<div style={{opacity: sec}}>
				<div style={{fontFamily: fonts.serif, fontSize: 34, fontWeight: 600, color: '#111', marginBottom: 14}}>3.3 Specificity and False Positives</div>
				<div style={{...body, textAlign: 'justify'}}>
					The algorithm was designed specifically to target recognition of sound files that are already present in the database. It is not expected to generalize to live recordings. That said, we have <M k="anec">anecdotally discovered several artists in concert</M> who apparently either have <M k="timing">extremely accurate and reproducible timing (with millisecond precision)</M>, or are <M k="lip" color="rgba(245,181,61,0.75)">more plausibly lip synching.</M>
				</div>
			</div>
		</div>
	);
};
