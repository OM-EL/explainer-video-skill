import React from 'react';
import {clamp01, mix} from '../../../src/engine';
import {
	BLUE_HI,
	Earth,
	EarthView,
	FSvg,
	GpsSat,
	OrbitPath,
	RED,
	V3,
	View,
	constellation,
	geo,
	project,
	toView,
} from './props';

/*
 * The one space picture every orbit scene shares: the planet at EC (world px, radius ER), the constellation, the
 * hero satellite in front. Scenes move the camera through it; the planet turns and the satellites fly on the
 * global clock, so cuts between scenes are hidden.
 */

export const EC = {x: 540, y: 1180};
export const ER = 330;
/** how the planet is seen (an inertial view: the orbits stay put, the planet turns under them) */
export const VIEW = {lat0: 26, lon0: -28};
export const SUN = {sunAz: 175, sunEl: 12};
/** the planet's turn (°); it holds still while the camera is down at city scale (3.9–10 s), so the city doesn't slide */
export const spinAt = (g: number) => -4 + 0.16 * (g - Math.max(0, Math.min(6.1, g - 3.9)));
/** where the phone is (a city lit at night, near the terminator) */
export const HOME = {lat: 48.86, lon: 2.35};
/** km per Earth radius */
export const KM_ER = 6371;

export const earthOf = (v: View, g: number, o: Partial<EarthView> = {}): EarthView => {
	const c = v.P(EC.x, EC.y);
	return {cx: c.x, cy: c.y, r: ER * v.s, ...VIEW, spin: spinAt(g), ...SUN, ...o};
};
/** a world vector → world px of the space picture (for camera targets) */
export const worldPx = (p: V3, o: {lat0?: number; lon0?: number} = {}) => {
	const q = toView(p, {cx: 0, cy: 0, r: 1, lat0: o.lat0 ?? VIEW.lat0, lon0: o.lon0 ?? VIEW.lon0});
	return {x: EC.x + ER * q.x, y: EC.y - ER * q.y, z: q.z};
};
export const homeAt = (g: number) => geo(HOME.lat, HOME.lon, spinAt(g));

/** the hero satellite: its own orbit, tilted toward us, so it crosses in front of the planet (view space) */
export const HERO_A = 1.36;
const HB = (70 * Math.PI) / 180;
export const heroV = (g: number) => {
	const u = ((104 - g * 2.4) * Math.PI) / 180;
	return {x: HERO_A * Math.cos(u), y: HERO_A * Math.sin(u) * Math.sin(HB), z: HERO_A * Math.sin(u) * Math.cos(HB)};
};
export const heroPx = (g: number) => {
	const q = heroV(g);
	return {x: EC.x + ER * q.x, y: EC.y - ER * q.y};
};
/** the hero's orbit as a frame-px path */
export const HeroOrbit: React.FC<{e: EarthView; p?: number; op?: number}> = ({e, p = 1, op = 0.5}) => {
	if (p <= 0) return null;
	const segs: React.ReactNode[] = [];
	let prev: {x: number; y: number; z: number} | null = null;
	for (let s = 0; s <= 140; s++) {
		const u = (s / 140) * Math.PI * 2;
		const q = {x: HERO_A * Math.cos(u), y: HERO_A * Math.sin(u) * Math.sin(HB), z: HERO_A * Math.sin(u) * Math.cos(HB)};
		const f = {x: e.cx + e.r * q.x, y: e.cy - e.r * q.y, z: q.z};
		const hidden = q.z < 0 && q.x * q.x + q.y * q.y < 1;
		if (prev && !hidden) segs.push(<line key={s} x1={prev.x} y1={prev.y} x2={f.x} y2={f.y} stroke="#C8D8FF" strokeOpacity={op * (q.z > 0 ? 1 : 0.35) * p} strokeWidth={2.2} />);
		prev = hidden ? null : f;
	}
	return <g>{segs}</g>;
};

/** satellites of the constellation in frame px, sorted far → near, hidden behind the planet */
export const satsOf = (e: EarthView, g: number) =>
	constellation(g)
		.map((s) => ({...s, f: project(s.p, e)}))
		.filter((s) => s.f.vis)
		.sort((a, b) => a.f.z - b.f.z);

/** The space picture: planet, orbits, constellation, hero. Everything frame px. */
export const SpaceLayer: React.FC<{
	v: View;
	g: number;
	e?: EarthView;
	orbits?: number;
	sats?: number;
	satStagger?: number;
	red?: number;
	hero?: number;
	heroOrbit?: number;
	lights?: number;
	dim?: number;
	satScale?: number;
	heroScale?: number;
	children?: React.ReactNode;
}> = ({v, g, e: e0, orbits = 0, sats = 0, satStagger = 0, red = 0, hero = 1, heroOrbit = 1, lights = 1, dim = 0, satScale = 1, heroScale = 1, children}) => {
	const e = e0 ?? earthOf(v, g);
	const S = satsOf(e, g);
	const hv = heroV(g);
	const hp = {x: e.cx + e.r * hv.x, y: e.cy - e.r * hv.y};
	const heroHidden = hv.z < 0 && hv.x * hv.x + hv.y * hv.y < 1;
	const ss = (e.r / ER) * satScale;
	return (
		<>
			{e.r < 60000 && <Earth e={e} lights={lights} dim={dim} />}
			<FSvg>
				{orbits > 0 && [0, 1, 2, 3, 4, 5].map((pl) => <OrbitPath key={pl} e={e} a={2.1} i={55} om={pl * 60 + 12} p={clamp01(orbits * 1.2 - pl * 0.04)} op={0.22 * (1 - dim)} width={1.8} />)}
				{sats > 0 &&
					S.map((s) => {
						const q = clamp01(sats * (1 + satStagger) - (satStagger * s.k) / 24);
						if (q <= 0) return null;
						const near = 0.75 + 0.35 * (s.f.z / 2.1);
						const sc = 0.085 * ss * near * mix(0.4, 1, q);
						const ang = (Math.atan2(s.f.y - e.cy, s.f.x - e.cx) * 180) / Math.PI + 90;
						return (
							<g key={s.k} opacity={clamp01(q * 2) * (1 - dim * 0.7)}>
								{red > 0 && <circle cx={s.f.x} cy={s.f.y} r={(26 + 10 * near) * Math.min(1.6, ss)} fill="none" stroke={RED} strokeOpacity={0.9 * red} strokeWidth={3} />}
								<circle cx={s.f.x} cy={s.f.y} r={10 * Math.min(1.6, ss)} fill={BLUE_HI} opacity={0.18} />
								<GpsSat x={s.f.x} y={s.f.y} s={sc} rot={ang} id={`cs${s.k}`} glint={0.5} />
							</g>
						);
					})}
				{heroOrbit > 0 && <HeroOrbit e={e} p={heroOrbit} op={0.42 * (1 - dim)} />}
			</FSvg>
			{children}
			{hero > 0 && !heroHidden && (
				<FSvg>
					<GpsSat x={hp.x} y={hp.y} s={0.42 * ss * heroScale} rot={-14 + Math.sin(g * 0.4) * 3} id="hero" glint={0.25 + 0.5 * ((g * 0.06) % 1)} op={hero} />
				</FSvg>
			)}
		</>
	);
};
export const heroFrame = (e: EarthView, g: number) => {
	const hv = heroV(g);
	return {x: e.cx + e.r * hv.x, y: e.cy - e.r * hv.y, s: (e.r / ER) * 0.42};
};
