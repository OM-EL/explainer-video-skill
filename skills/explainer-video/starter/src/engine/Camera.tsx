import {noise2D} from '@remotion/noise';
import React from 'react';
import {useVideoConfig} from 'remotion';
import {useCanvas} from './aspect';
import {useCue} from './cues';
import {E, prog} from './motion';
import {WordRef} from './timeline';

/**
 * A word-driven camera. Each key says "on this word, look at point (x, y) of the
 * scene at this zoom". Moves take `dur` seconds and start a hair before the word,
 * so the view drops onto the keys exactly on "keyboard".
 *
 *   <Camera keys={[{at: 'grid', x: 540, y: 900, zoom: 1.8}, {at: 'crosses', x: 610, y: 980, zoom: 4}]}>
 *
 * x/y are in scene pixels (the design canvas: 1080x1920 for a 9:16 reel). Without keys the camera holds the whole
 * scene and adds a slow push-in so nothing is ever perfectly still.
 */
export type CamKey = {at: WordRef; x?: number; y?: number; zoom?: number; rotate?: number; dur?: number; ease?: (t: number) => number};

export const Camera: React.FC<{
	keys?: CamKey[];
	initial?: {x?: number; y?: number; zoom?: number; rotate?: number};
	drift?: number; // extra zoom over the scene (0.04 = 4 %)
	float?: number; // px of organic float
	children: React.ReactNode;
	style?: React.CSSProperties;
}> = ({keys = [], initial, drift = 0.035, float = 6, children, style}) => {
	const c = useCue();
	const vc = useVideoConfig();
	const cv = useCanvas();
	const width = cv ? cv.w : vc.width;
	const height = cv ? cv.h : vc.height;
	const cx = width / 2;
	const cy = height / 2;
	let st = {x: initial?.x ?? cx, y: initial?.y ?? cy, zoom: initial?.zoom ?? 1, rotate: initial?.rotate ?? 0};
	for (const k of keys) {
		const f = c.at(k.at) - c.lead * 2;
		const d = Math.round((k.dur ?? 0.6) * c.fps);
		const q = prog(c.frame, f, d, k.ease ?? E.inOut);
		if (q <= 0) break;
		const to = {x: k.x ?? st.x, y: k.y ?? st.y, zoom: k.zoom ?? st.zoom, rotate: k.rotate ?? st.rotate};
		// zoom interpolates in log space so 1→4 feels as even as 4→16
		const z = Math.exp(Math.log(st.zoom) + (Math.log(to.zoom) - Math.log(st.zoom)) * q);
		st = {x: st.x + (to.x - st.x) * q, y: st.y + (to.y - st.y) * q, zoom: z, rotate: st.rotate + (to.rotate - st.rotate) * q};
	}
	const sceneP = Math.min(1, Math.max(0, c.frame / Math.max(1, c.len)));
	const z = st.zoom * (1 + drift * sceneP);
	const fx = float ? noise2D('cam-x', c.scene.index, c.t * 0.18) * float : 0;
	const fy = float ? noise2D('cam-y', c.scene.index, c.t * 0.18) * float : 0;
	// look at (st.x, st.y): it lands on the frame centre, and rotation turns around it
	return (
		<div
			style={{
				position: 'absolute',
				left: 0,
				top: 0,
				width,
				height,
				transformOrigin: '0 0',
				transform: `translate(${cx + fx}px, ${cy + fy}px) rotate(${st.rotate}deg) scale(${z}) translate(${-st.x}px, ${-st.y}px)`,
				...style,
			}}
		>
			{children}
		</div>
	);
};

/**
 * Focus pull: everything wrapped in <Dim p> fades back and softens while p → 1, so
 * the one thing the voice is naming is the only sharp thing on screen.
 */
export const Dim: React.FC<{p: number; amount?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
	p,
	amount = 0.78,
	children,
	style,
}) => (
	<div
		style={{
			opacity: 1 - amount * p,
			filter: p > 0.01 ? `blur(${p * 5}px) saturate(${1 - p * 0.4})` : undefined,
			...style,
		}}
	>
		{children}
	</div>
);

/** Organic idle float for any object (a few px, never zero). */
export const Float: React.FC<{seed?: number; amp?: number; speed?: number; rotate?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
	seed = 0,
	amp = 8,
	speed = 0.25,
	rotate = 0,
	children,
	style,
}) => {
	const c = useCue();
	const x = noise2D('fx', seed, c.t * speed) * amp;
	const y = noise2D('fy', seed, c.t * speed) * amp;
	const r = rotate ? noise2D('fr', seed, c.t * speed) * rotate : 0;
	return <div style={{transform: `translate(${x}px, ${y}px) rotate(${r}deg)`, ...style}}>{children}</div>;
};
