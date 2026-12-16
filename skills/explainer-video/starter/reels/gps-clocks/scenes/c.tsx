import React from 'react';
import {AbsoluteFill} from 'remotion';
import {E, clamp01, fmt, mix, useCue, useKit} from '../../../src/engine';
import {
	At,
	BLUE_HI,
	BandNote,
	BlueDot,
	Callout,
	CityNight,
	Dial,
	DriftChart,
	Earth,
	FSvg,
	FreqDisplay,
	GOLD_HI,
	GREEN,
	GpsSat,
	ICE,
	MUTED,
	PAPER,
	RED,
	Readout,
	SIGNAL,
	SourceCard,
	TestSat,
	ToggleSwitch,
	View,
	clockText,
	offsetUs,
	shakeOn,
	tW,
	toView,
	useCam,
	useClock,
} from './props';
import {F0, PB, SPACE_BOX} from './a';
import {EC, ER, SpaceLayer, VIEW, earthOf as earthOf0, homeAt} from './space';

/*
 * Relativity as a side view: the planet low in the frame (seen from a little south of the equator, Europe at night
 * on the top limb), one satellite on a schematic orbit, a clock up there and a clock down here. The clock rates on
 * screen are exaggerated; the numbers are the real ones (Pogge / Ashby 2002).
 */

const RV = {lat0: -16, lon0: -8, sunAz: 186, sunEl: -6};
const earthR = (v: View, g: number) => earthOf0(v, g, RV);
/** the schematic orbit (Earth radii) and where the satellite is on it (degrees from straight up) */
const OR = 1.75;
const thetaAt = (g: number) => 40 - (g - 50.5) * 1.1;
const satW = (g: number) => {
	const t = (thetaAt(g) * Math.PI) / 180;
	return {x: EC.x + OR * ER * Math.sin(t), y: EC.y - OR * ER * Math.cos(t)};
};
const homeW = (g: number) => {
	const q = toView(homeAt(g), {cx: 0, cy: 0, r: 1, ...RV});
	return {x: EC.x + ER * q.x, y: EC.y - ER * q.y};
};
/** the two dials (world px) */
const UP_D = {x: 820, y: 520};
const DN_D = {x: 250, y: 800};
/** the diagram framing */
const DG = {x: 540, y: 900, z: 1.1};

/** seconds shown on the satellite's dial: the rate changes on its words (exaggerated ×0.55 slow, ×1.7 fast, net ×1.3) */
const upSec = (g: number) => {
	const segs: [number, number][] = [
		[tW('slows', 54), 0.55],
		[tW('speeds', 57), 1.7],
		[tW('together', 58), 1.3],
	];
	let s = g;
	let prev = 1;
	for (const [t0, r] of segs) {
		s += (r - prev) * Math.max(0, g - t0);
		prev = r;
	}
	return s;
};

const DialTag: React.FC<{x: number; y: number; size: number; sec: number; p: number; label: string; sub?: React.ReactNode; tint?: string; glow?: number; id: string}> = ({x, y, size, sec, p, label, sub, tint, glow, id}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	return (
		<At x={x} y={y} o={p} s={mix(0.6, 1, E.back(clamp01(p)))}>
			<div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12}}>
				<Dial size={size} sec={sec} id={id} tint={tint} glow={glow} />
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 24, letterSpacing: '0.18em', color: PAPER, textShadow: '0 2px 10px #000'}}>{label}</div>
				{sub && <div style={{fontFamily: fonts.mono, fontWeight: 700, fontSize: 30, color: tint ?? PAPER, textShadow: '0 2px 10px #000', marginTop: -4}}>{sub}</div>}
			</div>
		</At>
	);
};

/** the side-view diagram: planet, (gravity sheet), orbit, satellite, the two clocks */
const Diagram: React.FC<{
	v: View;
	g: number;
	t: number;
	up: number;
	down: number;
	grid?: number;
	hi?: number;
	speed?: number;
	upTint?: string;
	upGlow?: number;
	upSub?: React.ReactNode;
	dnSub?: React.ReactNode;
	dim?: number;
	dials?: number;
}> = ({v, g, t, up, down, grid = 0, hi = 0, speed = 0, upTint = '#C9D2E0', upGlow = 0, upSub, dnSub, dim = 0, dials = 1}) => {
	const e = earthR(v, g);
	const S = v.P(satW(g).x, satW(g).y);
	const Hm = v.P(homeW(g).x, homeW(g).y);
	const U = v.P(UP_D.x, UP_D.y);
	const D = v.P(DN_D.x, DN_D.y);
	const dsz = 190 * Math.min(1.15, v.s);
	const th = (thetaAt(g) * Math.PI) / 180;
	const R = OR * e.r;
	const arc = (a0: number, a1: number) => {
		const pts: string[] = [];
		for (let i = 0; i <= 40; i++) {
			const a = mix(a0, a1, i / 40);
			pts.push(`${i ? 'L' : 'M'} ${(e.cx + R * Math.sin(a)).toFixed(1)} ${(e.cy - R * Math.cos(a)).toFixed(1)}`);
		}
		return pts.join(' ');
	};
	return (
		<>
			{grid > 0 && (
				<FSvg>
					<defs>
						<radialGradient id="gfield" cx={e.cx} cy={e.cy} r={e.r * 2.7} gradientUnits="userSpaceOnUse">
							<stop offset={1 / 2.7} stopColor={ICE} stopOpacity={0.3} />
							<stop offset={1.5 / 2.7} stopColor={ICE} stopOpacity={0.1} />
							<stop offset="1" stopColor={ICE} stopOpacity={0} />
						</radialGradient>
					</defs>
					<g opacity={grid * (1 - dim * 0.5)}>
						<circle cx={e.cx} cy={e.cy} r={e.r * 2.7} fill="url(#gfield)" />
						{[1.2, 1.45, 2.1, 2.5].map((k) => (
							<circle key={k} cx={e.cx} cy={e.cy} r={e.r * k} fill="none" stroke={ICE} strokeOpacity={0.55 / (k * k)} strokeWidth={2} />
						))}
						{[1.2, OR].map((k) =>
							Array.from({length: 9}, (_, i) => {
								const a = ((i - 4) * 19 + (k === OR ? 9 : 0)) * (Math.PI / 180);
								const L = (95 / (k * k)) * Math.min(1.3, v.s);
								const x0 = e.cx + e.r * (k + 0.03) * Math.sin(a);
								const y0 = e.cy - e.r * (k + 0.03) * Math.cos(a);
								const x1 = x0 - L * Math.sin(a);
								const y1 = y0 + L * Math.cos(a);
								const hot = k === OR ? hi : 0;
								return (
									<g key={`${k}-${i}`} stroke={hot > 0.5 ? GOLD_HI : ICE} strokeOpacity={0.75} strokeWidth={3} strokeLinecap="round">
										<line x1={x0} y1={y0} x2={x1} y2={y1} />
										<line x1={x1} y1={y1} x2={x1 + 9 * Math.sin(a + 0.6)} y2={y1 - 9 * Math.cos(a + 0.6)} />
										<line x1={x1} y1={y1} x2={x1 + 9 * Math.sin(a - 0.6)} y2={y1 - 9 * Math.cos(a - 0.6)} />
									</g>
								);
							}),
						)}
						{hi > 0 && <circle cx={e.cx} cy={e.cy} r={OR * e.r} fill="none" stroke={GOLD_HI} strokeOpacity={0.85 * hi} strokeWidth={3} strokeDasharray="12 9" style={{filter: `drop-shadow(0 0 8px ${SIGNAL})`}} />}
					</g>
				</FSvg>
			)}
			{e.r < 60000 && <Earth e={e} dim={dim * 0.5} />}
			<FSvg>
				<circle cx={e.cx} cy={e.cy} r={R} fill="none" stroke="#C8D8FF" strokeOpacity={0.28 * (1 - dim * 0.6)} strokeWidth={2} strokeDasharray="3 9" />
				{speed > 0 && (
					<g opacity={speed}>
						<path d={arc(th - 0.05, th - 0.05 - 0.32 * E.out(speed))} fill="none" stroke={PAPER} strokeWidth={4} strokeLinecap="round" />
						{(() => {
							const a = th - 0.05 - 0.32 * E.out(speed);
							const x = e.cx + R * Math.sin(a);
							const y = e.cy - R * Math.cos(a);
							const tx = -Math.cos(a);
							const ty = -Math.sin(a);
							return <path d={`M ${x + tx * 18 - ty * 12} ${y + ty * 18 + tx * 12} L ${x} ${y} L ${x + tx * 18 + ty * 12} ${y + ty * 18 - tx * 12}`} fill="none" stroke={PAPER} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" transform={`rotate(180 ${x} ${y})`} />;
						})()}
						{[0, 1, 2].map((i) => (
							<path key={i} d={arc(th + 0.06 + i * 0.035, th + 0.12 + i * 0.05)} fill="none" stroke={ICE} strokeOpacity={0.5 - i * 0.14} strokeWidth={3} strokeLinecap="round" />
						))}
					</g>
				)}
				{dials > 0 && up > 0 && <line x1={U.x} y1={U.y + dsz * 0.5} x2={S.x} y2={S.y - 30} stroke={PAPER} strokeOpacity={0.45 * up * dials} strokeWidth={2} />}
				{dials > 0 && down > 0 && <line x1={D.x + dsz * 0.45} y1={D.y + dsz * 0.2} x2={Hm.x} y2={Hm.y} stroke={PAPER} strokeOpacity={0.45 * down * dials} strokeWidth={2} />}
				{down > 0 && <circle cx={Hm.x} cy={Hm.y} r={7} fill="#2F7BFF" stroke="#fff" strokeWidth={2.5} opacity={down} />}
				<GpsSat x={S.x} y={S.y} s={0.3 * Math.min(1.3, v.s)} rot={(thetaAt(g) * 1) as number} id="rel-sat" glint={0.3 + 0.2 * Math.sin(g * 0.4)} />
			</FSvg>
			<DialTag x={U.x} y={U.y} size={dsz} sec={upSec(g) * 8} p={up * dials} label="UP THERE" sub={upSub} tint={upTint} glow={upGlow} id="d-up" />
			<DialTag x={D.x} y={D.y} size={dsz} sec={g * 8} p={down * dials} label="DOWN HERE" sub={dnSub} id="d-dn" />
		</>
	);
};

/* ============================================================ 13 · up there, time runs differently: speed */

/** "But up there, time doesn't run like it does down here. The satellites move fast, which slows their clocks down." */
export const Relativity: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	const v = useCam(SPACE_BOX, {x: DG.x, y: DG.y + 60, z: 1.0}, [
		{at: 'up', x: DG.x + 60, y: DG.y - 20, z: 1.12, dur: 0.8},
		{at: 'here', ...DG, dur: 0.7},
		{at: 'satellites', x: DG.x + 40, y: DG.y - 40, z: 1.15, dur: 0.8},
	], {drift: 0.015, float: 2, kicks: ['there', 'time', 'run', 'here', 'move', 'fast', 'slows', 'down#2']});
	const up = c.p('up', c.sec(0.4), E.out);
	const down = c.p('here', c.sec(0.4), E.out);
	const speed = c.p('fast', c.sec(0.5), E.out);
	const slow = c.p('slows', c.sec(0.4));
	const minus = c.p('down#2', c.sec(0.3), E.back);
	const S = v.P(satW(g).x, satW(g).y);
	return (
		<AbsoluteFill>
			<Diagram v={v} g={g} t={c.t} up={up} down={down} speed={speed} upTint={slow > 0.5 ? BLUE_HI : undefined} upGlow={slow * 0.6} upSub={minus > 0 ? <span style={{opacity: minus}}>−7 µs / day</span> : undefined} />
			<Callout x={S.x - 20} y={S.y + 40} lx={S.x - 90} ly={S.y + 130} p={speed} text="≈ 14,000 km/h" sub="orbital speed" size={26} align="right" />
			<BandNote v={v} p={up}>
				Not to scale · clock rates exaggerated
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 14 · weaker gravity speeds them up */

/** "Gravity is weaker, which speeds them up." */
export const Gravity: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	const v = useCam(SPACE_BOX, {x: DG.x + 40, y: DG.y - 40, z: 1.15}, [{at: 'Gravity', x: DG.x + 20, y: DG.y + 60, z: 0.95, dur: 0.9}], {drift: 0.015, float: 2, kicks: ['weaker', 'speeds', 'up']});
	const grid = c.p('Gravity', c.sec(0.8), E.inOut);
	const hi = c.p('weaker', c.sec(0.4));
	const fast = c.p('speeds', c.sec(0.4));
	const plus = c.p('up', c.sec(0.3), E.back);
	const S = v.P(satW(g).x, satW(g).y);
	const e = earthR(v, g);
	return (
		<AbsoluteFill>
			<Diagram
				v={v}
				g={g}
				t={c.t}
				up={1}
				down={1}
				grid={grid}
				hi={hi}
				speed={1 - grid}
				upTint={fast > 0.5 ? GOLD_HI : BLUE_HI}
				upGlow={0.6}
				upSub={<span style={{color: plus > 0.5 ? GOLD_HI : BLUE_HI}}>{plus > 0.5 ? '+45 µs / day' : '−7 µs / day'}</span>}
			/>
			<Callout x={S.x + 10} y={S.y + 60} lx={S.x + 30} ly={S.y + 150} p={hi} text="WEAKER GRAVITY" sub="higher up the well" size={24} color={GOLD_HI} align="center" />
			<Callout x={e.cx - e.r * 1.22} y={e.cy - e.r * 0.25} lx={e.cx - e.r * 1.3} ly={e.cy + e.r * 0.15} p={grid * (1 - hi)} text="GRAVITY" sub="strongest near the ground" size={22} color={ICE} align="center" dot={false} />
			<BandNote v={v}>Not to scale · clock rates exaggerated</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 15 · together: +38 µs a day */

const Ledger: React.FC<{p: number; net: number; sum: number; day: number}> = ({p, net, sum, day}) => {
	const {fonts} = useKit();
	if (p <= 0) return null;
	const row = (label: string, val: string, color: string, q: number) => (
		<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 40, opacity: clamp01(q * 2), transform: `translateY(${(1 - E.out(clamp01(q))) * 16}px)`}}>
			<span style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 24, letterSpacing: '0.18em', color: MUTED}}>{label}</span>
			<span style={{fontFamily: fonts.mono, fontWeight: 700, fontSize: 44, color, fontVariantNumeric: 'tabular-nums'}}>{val}</span>
		</div>
	);
	return (
		<div style={{width: 560, padding: '28px 36px 30px', borderRadius: 22, background: 'linear-gradient(180deg, rgba(26,29,36,0.94), rgba(12,13,17,0.94))', boxShadow: '0 30px 80px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column', gap: 10}}>
			{row('SPEED', '−7 µs', BLUE_HI, p)}
			{row('GRAVITY', '+45 µs', GOLD_HI, p - 0.15)}
			<div style={{height: 2, background: 'rgba(255,255,255,0.18)', margin: '6px 0', transform: `scaleX(${clamp01(sum)})`, transformOrigin: '0 50%'}} />
			<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', opacity: clamp01(sum * 2)}}>
				<span style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 24, letterSpacing: '0.18em', color: PAPER}}>NET</span>
				<span style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 64, color: GOLD_HI, fontVariantNumeric: 'tabular-nums'}}>
					+{Math.round(net)} µs
					<span style={{fontSize: 30, color: MUTED, opacity: clamp01(day * 2)}}> / day</span>
				</span>
			</div>
		</div>
	);
};

/** "Together, they gain 38 millionths of a second every day." */
export const Together: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	const v = useCam(SPACE_BOX, {x: DG.x + 20, y: DG.y + 60, z: 0.95}, [{at: 'Together', x: DG.x + 20, y: DG.y - 60, z: 0.9, dur: 0.8}], {drift: 0.015, float: 2, kicks: ['gain', '38', 'millionths', ['second', 0.1], ['day', 0.1]]});
	const p = c.p('Together', c.sec(0.5), E.out);
	const sum = c.p('38', c.sec(0.35));
	const net = c.between('38', 'millionths@end', E.out) * 38;
	const day = c.p('day', c.sec(0.3));
	return (
		<AbsoluteFill>
			<Diagram v={v} g={g} t={c.t} up={1} down={1} grid={1} upTint={GOLD_HI} upGlow={0.6} dim={p * 0.5} dials={1 - p} upSub={<span style={{color: GOLD_HI}}>{sum > 0 ? `+${Math.round(net)} µs / day` : '+45 µs / day'}</span>} dnSub={undefined} />
			<At x={v.band.cx} y={v.band.y0 + 30} ay={0} o={p} s={mix(0.85, 1, p)}>
				<Ledger p={p} net={net} sum={sum} day={day} />
			</At>
			<BandNote v={v}>Clock rates exaggerated · values: Ashby, Physics Today 2002</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 16 · light covers 11 km in that time */

/** "Light covers 11 kilometers in that time." */
export const LightCovers: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const v = useCam({x: 0, y: 540, w: 1080, h: 1150}, {x: 540, y: 1150, z: 1}, [{at: 'kilometers', x: 540, y: 1130, z: 1.06, dur: 0.9}], {drift: 0.02, float: 2, kicks: ['covers', '11', 'kilometers', 'time']});
	// the city in frame px: YOU at the left, the dot 11.4 km to the right
	const k = Math.min(48, (v.band.w * 0.72) / 11.4) * v.z;
	const you = v.P(540 - (11.4 * k) / 2 / v.s, 1150);
	const L = 11.4 * k;
	const ang = -0.2;
	const ux = Math.cos(ang);
	const uy = Math.sin(ang);
	const end = {x: you.x + ux * L, y: you.y + uy * L};
	const inP = c.p('Light', c.sec(0.5), E.out);
	const pulse = c.between('Light', '11', E.inOut);
	const ruler = c.between('11', 'kilometers@end', E.inOut);
	const km = ruler * 11.4;
	const sub = c.p('time', c.sec(0.35), E.back);
	return (
		<AbsoluteFill>
			<CityNight cx={you.x + ux * L * 0.35} cy={you.y + uy * L * 0.35 + 30} k={k} op={inP} />
			<FSvg>
				{pulse > 0 && pulse < 1 && (
					<g style={{filter: `drop-shadow(0 0 10px ${SIGNAL})`}}>
						<line x1={you.x} y1={you.y} x2={you.x + ux * L * pulse} y2={you.y + uy * L * pulse} stroke={SIGNAL} strokeWidth={4} strokeOpacity={0.8} />
						<circle cx={you.x + ux * L * pulse} cy={you.y + uy * L * pulse} r={10} fill="#FFF1C9" />
					</g>
				)}
				{ruler > 0 && (
					<g>
						<line x1={you.x} y1={you.y} x2={you.x + ux * L * ruler} y2={you.y + uy * L * ruler} stroke={GOLD_HI} strokeWidth={4} style={{filter: `drop-shadow(0 0 8px ${SIGNAL})`}} />
						{Array.from({length: 12}, (_, i) => {
							if (i > km) return null;
							const x = you.x + ux * k * i;
							const y = you.y + uy * k * i;
							const w = i % 5 === 0 ? 16 : 9;
							return <line key={i} x1={x + uy * w} y1={y - ux * w} x2={x - uy * w} y2={y + ux * w} stroke={PAPER} strokeWidth={i % 5 === 0 ? 3 : 2} />;
						})}
					</g>
				)}
				<circle cx={you.x} cy={you.y} r={20 + 4 * Math.sin(c.t * 5)} fill="none" stroke={GREEN} strokeWidth={4} opacity={inP} />
				<circle cx={you.x} cy={you.y} r={6} fill={GREEN} opacity={inP} />
			</FSvg>
			<BlueDot x={end.x} y={end.y} size={34} p={c.p('11', c.sec(0.3), E.back)} t={c.t} />
			<Callout x={you.x} y={you.y + 26} lx={you.x} ly={you.y + 90} p={inP} text="YOU" size={24} color={GREEN} dot={false} />
			<At x={mix(you.x, end.x, 0.5)} y={mix(you.y, end.y, 0.5) - 90} ay={-100} o={c.p('11', c.sec(0.3))} s={mix(0.8, 1, c.p('11', c.sec(0.3), E.back))}>
				<div style={{textAlign: 'center', padding: '22px 36px 24px', borderRadius: 22, background: 'linear-gradient(180deg, rgba(20,23,29,0.9), rgba(10,11,14,0.9))', boxShadow: '0 24px 70px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.1)'}}>
					<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 24, letterSpacing: '0.18em', color: MUTED}}>LIGHT IN 38 µs</div>
					<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 84, color: PAPER, fontVariantNumeric: 'tabular-nums', textShadow: '0 4px 24px #000'}}>{km.toFixed(1)} km</div>
					{sub > 0 && <div style={{fontFamily: fonts.mono, fontWeight: 600, fontSize: 26, color: MUTED, opacity: sub}}>38 µs × 299,792 km/s</div>}
				</div>
			</At>
			<BandNote v={v}>Illustration</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 17 · so they were set to tick slow: 10.22999999543 MHz */

/** when each character of "10.22999999543" is spoken (s, measured on the voice) */
const FREQ_T = [67.706, 67.83, 67.946, 68.266, 68.506, 68.866, 69.106, 69.386, 69.666, 70.026, 70.306, 70.546, 70.746, 71.106];

/** "So the clocks were set to tick slow, on purpose: 10.22999999543 megahertz, instead of 10.23." */
export const Frequency: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	const v = useCam(SPACE_BOX, {x: DG.x, y: DG.y, z: 1.0}, [
		{at: 'clocks', x: satW(65).x - 120, y: satW(65).y + 120, z: 1.25, dur: 0.9},
		{at: 'purpose', x: satW(67).x - 220, y: satW(67).y + 330, z: 1.0, dur: 0.9},
	], {drift: 0.015, float: 2, kicks: ['clocks', 'tick', 'purpose', ['10.22999999543', 0.05, 0.56], ['10.22999999543', 0.05, 1.16], ['10.22999999543', 0.05, 1.68], ['10.22999999543', 0.05, 2.32], ['10.22999999543', 0.05, 2.84], ['10.22999999543', 0.05, 3.4], 'megahertz', 'instead', '10.23']});
	const e = earthR(v, g);
	const S = v.P(satW(g).x, satW(g).y);
	const tag = c.p('clocks', c.sec(0.35), E.back);
	const slow = c.p('slow', c.sec(0.25));
	const shake = shakeOn(c, 'slow', 5);
	const fd = c.p('purpose', c.sec(0.4), E.out);
	const land = FREQ_T.map((t0) => clamp01((g - t0 + 0.05) / 0.12));
	const unit = c.p('megahertz', c.sec(0.3));
	const inst = c.p('instead', c.sec(0.35), E.back);
	const ten = c.p('10.23', c.sec(0.3), E.back);
	const diff = c.p('10.23', c.sec(0.35), E.back, c.sec(0.7));
	const px = Math.min(S.x + 50, v.band.x1 - 470);
	const py = Math.max(v.band.y0 + 40, S.y - 220);
	return (
		<AbsoluteFill style={{transform: `translateX(${shake}px)`}}>
			{e.r < 60000 && <Earth e={e} dim={fd * 0.35} />}
			<FSvg>
				<circle cx={e.cx} cy={e.cy} r={OR * e.r} fill="none" stroke="#C8D8FF" strokeOpacity={0.28} strokeWidth={2} strokeDasharray="3 9" />
				<GpsSat x={S.x} y={S.y} s={0.3 * Math.min(1.4, v.s)} rot={thetaAt(g)} id="fq-sat" glint={0.3 + 0.2 * Math.sin(g * 0.4)} />
				{tag > 0 && <line x1={S.x} y1={S.y - 20} x2={px + 30} y2={py + 60} stroke={PAPER} strokeOpacity={0.6 * tag * (1 - fd)} strokeWidth={2} />}
			</FSvg>
			<At x={px} y={py} ax={0} o={tag * (1 - fd)} s={mix(0.7, 1, tag)}>
				<Readout size={40} label={slow > 0.5 ? <span style={{color: RED}}>SET TO TICK SLOW</span> : 'ON-BOARD CLOCK'} value={clockText(g + 2.6)} color={slow > 0.5 ? '#FF8C8C' : PAPER} tone={slow > 0.5 ? 'rgba(240,82,82,0.6)' : undefined} sub={c.p('on purpose', c.sec(0.3)) > 0 ? 'on purpose · before launch' : undefined} />
			</At>
			<At x={v.band.cx} y={v.band.cy - (v.band.tall ? 120 : 60)} o={fd} s={mix(0.9, 1, fd)}>
				<div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34, padding: '34px 44px', borderRadius: 26, background: 'linear-gradient(180deg, rgba(20,23,29,0.9), rgba(10,11,14,0.9))', boxShadow: '0 30px 90px rgba(0,0,0,0.65), inset 0 0 0 1px rgba(255,255,255,0.1)'}}>
					<FreqDisplay label="THE SATELLITE CLOCK IS SET TO" digits="10.22999999543" land={land} unit={unit > 0 ? 'MHz' : ''} size={Math.min(92, (v.band.w - 140) / 10)} hiFrom={5} />
					{inst > 0 && (
						<div style={{opacity: clamp01(inst * 2), transform: `translateY(${(1 - inst) * 14}px)`}}>
							<FreqDisplay label="INSTEAD OF" digits="10.23" land={[ten, ten, ten, ten, ten]} unit="MHz" size={Math.min(64, (v.band.w - 140) / 12)} color={MUTED} sub={diff > 0 ? <span style={{opacity: diff}}>0.00457 Hz slower</span> : undefined} />
						</div>
					)}
				</div>
			</At>
			<BandNote v={v} p={fd}>
				Factory frequency offset · Ashby 2003
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 18 · 1977: a test satellite, and some doubted Einstein */

/** "In 1977, when one of the first GPS test satellites went up, some people still doubted Einstein." */
export const Launch: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	const {fonts} = useKit();
	const v = useCam(SPACE_BOX, {x: 540, y: 1000, z: 1.1}, [
		{at: 'went', x: 540, y: 900, z: 1.0, dur: 1.0},
		{at: 'some', x: 540, y: 960, z: 0.95, dur: 0.9},
	], {drift: 0.015, float: 2, kicks: ['1977', 'when', 'first', 'GPS', 'test', 'some', 'doubted', 'Einstein']});
	const e = earthR(v, g);
	const year = c.p('1977', c.sec(0.4), E.back);
	const sat = c.p('test', c.sec(0.5), E.out);
	const rise = c.p('went', c.sec(1.1), E.inOut);
	const card = c.p('some', c.sec(0.5), E.out);
	const mark = c.between('doubted', 'Einstein@end', E.inOut);
	// the satellite climbs from the limb to its orbit
	const a0 = {x: 700, y: 870};
	const a1 = {x: 760, y: 560};
	const sw = {x: mix(a0.x, a1.x, rise), y: mix(a0.y, a1.y, rise)};
	const S = v.P(sw.x, sw.y);
	return (
		<AbsoluteFill>
			{e.r < 60000 && <Earth e={e} dim={card * 0.45} />}
			<FSvg>
				{rise > 0 && <path d={`M ${v.P(a0.x, a0.y).x} ${v.P(a0.x, a0.y).y} Q ${v.P(a0.x - 10, mix(a0.y, a1.y, 0.6)).x} ${v.P(a0.x - 10, mix(a0.y, a1.y, 0.6)).y} ${S.x} ${S.y}`} fill="none" stroke={PAPER} strokeOpacity={0.35 * (1 - card)} strokeWidth={2.5} strokeDasharray="4 8" />}
				{sat > 0 && (
					<g opacity={clamp01(sat * 2)}>
						<TestSat x={S.x} y={S.y} s={0.42 * Math.min(1.3, v.s) * mix(0.6, 1, sat)} rot={-12 + rise * 8} id="nts2" />
					</g>
				)}
			</FSvg>
			<At x={v.band.cx} y={v.band.y0 + 40} ay={0} o={year * (1 - card)} s={mix(0.8, 1, year)}>
				<div style={{textAlign: 'center'}}>
					<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 150, color: PAPER, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em', textShadow: '0 6px 30px #000'}}>1977</div>
				</div>
			</At>
			<Callout x={S.x - 70} y={S.y + 30} lx={S.x - 150} ly={S.y + 120} p={sat * (1 - card)} text="NTS-2" sub="GPS test satellite · June 1977" size={28} align="right" />
			<At x={v.band.cx} y={v.band.cy + (v.band.tall ? 120 : 40)} o={card} s={mix(0.92, 1, card)} style={{transform: `translate(-50%, -50%) translateY(${(1 - E.out(card)) * 60}px) rotate(${-1.2 * card}deg)`}}>
				<div style={{whiteSpace: 'normal'}}>
				<SourceCard
					w={Math.min(880, v.band.w - 60)}
					source="Ashby · Matters of Gravity no. 9 · 1997"
					before="“At the time of launch of the first NTS-2 satellite (June 1977) … there were some who "
					mark="doubted that relativistic effects were real."
					after="”"
					markP={mark}
				/>
				</div>
			</At>
			<BandNote v={v} p={sat * (1 - card)}>
				Illustration · not to scale
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 19–21 · the off switch, 20 days, on */

const Bench: React.FC<{days: number; chart: number; pred: number; on: number; sw: number; swOn: number; t: number; v: View; fast: number; predLbl: number}> = ({days, chart, pred, on, sw, swOn, t, v, fast, predLbl}) => {
	const {fonts} = useKit();
	const b = v.band;
	const dock = E.inOut(clamp01(chart));
	const swSize = mix(b.tall ? 330 : 320, b.tall ? 210 : 150, dock);
	const topH = swSize * 1.3 + 70;
	// the layout is drawn inside the band shrunk by the biggest push (ZB), so a push never takes it past the band;
	// the bottom keeps room for the source note
	const ZB = 1.12;
	const by0 = b.cy - (b.cy - b.y0 - 24) / ZB;
	const by1 = b.cy + (b.y1 - 46 - b.cy) / ZB;
	const cw = Math.min(b.land ? b.w - 60 : b.w - 40, 940) / ZB;
	const ch = Math.max(260, Math.min(640, by1 - 30 - (by0 + topH + 40)));
	const us = offsetUs(days);
	const y = mix(b.cy - topH / 2, by0 + (b.tall ? 20 : 4), dock);
	// word pushes scale the bench (capped so the chart never leaves the band); the source note stays put
	const zs = Math.min(v.z, ZB);
	return (
		<>
		<div style={{position: 'absolute', inset: 0, transform: `scale(${zs})`, transformOrigin: `${b.cx}px ${b.cy}px`}}>
			<At x={b.cx} y={y} ay={0} o={sw} s={mix(0.85, 1, E.back(clamp01(sw)))}>
				<div style={{display: 'flex', alignItems: 'center', gap: 40 * dock}}>
					<ToggleSwitch size={swSize} on={swOn} id="rel-sw" label="RELATIVITY CORRECTION" />
					{chart > 0 && (
						<div style={{opacity: clamp01(chart * 2), width: 330 * dock, overflow: 'hidden'}}>
							<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.18em', color: MUTED}}>DAY</div>
							<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 76, color: PAPER, fontVariantNumeric: 'tabular-nums', lineHeight: 1}}>{Math.floor(days + 1e-6)}</div>
							<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.18em', color: MUTED, marginTop: 14}}>CLOCK AHEAD</div>
							<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 52, color: on > 0.5 ? GREEN : GOLD_HI, fontVariantNumeric: 'tabular-nums', lineHeight: 1.05}}>+{fmt(Math.round(us))} µs</div>
						</div>
					)}
				</div>
			</At>
			{chart > 0 && (
				<At x={b.cx} y={by1 - 30} ay={-100} o={chart} s={mix(0.94, 1, chart)}>
					<div style={{position: 'relative'}}>
						<DriftChart w={cw} h={ch} days={days} p={chart} pred={pred} on={on} id="nts" t={t} />
						{fast > 0 && (
							<div style={{position: 'absolute', left: cw * 0.46, top: ch * 0.7, opacity: fast, fontFamily: fonts.mono, fontWeight: 700, fontSize: 26, color: GOLD_HI, lineHeight: 1.4}}>
								measured&nbsp;&nbsp;+442.5 × 10⁻¹²
								{predLbl > 0 && <div style={{color: PAPER, opacity: predLbl}}>predicted +446.5 × 10⁻¹²</div>}
							</div>
						)}
					</div>
				</At>
			)}
		</div>
		<BandNote v={v} p={chart}>
			Values from Ashby 1997
		</BandNote>
		</>
	);
};

/** "So the correction came with an off switch." */
export const Switch: React.FC = () => {
	const c = useCue();
	const v = useCam(SPACE_BOX, {x: 540, y: 1100, z: 1}, [], {kicks: [['correction', 0.1], ['came', 0.1], ['off', 0.1], ['switch', 0.12]]});
	const sw = c.p('correction', c.sec(0.45), E.out);
	const off = c.p('switch', c.sec(0.25), E.out);
	const shake = shakeOn(c, 'switch', 4);
	return (
		<AbsoluteFill style={{transform: `translateX(${shake}px)`}}>
			<Bench v={v} days={0} chart={0} pred={0} on={0} sw={sw} swOn={0.18 * (1 - off)} t={c.t} fast={0} predLbl={0} />
		</AbsoluteFill>
	);
};

/** "For 20 days, they left it off. The clock ran fast, almost exactly as he predicted." */
export const Chart: React.FC = () => {
	const c = useCue();
	const v = useCam(SPACE_BOX, {x: 540, y: 1100, z: 1}, [], {kicks: [['20', 0.1], ['days', 0.1], ['off', 0.1], ['clock', 0.1], ['fast', 0.1], ['almost', 0.1], ['predicted', 0.1]]});
	const chart = c.p('For', c.sec(0.5), E.out);
	const days = c.between('20', 'fast@end', E.inOut) * 20;
	const fast = c.p('fast', c.sec(0.35));
	const pred = c.between('almost', 'predicted@end', E.inOut);
	const predLbl = c.p('predicted', c.sec(0.35));
	return (
		<AbsoluteFill>
			<Bench v={v} days={days} chart={chart} pred={pred} on={0} sw={1} swOn={0} t={c.t} fast={fast} predLbl={predLbl} />
		</AbsoluteFill>
	);
};

/** "Then they switched it on." */
export const On: React.FC = () => {
	const c = useCue();
	const v = useCam(SPACE_BOX, {x: 540, y: 1100, z: 1}, [], {kicks: [['switched', 0.1], ['on', 0.12]]});
	const flip = c.p('switched', c.sec(0.35), E.inOut);
	const on = c.p('on', c.sec(0.2));
	const days = 20 + c.p('on', c.sec(0.6), E.out) * 6;
	return (
		<AbsoluteFill>
			<Bench v={v} days={days} chart={1} pred={1} on={on} sw={1} swOn={flip} t={c.t} fast={1} predLbl={1} />
		</AbsoluteFill>
	);
};

/* ============================================================ 22 · so the clocks above you are set wrong — and the loop */

/** "So the clocks above you are set wrong, so the dot on your map can be right." Ends on frame 0's exact picture. */
export const Callback: React.FC = () => {
	const c = useCue();
	const {g, total} = useClock();
	const gl = g - total; // the clock runs up to 0 at the last frame: the planet and the hero are where frame 0 has them
	const v = useCam(SPACE_BOX, {x: PB.x, y: PB.y + 30, z: 0.74}, [
		{at: 'above', ...PB, dur: 0.8},
		{at: 'dot', x: 560, y: 1050, z: 1.25, dur: 0.75},
		{at: 'right', ...F0, dur: 0.75, ease: E.inOut},
	], {drift: 0, float: 2, kicks: ['clocks', 'you', 'wrong']});
	const e = earthOf0(v, gl);
	const sats = c.p('clocks', c.sec(0.6), E.out) * (1 - c.p('right', c.sec(0.6)));
	const red = c.p('wrong', c.sec(0.25)) * (1 - c.p('dot', c.sec(0.4)));
	const dot = c.p('dot', c.sec(0.35), E.back) * (1 - c.p('right', c.sec(0.7), E.inOut, c.sec(0.25)));
	const right = c.p('right', c.sec(0.3), E.back);
	const H = (() => {
		const q = toView(homeAt(gl), {cx: 0, cy: 0, r: 1, ...VIEW});
		return {x: e.cx + e.r * q.x, y: e.cy - e.r * q.y};
	})();
	const shake = shakeOn(c, 'wrong', 5);
	return (
		<AbsoluteFill style={{transform: `translateX(${shake}px)`}}>
			<SpaceLayer v={v} g={gl} e={e} orbits={0.34 + 0.66 * sats} sats={sats} red={red} />
			<BlueDot x={H.x} y={H.y} size={30} p={dot} t={c.t} />
			{right > 0 && (
				<FSvg>
					<circle cx={H.x} cy={H.y} r={30 + 4 * Math.sin(c.t * 5)} fill="none" stroke={GREEN} strokeWidth={4} opacity={dot * clamp01(right * 2)} />
				</FSvg>
			)}
			<Callout x={H.x + 24} y={H.y - 20} lx={H.x + 80} ly={H.y - 110} p={right * dot} text="RIGHT HERE" sub="within ≈ 4.9 m · open sky" size={24} color={GREEN} align="left" />
			<BandNote v={v} p={sats}>
				Not to scale
			</BandNote>
		</AbsoluteFill>
	);
};
