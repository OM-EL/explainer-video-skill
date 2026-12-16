import React, {useLayoutEffect, useRef} from 'react';
import {usePalette} from '../engine/look';
import LAND from './data/land.json';

/**
 * A dotted Earth: the real continents (Natural Earth 1:110m, public domain) as evenly
 * spaced dots on a sphere, drawn on canvas so it can turn every frame.
 *
 *   <Globe size={900} lon={-20 + c.t * 4} tilt={18} />
 *
 * `lon` turns the planet (degrees at the centre of the disc), `tilt` leans the north pole
 * toward the viewer. `globeProject` gives the screen point of any latitude/longitude so
 * pins, satellites and orbits line up with the dots.
 */
export type GlobeView = {size: number; lon?: number; tilt?: number};

const RAD = Math.PI / 180;
const PTS = (LAND as [number, number][]).map(([lat, lon]) => ({lat: lat * RAD, lon: lon * RAD}));

export function globeProject(lat: number, lon: number, v: GlobeView, alt = 0) {
	const R = (v.size / 2) * (1 + alt);
	const l0 = (v.lon ?? 0) * RAD;
	const t = (v.tilt ?? 0) * RAD;
	const la = lat * RAD;
	const lo = lon * RAD - l0;
	const x = Math.cos(la) * Math.sin(lo);
	const y = Math.sin(la);
	const z = Math.cos(la) * Math.cos(lo);
	const y2 = y * Math.cos(t) - z * Math.sin(t);
	const z2 = y * Math.sin(t) + z * Math.cos(t);
	return {x: v.size / 2 + R * x, y: v.size / 2 - R * y2, z: z2, front: z2 > 0 || Math.hypot(x, y2) * (1 + alt) > 1};
}

export const Globe: React.FC<{
	size: number;
	lon?: number;
	tilt?: number;
	dot?: number;
	color?: string;
	/** faint dots for the ocean grid (0 = none) */
	ocean?: number;
	glow?: number;
	/** 0→1: continents fade in from the light side */
	p?: number;
	style?: React.CSSProperties;
}> = ({size, lon = 0, tilt = 12, dot, color, ocean = 0.5, glow = 1, p = 1, style}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	const pal = usePalette();
	const dark = pal.mode === 'dark';
	const land = color ?? (dark ? '#7FB4FF' : '#2F6FE0');
	const dpr = 2;
	const pad = Math.round(size * 0.12);
	const W = size + pad * 2;
	useLayoutEffect(() => {
		const cv = ref.current;
		if (!cv) return;
		const ctx = cv.getContext('2d')!;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, cv.width, cv.height);
		ctx.scale(dpr, dpr);
		ctx.translate(pad, pad);
		const R = size / 2;
		// atmosphere
		if (glow > 0) {
			const g = ctx.createRadialGradient(R, R, R * 0.92, R, R, R * 1.14);
			g.addColorStop(0, dark ? `rgba(90,150,255,${0.32 * glow})` : `rgba(60,120,240,${0.18 * glow})`);
			g.addColorStop(1, 'rgba(90,150,255,0)');
			ctx.fillStyle = g;
			ctx.beginPath();
			ctx.arc(R, R, R * 1.14, 0, Math.PI * 2);
			ctx.fill();
		}
		// the planet's body: lit from the upper left
		const body = ctx.createRadialGradient(R * 0.62, R * 0.55, R * 0.1, R, R, R);
		body.addColorStop(0, dark ? '#16233d' : '#e9f0fb');
		body.addColorStop(1, dark ? '#070b14' : '#c9d6ea');
		ctx.fillStyle = body;
		ctx.beginPath();
		ctx.arc(R, R, R, 0, Math.PI * 2);
		ctx.fill();
		const l0 = lon * RAD;
		const t = tilt * RAD;
		const ct = Math.cos(t);
		const st = Math.sin(t);
		const r0 = (dot ?? Math.max(1.3, size / 330)) as number;
		// ocean grid: latitude/longitude dots, very faint
		if (ocean > 0) {
			ctx.fillStyle = dark ? `rgba(140,170,230,${0.16 * ocean})` : `rgba(40,70,140,${0.12 * ocean})`;
			for (let la = -75; la <= 75; la += 15)
				for (let lo = -180; lo < 180; lo += 3) {
					const a = la * RAD;
					const b = lo * RAD - l0;
					const x = Math.cos(a) * Math.sin(b);
					const y = Math.sin(a);
					const z = Math.cos(a) * Math.cos(b);
					const z2 = y * st + z * ct;
					if (z2 <= 0) continue;
					const y2 = y * ct - z * st;
					ctx.fillRect(R + R * x - 0.8, R - R * y2 - 0.8, 1.6, 1.6);
				}
		}
		// continents
		for (const q of PTS) {
			const b = q.lon - l0;
			const x = Math.cos(q.lat) * Math.sin(b);
			const y = Math.sin(q.lat);
			const z = Math.cos(q.lat) * Math.cos(b);
			const z2 = y * st + z * ct;
			if (z2 <= 0.02) continue;
			const y2 = y * ct - z * st;
			const X = R + R * x;
			const Y = R - R * y2;
			// reveal sweeps in from the lit side
			if (p < 1 && (x + 1) / 2 > p * 1.2) continue;
			const lam = Math.max(0, -x * 0.45 + y2 * 0.35 + z2 * 0.75);
			ctx.globalAlpha = Math.min(1, 0.25 + 0.75 * z2) * (0.45 + 0.55 * lam);
			ctx.fillStyle = land;
			ctx.beginPath();
			ctx.arc(X, Y, r0 * (0.75 + 0.35 * z2), 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.globalAlpha = 1;
		// terminator shade on the far side
		const sh = ctx.createLinearGradient(R * 0.2, R * 0.2, R * 2, R * 2);
		sh.addColorStop(0.45, 'rgba(0,0,0,0)');
		sh.addColorStop(1, dark ? 'rgba(0,0,0,0.55)' : 'rgba(20,30,60,0.18)');
		ctx.fillStyle = sh;
		ctx.beginPath();
		ctx.arc(R, R, R, 0, Math.PI * 2);
		ctx.fill();
		// a thin bright limb
		ctx.strokeStyle = dark ? 'rgba(150,190,255,0.35)' : 'rgba(60,110,220,0.25)';
		ctx.lineWidth = Math.max(1, size / 500);
		ctx.beginPath();
		ctx.arc(R, R, R - 0.5, 0, Math.PI * 2);
		ctx.stroke();
	});
	return (
		<div style={{position: 'relative', width: size, height: size, ...style}}>
			<canvas ref={ref} width={W * dpr} height={W * dpr} style={{position: 'absolute', left: -pad, top: -pad, width: W, height: W}} />
		</div>
	);
};
