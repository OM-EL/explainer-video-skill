import React from 'react';
import {AbsoluteFill} from 'remotion';
import {E, Phone, clamp01, fmt, mix, phoneSize, useCue, useKit} from '../../../src/engine';
import {
	At,
	BandNote,
	BlueDot,
	Callout,
	CityNight,
	FSvg,
	FieldGround,
	GOLD_HI,
	GREEN,
	GpsSat,
	MUTED,
	MapScreen,
	PAPER,
	PhoneOnGround,
	RED,
	Readout,
	SIGNAL,
	Stars,
	Stopwatch,
	StopwatchScreen,
	WSvg,
	Wavefronts,
	World,
	cityRoads,
	clockText,
	shakeOn,
	useBand,
	useCam,
	useClock,
} from './props';
import {ER, KM_ER, SpaceLayer, earthOf, heroFrame, heroPx, homeAt, worldPx} from './space';

/* ------------------------------------------------------------ shared framings (world px) */

export const SPACE_BOX = {x: 0, y: 540, w: 1080, h: 1150};
/** frame 0: the planet big and low, the hero satellite crossing in front (the last scene ends here: the loop) */
export const F0 = {x: 540, y: 968, z: 1.9};
/** pulled back: the whole constellation */
export const PB = {x: 540, y: 1165, z: 0.8};

/** a leader from a thing to a readout (frame px) */
const Pin: React.FC<{x: number; y: number; lx: number; ly: number; p: number; children: React.ReactNode; color?: string; right?: boolean}> = ({x, y, lx, ly, p, children, color = PAPER, right}) => {
	if (p <= 0) return null;
	const q = clamp01(p * 1.8);
	return (
		<>
			<FSvg>
				<line x1={x} y1={y} x2={mix(x, lx, q)} y2={mix(y, ly, q)} stroke={color} strokeOpacity={0.7} strokeWidth={2} />
				<circle cx={x} cy={y} r={5 * q} fill={color} />
			</FSvg>
			<At x={lx} y={ly} ax={right ? -100 : 0} ay={-50} s={mix(0.7, 1, E.back(clamp01(p)))} o={clamp01(p * 2 - 0.4)}>
				{children}
			</At>
		</>
	);
};

/** the hero satellite's clock readout, pinned to it */
const HeroTag: React.FC<{e: ReturnType<typeof earthOf>; g: number; p: number; red: number; purpose: number; size?: number; band: {y0: number; x1: number}}> = ({e, g, p, red, purpose, size = 32, band}) => {
	const H = heroFrame(e, g);
	const lx = Math.min(H.x + 70, band.x1 - 420 * (size / 32));
	const ly = Math.max(band.y0 + 70, H.y - 150);
	return (
		<Pin x={H.x} y={H.y - 10} lx={lx} ly={ly} p={p}>
			<Readout
				size={size}
				label={red > 0.5 ? <span style={{color: RED}}>SET SLOW</span> : 'ON-BOARD CLOCK'}
				value={clockText(g + 2.6)}
				color={red > 0.5 ? '#FF8C8C' : PAPER}
				tone={red > 0.5 ? 'rgba(240,82,82,0.6)' : undefined}
				sub={purpose > 0 ? <span style={{opacity: clamp01(purpose * 2)}}>on purpose · before launch</span> : undefined}
			/>
		</Pin>
	);
};

/* ============================================================ 1 · hook: the clocks up there are set wrong */

/** "The clocks on GPS satellites are set wrong, on purpose." */
export const Hook: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	const v = useCam(SPACE_BOX, F0, [{at: 'GPS', ...PB, dur: 0.95}], {drift: 0.02, float: 3, kicks: ['wrong', 'purpose']});
	const e = earthOf(v, g);
	const tag = c.p('clocks', c.sec(0.3));
	const orbits = c.p('GPS', c.sec(0.9), E.inOut);
	const sats = c.p('satellites', c.sec(0.7), E.out);
	const red = c.p('wrong', c.sec(0.22));
	const purpose = c.p('purpose', c.sec(0.3), E.back);
	const shake = shakeOn(c, 'wrong', 6);
	return (
		<AbsoluteFill style={{transform: `translateX(${shake}px)`}}>
			<SpaceLayer v={v} g={g} e={e} orbits={0.34 + 0.66 * orbits} sats={sats} satStagger={1.4} red={red} />
			<HeroTag e={e} g={g} p={tag} red={red} purpose={purpose} band={v.band} />
			<Callout x={v.band.cx} y={v.P(540, 1180 - ER * 2.1 * 0.93).y} lx={v.band.cx} ly={v.P(540, 1180 - ER * 2.1 * 0.93).y - 8} p={sats * (1 - red)} text="GPS SATELLITES" size={24} dot={false} />
			<BandNote v={v} p={orbits}>
				Not to scale
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 2 · or your blue dot drifts 11 km */

/** the drift path: along a highway from where you really are (km) */
const DRIFT = (() => {
	const road = cityRoads()[1].pts;
	const out: {x: number; y: number; s: number}[] = [{x: 0, y: 0, s: 0}];
	let s = 0;
	let prev = {x: 0, y: 0};
	for (const [x, y] of road) {
		s += Math.hypot(x - prev.x, y - prev.y);
		out.push({x, y, s});
		prev = {x, y};
		if (s > 12) break;
	}
	return out;
})();
const driftAt = (km: number) => {
	for (let i = 1; i < DRIFT.length; i++)
		if (DRIFT[i].s >= km) {
			const a = DRIFT[i - 1];
			const b = DRIFT[i];
			const t = (km - a.s) / Math.max(1e-6, b.s - a.s);
			return {x: mix(a.x, b.x, t), y: mix(a.y, b.y, t)};
		}
	return DRIFT[DRIFT.length - 1];
};
/** a km offset from the home city → world px (at the frozen spin of this chapter) */
const kmW = (dw: {x: number; y: number}, x: number, y: number) => ({x: dw.x + (x * ER) / KM_ER, y: dw.y + (y * ER) / KM_ER});
const logp = (r: number, a: number, b: number) => clamp01((Math.log(r) - Math.log(a)) / (Math.log(b) - Math.log(a)));

/** "If they weren't, your blue dot would be 11 kilometers off by tomorrow." */
export const Drift: React.FC = () => {
	const c = useCue();
	const {g, gAt} = useClock();
	const dw = worldPx(homeAt(gAt('blue')));
	const end = driftAt(11);
	const mid = kmW(dw, end.x * 0.5, end.y * 0.5);
	const v = useCam(SPACE_BOX, PB, [
		{at: "weren't", x: mix(PB.x, dw.x, 0.7), y: mix(PB.y, dw.y, 0.7), z: 1.7, dur: 0.75},
		{at: 'blue', x: dw.x, y: dw.y, z: 5, dur: 0.55},
		{at: 'dot', x: dw.x, y: dw.y, z: 520, dur: 0.78, ease: E.inOut},
		{at: 'off', x: mid.x, y: mid.y, z: 470, dur: 0.5},
	], {drift: 0.01, float: 2, kicks: ['11', 'tomorrow']});
	const e = earthOf(v, g);
	const fadeUp = 1 - c.p("weren't", c.sec(0.4));
	const city = logp(e.r, 2600, 14000);
	const earthDim = logp(e.r, 9000, 40000);
	const cc = v.P(dw.x, dw.y);
	const k = (v.s * ER) / KM_ER;
	const dot = c.p('blue', c.sec(0.3), E.back);
	const km = c.between('11', 'kilometers@end', E.inOut) * 11;
	const pos = driftAt(km);
	const dp = {x: cc.x + pos.x * k, y: cc.y + pos.y * k};
	const off = c.p('off', c.sec(0.3), E.back);
	const tmr = c.p('tomorrow', c.sec(0.3), E.back);
	const run = c.p('11', c.sec(0.25), E.back);
	return (
		<AbsoluteFill>
			<SpaceLayer v={v} g={g} e={e} orbits={fadeUp} sats={fadeUp} red={fadeUp} hero={fadeUp} heroOrbit={fadeUp} dim={earthDim} />
			{city > 0 && <CityNight cx={cc.x} cy={cc.y} k={k} op={city} />}
			{off > 0 && (
				<FSvg>
					<line x1={cc.x} y1={cc.y} x2={dp.x} y2={dp.y} stroke={PAPER} strokeOpacity={0.85 * off} strokeWidth={3} strokeDasharray="10 10" />
					<circle cx={cc.x} cy={cc.y} r={22 + 6 * Math.sin(c.t * 5)} fill="none" stroke={GREEN} strokeWidth={4} opacity={off} />
					<circle cx={cc.x} cy={cc.y} r={7} fill={GREEN} opacity={off} />
				</FSvg>
			)}
			<BlueDot x={dp.x} y={dp.y} size={34} p={dot} t={c.t} halo={1 + 0.4 * (1 - city)} />
			<Callout x={cc.x} y={cc.y + 24} lx={cc.x} ly={cc.y + 80} p={off} text="YOU" sub="where you really are" size={26} color={GREEN} dot={false} />
			<Pin x={dp.x} y={dp.y - 22} lx={Math.min(dp.x + 40, v.band.x1 - 330)} ly={Math.max(v.band.y0 + 70, dp.y - 150)} p={run * city}>
				<Readout size={40} label={off > 0.5 ? <span style={{color: '#FF8C8C'}}>THE DOT IS OFF BY</span> : 'THE DOT DRIFTS'} value={`${km.toFixed(1)} km`} color={off > 0.5 ? '#FF8C8C' : PAPER} sub={tmr > 0 ? <span style={{opacity: clamp01(tmr * 2)}}>after one day uncorrected</span> : undefined} />
			</Pin>
			<BandNote v={v} p={city}>
				Illustration
			</BandNote>
			<BandNote v={v} p={1 - city}>
				Not to scale
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 3 · so why set a clock wrong? */

/** "So why would anyone set a clock wrong?" */
export const Why: React.FC = () => {
	const c = useCue();
	const {g, gAt} = useClock();
	const dw = worldPx(homeAt(gAt('So')));
	const end = driftAt(11);
	const mid = kmW(dw, end.x * 0.5, end.y * 0.5);
	const hp = heroPx(gAt('clock'));
	const v = useCam(SPACE_BOX, {x: mid.x, y: mid.y, z: 470}, [
		{at: 'why', ...F0, dur: 0.7, ease: E.inOut, zoomPath: true},
		{at: 'clock', x: hp.x + 15, y: hp.y - 55, z: 3.6, dur: 0.6},
	], {drift: 0.01, float: 2});
	const e = earthOf(v, g);
	// on the way out the vector city stays until the globe is small enough to look sharp
	const city = logp(e.r, 1800, 9000);
	const earthDim = 0.9 * logp(e.r, 3000, 11000);
	const cc = v.P(dw.x, dw.y);
	const k = (v.s * ER) / KM_ER;
	const pos = driftAt(11);
	const back = c.p('why', c.sec(0.9), E.inOut);
	const big = c.p('clock', c.sec(0.4));
	const wrong = c.p('wrong', c.sec(0.2));
	const H = heroFrame(e, g);
	// on "wrong" the clock's last digits race ahead
	const t = g + 2.6 + (wrong > 0 ? (c.t - c.at('wrong') / c.fps) * 3.7 : 0);
	const shake = shakeOn(c, 'wrong', 7);
	return (
		<AbsoluteFill style={{transform: `translateX(${shake}px)`}}>
			<SpaceLayer v={v} g={g} e={e} orbits={back} sats={back} hero={back} heroOrbit={back} dim={earthDim} />
			{city > 0 && <CityNight cx={cc.x} cy={cc.y} k={k} op={city} />}
			<BlueDot x={cc.x + pos.x * k} y={cc.y + pos.y * k} size={34} p={1 - back} t={c.t} />
			<Pin x={H.x} y={H.y - 10} lx={Math.min(H.x + 60 + 40 * big, v.band.x1 - 560)} ly={Math.max(v.band.y0 + 80, H.y - mix(150, 230, big))} p={back}>
				<Readout size={mix(32, 52, big)} label={wrong > 0.5 ? <span style={{color: RED}}>SET WRONG</span> : 'ON-BOARD CLOCK'} value={clockText(t)} color={wrong > 0.5 ? '#FF8C8C' : PAPER} tone={wrong > 0.5 ? 'rgba(240,82,82,0.6)' : undefined} />
			</Pin>
			<BandNote v={v} p={back}>
				Not to scale
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 4 · your phone uses a stopwatch, not a map */

/** "Because your phone doesn't find you with a map. It finds you with a stopwatch." */
export const PhoneScene: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const v = useCam({x: 200, y: 560, w: 680, h: 1100}, {x: 540, y: 1110, z: 1}, [
		{at: 'phone', x: 540, y: 1080, z: 1.1, dur: 0.6},
		{at: 'stopwatch', x: 540, y: 1040, z: 1.16, dur: 0.6},
	], {drift: 0.02, float: 3, kicks: ['phone', 'find', 'finds', 'stopwatch']});
	const inP = c.p('Because', c.sec(0.5), E.out);
	const find = c.p('find', c.sec(0.5), E.out);
	const map = c.p('map', c.sec(0.42), E.inOut);
	const sw = c.p('stopwatch', c.sec(0.42), E.out);
	const W = 470;
	const ps = phoneSize(W);
	const sec = sw > 0 ? Math.max(0, c.t - c.at('stopwatch') / c.fps + 0.0) : 0;
	const top = v.P(540, 1110 - ps.h / 2);
	const left = v.P(540 - ps.w / 2, 1110);
	return (
		<AbsoluteFill>
			<World v={v}>
				<div style={{position: 'absolute', left: 540 - W / 2, top: 1110 - ps.h / 2 + (1 - inP) * 420, opacity: clamp01(inP * 1.6), transform: `rotate(${(1 - inP) * 8}deg)`}}>
					<div style={{position: 'absolute', left: -120, top: ps.h - 30, width: W + 240, height: 120, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(0,0,0,0.75), transparent)', filter: 'blur(10px)'}} />
					<Phone w={W} theme="dark" time="21:42">
						<div style={{position: 'absolute', inset: 0, transform: `translateY(${map * ps.sh * 0.06}px) scale(${1 - map * 0.04})`, opacity: 1 - map * 0.18}}>
							<MapScreen w={ps.sw} h={ps.sh} t={c.t} grey={map} k={46} ox={0} oy={0} />
							{find > 0 && find < 1 && <div style={{position: 'absolute', left: ps.sw / 2 - 180 * find, top: ps.sh * 0.52 - 180 * find, width: 360 * find, height: 360 * find, borderRadius: '50%', border: `4px solid rgba(80,150,255,${1 - find})`}} />}
						</div>
						{sw > 0 && (
							<div style={{position: 'absolute', inset: 0, transform: `translateY(${(1 - sw) * ps.sh}px)`}}>
								<StopwatchScreen w={ps.sw} h={ps.sh} sec={sec * 1.0} />
							</div>
						)}
					</Phone>
				</div>
			</World>
			<Callout x={left.x + 16} y={v.P(540, 1110).y} lx={Math.max(v.band.x0 + 130, left.x - 50)} ly={v.P(540, 1110).y - 210} p={c.p('map', c.sec(0.3)) * (1 - sw)} text="MAP" size={30} align="right" strike={c.p('map', c.sec(0.3), E.out, c.sec(0.12))} dot={false} />
			<Callout x={2 * v.P(540, 0).x - left.x - 30} y={v.P(540, 1060).y} lx={Math.min(v.band.x1 - 270, 2 * v.P(540, 0).x - left.x + 30)} ly={v.P(540, 1060).y - 200} p={sw} text="STOPWATCH" size={30} align="left" color={GOLD_HI} dot={false} />
			{void top}
			{void fonts}
		</AbsoluteFill>
	);
};

/* ============================================================ 5 · imagine a field: a satellite shouts the time */

const FIELD = {hy: 1240, y1: 1700, cx: 540, phone: {x: 540, y: 1452}, sat: {x: 742, y: 640}};
const FIELD_BOX = {x: 40, y: 540, w: 1000, h: 1160};

/** the field at night, the phone on the ground, the satellite high above (world layer) */
const FieldWorld: React.FC<{t: number; sat: number; satGlint: number}> = ({t, sat, satGlint}) => (
	<WSvg>
		<defs>
			<linearGradient id="fw-sky" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#05070B" stopOpacity="0" />
				<stop offset="1" stopColor="#101826" stopOpacity="0.9" />
			</linearGradient>
		</defs>
		<rect x={-900} y={-400} width={2880} height={FIELD.hy + 400} fill="url(#fw-sky)" />
		<Stars t={t} maxY={FIELD.hy - 20} />
		<FieldGround id="fw" hy={FIELD.hy} y1={FIELD.y1} cx={FIELD.cx} t={t} />
		<PhoneOnGround x={FIELD.phone.x} y={FIELD.phone.y} s={1.15} id="fw-ph" />
		{sat > 0 && <GpsSat x={FIELD.sat.x} y={FIELD.sat.y} s={0.36 * mix(0.6, 1, sat)} rot={-10} id="fw-sat" glint={satGlint} op={clamp01(sat * 2)} />}
	</WSvg>
);

/** "Imagine you're standing in a field. A satellite 20,000 kilometers up keeps shouting the exact time." */
export const FieldScene: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	// a wide stage shows more sky, so it starts closer on the phone and stays closer
	const {land, tall} = useBand();
	const v = useCam(FIELD_BOX, {x: 540, y: 1400, z: land ? 2.5 : 1.9}, [
		{at: 'field', x: 540, y: land ? 1330 : 1260, z: land ? 1.6 : 1.15, dur: 0.7},
		{at: 'satellite', x: 610, y: tall ? 1000 : 1060, z: land ? 1.05 : 0.98, dur: 0.75},
		{at: 'shouting', x: 600, y: tall ? 1040 : 1075, z: 1.0, dur: 0.6},
	], {drift: 0.02, float: 3, kicks: ['standing', '20,000', 'keeps', 'time']});
	const you = c.p('standing', c.sec(0.3), E.back);
	const sat = c.p('satellite', c.sec(0.5), E.out);
	const ruler = c.between('20,000', 'kilometers@end', E.inOut);
	const km = ruler * 20200;
	const up = c.p('up', c.sec(0.3));
	const shout = c.p('shouting', c.sec(0.4));
	const stamps = c.p('time', c.sec(0.35), E.back);
	const S = v.P(FIELD.sat.x, FIELD.sat.y + 30);
	const Pp = v.P(FIELD.phone.x, FIELD.phone.y - 10);
	const rx = v.P(FIELD.phone.x + 250, 0).x;
	const t = c.t;
	return (
		<AbsoluteFill>
			<World v={v}>
				<FieldWorld t={g} sat={sat} satGlint={0.3 + 0.2 * Math.sin(g * 0.5)} />
			</World>
			<FSvg>
				<Wavefronts sx={S.x} sy={S.y} t={t} p={shout} maxR={Math.hypot(Pp.x - S.x, Pp.y - S.y) + 40} rate={1.25} speed={560 * v.s} spread={56} />
				{ruler > 0 && (
					<g opacity={clamp01(ruler * 3) * (1 - shout * 0.5)}>
						<line x1={rx} y1={Pp.y} x2={rx} y2={mix(Pp.y, S.y, ruler)} stroke={PAPER} strokeWidth={3} />
						<line x1={rx - 16} y1={Pp.y} x2={rx + 16} y2={Pp.y} stroke={PAPER} strokeWidth={3} />
						{ruler > 0.98 && <line x1={rx - 16} y1={S.y} x2={rx + 16} y2={S.y} stroke={PAPER} strokeWidth={3} />}
						{Array.from({length: 10}, (_, i) => {
							const y = mix(Pp.y, S.y, (i + 1) / 10);
							return y > mix(Pp.y, S.y, ruler) ? <line key={i} x1={rx - 8} y1={y} x2={rx + 8} y2={y} stroke={PAPER} strokeOpacity={0.6} strokeWidth={2} /> : null;
						})}
					</g>
				)}
			</FSvg>
			{ruler > 0 && (
				<At x={rx + 26} y={mix(Pp.y, S.y, Math.min(ruler, 0.55))} ax={0} o={clamp01(ruler * 3) * (1 - shout * 0.5)}>
					<Readout size={36} label="ALTITUDE" value={`${fmt(Math.round(km / 100) * 100)} km`} sub={up > 0 ? <span style={{opacity: up}}>GPS.gov · rounded to 20,000</span> : undefined} />
				</At>
			)}
			{stamps > 0 &&
				[0, 1, 2].map((i) => {
					// a stamp rides each of the three fronts nearest the phone
					const rate = 1.25;
					const life = 1 / rate;
					const ph = ((t * rate) % 1) / rate;
					const age = ph + i * life;
					const L = Math.hypot(Pp.x - S.x, Pp.y - S.y);
					const R = 30 + age * 560 * v.s;
					if (R > L) return null;
					const ux = (Pp.x - S.x) / L;
					const uy = (Pp.y - S.y) / L;
					const sent = Math.floor(t * rate - age * rate + 1e-6) / rate;
					return (
						<At key={i} x={S.x + ux * R - 40} y={S.y + uy * R} ax={-100} o={stamps * clamp01((1 - R / L) * 4)}>
							<span style={{fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 26, color: GOLD_HI, textShadow: '0 2px 10px #000', fontVariantNumeric: 'tabular-nums'}}>{clockText(sent, 6)}</span>
						</At>
					);
				})}
			<Callout x={Pp.x} y={Pp.y + 30} lx={Pp.x - 140} ly={Pp.y + 90} p={you} text="YOU" size={26} align="right" />
			<Callout x={S.x - 80} y={S.y - 30} lx={S.x - 170} ly={S.y - 90} p={sat * (1 - stamps)} text="GPS SATELLITE" size={24} align="right" />
			<BandNote v={v} p={sat}>
				Not to scale
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 6 · the phone hears it 0.07 s late: that's a distance */

/** "Your phone hears it about 0.07 seconds late, because the signal had to travel. Radio moves at the speed of light,
 *  so that delay is a distance." */
export const Delay: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	const {fonts} = useKit();
	const v = useCam(FIELD_BOX, {x: 600, y: 1040, z: 1.0}, [
		{at: 'phone', x: 560, y: 1330, z: 1.45, dur: 0.6},
		{at: 'signal', x: 620, y: 1040, z: 0.98, dur: 0.7},
		{at: 'distance', x: 640, y: 1040, z: 1.0, dur: 0.6},
	], {drift: 0.02, float: 3, kicks: ['seconds', 'late', 'Radio', 'speed', 'light', 'delay']});
	const S = v.P(FIELD.sat.x, FIELD.sat.y + 30);
	const Pp = v.P(FIELD.phone.x, FIELD.phone.y - 10);
	const L = Math.hypot(Pp.x - S.x, Pp.y - S.y);
	const ux = (Pp.x - S.x) / L;
	const uy = (Pp.y - S.y) / L;
	const heard = c.p('hears', c.sec(0.3), E.back);
	const swIn = c.p('0.07', c.sec(0.35), E.back);
	const swRun = c.between('0.07', 'seconds', E.outSoft);
	const late = c.p('late', c.sec(0.3), E.back);
	const fronts = 1 - c.p('signal', c.sec(0.4));
	const pulse = c.between('signal', 'travel@end', E.inOut);
	const pulseOn = c.p('signal', c.sec(0.2)) * (1 - c.p('light', c.sec(0.3)));
	const light = c.p('light', c.sec(0.35), E.back);
	const delay = c.p('delay', c.sec(0.4), E.inOut);
	const dist = c.p('distance', c.sec(0.6), E.inOut);
	const dLabel = c.p('distance', c.sec(0.35), E.back, c.sec(0.25));
	const sec = 0.0674 * swRun;
	// the stopwatch sits beside the phone, then rises beside the path on "delay"
	const swA = {x: Pp.x - 260 * v.s, y: Pp.y - 230 * v.s};
	const mid = {x: (S.x + Pp.x) / 2, y: (S.y + Pp.y) / 2};
	const swB = {x: mid.x - 330 * v.s, y: mid.y + 40};
	const swSize = mix(250, 210, delay) * Math.min(1.25, v.s);
	const swP = {x: Math.max(v.band.x0 + swSize * 0.62 + 10, mix(swA.x, swB.x, delay)), y: mix(swA.y, swB.y, delay)};
	const pp = {x: S.x + ux * L * pulse, y: S.y + uy * L * pulse};
	return (
		<AbsoluteFill>
			<World v={v}>
				<FieldWorld t={g} sat={1} satGlint={0.3 + 0.2 * Math.sin(g * 0.5)} />
			</World>
			<FSvg>
				<Wavefronts sx={S.x} sy={S.y} t={c.t + 7} p={fronts} maxR={L + 40} rate={1.25} speed={560 * v.s} spread={56} />
				{pulseOn > 0 && (
					<g style={{filter: `drop-shadow(0 0 12px ${SIGNAL})`}}>
						<line x1={S.x} y1={S.y} x2={pp.x} y2={pp.y} stroke={SIGNAL} strokeOpacity={0.5 * pulseOn} strokeWidth={3} />
						<circle cx={pp.x} cy={pp.y} r={12} fill="#FFF1C9" opacity={pulseOn} />
					</g>
				)}
				{light > 0 && (
					<line x1={S.x} y1={S.y} x2={Pp.x} y2={Pp.y} stroke={SIGNAL} strokeOpacity={0.55 * (1 - dist)} strokeWidth={3} style={{filter: `drop-shadow(0 0 8px ${SIGNAL})`}} />
				)}
				{dist > 0 && (
					<g opacity={dist}>
						<line x1={S.x} y1={S.y} x2={mix(S.x, Pp.x, dist)} y2={mix(S.y, Pp.y, dist)} stroke={PAPER} strokeWidth={4} />
						{Array.from({length: 21}, (_, i) => {
							const q = i / 20;
							if (q > dist) return null;
							const x = mix(S.x, Pp.x, q);
							const y = mix(S.y, Pp.y, q);
							const w = i % 5 === 0 ? 18 : 9;
							return <line key={i} x1={x - uy * w} y1={y + ux * w} x2={x + uy * w} y2={y - ux * w} stroke={PAPER} strokeWidth={i % 5 === 0 ? 3 : 2} />;
						})}
					</g>
				)}
			</FSvg>
			<Pin x={Pp.x + 40} y={Pp.y - 20} lx={Math.min(Pp.x + 110, v.band.x1 - 400)} ly={Pp.y - 120} p={heard * (1 - delay)}>
				<Readout size={36} label={late > 0.5 ? <span style={{color: '#FF8C8C'}}>HEARD · 0.0674 s LATE</span> : 'HEARD AT'} value={clockText(0.0674, 4)} color={late > 0.5 ? '#FF8C8C' : PAPER} />
			</Pin>
			<Pin x={S.x + 60} y={S.y - 10} lx={Math.min(S.x + 100, v.band.x1 - 380)} ly={Math.max(v.band.y0 + 70, S.y - 110)} p={heard}>
				<Readout size={34} label="SENT AT" value={clockText(0, 4)} />
			</Pin>
			{swIn > 0 && (
				<At x={swP.x} y={swP.y} s={mix(0.5, 1, swIn)} o={swIn}>
					<Stopwatch size={swSize} sec={sec} scale={0.1} id="dl-sw" text={`${sec.toFixed(4)} s`} color={late > 0.5 && delay < 0.5 ? RED : '#FF6A3D'} />
				</At>
			)}
			{light > 0 && (
				<At x={mid.x + 34} y={mid.y - 40} ax={0} o={light * (1 - delay)} s={mix(0.7, 1, light)}>
					<Readout size={34} label="RADIO · THE SPEED OF LIGHT" value="299,792 km/s" color={GOLD_HI} />
				</At>
			)}
			{dLabel > 0 && (
				<At x={mid.x + 40} y={mid.y - 20} ax={0} o={dLabel} s={mix(0.7, 1, dLabel)}>
					<div style={{textAlign: 'left'}}>
						<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 24, letterSpacing: '0.18em', color: MUTED}}>DISTANCE</div>
						<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 64, color: PAPER, fontVariantNumeric: 'tabular-nums', textShadow: '0 4px 20px #000'}}>20,200 km</div>
						<div style={{fontFamily: fonts.mono, fontWeight: 600, fontSize: 24, color: MUTED, marginTop: 6}}>0.0674 s × 299,792 km/s</div>
					</div>
				</At>
			)}
			<BandNote v={v}>Not to scale</BandNote>
		</AbsoluteFill>
	);
};
