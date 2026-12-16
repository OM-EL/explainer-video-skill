import React from 'react';
import {Freeze, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {measureText} from '@remotion/layout-utils';
import {AspectId, aspectOfSize, lookForAspect} from '../engine/aspect';
import {fontFamily} from '../engine/fonts';
import {DEFAULT_LOOK, mergeLook} from '../engine/look';
import {E, clamp01, mix, prog} from '../engine/motion';
import {Reel, ReelDef} from '../engine/Reel';
import {totalFrames} from '../engine/timeline';
import {reelDef} from './plan';

/* ------------------------------------------------------------------ palette + type: dark, warm white, no gradients */
export const C = {
	bg: '#111113',
	ink: '#F2F1EE',
	dim: 'rgba(242,241,238,0.5)',
	faint: 'rgba(242,241,238,0.28)',
	ghost: 'rgba(242,241,238,0.1)',
	panel: '#19191C',
	panel2: '#222226',
	panel3: '#2B2B30',
	edge: 'rgba(255,255,255,0.085)',
	pill: '#EFEDE8',
	pillInk: '#141416',
	key: '#3B82F6',
	keyFill: 'rgba(37,99,235,0.28)',
	ok: '#86D99B',
	warn: '#F2B84B',
	fail: '#F06464',
	string: '#E8C487',
	paper: '#F5F3EF',
	paperInk: '#17171B',
	paperDim: '#66666E',
};
export const SHADOW = '0 60px 140px rgba(0,0,0,0.6), 0 22px 48px rgba(0,0,0,0.38)';
export const F = {
	sans: fontFamily('Geist'),
	mono: fontFamily('Geist Mono', 'ui-monospace, SFMono-Regular, Menlo, monospace'),
	ui: fontFamily('Inter'),
	caption: fontFamily(DEFAULT_LOOK.fonts.caption),
};

/** local time in seconds (inside a beat's <Sequence>) and a 0→1 helper in seconds */
export function useClock() {
	const f = useCurrentFrame();
	const {fps} = useVideoConfig();
	const t = f / fps;
	const p = (at: number, dur: number, ease: (x: number) => number = E.out) => prog(t, at, dur, ease);
	return {f, fps, t, p};
}

const widths = new Map<string, number>();
export function textWidth(text: string, size: number, weight = 600, family = F.sans, ls = '-0.03em') {
	const k = `${family}|${weight}|${size}|${ls}|${text}`;
	let w = widths.get(k);
	if (w === undefined) {
		w = measureText({text, fontFamily: family, fontSize: size, fontWeight: weight, letterSpacing: ls}).width;
		widths.set(k, w);
	}
	return w;
}

export const fmtTime = (sec: number) => {
	const s = Math.max(0, Math.floor(sec + 1e-6));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/* ------------------------------------------------------------------ glyphs (drawn here; no icon sets) */
export type Glyph = 'spark' | 'doc' | 'pen' | 'lens' | 'code' | 'frame' | 'check';
export const GlyphIcon: React.FC<{g: Glyph; size: number; color: string}> = ({g, size, color}) => {
	const s = {fill: 'none', stroke: color, strokeWidth: 2.3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
	return (
		<svg width={size} height={size} viewBox="0 0 24 24" style={{display: 'block', flex: 'none'}}>
			{g === 'spark' && <path d="M12 2.5C12.7 8.2 15.8 11.3 21.5 12C15.8 12.7 12.7 15.8 12 21.5C11.3 15.8 8.2 12.7 2.5 12C8.2 11.3 11.3 8.2 12 2.5Z" fill={color} />}
			{g === 'doc' && (
				<g {...s}>
					<path d="M6 2.8h8.2L19 7.6V20a1.2 1.2 0 0 1-1.2 1.2H6A1.2 1.2 0 0 1 4.8 20V4A1.2 1.2 0 0 1 6 2.8Z" />
					<path d="M14 3v4.8h4.8M8.4 12h7.2M8.4 15.6h7.2M8.4 8.6h3" />
				</g>
			)}
			{g === 'pen' && (
				<g {...s}>
					<path d="M15.6 4.4l4 4L8.4 19.6 3.4 20.6l1-5z" />
					<path d="M13.4 6.6l4 4" />
				</g>
			)}
			{g === 'lens' && (
				<g {...s}>
					<circle cx="10.4" cy="10.4" r="6.6" />
					<path d="M15.4 15.4L21 21" />
				</g>
			)}
			{g === 'code' && (
				<g {...s}>
					<path d="M8 6.5L2.8 12 8 17.5M16 6.5l5.2 5.5-5.2 5.5M13.6 4.4l-3.2 15.2" />
				</g>
			)}
			{g === 'frame' && (
				<g {...s}>
					<rect x="3" y="7.5" width="18" height="10.5" rx="1.8" />
					<rect x="8.2" y="2.8" width="7.6" height="18.4" rx="1.6" />
				</g>
			)}
			{g === 'check' && (
				<g {...s} strokeWidth={2.8}>
					<path d="M4.2 12.6l5 5L19.8 6.6" />
				</g>
			)}
		</svg>
	);
};

/* ------------------------------------------------------------------ the kinetic line: words rise in, the key word in a pill */
type Tok = {text: string; dim: boolean; glyph: Glyph | null};
function tokens(s: string): Tok[] {
	const out: Tok[] = [];
	for (const m of s.matchAll(/\[(\w+):([^\]]+)\]|(~?)(\S+)/g)) {
		if (m[1]) out.push({text: m[2], dim: false, glyph: m[1] as Glyph});
		else out.push({text: m[4], dim: m[3] === '~', glyph: null});
	}
	return out;
}

export type HeadMove = {at: number; size: number; y: number; x?: number; dur?: number};
/**
 * "It ~writes ~the [doc:script.]": ~ = grey word, [glyph:text] = the key word in a pill.
 * Words rise in one at a time (the line re-centres as it grows), the pill outlines then fills;
 * `to` moves the whole line (e.g. from the centre up to the top) and `out` blurs it away.
 */
export const Headline: React.FC<{text: string; at?: number; size?: number; x?: number; y?: number; align?: 'center' | 'left'; stagger?: number; to?: HeadMove; out?: number}> = ({
	text,
	at = 0,
	size = 100,
	x = 960,
	y = 540,
	align = 'center',
	stagger = 0.13,
	to,
	out,
}) => {
	const {p} = useClock();
	const toks = tokens(text);
	const padL = size * 0.3;
	const padR = size * 0.32;
	const gw = size * 0.5;
	const gap = size * 0.17;
	const space = size * 0.25;
	const lineH = size * 1.2;
	const parts = toks.map((tk, i) => {
		const appear = p(at + i * stagger, 0.5, E.out);
		const w = textWidth(tk.text, size, tk.dim ? 500 : 600) + (tk.glyph ? padL + gw + gap + padR : 0);
		return {...tk, appear, grow: align === 'center' ? Math.min(1, appear * 1.5) : 1, w, i};
	});
	let cur = 0;
	const xs = parts.map((pt, i) => {
		if (i > 0) cur += space * pt.grow;
		const x0 = cur;
		cur += pt.w * pt.grow;
		return x0;
	});
	const off = align === 'center' ? -cur / 2 : 0;
	const m = to ? p(to.at, to.dur ?? 0.75, E.inOut) : 0;
	const k = to ? mix(1, to.size / size, m) : 1;
	const X = to ? mix(x, to.x ?? x, m) : x;
	const Y = to ? mix(y, to.y, m) : y;
	const o = out !== undefined ? p(out, 0.35, E.inOut) : 0;
	if (o >= 1) return null;
	return (
		<div style={{position: 'absolute', left: X, top: Y, transform: `scale(${k})`, transformOrigin: align === 'center' ? '0 0' : '0 0', opacity: 1 - o, filter: o > 0 ? `blur(${o * 14}px)` : undefined}}>
			{parts.map((pt, i) => {
				if (pt.appear <= 0) return null;
				const q = pt.appear;
				const fill = pt.glyph ? p(at + i * stagger + 0.3, 0.32, E.inOut) : 0;
				const color = pt.dim ? C.dim : C.ink;
				const style: React.CSSProperties = {
					position: 'absolute',
					left: off + xs[i],
					top: -lineH / 2,
					height: lineH,
					display: 'flex',
					alignItems: 'center',
					whiteSpace: 'nowrap',
					opacity: clamp01(q * 1.6),
					transform: `translateY(${(1 - q) * size * 0.34}px)`,
					filter: q < 0.999 ? `blur(${(1 - q) * 11}px)` : undefined,
					fontFamily: F.sans,
					fontSize: size,
					fontWeight: pt.dim ? 500 : 600,
					letterSpacing: '-0.03em',
					color,
				};
				if (!pt.glyph) return <div key={i} style={style}>{pt.text}</div>;
				const ink = fill > 0.5 ? C.pillInk : C.ink;
				return (
					<div key={i} style={style}>
						<div
							style={{
								display: 'flex',
								alignItems: 'center',
								gap,
								height: size * 1.14,
								padding: `0 ${padR}px 0 ${padL}px`,
								boxSizing: 'border-box',
								borderRadius: size,
								border: `${Math.max(2, size * 0.028)}px solid ${fill > 0.5 ? C.pill : 'rgba(242,241,238,0.85)'}`,
								background: `rgba(239,237,232,${fill})`,
								color: ink,
								transform: `scale(${mix(0.92, 1, q)})`,
								paddingBottom: size * 0.04,
							}}
						>
							<div style={{transform: `scale(${mix(0.3, 1, p(at + i * stagger + 0.1, 0.4, E.back))}) rotate(${(1 - q) * -40}deg)`}}>
								<GlyphIcon g={pt.glyph} size={gw} color={ink} />
							</div>
							<span>{pt.text}</span>
						</div>
					</div>
				);
			})}
		</div>
	);
};

/** A small pill (subject labels, aspect tags). */
export const Pill: React.FC<{text: string; glyph?: Glyph; size?: number; filled?: boolean; style?: React.CSSProperties}> = ({text, glyph, size = 28, filled = false, style}) => (
	<div
		style={{
			display: 'inline-flex',
			alignItems: 'center',
			gap: size * 0.34,
			height: size * 1.7,
			padding: `0 ${size * 0.62}px 0 ${size * (glyph ? 0.5 : 0.62)}px`,
			borderRadius: size,
			border: `2px solid ${filled ? C.pill : 'rgba(242,241,238,0.8)'}`,
			background: filled ? C.pill : 'rgba(17,17,19,0.72)',
			color: filled ? C.pillInk : C.ink,
			fontFamily: F.sans,
			fontWeight: 600,
			fontSize: size,
			letterSpacing: '-0.02em',
			whiteSpace: 'nowrap',
			boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
			...style,
		}}
	>
		{glyph && <GlyphIcon g={glyph} size={size * 0.7} color={filled ? C.pillInk : C.ink} />}
		{text}
	</div>
);

/* ------------------------------------------------------------------ counters land on the true figure */
export const Counter: React.FC<{value: number; at: number; dur?: number; label: string; x: number; y: number; size?: number; format?: (v: number) => string; progress?: number}> = ({
	value,
	at,
	dur = 1.4,
	label,
	x,
	y,
	size = 84,
	format = (v) => Math.round(v).toLocaleString('en-US'),
	progress,
}) => {
	const {p} = useClock();
	const a = p(at - 0.15, 0.4, E.out);
	if (a <= 0) return null;
	const q = progress ?? p(at, dur, E.outSoft);
	return (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, ${(1 - a) * 24}px)`, opacity: a, textAlign: 'center', whiteSpace: 'nowrap'}}>
			<div style={{fontFamily: F.sans, fontWeight: 600, fontSize: size, letterSpacing: '-0.035em', color: C.ink, fontVariantNumeric: 'tabular-nums', lineHeight: 1}}>{format(value * q)}</div>
			<div style={{marginTop: size * 0.2, fontFamily: F.ui, fontWeight: 500, fontSize: size * 0.3, color: C.dim}}>{label}</div>
		</div>
	);
};

/* ------------------------------------------------------------------ windows */
export const Dots: React.FC<{size?: number}> = ({size = 13}) => (
	<div style={{display: 'flex', gap: size * 0.62}}>
		{[0, 1, 2].map((i) => (
			<div key={i} style={{width: size, height: size, borderRadius: '50%', background: 'rgba(255,255,255,0.17)'}} />
		))}
	</div>
);

export const TitleBar: React.FC<{title: string; h?: number; size?: number; right?: React.ReactNode}> = ({title, h = 52, size = 20, right}) => (
	<div style={{height: h, display: 'flex', alignItems: 'center', padding: `0 ${h * 0.42}px`, position: 'relative', borderBottom: `1px solid ${C.edge}`, flex: 'none'}}>
		<Dots size={h * 0.25} />
		<div style={{position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: F.ui, fontWeight: 500, fontSize: size, color: 'rgba(242,241,238,0.78)', pointerEvents: 'none'}}>{title}</div>
		<div style={{flex: 1}} />
		{right}
	</div>
);

export const Win: React.FC<{x?: number; y?: number; w: number; h?: number; title?: string; style?: React.CSSProperties; bodyStyle?: React.CSSProperties; children?: React.ReactNode; bg?: string}> = ({
	x,
	y,
	w,
	h,
	title,
	style,
	bodyStyle,
	children,
	bg = C.panel,
}) => (
	<div
		style={{
			position: x === undefined ? 'relative' : 'absolute',
			left: x,
			top: y,
			width: w,
			height: h,
			borderRadius: 26,
			background: bg,
			border: `1px solid ${C.edge}`,
			boxShadow: SHADOW,
			overflow: 'hidden',
			display: 'flex',
			flexDirection: 'column',
			...style,
		}}
	>
		{title !== undefined && <TitleBar title={title} />}
		<div style={{flex: h === undefined ? '0 0 auto' : 1, position: 'relative', ...bodyStyle}}>{children}</div>
	</div>
);

/* ------------------------------------------------------------------ the reel itself, nested live at any size, aspect and moment */
const mutedDefs = new Map<string, ReelDef>();
const muted = (r: ReelDef) => {
	let m = mutedDefs.get(r.slug);
	if (!m) {
		m = {...r, voice: null, sfx: [], music: undefined};
		mutedDefs.set(r.slug, m);
	}
	return m;
};

/** frame size of a reel at an aspect (its design aspect by default) */
export function reelSize(r: ReelDef, aspect?: AspectId) {
	const base = mergeLook(DEFAULT_LOOK, r.look ?? {});
	const design = r.aspect ?? aspectOfSize(base.width, base.height);
	const L = lookForAspect(base, aspect ?? design);
	return {w: L.width, h: L.height, design};
}

/**
 * The real reel component, drawn at `frame` (its own frame number) and scaled to `width`. Silent (the film plays the
 * voice itself). Memoised: a still frame (contact sheet, filmstrip) mounts once and is not redrawn on later frames.
 */
export const ReelView = React.memo<{slug: string; frame: number; width: number; aspect?: AspectId}>(({slug, frame, width, aspect}) => {
	const {fps} = useVideoConfig();
	const r = reelDef(slug);
	if (!r) return null;
	const {w, h} = reelSize(r, aspect);
	const total = totalFrames(r.timeline, fps);
	const s = width / w;
	const f = Math.max(0, Math.min(total - 1, Math.round(frame)));
	return (
		<div style={{width, height: h * s, position: 'relative', overflow: 'hidden', background: '#000'}}>
			<div style={{position: 'absolute', left: 0, top: 0, width: w, height: h, transform: `scale(${s})`, transformOrigin: '0 0'}}>
				<Freeze frame={f}>
					<Sequence from={0} durationInFrames={total} width={w} height={h} layout="none" name={`${slug}${aspect ? ` ${aspect}` : ''}`}>
						<Reel reel={muted(r)} aspect={aspect} />
					</Sequence>
				</Freeze>
			</div>
		</div>
	);
});

/** A minimal player: title bar with the file name, the reel, a scrub bar with time. Drawn at 540 px video width, scaled. */
export const Player: React.FC<{slug: string; frame: number; videoW: number; chrome?: number; radius?: number}> = ({slug, frame, videoW, chrome = 1, radius = 26}) => {
	const {fps} = useVideoConfig();
	const r = reelDef(slug);
	if (!r) return null;
	const k = videoW / 540;
	const total = totalFrames(r.timeline, fps);
	const t = Math.max(0, Math.min(total, frame)) / fps;
	const dur = total / fps;
	const TB = 50 * chrome;
	const CB = 66 * chrome;
	const {h} = reelSize(r);
	const vh = (540 * h) / reelSize(r).w;
	return (
		<div style={{width: 540, height: TB + vh + CB, transform: `scale(${k})`, transformOrigin: '0 0', borderRadius: radius / Math.max(0.4, k), overflow: 'hidden', background: C.panel, boxShadow: SHADOW, border: `1px solid ${C.edge}`}}>
			<div style={{height: TB, overflow: 'hidden', opacity: chrome}}>
				<TitleBar title={`${slug}.mp4`} h={50} size={19} />
			</div>
			<ReelView slug={slug} frame={frame} width={540} />
			<div style={{height: CB, overflow: 'hidden', opacity: chrome, display: 'flex', alignItems: 'center', gap: 16, padding: '0 22px', fontFamily: F.ui, fontWeight: 500, fontSize: 19, color: 'rgba(242,241,238,0.8)', fontVariantNumeric: 'tabular-nums'}}>
				<div style={{display: 'flex', gap: 5}}>
					<div style={{width: 6, height: 22, borderRadius: 2, background: C.ink}} />
					<div style={{width: 6, height: 22, borderRadius: 2, background: C.ink}} />
				</div>
				<div style={{width: 40}}>{fmtTime(t)}</div>
				<div style={{flex: 1, height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.14)', position: 'relative'}}>
					<div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(t / dur) * 100}%`, borderRadius: 3, background: C.ink}} />
					<div style={{position: 'absolute', left: `${(t / dur) * 100}%`, top: '50%', width: 17, height: 17, borderRadius: '50%', background: C.ink, transform: 'translate(-50%, -50%)', boxShadow: '0 2px 8px rgba(0,0,0,0.5)'}} />
				</div>
				<div style={{width: 40, textAlign: 'right', color: C.dim}}>{fmtTime(dur)}</div>
			</div>
		</div>
	);
};

/** 3D arrival: p 0→1, from depth / below / a side, with blur; a slow drift afterwards is the caller's camera. */
export function arrive(p: number, o: {dx?: number; dy?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number; blur?: number} = {}): React.CSSProperties {
	const q = 1 - p;
	const {dx = 0, dy = 60, z = 0, rx = 0, ry = 0, rz = 0, s = 1, blur = 12} = o;
	return {
		opacity: clamp01(p * 1.7),
		transform: `translate3d(${dx * q}px, ${dy * q}px, ${z * q}px) rotateX(${rx * q}deg) rotateY(${ry * q}deg) rotateZ(${rz * q}deg) scale(${mix(s, 1, p)})`,
		filter: q > 0.002 ? `blur(${q * blur}px)` : undefined,
	};
}

/** leave: blur and fade (q 0→1) */
export function leave(q: number, o: {dx?: number; dy?: number; s?: number} = {}): React.CSSProperties {
	if (q <= 0) return {};
	return {opacity: 1 - q, filter: `blur(${q * 16}px)`, transform: `translate(${(o.dx ?? 0) * q}px, ${(o.dy ?? 0) * q}px) scale(${mix(1, o.s ?? 0.97, q)})`};
}
