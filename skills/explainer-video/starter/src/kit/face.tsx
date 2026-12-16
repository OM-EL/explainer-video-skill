import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {usePalette} from '../engine/look';
import {rand} from '../engine/motion';

/**
 * A human face as a real 3D surface, sampled as points and drawn on a canvas every
 * frame: the dot pattern a depth camera projects, the depth map it builds, or the
 * infrared image it sees. Everything is computed — turn it, flatten it, grow a beard.
 *
 * Coordinates: x ∈ [-1, 1] (left → right), y ∈ [-1.3, 1.3] (chin → forehead),
 * z = depth toward the viewer (0 at the head's outline, ~1.1 at the nose tip).
 */
const g = (x: number, y: number, cx: number, cy: number, sx: number, sy: number) => Math.exp(-((x - cx) ** 2) / (2 * sx * sx) - ((y - cy) ** 2) / (2 * sy * sy));

export type FaceVariant = {nose?: number; eyes?: number; width?: number; chin?: number; child?: number};

export function faceZ(x: number, y: number, v: FaceVariant = {}) {
	const k = v.child ?? 0;
	const wdt = (v.width ?? 1) * (1 + k * 0.06);
	x = x / wdt;
	y = (y + k * 0.12) / (1 - k * 0.12);
	const ex = x / 0.86;
	const ey = y / 1.18;
	const r = ex * ex + ey * ey;
	if (r >= 1) return -1;
	let z = Math.sqrt(1 - r) * 0.72;
	const nh = (v.nose ?? 1) * (1 - k * 0.45);
	const es = 0.31 + (v.eyes ?? 0) * 0.03 + k * 0.02;
	z += 0.34 * nh * g(x, y, 0, -0.08, 0.085, 0.3); // nose ridge
	z += 0.14 * nh * g(x, y, 0, -0.32, 0.11, 0.09); // nose tip
	z -= 0.13 * (g(x, y, es, 0.2, 0.15, 0.085) + g(x, y, -es, 0.2, 0.15, 0.085)); // eye sockets
	z += 0.045 * (g(x, y, 0.31, 0.19, 0.06, 0.04) + g(x, y, -0.31, 0.19, 0.06, 0.04)); // eyeballs
	z += 0.05 * (g(x, y, 0.3, 0.38, 0.19, 0.045) + g(x, y, -0.3, 0.38, 0.19, 0.045)); // brows
	z += 0.07 * (g(x, y, 0.46, -0.08, 0.14, 0.13) + g(x, y, -0.46, -0.08, 0.14, 0.13)); // cheekbones
	z += 0.075 * g(x, y, 0, -0.56, 0.19, 0.06); // lips
	z -= 0.035 * g(x, y, 0, -0.565, 0.17, 0.012); // mouth line
	z += 0.06 * (v.chin ?? 1) * g(x, y, 0, -0.9, 0.2, 0.11); // chin
	z -= 0.06 * (g(x, y, 0.13, -0.33, 0.05, 0.05) + g(x, y, -0.13, -0.33, 0.05, 0.05)); // nostrils
	return z;
}

export type FacePoint = {x: number; y: number; z: number; nx: number; ny: number; nz: number; r: number; beard: boolean};

/** Deterministic jittered samples of the face (n ≈ how many points to draw). */
export function sampleFace(n = 9000, seed = 3, beardAmount = 0, v: FaceVariant = {}): FacePoint[] {
	const pts: FacePoint[] = [];
	const step = Math.sqrt((0.86 * 2 * 1.18 * 2 * 0.785) / n);
	let k = 0;
	for (let y = -1.18; y <= 1.18; y += step)
		for (let x = -0.86; x <= 0.86; x += step) {
			k++;
			const jx = x + (rand(seed + k * 1.7) - 0.5) * step * 0.9;
			const jy = y + (rand(seed + k * 3.1) - 0.5) * step * 0.9;
			const z = faceZ(jx, jy, v);
			if (z < 0) continue;
			const e = 0.004;
			const dzdx = (faceZ(jx + e, jy, v) - faceZ(jx - e, jy, v)) / (2 * e);
			const dzdy = (faceZ(jx, jy + e, v) - faceZ(jx, jy - e, v)) / (2 * e);
			const len = Math.hypot(dzdx, dzdy, 1);
			pts.push({x: jx, y: jy, z, nx: -dzdx / len, ny: -dzdy / len, nz: 1 / len, r: rand(seed + k * 7.3), beard: false});
		}
	if (beardAmount > 0) {
		const m = Math.round(n * 0.22);
		for (let i = 0; i < m; i++) {
			const x = (rand(seed * 91 + i) - 0.5) * 1.5;
			const y = -1.1 + rand(seed * 37 + i * 3) * 0.75;
			const z0 = faceZ(x, y, v);
			if (z0 < 0) continue;
			const mouth = Math.abs(y + 0.56) < 0.05 && Math.abs(x) < 0.17;
			const cheek = y > -0.25 + Math.abs(x) * -0.2 && Math.abs(x) < 0.42;
			if (mouth || cheek || y > -0.22) continue;
			pts.push({x, y, z: z0 + 0.03 + rand(i * 5.1) * 0.04, nx: 0, ny: 0, nz: 1, r: rand(i * 2.3), beard: true});
		}
	}
	return pts;
}

/** turbo-ish colour map for depth: far = deep blue … near = warm red/yellow */
export function depthColor(t: number) {
	const stops: [number, [number, number, number]][] = [
		[0, [48, 18, 120]],
		[0.25, [40, 110, 230]],
		[0.48, [30, 200, 190]],
		[0.68, [160, 230, 70]],
		[0.85, [250, 190, 40]],
		[1, [240, 70, 40]],
	];
	const u = Math.max(0, Math.min(1, t));
	for (let i = 1; i < stops.length; i++)
		if (u <= stops[i][0]) {
			const [a, ca] = stops[i - 1];
			const [b, cb] = stops[i];
			const f = (u - a) / (b - a);
			return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * f)},${Math.round(ca[1] + (cb[1] - ca[1]) * f)},${Math.round(ca[2] + (cb[2] - ca[2]) * f)})`;
		}
	return 'rgb(240,70,40)';
}

export type FaceMode = 'dots' | 'depth' | 'ir';

export const FaceCloud: React.FC<{
	w: number;
	h: number;
	/** degrees: turn left/right, nod up/down */
	yaw?: number;
	pitch?: number;
	mode?: FaceMode;
	/** 0→1 blend from the previous mode look to `mode` (dots ↔ depth ↔ ir) */
	from?: FaceMode;
	blend?: number;
	/** how many of the points have "landed" (0→1, from the centre out) */
	landed?: number;
	/** 0 = a real face, 1 = squashed flat like a printed photo */
	flat?: number;
	eyes?: number; // 1 open, 0 closed (ir mode)
	beard?: number; // 0→1
	n?: number;
	scale?: number;
	dot?: number;
	glow?: boolean;
	color?: string;
	seed?: number;
	variant?: FaceVariant;
	/** pupils look sideways (-1 … 1) */
	gaze?: number;
	/** overall brightness (0 = unlit, e.g. a dark room) */
	light?: number;
	style?: React.CSSProperties;
}> = ({w, h, yaw = 0, pitch = 0, mode = 'dots', from, blend = 1, landed = 1, flat = 0, eyes = 1, beard = 0, n = 9000, scale, dot = 2.1, glow = true, color, seed = 3, variant, gaze = 0, light = 1, style}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	const pal = usePalette();
	const vkey = JSON.stringify(variant ?? {});
	const pts = useMemo(() => sampleFace(n, seed, beard > 0 ? 1 : 0, variant ?? {}), [n, seed, beard > 0, vkey]); // eslint-disable-line react-hooks/exhaustive-deps
	const dotColor = color ?? '#ff4f7a';
	const dpr = 2;
	useLayoutEffect(() => {
		const cv = ref.current;
		if (!cv) return;
		const ctx = cv.getContext('2d')!;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, cv.width, cv.height);
		ctx.scale(dpr, dpr);
		const s = scale ?? Math.min(w / 2.1, h / 2.75);
		const cy = Math.cos((yaw * Math.PI) / 180);
		const sy = Math.sin((yaw * Math.PI) / 180);
		const cp = Math.cos((pitch * Math.PI) / 180);
		const sp = Math.sin((pitch * Math.PI) / 180);
		const D = 4.2;
		const proj = pts.map((p) => {
			const z = p.z * (1 - flat);
			const x1 = p.x * cy + z * sy;
			const z1 = -p.x * sy + z * cy;
			const y1 = p.y * cp - z1 * sp;
			const z2 = p.y * sp + z1 * cp;
			const f = D / (D - z2);
			// light from the device (front, slightly above)
			const nx = p.nx * cy + p.nz * sy;
			const nz = -p.nx * sy + p.nz * cy;
			const lam = Math.max(0, nz * 0.85 + p.ny * 0.25 * cp + nx * 0.08);
			return {X: w / 2 + x1 * s * f, Y: h / 2 - y1 * s * f, z2, f, p, lam};
		});
		proj.sort((a, b) => a.z2 - b.z2);
		const look = (m: FaceMode, q: (typeof proj)[number]) => {
			if (m === 'depth') return {c: depthColor((q.p.z * (1 - flat)) / 1.05), a: 0.95, r: dot * 1.3};
			if (m === 'ir') {
				const v = Math.round(40 + 200 * Math.pow(q.lam, 1.3) * (q.p.beard ? 0.55 : 1));
				return {c: `rgb(${v},${Math.round(v * 0.93)},${Math.round(v * 0.97)})`, a: 1, r: dot * 1.95};
			}
			// the projected pattern: a sparse subset, so it reads as separate dots
			return {c: dotColor, a: q.p.r < 0.27 ? 0.6 + 0.4 * q.lam : 0, r: dot * 0.85};
		};
		const maxR = Math.hypot(0.86, 1.18);
		for (const q of proj) {
			const dist = Math.hypot(q.p.x, q.p.y) / maxR;
			const show = landed >= 1 || dist + q.p.r * 0.15 < landed * 1.15;
			if (!show) continue;
			const B = look(mode, q);
			let c = B.c;
			let a = B.a;
			let r = B.r;
			if (from && blend < 1) {
				const A = look(from, q);
				c = blend < 0.5 ? A.c : B.c;
				a = A.a + (B.a - A.a) * blend;
				r = A.r + (B.r - A.r) * blend;
			}
			if (q.p.beard) a *= Math.max(0, Math.min(1, beard * 1.4 - q.p.r * 0.4));
			if (a <= 0.01) continue;
			ctx.globalAlpha = a * light;
			ctx.fillStyle = c;
			ctx.beginPath();
			ctx.arc(q.X, q.Y, r * q.f * 0.92, 0, Math.PI * 2);
			ctx.fill();
		}
		// eyes in the infrared image (open = dark pupils, closed = a lid line)
		const irW = mode === 'ir' ? blend : from === 'ir' ? 1 - blend : 0;
		if (irW > 0.02) {
			for (const ex of [-0.31, 0.31]) {
				const z = faceZ(ex, 0.2, variant ?? {}) * (1 - flat);
				const x1 = ex * cy + z * sy;
				const z1 = -ex * sy + z * cy;
				const y1 = 0.2 * cp - z1 * sp;
				const z2 = 0.2 * sp + z1 * cp;
				const f = D / (D - z2);
				const X = w / 2 + x1 * s * f;
				const Y = h / 2 - y1 * s * f;
				const rw = 0.105 * s * f;
				const rh = 0.05 * s * f * Math.max(0.06, eyes);
				ctx.globalAlpha = irW * light;
				ctx.fillStyle = 'rgb(232,230,236)';
				ctx.beginPath();
				ctx.ellipse(X, Y, rw, rh, 0, 0, Math.PI * 2);
				ctx.fill();
				if (eyes > 0.25) {
					ctx.fillStyle = 'rgb(18,16,22)';
					ctx.beginPath();
					ctx.arc(X + gaze * rw * 0.45, Y, Math.min(rh * 0.95, rw * 0.42), 0, Math.PI * 2);
					ctx.fill();
					ctx.fillStyle = 'rgba(255,255,255,0.9)';
					ctx.beginPath();
					ctx.arc(X + gaze * rw * 0.45 + rw * 0.18, Y - rh * 0.3, rw * 0.09, 0, Math.PI * 2);
					ctx.fill();
				} else {
					ctx.strokeStyle = 'rgb(30,26,32)';
					ctx.lineWidth = 3;
					ctx.beginPath();
					ctx.moveTo(X - rw, Y);
					ctx.quadraticCurveTo(X, Y + rw * 0.25, X + rw, Y);
					ctx.stroke();
				}
			}
		}
		ctx.globalAlpha = 1;
	});
	return (
		<canvas
			ref={ref}
			width={w * dpr}
			height={h * dpr}
			style={{width: w, height: h, filter: glow && mode === 'dots' ? `drop-shadow(0 0 6px ${dotColor}) drop-shadow(0 0 2px ${dotColor})` : undefined, ...style}}
		/>
	);
	void pal;
};

/** Screen position of a face point (same projection as FaceCloud) — aim rings/labels at the nose, eyes… */
export function faceToScreen(fx: number, fy: number, o: {w: number; h: number; yaw?: number; pitch?: number; scale?: number; flat?: number; variant?: FaceVariant}) {
	const s = o.scale ?? Math.min(o.w / 2.1, o.h / 2.75);
	const yaw = ((o.yaw ?? 0) * Math.PI) / 180;
	const pitch = ((o.pitch ?? 0) * Math.PI) / 180;
	const z = Math.max(0, faceZ(fx, fy, o.variant ?? {})) * (1 - (o.flat ?? 0));
	const x1 = fx * Math.cos(yaw) + z * Math.sin(yaw);
	const z1 = -fx * Math.sin(yaw) + z * Math.cos(yaw);
	const y1 = fy * Math.cos(pitch) - z1 * Math.sin(pitch);
	const z2 = fy * Math.sin(pitch) + z1 * Math.cos(pitch);
	const f = 4.2 / (4.2 - z2);
	return {x: o.w / 2 + x1 * s * f, y: o.h / 2 - y1 * s * f};
}
export const FACE = {nose: [0, -0.3], noseBridge: [0, 0.02], eyeL: [-0.31, 0.2], eyeR: [0.31, 0.2], cheekL: [-0.46, -0.1], cheekR: [0.46, -0.1], mouth: [0, -0.56], chin: [0, -0.9]} as const;

/** Dots flying from a projector to a target box (they land where the face is). */
export const DotBeam: React.FC<{x0: number; y0: number; box: {x: number; y: number; w: number; h: number}; p: number; n?: number; color?: string; seed?: number}> = ({
	x0,
	y0,
	box,
	p,
	n = 160,
	color = '#ff4f7a',
	seed = 11,
}) => {
	if (p <= 0 || p >= 1.3) return null;
	return (
		<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}} width={1} height={1}>
			{Array.from({length: n}).map((_, i) => {
				const tx = box.x + rand(seed + i) * box.w;
				const ty = box.y + rand(seed + i * 3) * box.h;
				const d = rand(seed + i * 7) * 0.35;
				const q = Math.max(0, Math.min(1, (p - d) / 0.55));
				if (q <= 0 || q >= 1) return null;
				const x = x0 + (tx - x0) * q;
				const y = y0 + (ty - y0) * q;
				const bx = x0 + (tx - x0) * Math.max(0, q - 0.08);
				const by = y0 + (ty - y0) * Math.max(0, q - 0.08);
				return (
					<g key={i}>
						<line x1={bx} y1={by} x2={x} y2={y} stroke={color} strokeWidth={2} strokeOpacity={0.45} strokeLinecap="round" />
						<circle cx={x} cy={y} r={2.6} fill={color} />
					</g>
				);
			})}
		</svg>
	);
};
