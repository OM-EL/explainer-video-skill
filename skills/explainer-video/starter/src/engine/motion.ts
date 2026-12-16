import {Easing, interpolate, spring} from 'remotion';
import type React from 'react';

/**
 * Motion grammar. Things ARRIVE fast and SETTLE soft (expo-out); camera moves are
 * ease-in-out; nothing linear except counters and progress bars.
 */
export const E = {
	out: Easing.bezier(0.16, 1, 0.3, 1),
	outSoft: Easing.bezier(0.22, 0.61, 0.36, 1),
	inOut: Easing.bezier(0.65, 0, 0.35, 1),
	in: Easing.bezier(0.55, 0, 1, 0.45),
	back: Easing.bezier(0.34, 1.56, 0.64, 1),
	linear: (t: number) => t,
};

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0→1 progress starting at `start` for `dur` frames. */
export function prog(frame: number, start: number, dur: number, ease: (t: number) => number = E.out) {
	if (dur <= 0) return frame >= start ? 1 : 0;
	return interpolate(frame, [start, start + dur], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing: ease,
	});
}

export function tween(frame: number, frames: number[], values: number[], ease: (t: number) => number = E.inOut) {
	return interpolate(frame, frames, values, {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
}

export function springAt(frame: number, start: number, fps: number, cfg: Partial<{damping: number; stiffness: number; mass: number}> = {}) {
	return spring({frame: frame - start, fps, config: {damping: 16, stiffness: 170, mass: 0.85, ...cfg}});
}

export type Preset = 'fade' | 'rise' | 'drop' | 'pop' | 'blur' | 'zoom' | 'left' | 'right' | 'grow' | 'none';

/** Style for an element entering with progress p (0 hidden → 1 settled). */
export function enterStyle(p: number, preset: Preset = 'rise', amount = 1): React.CSSProperties {
	const q = 1 - p;
	switch (preset) {
		case 'none':
			return {};
		case 'fade':
			return {opacity: p};
		case 'rise':
			return {opacity: clamp01(p * 1.6), transform: `translateY(${q * 46 * amount}px)`};
		case 'drop':
			return {opacity: clamp01(p * 1.6), transform: `translateY(${-q * 46 * amount}px)`};
		case 'left':
			return {opacity: clamp01(p * 1.6), transform: `translateX(${-q * 70 * amount}px)`};
		case 'right':
			return {opacity: clamp01(p * 1.6), transform: `translateX(${q * 70 * amount}px)`};
		case 'pop':
			return {opacity: clamp01(p * 2), transform: `scale(${mix(0.55, 1, p)})`};
		case 'grow':
			return {opacity: clamp01(p * 2), transform: `scale(${mix(0.001, 1, p)})`};
		case 'zoom':
			return {opacity: clamp01(p * 1.5), transform: `scale(${mix(0.86, 1, p)})`, filter: q > 0.001 ? `blur(${q * 10 * amount}px)` : undefined};
		case 'blur':
		default:
			return {
				opacity: clamp01(p * 1.4),
				transform: `scale(${mix(1.05, 1, p)})`,
				filter: q > 0.001 ? `blur(${q * 14 * amount}px)` : undefined,
			};
	}
}

/** Style for an element leaving with progress q (0 present → 1 gone). */
export function exitStyle(q: number, preset: Preset = 'blur'): React.CSSProperties {
	if (q <= 0) return {};
	switch (preset) {
		case 'fade':
			return {opacity: 1 - q};
		case 'rise':
			return {opacity: 1 - q, transform: `translateY(${-q * 40}px)`};
		case 'drop':
			return {opacity: 1 - q, transform: `translateY(${q * 40}px)`};
		case 'zoom':
			return {opacity: 1 - q, transform: `scale(${mix(1, 1.25, q)})`, filter: `blur(${q * 10}px)`};
		default:
			return {opacity: 1 - q, filter: `blur(${q * 12}px)`, transform: `scale(${mix(1, 0.97, q)})`};
	}
}

/** Merge several style objects, combining transforms and filters instead of overwriting. */
export function css(...styles: (React.CSSProperties | undefined | false)[]): React.CSSProperties {
	const out: React.CSSProperties = {};
	const transforms: string[] = [];
	const filters: string[] = [];
	let opacity = 1;
	let hasOpacity = false;
	for (const s of styles) {
		if (!s) continue;
		for (const [k, v] of Object.entries(s)) {
			if (v === undefined) continue;
			if (k === 'transform') transforms.push(String(v));
			else if (k === 'filter') filters.push(String(v));
			else if (k === 'opacity') {
				opacity *= Number(v);
				hasOpacity = true;
			} else (out as any)[k] = v;
		}
	}
	if (transforms.length) out.transform = transforms.join(' ');
	if (filters.length) out.filter = filters.join(' ');
	if (hasOpacity) out.opacity = opacity;
	return out;
}

/** Deterministic pseudo-random in [0,1) for particles, jitter, layouts. */
export function rand(seed: number) {
	const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
	return x - Math.floor(x);
}

/** Format a number the way a narrator says it on screen: 208,000,000,000. */
export const fmt = (n: number, digits = 0) =>
	n.toLocaleString('en-US', {minimumFractionDigits: digits, maximumFractionDigits: digits});
