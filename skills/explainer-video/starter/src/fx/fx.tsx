import React from 'react';
import {usePalette} from '../engine/look';
import {E, clamp01, mix, prog, rand} from '../engine/motion';

const svgBox: React.CSSProperties = {position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'};

/**
 * Glowing field arcs between points along a line (charge, magnetism, signal). `pull`
 * bends the arcs toward a point (a fingertip taking charge); `flow` animates the dash.
 */
export const FieldLines: React.FC<{
	x0: number;
	x1: number;
	y: number;
	count?: number;
	height?: number;
	p?: number;
	flow?: number;
	color?: string;
	pull?: {x: number; y: number; strength: number};
	width?: number;
}> = ({x0, x1, y, count = 9, height = 90, p = 1, flow = 0, color, pull, width = 3}) => {
	const pal = usePalette();
	const c = color ?? pal.warm;
	const step = (x1 - x0) / count;
	const arcs: React.ReactNode[] = [];
	for (let i = 0; i < count; i++) {
		const a = x0 + i * step;
		const b = a + step;
		const mx = (a + b) / 2;
		let cx = mx;
		let cy = y - height;
		let s = 0;
		if (pull) {
			const d = Math.abs(mx - pull.x);
			s = clamp01(pull.strength * Math.exp(-(d * d) / (2 * 140 * 140)));
			cx = mix(mx, pull.x, s * 0.75);
			cy = mix(y - height, pull.y + 10, s);
		}
		const q = clamp01(p * 1.4 - (i / count) * 0.4);
		for (const k of [0, 1]) {
			const hh = k === 0 ? 1 : 0.62;
			const d = `M ${a + step * 0.1} ${y} Q ${cx} ${y - (y - cy) * hh * 2} ${b - step * 0.1} ${y}`;
			arcs.push(
				<path
					key={`${i}-${k}`}
					d={d}
					fill="none"
					stroke={c}
					strokeWidth={width * (k === 0 ? 1 : 0.7)}
					strokeLinecap="round"
					strokeDasharray={flow ? '14 18' : undefined}
					strokeDashoffset={flow ? -flow * 60 : undefined}
					opacity={q * (k === 0 ? 0.95 : 0.55) * (1 + s * 0.4)}
					style={{filter: `drop-shadow(0 0 ${6 + s * 14}px ${c})`}}
				/>,
			);
		}
		arcs.push(<circle key={`n${i}`} cx={a} cy={y} r={5} fill={c} opacity={q} />);
	}
	return (
		<svg style={svgBox} width={1} height={1}>
			{arcs}
		</svg>
	);
};

export const Glow: React.FC<{x: number; y: number; r: number; color?: string; strength?: number}> = ({x, y, r, color, strength = 1}) => {
	const pal = usePalette();
	const c = color ?? pal.warm;
	return (
		<div
			style={{
				position: 'absolute',
				left: x - r,
				top: y - r,
				width: r * 2,
				height: r * 2,
				borderRadius: '50%',
				background: `radial-gradient(circle, ${c} 0%, transparent 68%)`,
				opacity: 0.55 * strength,
				filter: 'blur(6px)',
				pointerEvents: 'none',
				mixBlendMode: pal.mode === 'dark' ? 'screen' : 'multiply',
			}}
		/>
	);
};

/** Points in 3D (embeddings, positions), slowly turning, projected with perspective. */
export const PointCloud: React.FC<{
	cx: number;
	cy: number;
	scale?: number;
	clusters: {center: [number, number, number]; spread: number; n: number; color: string; label?: string}[];
	rot?: number;
	tilt?: number;
	p?: number;
	focus?: number;
	axes?: boolean;
	seed?: number;
}> = ({cx, cy, scale = 320, clusters, rot = 0, tilt = 18, p = 1, focus = -1, axes = true, seed = 7}) => {
	const pal = usePalette();
	const ry = (rot * Math.PI) / 180;
	const rx = (tilt * Math.PI) / 180;
	const project = (x: number, y: number, z: number) => {
		const x1 = x * Math.cos(ry) + z * Math.sin(ry);
		const z1 = -x * Math.sin(ry) + z * Math.cos(ry);
		const y1 = y * Math.cos(rx) - z1 * Math.sin(rx);
		const z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
		const f = 3.2 / (3.2 + z2);
		return {x: cx + x1 * scale * f, y: cy - y1 * scale * f, z: z2, f};
	};
	const pts: {x: number; y: number; z: number; f: number; c: string; k: number; i: number}[] = [];
	clusters.forEach((cl, k) => {
		for (let i = 0; i < cl.n; i++) {
			const g = (s: number) => (rand(seed + k * 997 + i * 13 + s) + rand(seed + k * 31 + i * 7 + s * 3) + rand(seed + i * 17 + s * 11) - 1.5) * 0.9;
			const q = project(cl.center[0] + g(1) * cl.spread, cl.center[1] + g(2) * cl.spread, cl.center[2] + g(3) * cl.spread);
			pts.push({...q, c: cl.color, k, i});
		}
	});
	pts.sort((a, b) => b.z - a.z);
	const ax = (x: number, y: number, z: number) => project(x, y, z);
	const o = ax(0, 0, 0);
	return (
		<svg style={svgBox} width={1} height={1}>
			{axes &&
				[
					[1.3, 0, 0],
					[0, 1.3, 0],
					[0, 0, 1.3],
				].map(([x, y, z], i) => {
					const e = ax(x, y, z);
					const e2 = ax(-x, -y, -z);
					return <line key={i} x1={e2.x} y1={e2.y} x2={e.x} y2={e.y} stroke={pal.ink} strokeOpacity={0.18} strokeWidth={2} />;
				})}
			{pts.map((q, j) => {
				const appear = clamp01(p * 1.3 - (j / pts.length) * 0.3);
				const dim = focus >= 0 && q.k !== focus ? 0.25 : 1;
				const r = 7 * q.f * mix(0.2, 1, appear);
				return <circle key={j} cx={q.x} cy={q.y} r={r} fill={q.c} opacity={appear * dim * 0.95} style={focus === q.k ? {filter: `drop-shadow(0 0 8px ${q.c})`} : undefined} />;
			})}
			<circle cx={o.x} cy={o.y} r={3} fill={pal.ink} opacity={0.4} />
		</svg>
	);
};

/** A quick burst of sparks at a point (a hit, a click, a success). */
export const Burst: React.FC<{x: number; y: number; p: number; color?: string; n?: number; r?: number}> = ({x, y, p, color, n = 14, r = 120}) => {
	const pal = usePalette();
	if (p <= 0 || p >= 1) return null;
	const c = color ?? pal.warm;
	const a = prog(p, 0, 1, E.out);
	return (
		<svg style={svgBox} width={1} height={1}>
			{Array.from({length: n}).map((_, i) => {
				const ang = (i / n) * Math.PI * 2 + rand(i) * 0.4;
				const d0 = r * 0.25 + r * 0.75 * a * (0.6 + rand(i * 3) * 0.4);
				const d1 = d0 - r * 0.25 * (1 - a);
				return <line key={i} x1={x + Math.cos(ang) * d1} y1={y + Math.sin(ang) * d1} x2={x + Math.cos(ang) * d0} y2={y + Math.sin(ang) * d0} stroke={c} strokeWidth={5 * (1 - a) + 1} strokeLinecap="round" opacity={1 - a} />;
			})}
		</svg>
	);
};

/** A scanning line sweeping down an area (cameras, sensors, scanners). */
export const ScanLine: React.FC<{x: number; y: number; w: number; h: number; p: number; color?: string}> = ({x, y, w, h, p, color}) => {
	const pal = usePalette();
	const c = color ?? pal.accent;
	const yy = y + h * clamp01(p);
	if (p <= 0 || p >= 1) return null;
	return (
		<div style={{position: 'absolute', left: x, top: yy - 60, width: w, height: 64, pointerEvents: 'none', background: `linear-gradient(180deg, transparent, color-mix(in srgb, ${c} 35%, transparent))`, borderBottom: `4px solid ${c}`, boxShadow: `0 6px 30px ${c}`}} />
	);
};
