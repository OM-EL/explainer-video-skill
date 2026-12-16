import React, {createContext, useContext, useMemo} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {useLook} from './look';
import {E, Preset, enterStyle, exitStyle, prog, springAt} from './motion';
import {resolveRef, secToFrame, Timeline, WordRef} from './timeline';

const TimelineContext = createContext<Timeline | null>(null);
export const TimelineProvider: React.FC<{timeline: Timeline; children: React.ReactNode}> = ({timeline, children}) => (
	<TimelineContext.Provider value={timeline}>{children}</TimelineContext.Provider>
);
export const useTimeline = () => {
	const tl = useContext(TimelineContext);
	if (!tl) throw new Error('useTimeline() outside a reel');
	return tl;
};

export type SceneInfo = {
	index: number;
	/** global frame where the scene's first word starts */
	start: number;
	/** global frame where the next scene's first word starts */
	end: number;
	/** global frame the enclosing <Sequence> starts at (start minus transition lead) */
	seqStart: number;
	w0: number;
	w1: number;
	theme: 'dark' | 'light';
};
const SceneContext = createContext<SceneInfo>({index: 0, start: 0, end: 1, seqStart: 0, w0: 0, w1: 0, theme: 'dark'});
export const SceneProvider: React.FC<{scene: SceneInfo; children: React.ReactNode}> = ({scene, children}) => (
	<SceneContext.Provider value={scene}>{children}</SceneContext.Provider>
);
export const useScene = () => useContext(SceneContext);

const cache = new WeakMap<Timeline, Map<string, number>>();

/**
 * The one hook every scene uses. All times are in frames, relative to the scene's
 * <Sequence>, so `at("grid")` is "the frame where the voice says grid".
 *
 *   const c = useCue();
 *   <Grid style={c.enter('grid')} />                 // arrives on "grid"
 *   const zoom = c.between('rows', 'crosses');        // 0→1 between two words
 *   {c.on('charge') && <Glow/>}                       // switches on at "charge"
 *   const n = c.count('charge', 'checks', 100, 62);   // a counter tied to the voice
 */
export function useCue() {
	const tl = useTimeline();
	const scene = useScene();
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const look = useLook();
	const lead = Math.round(look.motion.lead * fps);
	const enterDur = Math.max(4, Math.round(look.motion.enter * fps));

	return useMemo(() => {
		let map = cache.get(tl);
		if (!map) {
			map = new Map();
			cache.set(tl, map);
		}
		const globalAt = (ref: WordRef, from = scene.w0) => {
			const key = `${from}|${ref}`;
			let v = map!.get(key);
			if (v === undefined) {
				v = secToFrame(resolveRef(tl, ref, from).t, fps);
				map!.set(key, v);
			}
			return v;
		};
		/** frame (scene-relative) where the word starts */
		const at = (ref: WordRef) => globalAt(ref) - scene.seqStart;
		const end = (ref: WordRef) => (typeof ref === 'number' ? secToFrame(tl.words[ref].t1, fps) - scene.seqStart : at(`${ref}@end`));
		/** 0→1 as the word is said (starts `lead` frames early, lasts `dur`) */
		const p = (ref: WordRef, dur = enterDur, ease = E.out, offset = 0) => prog(frame, at(ref) - lead + offset, dur, ease);
		const enter = (ref: WordRef, preset: Preset = 'rise', dur = enterDur, offset = 0, amount = 1) =>
			enterStyle(p(ref, dur, preset === 'pop' ? E.back : E.out, offset), preset, amount);
		const exit = (ref: WordRef, preset: Preset = 'blur', dur = Math.round(look.motion.exit * fps)) =>
			exitStyle(prog(frame, at(ref) - lead, dur, E.in), preset);
		const between = (a: WordRef, b: WordRef, ease = E.inOut) => {
			const fa = at(a) - lead;
			const fb = at(b) - lead;
			return prog(frame, fa, Math.max(1, fb - fa), ease);
		};
		const on = (ref: WordRef) => frame >= at(ref) - lead;
		const sp = (ref: WordRef, cfg?: Parameters<typeof springAt>[3]) => springAt(frame, at(ref) - lead, fps, cfg);
		/** index of the last word in `refs` already spoken, -1 before the first */
		const step = (refs: WordRef[]) => {
			let k = -1;
			refs.forEach((r, i) => {
				if (frame >= at(r) - lead) k = i;
			});
			return k;
		};
		/** a number that rolls from `from` to `to` between two words */
		const count = (a: WordRef, b: WordRef, from: number, to: number, ease = E.outSoft) => from + (to - from) * between(a, b, ease);
		const sec = (s: number) => Math.round(s * fps);
		const t = frame / fps;
		return {frame, fps, t, at, end, p, enter, exit, between, on, sp, step, count, sec, lead, enterDur, scene, len: scene.end - scene.seqStart};
	}, [tl, scene, frame, fps, lead, enterDur, look.motion.exit]);
}

/** Index of the word being spoken at a global frame (-1 before the first word). */
export function wordAtFrame(tl: Timeline, frame: number, fps: number) {
	const t = frame / fps;
	let lo = 0;
	let hi = tl.words.length - 1;
	let ans = -1;
	while (lo <= hi) {
		const mid = (lo + hi) >> 1;
		if (tl.words[mid].t0 <= t) {
			ans = mid;
			lo = mid + 1;
		} else hi = mid - 1;
	}
	return ans;
}
