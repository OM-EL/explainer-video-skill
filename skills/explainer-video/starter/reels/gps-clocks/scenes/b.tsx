import React from 'react';
import {AbsoluteFill} from 'remotion';
import {E, Phone, clamp01, mix, phoneSize, useCue, useKit} from '../../../src/engine';
import {
	At,
	BandNote,
	Callout,
	CesiumTube,
	Earth,
	EarthView,
	FSvg,
	FreqDisplay,
	GOLD_HI,
	GREEN,
	GpsSat,
	ICE,
	MUTED,
	MapScreen,
	PAPER,
	QuartzCan,
	RED,
	Readout,
	SIGNAL,
	Shell,
	V3,
	View,
	circle3,
	clockText,
	cross3,
	dot3,
	len3,
	meet2,
	mul3,
	norm3,
	sub3,
	toView,
	useCam,
	tW,
	useClock,
} from './props';
import {SPACE_BOX} from './a';
import {EC, ER, earthOf as earthOf0, homeAt} from './space';

const earthOf = (v: View, g: number) => earthOf0(v, g, BV);

/*
 * Trilateration in the same space picture as the hook: four satellites (not to scale), each sphere's radius is its
 * distance to the phone, computed every frame, so the spheres always meet exactly on the phone. The second point is
 * the phone mirrored through the plane of the first three satellites: out in space, by geometry.
 */

/* ------------------------------------------------------------ geometry (view space, Earth radii) */

/** seen from a little south of the equator, so the phone (Paris) sits near the top limb and the second point is
 *  plainly above it, in space; the sun is behind the left limb, so Europe is at night */
const BV = {lat0: -16, lon0: -8, sunAz: 186, sunEl: -6};
/** three satellites well above the phone (their plane is far from it, so the mirror point is far out), a fourth low in front */
const SAT0: V3[] = [
	{x: 1.4, y: 1.52, z: -0.37},
	{x: -1.06, y: 0.99, z: 1.52},
	{x: -0.76, y: 1.86, z: -0.6},
	{x: 0.93, y: -0.47, z: 1.82},
];
/** each satellite drifts a little along its orbit */
const satV = (i: number, g: number): V3 => {
	const s = SAT0[i];
	const a = (g - 34) * 0.004 * (i % 2 ? 1 : -1);
	return {x: s.x * Math.cos(a) - s.z * Math.sin(a), y: s.y + 0.015 * Math.sin(g * 0.5 + i * 1.7), z: s.x * Math.sin(a) + s.z * Math.cos(a)};
};
const homeV = (g: number) => toView(homeAt(g), {cx: 0, cy: 0, r: 1, ...BV});
/** view space → frame px / world px */
const fr = (p: V3, e: EarthView) => ({x: e.cx + e.r * p.x, y: e.cy - e.r * p.y});
const wp = (p: {x: number; y: number}) => ({x: EC.x + ER * p.x, y: EC.y - ER * p.y});
/** behind the planet (we look down −z) */
const hidden = (p: V3) => {
	const q = p.x * p.x + p.y * p.y;
	return q < 1 && p.z < Math.sqrt(1 - q);
};
const geom = (g: number) => {
	const H = homeV(g);
	const S = [0, 1, 2, 3].map((i) => satV(i, g));
	const r = S.map((s) => len3(sub3(s, H)));
	const n = norm3(cross3(sub3(S[1], S[0]), sub3(S[2], S[0])));
	const M = sub3(H, mul3(n, 2 * dot3(sub3(H, S[0]), n)));
	const C = meet2(S[0], r[0], S[1], r[1]);
	// the circle where spheres 1 and 2 meet, starting at the phone so it draws out from it
	const raw = circle3(C.c, C.n, C.r, 144);
	let k0 = 0;
	raw.forEach((q, i) => {
		if (len3(sub3(q, H)) < len3(sub3(raw[k0], H))) k0 = i;
	});
	const ring = [...raw.slice(k0, -1), ...raw.slice(0, k0 + 1)];
	return {H, S, r, M, C, ring};
};

/** the overview: Earth low, the four spheres around it */
const OV = {x: 590, y: 784, z: 0.5};

/* ------------------------------------------------------------ the stage */

type Vis = {
	sat: number[];
	sph: number[];
	line?: number[];
	sphOp?: number;
	ring?: number;
	ringOp?: number;
	pts?: number;
	mirror?: number;
	lock?: number;
	dot?: number;
	satScale?: number;
};

const Ring: React.FC<{pts: V3[]; e: EarthView; p: number; op: number; cz: number}> = ({pts, e, p, op, cz}) => {
	if (p <= 0 || op <= 0) return null;
	const n = Math.round((pts.length - 1) * clamp01(p));
	const segs: React.ReactNode[] = [];
	for (let i = 1; i <= n; i++) {
		const a = pts[i - 1];
		const b = pts[i];
		if (hidden(a) || hidden(b)) continue;
		const A = fr(a, e);
		const B = fr(b, e);
		segs.push(<line key={i} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={GOLD_HI} strokeOpacity={op * ((a.z + b.z) / 2 > cz ? 1 : 0.4)} strokeWidth={4.5} strokeLinecap="round" />);
	}
	return <g style={{filter: `drop-shadow(0 0 9px ${SIGNAL})`}}>{segs}</g>;
};

const Glow: React.FC<{x: number; y: number; p: number; t: number; color?: string; r?: number}> = ({x, y, p, t, color = GOLD_HI, r = 13}) =>
	p <= 0 ? null : (
		<g opacity={clamp01(p * 2)} style={{filter: `drop-shadow(0 0 14px ${SIGNAL})`}}>
			<circle cx={x} cy={y} r={r * mix(0.3, 1, E.back(clamp01(p)))} fill={color} />
			<circle cx={x} cy={y} r={r * (1.8 + 0.5 * Math.sin(t * 4))} fill="none" stroke={color} strokeOpacity={0.6} strokeWidth={2.5} />
		</g>
	);

/** planet, spheres, the circle, the points, the satellites (all frame px) */
const Stage: React.FC<{v: View; g: number; t: number; vis: Vis}> = ({v, g, t, vis}) => {
	const e = earthOf(v, g);
	const G = geom(g);
	const H = fr(G.H, e);
	const M = fr(G.M, e);
	const ss = Math.min(1.25, (0.17 * e.r) / 165) * (vis.satScale ?? 1);
	return (
		<>
			{e.r < 60000 && <Earth e={e} />}
			<FSvg>
				{G.S.map((s, i) => {
					const f = fr(s, e);
					const p = vis.sph[i] ?? 0;
					const hot = (vis.lock ?? 0) * (1 - (vis.lock ?? 0)) * 4;
					return p > 0 ? (
						<g key={i} opacity={vis.sphOp ?? 1}>
							<Shell cx={f.x} cy={f.y} r={G.r[i] * e.r} p={p} id={`sph${i}`} color={ICE} hot={hot} tilt={0.3} />
						</g>
					) : null;
				})}
				{G.S.map((s, i) => {
					const f = fr(s, e);
					const p = vis.line?.[i] ?? 0;
					if (p <= 0) return null;
					return <line key={i} x1={f.x} y1={f.y} x2={mix(f.x, H.x, p)} y2={mix(f.y, H.y, p)} stroke={SIGNAL} strokeOpacity={0.75} strokeWidth={2.5} strokeDasharray="9 8" strokeDashoffset={-t * 40} />;
				})}
				<Ring pts={G.ring} e={e} p={vis.ring ?? 0} op={vis.ringOp ?? 1} cz={G.C.c.z} />
				<Glow x={H.x} y={H.y} p={vis.pts ?? 0} t={t} />
				<Glow x={M.x} y={M.y} p={(vis.pts ?? 0) * (1 - (vis.mirror ?? 0))} t={t + 1} />
				{(vis.mirror ?? 0) > 0 && (
					<g opacity={clamp01((vis.mirror ?? 0) * 2)} stroke={RED} strokeWidth={6} strokeLinecap="round">
						{[1, -1].map((sd) => {
							const q = 20 * E.back(clamp01(vis.mirror ?? 0));
							return <line key={sd} x1={M.x - q} y1={M.y - q * sd} x2={M.x + q} y2={M.y + q * sd} />;
						})}
					</g>
				)}
				{(vis.lock ?? 0) > 0 && (vis.lock ?? 0) < 1 && <circle cx={H.x} cy={H.y} r={20 + 160 * (vis.lock ?? 0)} fill="none" stroke={GOLD_HI} strokeWidth={4} opacity={1 - (vis.lock ?? 0)} />}
				{G.S.map((s, i) => {
					const q = vis.sat[i] ?? 0;
					if (q <= 0) return null;
					const f = fr(s, e);
					const ang = (Math.atan2(f.y - e.cy, f.x - e.cx) * 180) / Math.PI + 90;
					return (
						<g key={i} opacity={clamp01(q * 2)}>
							<circle cx={f.x} cy={f.y} r={60 * ss} fill={ICE} opacity={0.08} />
							<GpsSat x={f.x} y={f.y} s={ss * mix(0.4, 1, E.back(clamp01(q)))} rot={ang} id={`ts${i}`} glint={0.3 + 0.4 * Math.sin(g * 0.3 + i)} />
						</g>
					);
				})}
			</FSvg>
			{(vis.dot ?? 1) > 0 && (
				<div style={{position: 'absolute', left: H.x, top: H.y, width: 0, height: 0}}>
					<div style={{position: 'absolute', left: -9, top: -9, width: 18, height: 18, borderRadius: '50%', background: '#2F7BFF', border: '3px solid #fff', boxSizing: 'border-box', opacity: vis.dot ?? 1}} />
				</div>
			)}
		</>
	);
};

/* ============================================================ 7 · a sphere, then a circle */

/** "That puts you somewhere on a giant sphere around the satellite. A second satellite adds a second sphere, and they
 *  cross in a circle." */
export const Spheres: React.FC = () => {
	const c = useCue();
	const {g, gAt} = useClock();
	const G0 = geom(gAt('That'));
	const start = wp({x: (G0.S[0].x + G0.H.x) / 2, y: (G0.S[0].y + G0.H.y) / 2});
	const v = useCam(SPACE_BOX, {x: start.x, y: start.y, z: 1.0}, [
		{at: 'sphere', ...OV, dur: 1.05, ease: E.inOut},
		{at: 'circle', x: OV.x, y: OV.y + 40, z: 0.56, dur: 0.8},
	], {drift: 0.01, float: 2, kicks: ['puts', 'somewhere', 'giant', 'satellite', 'second', 'adds', 'cross', 'circle']});
	const e = earthOf(v, g);
	const G = geom(g);
	const s1 = c.p('sphere', c.sec(0.9), E.out);
	const sat2 = c.p('second', c.sec(0.35), E.out);
	const s2 = c.p('sphere#2', c.sec(0.8), E.out);
	const ring = c.between('cross', 'circle', E.inOut);
	const circ = c.p('circle', c.sec(0.35), E.back);
	const S1 = fr(G.S[0], e);
	const H = fr(G.H, e);
	const k = c.p('That', c.sec(0.4));
	const pick = G.ring[Math.round(G.ring.length * 0.36)];
	const P = fr(pick, e);
	return (
		<AbsoluteFill>
			<Stage v={v} g={g} t={c.t} vis={{sat: [1, sat2, 0, 0], sph: [s1, s2, 0, 0], line: [1 - s1 * 0.6, sat2 * (1 - s2 * 0.6), 0, 0], ring, sphOp: 1 - ring * 0.35}} />
			<Callout x={mix(S1.x, H.x, 0.5) + 6} y={mix(S1.y, H.y, 0.5)} lx={mix(S1.x, H.x, 0.5) + 70} ly={mix(S1.y, H.y, 0.5) - 70} p={k * (1 - s1)} text="DISTANCE" sub="from the delay" size={22} align="left" />
			<Callout x={S1.x} y={S1.y - 40} lx={S1.x + 30} ly={S1.y - 110} p={s1 * (1 - sat2)} text="SPHERE" sub="every point this far away" size={24} color={ICE} align="left" />
			<Callout x={P.x} y={P.y} lx={P.x + 60} ly={P.y - 90} p={circ} text="CIRCLE" size={26} color={GOLD_HI} align="left" />
			<BandNote v={v} p={s1}>
				Not to scale · simplified
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 8 · a third sphere: two points, one in space */

/** "A third cuts that down to two points, and one of them is out in space." */
export const Points: React.FC = () => {
	const c = useCue();
	const {g, gAt} = useClock();
	const Gm = geom(gAt('one'));
	const mm = wp(Gm.M);
	const hh = wp(Gm.H);
	const v = useCam(SPACE_BOX, {x: OV.x, y: OV.y + 40, z: 0.56}, [
		{at: 'third', x: OV.x, y: OV.y - 20, z: 0.53, dur: 0.6},
		{at: 'one', x: mix(hh.x, mm.x, 0.5), y: mix(hh.y, mm.y, 0.5), z: 1.25, dur: 0.85},
	], {drift: 0.01, float: 2, kicks: ['third', 'cuts', 'points', 'space']});
	const e = earthOf(v, g);
	const G = geom(g);
	const sat3 = c.p('third', c.sec(0.35), E.out);
	const s3 = c.p('cuts', c.sec(0.8), E.out);
	const pts = c.p('points', c.sec(0.4), E.back);
	const you = c.p('one', c.sec(0.35), E.back, c.sec(0.3));
	const space = c.p('space', c.sec(0.35), E.back);
	const H = fr(G.H, e);
	const M = fr(G.M, e);
	return (
		<AbsoluteFill>
			<Stage v={v} g={g} t={c.t} vis={{sat: [1, 1, sat3, 0], sph: [1, 1, s3, 0], line: [0.4, 0.4, sat3 * (1 - s3 * 0.6), 0], ring: 1, ringOp: 1 - pts * 0.7, sphOp: 0.65 - 0.25 * pts, pts, mirror: space}} />
			<Callout x={H.x + 18} y={H.y + 10} lx={H.x + 110} ly={H.y + 60} p={you} text="YOU" sub="on the ground" size={26} color={GREEN} align="left" />
			<Callout x={M.x + 24} y={M.y - 14} lx={M.x + 110} ly={M.y - 70} p={space} text="OUT IN SPACE" sub="thrown away" size={26} color={RED} align="left" />
			<Callout x={mix(H.x, M.x, 0.5) - 16} y={mix(H.y, M.y, 0.5)} lx={mix(H.x, M.x, 0.5) - 110} ly={mix(H.y, M.y, 0.5) - 20} p={pts * (1 - you)} text="2 POINTS" size={26} color={GOLD_HI} align="right" dot={false} />
			<BandNote v={v}>Not to scale · simplified</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 9 · a fourth fixes the phone's cheap clock */

/** "A fourth fixes your phone's own clock, which is cheap, and slightly wrong." */
export const Fourth: React.FC = () => {
	const c = useCue();
	const {g, gAt} = useClock();
	const {fonts} = useKit();
	const Gm = geom(tW('one', 37));
	const mm = wp(Gm.M);
	const hh = wp(Gm.H);
	const Gc = geom(gAt('clock'));
	const hc = wp(Gc.H);
	const v = useCam(SPACE_BOX, {x: mix(hh.x, mm.x, 0.5), y: mix(hh.y, mm.y, 0.5), z: 1.25}, [
		{at: 'fourth', x: OV.x, y: OV.y + 30, z: 0.55, dur: 0.7},
		{at: 'clock', x: hc.x + 80, y: hc.y - 120, z: 1.7, dur: 0.9, ease: E.inOut},
	], {drift: 0.01, float: 2, kicks: ['fixes', 'own', 'cheap', 'wrong']});
	const e = earthOf(v, g);
	const G = geom(g);
	const sat4 = c.p('fourth', c.sec(0.35), E.out);
	const s4 = c.p('fourth', c.sec(0.6), E.out, c.sec(0.12));
	const lock = c.p('fixes', c.sec(0.7), E.out);
	const solved = c.p('fixes', c.sec(0.35), E.back);
	const dive = c.p('clock', c.sec(0.7), E.inOut);
	const panel = c.p('clock', c.sec(0.4), E.back, c.sec(0.3));
	const cheap = c.p('cheap', c.sec(0.4), E.back);
	const wrong = c.p('wrong', c.sec(0.3));
	const H = fr(G.H, e);
	const M = fr(G.M, e);
	const old = 1 - c.p('fourth', c.sec(0.4));
	// the phone's clock: it runs a little fast against GPS time, and the error grows (illustration)
	const tt = 41.5 + (c.t - c.at('clock') / c.fps);
	const err = wrong * (0.00031 + 0.00009 * Math.sin(c.t * 1.3)) * clamp01((c.t - c.at('wrong') / c.fps) * 2.5);
	const px = Math.min(H.x + 60, v.band.x1 - 470);
	const py = Math.max(v.band.y0 + 40, H.y - 420);
	return (
		<AbsoluteFill>
			<Stage
				v={v}
				g={g}
				t={c.t}
				vis={{sat: [1, 1, 1, sat4], sph: [1, 1, 1, s4].map((q) => q * (1 - dive)), line: [0, 0, 0, sat4 * (1 - s4)], ring: old, ringOp: 0.3, sphOp: 0.55 - 0.15 * s4, pts: old, mirror: old, lock, dot: 1}}
			/>
			<At x={v.band.cx} y={v.band.y1 - 120} o={solved * (1 - panel)} s={mix(0.7, 1, solved)}>
				<Readout size={44} label="FOUR SIGNALS SOLVE FOR" value={<span>x · y · z · <span style={{color: GOLD_HI}}>time</span></span>} />
			</At>
			{panel > 0 && (
				<>
					<FSvg>
						<line x1={H.x} y1={H.y} x2={px + 30} y2={py + 150} stroke={PAPER} strokeOpacity={0.6 * panel} strokeWidth={2} />
						<circle cx={H.x} cy={H.y} r={14} fill="none" stroke={PAPER} strokeOpacity={0.7 * panel} strokeWidth={2} />
					</FSvg>
					<At x={px} y={py} ax={0} ay={0} o={panel} s={mix(0.8, 1, panel)}>
						<div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
							<Readout
								size={40}
								label="YOUR PHONE'S CLOCK"
								value={<span style={{color: wrong > 0.5 ? '#FF8C8C' : PAPER}}>{clockText(tt + err, 4)}</span>}
								tone={wrong > 0.5 ? 'rgba(240,82,82,0.6)' : undefined}
								sub={
									<span>
										GPS&nbsp;&nbsp;{clockText(tt, 4)}
									</span>
								}
							/>
							{cheap > 0 && (
								<div style={{display: 'flex', alignItems: 'center', gap: 22, opacity: clamp01(cheap * 1.6), transform: `translateY(${(1 - cheap) * 20}px)`}}>
									<QuartzCan w={170} id="qz" />
									<div>
										<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 24, letterSpacing: '0.18em', color: PAPER}}>QUARTZ CRYSTAL</div>
										<div style={{fontFamily: fonts.ui, fontWeight: 500, fontSize: 22, color: MUTED, marginTop: 4}}>cheap · not exact enough alone</div>
									</div>
								</div>
							)}
						</div>
					</At>
				</>
			)}
			<BandNote v={v} p={1 - panel}>
				Not to scale · simplified
			</BandNote>
			<BandNote v={v} p={panel}>
				Illustration · error not to scale
			</BandNote>
			{void M}
		</AbsoluteFill>
	);
};

/* ============================================================ 10 · so every satellite carries an atomic clock */

const TubePanel: React.FC<{x: number; y: number; w: number; p: number; beam: number; t: number}> = ({x, y, w, p, beam, t}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	const s = w / 980;
	const h = 330 * s;
	return (
		<At x={x} y={y} o={p} s={mix(0.6, 1, E.out(p))} ay={0}>
			<div style={{position: 'relative', width: w, height: h, borderRadius: 26 * s, background: 'linear-gradient(180deg, rgba(20,23,29,0.94), rgba(9,10,13,0.94))', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.10), 0 30px 80px rgba(0,0,0,0.6)'}}>
				<svg width={w} height={h} viewBox="-490 -165 980 330" style={{position: 'absolute', left: 0, top: 0}}>
					<CesiumTube id="cs" t={t} beam={beam} />
				</svg>
				<div style={{position: 'absolute', left: 28 * s, top: 18 * s, fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.18em', color: beam > 0.5 ? GOLD_HI : MUTED}}>ATOMIC CLOCK</div>
				<div style={{position: 'absolute', right: 28 * s, bottom: 16 * s, fontFamily: fonts.ui, fontWeight: 500, fontSize: 20, color: 'rgba(200,204,212,0.6)'}}>cesium beam tube · simplified</div>
			</div>
		</At>
	);
};

/** "That's why every satellite carries an atomic clock." */
export const Atomic: React.FC = () => {
	const c = useCue();
	const {g, gAt} = useClock();
	const Gc = geom(tW('clock', 40));
	const hc = wp(Gc.H);
	const Gs = geom(gAt('satellite'));
	const sc = wp(Gs.S[1]);
	const v = useCam(SPACE_BOX, {x: hc.x + 80, y: hc.y - 120, z: 1.7}, [{at: 'every', x: sc.x, y: sc.y + 190, z: 2.4, dur: 0.95, ease: E.inOut}], {drift: 0.01, float: 2, kicks: ['why', 'atomic', 'clock']});
	const e = earthOf(v, g);
	const G = geom(g);
	const all = c.p('every', c.sec(0.4));
	const ring = c.p('satellite', c.sec(0.5));
	const open = c.p('carries', c.sec(0.5), E.out);
	const beam = c.p('atomic', c.sec(0.5));
	const S2 = fr(G.S[1], e);
	const w = Math.min(v.band.w - 60, 900);
	const py = Math.min(S2.y + 210, v.band.y1 - (330 * w) / 980 - 40);
	return (
		<AbsoluteFill>
			<Stage v={v} g={g} t={c.t} vis={{sat: [1, 1, 1, 1], sph: [0, 0, 0, 0], dot: 1 - all, satScale: mix(1, 0.75, all)}} />
			<FSvg>
				{[0, 1, 2, 3].map((i) => {
					const f = fr(G.S[i], e);
					return <circle key={i} cx={f.x} cy={f.y} r={(26 + 8 * Math.sin(c.t * 3 + i)) * clamp01(ring * 2) * (1 - open)} fill="none" stroke={GOLD_HI} strokeOpacity={0.8} strokeWidth={3} />;
				})}
				{open > 0 && <line x1={S2.x} y1={S2.y + 20} x2={v.band.cx} y2={py} stroke={PAPER} strokeOpacity={0.5 * open} strokeWidth={2} />}
			</FSvg>
			<TubePanel x={v.band.cx} y={py} w={w} p={open} beam={beam} t={c.t} />
			<BandNote v={v} p={1 - open}>
				Not to scale
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 11 · one microsecond off */

/** "Be off by one millionth of a second," */
export const Micro: React.FC = () => {
	const c = useCue();
	const {g, gAt} = useClock();
	const Gs = geom(tW('satellite', 43.2));
	const sc = wp(Gs.S[1]);
	const v = useCam(SPACE_BOX, {x: sc.x, y: sc.y + 190, z: 2.4}, [], {drift: 0.01, float: 2, kicks: ['one', 'millionth', 'second']});
	const e = earthOf(v, g);
	const G = geom(g);
	const S2 = fr(G.S[1], e);
	const w = Math.min(v.band.w - 60, 900);
	const ph = (330 * w) / 980;
	const tall = v.band.tall;
	const py = tall ? Math.min(S2.y + 210, v.band.y1 - ph - 300) : Math.min(S2.y + 210, v.band.y1 - ph - 40);
	const off = c.p('off', c.sec(0.35), E.back);
	// "0.000001": the zeros land on "one", the 1 on "millionth"
	const z0 = c.at('one') / c.fps;
	const z1 = c.at('millionth') / c.fps;
	const land = '0.000001'.split('').map((_, i) => (i < 7 ? clamp01((c.t - mix(z0 - 0.3, z1 - 0.06, i / 7)) / 0.12) : clamp01((c.t - z1 + 0.05) / 0.12)));
	const us = c.p('second', c.sec(0.35), E.back);
	return (
		<AbsoluteFill>
			<Stage v={v} g={g} t={c.t} vis={{sat: [1, 1, 1, 1], sph: [0, 0, 0, 0], dot: 0, satScale: 0.75}} />
			<FSvg>
				<line x1={S2.x} y1={S2.y + 20} x2={v.band.cx} y2={py} stroke={PAPER} strokeOpacity={0.5} strokeWidth={2} />
			</FSvg>
			<TubePanel x={v.band.cx} y={py} w={w} p={1} beam={1} t={c.t} />
			<At x={tall ? v.band.cx : v.band.x1 - 20} y={tall ? py + ph + 60 : v.band.y0 + 20} ax={tall ? -50 : -100} ay={0} o={off} s={mix(0.8, 1, off)}>
				<div style={{textAlign: 'center', padding: '26px 40px', borderRadius: 24, background: 'linear-gradient(180deg, rgba(20,23,29,0.92), rgba(10,11,14,0.92))', boxShadow: '0 30px 80px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.1)'}}>
					<FreqDisplay label="OFF BY" digits="0.000001" land={land} unit="s" size={96} color="#FF8C8C" hiFrom={7} sub={us > 0 ? <span style={{opacity: us, color: PAPER}}>one microsecond · 1 µs</span> : undefined} />
				</div>
			</At>
		</AbsoluteFill>
	);
};

/* ============================================================ 12 · and your dot lands 300 m away */

/** "and your dot lands 300 meters away." */
export const Lands: React.FC = () => {
	const c = useCue();
	const BOX = {x: 160, y: 560, w: 760, h: 1120};
	const v = useCam(BOX, {x: 540, y: 1130, z: 1.0}, [{at: '300', x: 540, y: 1110, z: 1.05, dur: 0.8}], {drift: 0.02, float: 3, kicks: ['dot', '300', 'away']});
	const inP = c.p('and your', c.sec(0.45), E.out);
	const W = 430;
	const ps = phoneSize(W);
	const PY = 1210;
	const K = 560; // map px per km: 300 m = 168 px
	const drift = c.p('lands', c.sec(0.55), E.inOut);
	// the dot slides 300 m, up and to the right
	const dk = {x: 0.3 * Math.cos(-0.5), y: 0.3 * Math.sin(-0.5)};
	const ring = c.p('300', c.sec(0.5), E.out);
	const m = Math.round(c.between('300', 'meters@end', E.out) * 300);
	const away = c.p('away', c.sec(0.35), E.back);
	const dotP = c.p('dot', c.sec(0.3), E.back);
	const cxS = ps.sw / 2;
	const cyS = ps.sh * 0.52;
	// screen px → world px → frame px
	const sx = 540 - ps.sw / 2;
	const sy = PY - ps.sh / 2 + (1 - inP) * 160;
	const you = v.P(sx + cxS, sy + cyS);
	const dot = v.P(sx + cxS + dk.x * K * drift, sy + cyS + dk.y * K * drift);
	return (
		<AbsoluteFill>
			<div style={{position: 'absolute', left: 0, top: 0, width: 1, height: 1, transformOrigin: '0 0', transform: v.tf()}}>
				<div style={{position: 'absolute', left: 540 - W / 2, top: PY - ps.h / 2 + (1 - inP) * 160, opacity: clamp01(inP * 1.6)}}>
					<div style={{position: 'absolute', left: -120, top: ps.h - 30, width: W + 240, height: 120, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(0,0,0,0.75), transparent)', filter: 'blur(10px)'}} />
					<Phone w={W} theme="dark" time="21:43">
						<MapScreen w={ps.sw} h={ps.sh} k={K} ox={-0.05} oy={0.12} t={c.t} dx={dk.x * drift} dy={dk.y * drift} dot={dotP}>
							<svg width={ps.sw} height={ps.sh} style={{position: 'absolute', left: 0, top: 0}}>
								{ring > 0 && <circle cx={cxS} cy={cyS} r={0.3 * K * E.out(ring)} fill="rgba(240,82,82,0.07)" stroke="#FF8C8C" strokeWidth={2.5} strokeDasharray="8 7" />}
								{ring > 0 && <line x1={cxS} y1={cyS} x2={cxS + dk.x * K * E.out(ring)} y2={cyS + dk.y * K * E.out(ring)} stroke={PAPER} strokeWidth={3} strokeDasharray="6 6" />}
								{drift > 0 && <circle cx={cxS} cy={cyS} r={17} fill="none" stroke={GREEN} strokeWidth={4} opacity={clamp01(drift * 3)} />}
								{drift > 0 && <circle cx={cxS} cy={cyS} r={5.5} fill={GREEN} opacity={clamp01(drift * 3)} />}
							</svg>
						</MapScreen>
					</Phone>
				</div>
				<At x={540} y={PY - ps.h / 2 - 34} ay={-100} o={ring} s={mix(0.8, 1, ring)}>
					<Readout size={46} label="THE DOT LANDS" value={`${m} m away`} color="#FF8C8C" sub={away > 0 ? <span style={{opacity: away}}>1 µs × 299,792 km/s = 299.8 m</span> : undefined} />
				</At>
			</div>
			<Callout x={you.x - 14} y={you.y + 14} lx={you.x - 90} ly={you.y + 110} p={drift} text="YOU" size={24} color={GREEN} align="right" />
			<Callout x={dot.x + 18} y={dot.y - 10} lx={dot.x + 60} ly={dot.y - 100} p={dotP * (1 - ring)} text="YOUR DOT" size={24} color="#8CB8FF" align="left" />
		</AbsoluteFill>
	);
};
