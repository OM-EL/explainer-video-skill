import React, {useMemo} from 'react';
import {OffthreadVideo, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {useTimeline} from '../engine/cues';
import {E, mix, prog} from '../engine/motion';
import {resolveRef, secToFrame, WordRef} from '../engine/timeline';

/**
 * The talking-head take, played back with the cut list (cuts.json from tools/cut.mjs):
 * every kept segment of the raw take, back to back. The layout switches ON words:
 *   full     you fill the frame (visual cards appear above your head — "classic")
 *   split    you in the bottom half, the visual in the top half
 *   visual   the visual takes the whole screen; you are hidden (the voice continues)
 */
export type Cut = {src0: number; src1: number; dst0: number};
export type Layout = {at: WordRef; layout: 'full' | 'split' | 'visual'};

export const TakeTrack: React.FC<{src: string; cuts: Cut[]; layouts?: Layout[]; faceY?: number; zoom?: number}> = ({src, cuts, layouts = [], faceY = 0.38, zoom = 1}) => {
	const frame = useCurrentFrame();
	const {fps, width, height} = useVideoConfig();
	const tl = useTimeline();
	const timed = useMemo(() => {
		let from = 0;
		return layouts.map((l) => {
			const r = resolveRef(tl, l.at, from);
			from = r.w;
			return {...l, f: secToFrame(r.t, fps) - 3};
		});
	}, [layouts, tl, fps]);
	let cur: Layout['layout'] = 'full';
	let prev: Layout['layout'] = 'full';
	let since = 0;
	for (const l of timed)
		if (frame >= l.f) {
			prev = cur;
			cur = l.layout;
			since = l.f;
		}
	const q = prog(frame, since, Math.round(0.28 * fps), E.inOut);
	const boxOf = (l: Layout['layout']) => (l === 'split' ? {top: height * 0.5, h: height * 0.5, o: 1} : l === 'visual' ? {top: height, h: height * 0.5, o: 0} : {top: 0, h: height, o: 1});
	const A = boxOf(prev);
	const B = boxOf(cur);
	const top = mix(A.top, B.top, q);
	const h = mix(A.h, B.h, q);
	const o = mix(A.o, B.o, q);
	// slow punch-in on every kept segment hides the jump at the cut
	return (
		<div style={{position: 'absolute', left: 0, top, width, height: h, overflow: 'hidden', opacity: o}}>
			{cuts.map((c, i) => {
				const from = secToFrame(c.dst0, fps);
				const dur = Math.max(1, secToFrame(c.src1 - c.src0, fps));
				const z = zoom * (i % 2 === 0 ? 1 : 1.06);
				return (
					<Sequence key={i} from={from} durationInFrames={dur} layout="none">
						<OffthreadVideo
							src={src}
							startFrom={secToFrame(c.src0, fps)}
							style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `50% ${faceY * 100}%`, transform: `scale(${z})`, transformOrigin: `50% ${faceY * 100}%`}}
						/>
					</Sequence>
				);
			})}
		</div>
	);
};
