import React from 'react';
import {AbsoluteFill} from 'remotion';
import {E, clamp01, fmt, mix, useCue, useKit} from '../../../src/engine';
import {
	BAND_IN,
	BW,
	CORE,
	Callout,
	Cavity,
	CutBack,
	CutFace,
	DoorFrame,
	DoorGlass,
	EDGE,
	EnergyBowl,
	FSvg,
	GOLD,
	GOLD_HI,
	Haze,
	Honest,
	HotSpotMap,
	ICE,
	Knife,
	MUTED,
	MealBox,
	Molecule,
	MoleculeDefs,
	OvenFromAbove,
	PAPER,
	RED,
	Ruler,
	SPIN,
	SPOT_A,
	SPOT_B,
	SPOT_S,
	SpotMeter,
	Spoon,
	Steam,
	TOP,
	ThermalBowl,
	ThermalRoom,
	ThermalUI,
	View,
	WSvg,
	Wave,
	WindowClip,
	World,
	BowlFront,
	bowlTop,
	bodyPath,
	coreTemp,
	edgeTemp,
	foodTemp,
	useBand,
	useCam,
	useClock,
	wIn,
	wOut,
	Y_IN,
} from './props';

/* ------------------------------------------------------------ shared framings (world px) */

/** the front of the oven: the whole window at zoom 1 */
const FRONT = {x: 40, y: 560, w: 1000, h: 1000};
/** frame 0 (the hook starts here, the last scene ends here: the loop) */
const F0 = {x: 540, y: 1090, z: 1.12};
/** how much of the door's screen shows at a zoom (all of it at frame 0, gone once we are through the door) */
const meshAt = (z: number) => 1 - clamp01((z / F0.z - 1.04) / 0.4);
/** in through the door, onto the bowl */
const ON_BOWL = {x: 540, y: 1238, fw: 640, fh: 560};
/** the cut face filling the picture */
const ON_CUT = {x: 540, y: 1262, fw: 600, fh: 350};
/** deep in the outer band, just under the surface (where the camera dives into the molecules) */
const IN_BAND = {x: 540, y: 1178, fw: 150, fh: 110};

/** The oven seen through its door: cavity + bowl (front half and back half) + steam, all on the global clock. */
const OvenFront: React.FC<{id: string; g: number; light?: number; children?: React.ReactNode; bowl?: React.ReactNode; over?: React.ReactNode; steam?: number}> = ({id, g, light = 1, children, bowl, over, steam = 1}) => (
	<WSvg>
		<defs>
			<WindowClip id={`${id}-win`} />
		</defs>
		<g clipPath={`url(#${id}-win)`}>
			<Cavity id={`${id}-cv`} tb={g} light={light} />
			{bowl ?? (
				<>
					<CutBack id={`${id}-cb`} ang={SPIN * g} />
					<BowlFront ang={SPIN * g} id={`${id}-bf`} half="front" />
				</>
			)}
			{children}
			<Steam x={BW.cx} y={BW.y0 - 10} t={g} amount={0.85 * steam} spread={150} />
			<Haze id={`${id}-hz`} p={light} />
			{over}
		</g>
		<DoorFrame id={`${id}-df`} />
	</WSvg>
);

/** light that overshoots on its word (+40 % in ~5 frames, settled by ~14) */
const flare = (c: ReturnType<typeof useCue>, ref: string, amount = 0.4) => {
	const up = c.p(ref, c.sec(0.08), E.out);
	const down = c.p(ref, c.sec(0.3), E.inOut, c.sec(0.08));
	return 1 + amount * up * (1 - down);
};

/* ============================================================ 1 · hook: inside a lit microwave */

/** "Your microwave cooks food from the inside out. It doesn't." */
export const Hook: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	const v = useCam(FRONT, F0, [{at: 'food', ...ON_BOWL, dur: 0.62}], {drift: 0.03, float: 3});
	const light = flare(c, 'microwave', 0.32);
	// the stew puffs as it "cooks"
	const puff = c.p('cooks', c.sec(0.25), E.out) * (1 - c.p('cooks', c.sec(0.7), E.inOut, c.sec(0.25)));
	const rings = c.p('inside', c.sec(0.3));
	const reach = c.between('inside', 'out@end', E.inOut);
	const out = c.p('out', c.sec(0.3));
	const no = c.p("doesn't", c.sec(0.3), E.inOut);
	const strike = c.p("doesn't", c.sec(0.22), E.out);
	const hit = c.p("doesn't", c.sec(0.3), E.out);
	const shake = hit > 0 && hit < 1 ? Math.sin(c.t * 70) * 10 * (1 - hit) : 0;
	const meshP = meshAt(v.z);
	const rx = wIn(BW.y0);
	const ry = rx * BW.e;
	const ringEls: React.ReactNode[] = [];
	if (rings > 0) {
		for (let k = 0; k < 4; k++) {
			const ph = (c.t * 1.3 + k / 4) % 1;
			const f = no > 0 ? mix(mix(0.15, 1, reach), 0.02, no) * ph : mix(0.06, mix(0.35, 1, reach), ph);
			ringEls.push(<ellipse key={k} cx={BW.cx} cy={BW.y0} rx={rx * f} ry={ry * f} fill="none" stroke="#FF8A3D" strokeWidth={8} opacity={rings * (1 - no * 0.85) * (1 - ph * 0.8)} />);
		}
	}
	const anchor = v.P(BW.cx, BW.y0 + 4);
	// the label sits just above the bowl's far rim, wherever the camera has put it (any aspect)
	const rimTop = v.P(BW.cx, BW.y0 - ry - 10).y;
	return (
		<AbsoluteFill style={{transform: `translateX(${shake}px)`}}>
			<World v={v}>
				<OvenFront id="hk" g={g} light={light} steam={1 + 0.8 * puff}>
					{rings > 0 && (
						<g style={{mixBlendMode: 'screen', filter: 'drop-shadow(0 0 10px #FF6A3D)'}}>
							<defs>
								<clipPath id="hk-food">
									<ellipse cx={BW.cx} cy={BW.y0} rx={rx} ry={ry} />
								</clipPath>
								<radialGradient id="hk-core">
									<stop offset="0" stopColor="#FFD08A" stopOpacity="0.95" />
									<stop offset="1" stopColor="#FF6A3D" stopOpacity="0" />
								</radialGradient>
							</defs>
							<g clipPath="url(#hk-food)">
								<ellipse cx={BW.cx} cy={BW.y0} rx={rx * mix(0.3, 0.9, reach) * (1 - no * 0.7)} ry={ry * mix(0.3, 0.9, reach) * (1 - no * 0.7)} fill="url(#hk-core)" opacity={rings * (0.8 + 0.4 * out) * (1 - no)} />
								{ringEls}
							</g>
						</g>
					)}
				</OvenFront>
			</World>
			<World v={v} par={1.9}>
				<WSvg>
					<DoorGlass id="hk-gl" p={meshP} blur={mix(1.9, 6, 1 - meshP)} />
				</WSvg>
			</World>
			<Callout x={anchor.x} y={anchor.y} lx={anchor.x} ly={Math.max(v.band.y0 + 150, rimTop - 22)} p={c.p('inside', c.sec(0.3))} text="INSIDE → OUT" sub="the myth" size={54} strike={strike} />
		</AbsoluteFill>
	);
};

/* ============================================================ 2 · cut it open: hot edges, cold middle */

/** The cut bowl in false colour, with the room around it (world layer contents). */
const ThermalWorld: React.FC<{seep?: number; frame: number}> = ({seep = 0, frame}) => (
	<>
		<WSvg>
			<ThermalRoom id="th-room" />
		</WSvg>
		<ThermalBowl seep={seep} frame={frame} />
	</>
);

/** "Cut your leftovers open: hot edges, cold middle." */
export const CutOpen: React.FC = () => {
	const c = useCue();
	const {g, gAt} = useClock();
	const v = useCam(FRONT, ON_BOWL, [
		{at: 'leftovers', ...ON_CUT, dur: 0.55},
		{at: 'edges', x: 470, y: 1250, fw: 560, fh: 330, dur: 0.5},
		{at: 'cold', x: 540, y: 1262, fw: 540, fh: 320, dur: 0.5},
	]);
	const ang = SPIN * Math.min(g, gAt('Cut') + 0.15);
	const down = c.p('Cut', c.sec(0.3), E.out, c.sec(0.03));
	const lift = c.p('leftovers', c.sec(0.3), E.in);
	const fall = c.p('leftovers', c.sec(0.42), E.in, c.sec(0.08));
	const open = c.p('open', c.sec(0.3));
	const thermal = c.p('hot', c.sec(0.38), E.inOut);
	const edges = c.p('edges', c.sec(0.3), E.back);
	const cold = c.p('cold', c.sec(0.3), E.back);
	const middle = c.p('middle', c.sec(0.3));
	const ky = mix(BW.rimY - 330, BW.footY - 8, down) - lift * 700;
	const kBlur = (down > 0 && down < 1 ? 5 : 0) + lift * 10;
	const f = c.frame;
	const scanY = mix(v.band.y0 - 40, v.band.H + 40, thermal);
	const eP = v.P(EDGE.x, EDGE.y);
	const cP = v.P(CORE.x, CORE.y);
	const rimLight = open * (1 - thermal);
	return (
		<AbsoluteFill>
			<World v={v}>
				<OvenFront
					id="ct"
					g={g}
					steam={1 - fall * 0.6}
					bowl={
						<>
							<CutBack id="ct-cb" ang={ang} />
							<CutFace id="ct-cf" />
							{rimLight > 0 && <path d={`M ${BW.cx - wIn(BW.y0)} ${BW.y0} L ${BW.cx + wIn(BW.y0)} ${BW.y0}`} stroke="#FFE7B8" strokeWidth={4} opacity={0.8 * rimLight} style={{filter: 'drop-shadow(0 0 8px #FFD08A)'}} />}
							<defs>
								<clipPath id="ct-knclip">
									<rect x={-1000} y={-2000} width={3000} height={2000 + BW.rimY + 4} />
									<path d={bodyPath()} />
								</clipPath>
							</defs>
							{down > 0 && lift < 1 && (
								<g clipPath={lift > 0 ? undefined : 'url(#ct-knclip)'}>
									<Knife x={520} y={ky} id="ct-kn" blur={kBlur} />
								</g>
							)}
							{fall < 1 && (
								<g transform={`translate(0 ${fall * 260}) translate(${BW.cx} ${BW.footY}) scale(${1 + fall * 0.4}) translate(${-BW.cx} ${-BW.footY})`} opacity={1 - fall} style={{filter: fall > 0 ? `blur(${fall * 12}px)` : undefined}}>
									<BowlFront ang={ang} id="ct-bf" half="front" />
								</g>
							)}
						</>
					}
				/>
			</World>
			{thermal > 0 && (
				<div style={{position: 'absolute', inset: 0, clipPath: `inset(0 0 ${Math.max(0, v.band.H - scanY)}px 0)`}}>
					<World v={v}>
						<ThermalWorld frame={f} />
					</World>
				</div>
			)}
			{thermal > 0 && thermal < 1 && (
				<FSvg>
					<line x1={0} y1={scanY} x2={v.band.W} y2={scanY} stroke="#fff" strokeWidth={3} opacity={0.9} style={{filter: 'drop-shadow(0 0 10px #fff)'}} />
				</FSvg>
			)}
			<ThermalUI band={v.band} p={thermal} />
			<SpotMeter x={eP.x} y={eP.y} T={edgeTemp(0)} p={edges} label="EDGE" side="right" />
			<SpotMeter x={cP.x} y={cP.y} T={coreTemp(0)} p={cold} label="MIDDLE" side="right" cold />
			{middle > 0 && <ColdRing v={v} p={middle} t={c.t} />}
			<Honest x={v.band.x0 + 40} y={v.band.y1 - 52} p={thermal}>
				Thermal view · values illustrative
			</Honest>
		</AbsoluteFill>
	);
};

/** a dashed ice-blue contour around the frozen core (where the computed temperature is still below ~2 °C) */
const ColdRing: React.FC<{v: View; p: number; t: number; seep?: number}> = ({v, p, t, seep = 0}) => {
	const pts: string[] = [];
	// walk the core boundary: for each angle find where foodTemp crosses 2 °C along a ray from the core centre
	for (let i = 0; i <= 48; i++) {
		const a = (i / 48) * Math.PI * 2;
		let lo = 0;
		let hi = 260;
		for (let k = 0; k < 16; k++) {
			const r = (lo + hi) / 2;
			const x = CORE.x + Math.cos(a) * r;
			const y = CORE.y + Math.sin(a) * r * 0.62;
			const dT = Math.max(0, (y - BW.y0) / BW.pxcm);
			const half = wIn(Math.min(Y_IN, Math.max(BW.y0, y)));
			const dW = Math.max(0, Math.min(half - Math.abs(x - BW.cx), Y_IN - y)) / BW.pxcm;
			const inside = y > BW.y0 && y < Y_IN && Math.abs(x - BW.cx) < half;
			const cold = inside && foodTemp(dT, dW, seep) < 8;
			if (cold) lo = r;
			else hi = r;
		}
		const x = CORE.x + Math.cos(a) * lo;
		const y = CORE.y + Math.sin(a) * lo * 0.62;
		const q = v.P(x, y);
		pts.push(`${i ? 'L' : 'M'} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
	}
	return (
		<FSvg>
			<path d={pts.join(' ') + ' Z'} fill="none" stroke={ICE} strokeWidth={3.5} strokeDasharray="12 9" strokeDashoffset={-t * 40} opacity={clamp01(p)} style={{filter: `drop-shadow(0 0 6px ${ICE})`}} />
		</FSvg>
	);
};

/* ============================================================ 3 · the waves only reach about an inch */

type Ray = {x0: number; y0: number; x1: number; y1: number; ph: number};
const RAYS: Ray[] = (() => {
	const out: Ray[] = [];
	for (let i = 0; i < 9; i++) {
		const x = mix(352, 728, i / 8);
		out.push({x0: x, y0: BW.y0 - 420 - (i % 3) * 40, x1: x, y1: BW.y0, ph: i * 1.37});
	}
	for (let i = 0; i < 5; i++) {
		const y = mix(1168, 1350, i / 4);
		out.push({x0: BW.cx - 700, y0: y, x1: BW.cx - wOut(y), y1: y, ph: i * 0.9});
		out.push({x0: BW.cx + 700, y0: y, x1: BW.cx + wOut(y), y1: y, ph: i * 0.9 + 0.7});
	}
	for (const [x, ph] of [
		[430, 1.1],
		[540, 0.2],
		[650, 2.0],
	] as const)
		out.push({x0: x + (x - 540) * 1.6, y0: BW.footY + 320, x1: x, y1: Y_IN + 12, ph});
	return out;
})();

/** "The waves only reach an inch or so in." */
export const Reach: React.FC = () => {
	const c = useCue();
	const {g, gAt} = useClock();
	const {fonts} = useKit();
	const v = useCam(FRONT, {x: 540, y: 1262, fw: 540, fh: 320}, [
		{at: 'waves', x: 540, y: 1250, fw: 900, fh: 700, dur: 0.6},
		{at: 'inch', x: 560, y: 1205, fw: 440, fh: 300, dur: 0.5},
		{at: 'in', ...IN_BAND, dur: 0.48, ease: E.in, off: 0.04},
	]);
	const ang = SPIN * (gAt(10) + 0.15); // the turn stopped when the knife came down (word 10, "Cut")
	const thermalOff = c.p('waves', c.sec(0.3), E.inOut);
	const grow = c.p('waves', c.sec(0.5), E.out);
	const reach = c.p('reach', c.sec(0.35), E.inOut);
	const inch = c.p('inch', c.sec(0.35), E.out);
	const cm = c.p('or', c.sec(0.3), E.back);
	const dive = c.p('in', c.sec(0.36), E.in, c.sec(0.1));
	const top = v.P(BW.cx, BW.y0);
	const b1 = v.P(BW.cx, BW.y0 + BAND_IN.a);
	const b2 = v.P(BW.cx, BW.y0 + BAND_IN.b);
	const bx = top.x + 26;
	return (
		<AbsoluteFill>
			<World v={v}>
				<OvenFront
					id="rc"
					g={g}
					light={mix(1, 0.32, thermalOff)}
					steam={1 - thermalOff}
					bowl={
						<>
							<CutBack id="rc-cb" ang={ang} />
							<CutFace id="rc-cf" dim={0.45 * thermalOff} />
						</>
					}
				/>
				<EnergyBowl t={c.t} p={reach * (1 - dive * 0.3)} />
				<WSvg>
					{RAYS.map((r, i) => (
						<Wave key={i} x0={r.x0} y0={r.y0} x1={r.x1} y1={r.y1} grow={clamp01(grow * 1.2 - (i % 4) * 0.06)} phase={c.t * 10 + r.ph} amp={7} wl={54} width={3} op={0.9 - reach * 0.4} />
					))}
				</WSvg>
			</World>
			{thermalOff < 1 && (
				<div style={{position: 'absolute', inset: 0, opacity: 1 - thermalOff}}>
					<World v={v}>
						<ThermalWorld frame={c.frame} />
					</World>
					<ThermalUI band={v.band} p={1} />
				</div>
			)}
			{inch > 0 && (
				<FSvg>
					<g stroke={PAPER} strokeWidth={3} strokeLinecap="round" opacity={inch * (1 - dive)}>
						<line x1={bx} y1={top.y} x2={bx} y2={mix(top.y, b2.y, inch)} />
						<line x1={bx - 14} y1={top.y} x2={bx + 14} y2={top.y} />
						<line x1={bx - 10} y1={b1.y} x2={bx + 10} y2={b1.y} opacity={clamp01(inch * 2 - 1)} />
						<line x1={bx - 14} y1={b2.y} x2={bx + 14} y2={b2.y} opacity={clamp01(inch * 2 - 1)} />
					</g>
				</FSvg>
			)}
			<Callout x={bx + 16} y={(top.y + b2.y) / 2} lx={bx + 110} ly={(top.y + b2.y) / 2 - 10} p={inch * (1 - dive)} text="1–1½ IN" sub={cm > 0 ? '2.5–3.8 cm · USDA' : undefined} size={30} align="left" dot={false} />
			<Callout x={v.P(BW.cx - 300, BW.y0 - 220).x} y={v.P(BW.cx - 300, BW.y0 - 220).y} lx={v.P(BW.cx - 300, BW.y0 - 220).x} ly={v.P(BW.cx - 300, BW.y0 - 220).y - 60} p={grow * (1 - inch)} text="MICROWAVES" size={24} />
			<Honest x={v.band.x0 + 40} y={v.band.y1 - 52} p={grow * (1 - dive)}>
				Simplified cross-section
			</Honest>
			{/* we dive into the gold: the next scene comes out of this light */}
			{dive > 0 && <GoldLight p={dive} />}
			{void fonts}
		</AbsoluteFill>
	);
};

/** the absorbed-energy light filling the frame (end of Reach = start of Twist, so the cut between them is hidden) */
const GoldLight: React.FC<{p: number}> = ({p}) => (
	<div style={{position: 'absolute', inset: 0, opacity: 0.86 * clamp01(p), background: 'radial-gradient(60% 42% at 50% 52%, #FFF1C9 0%, #FFC861 38%, #E08A22 72%, #7A3C0C 100%)'}} />
);

/* ============================================================ 4 · inside the outer inch: water twisting */

type Mol = {x: number; y: number; d: number; a: number; tilt: number};
/** a field of water molecules at three depths (d > 1 nearer and softer, d < 1 farther and softer) */
const MOLS: Mol[] = (() => {
	const out: Mol[] = [];
	const add = (n: number, d: number, seed: number, spreadX: number, spreadY: number) => {
		for (let i = 0; i < n; i++) {
			const x = 540 + (rnd(seed + i * 3.7) * 2 - 1) * spreadX;
			const y = 1010 + (rnd(seed + i * 5.3) * 2 - 1) * spreadY;
			out.push({x, y, d, a: rnd(seed + i * 7.1) * 360, tilt: (rnd(seed + i * 2.2) * 2 - 1) * 0.9});
		}
	};
	add(16, 0.62, 11, 760, 520);
	// the sharp middle layer on a jittered grid so nothing overlaps
	const grid: [number, number][] = [
		[-330, -300],
		[0, -330],
		[330, -290],
		[-500, -40],
		[-170, -80],
		[170, -50],
		[500, -80],
		[-330, 210],
		[0, 170],
		[330, 230],
		[-150, 430],
		[180, 450],
		[-660, 260],
		[660, 300],
		[-640, -330],
		[640, -360],
	];
	grid.forEach(([dx, dy], i) => out.push({x: 540 + dx + (rnd(i * 4.1) - 0.5) * 50, y: 1010 + dy + (rnd(i * 6.3) - 0.5) * 50, d: 1, a: rnd(i * 9.7) * 360, tilt: (rnd(i * 1.3) * 2 - 1) * 0.8}));
	out.push({x: 150, y: 640, d: 1.75, a: 30, tilt: 0.5}, {x: 960, y: 1420, d: 1.9, a: 200, tilt: -0.4}, {x: 880, y: 600, d: 1.6, a: 120, tilt: 0.2});
	return out.sort((p, q) => p.d - q.d);
})();
function rnd(seed: number) {
	const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
	return x - Math.floor(x);
}
const HERO = 8 + 16; // index after the sort is resolved at runtime (see below)

/** "There, they twist the water in your food back and forth, about two and a half billion times a second. That's the heat." */
export const Twist: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const hero = MOLS.findIndex((m) => m.d === 1 && Math.abs(m.x - 540) < 60 && m.y > 1100);
	const H = MOLS[hero];
	const v = useCam({x: 40, y: 560, w: 1000, h: 900}, {x: 540, y: 1010, z: 2.2}, [
		{at: 'There', x: 540, y: 1010, z: 1, dur: 0.7, ease: E.out},
		{at: 'water', x: H.x, y: H.y - 40, z: 1.45, dur: 0.5},
		{at: 'back', x: 540, y: 1030, z: 1.12, dur: 0.5},
		{at: 'two', x: 540, y: 1060, z: 0.98, dur: 0.6},
		{at: 'heat', x: 540, y: 1040, z: 1.06, dur: 0.6},
	], {drift: 0.02});
	const lightOut = c.p('There', c.sec(0.42), E.out);
	const field = c.p('twist', c.sec(0.35));
	const water = c.p('water', c.sec(0.3), E.back);
	const counter = c.p('two', c.sec(0.25), E.back);
	const n = c.count('two', 'second', 0, 2_450_000_000, E.outSoft);
	const second = c.p('second', c.sec(0.3), E.back);
	const heat = c.p('heat', c.sec(0.45));
	// the field swings: left on "back", right on "forth", then faster and faster up to "second"
	const tb = c.at('back') / c.fps;
	const half = c.at('forth') / c.fps - tb;
	const ta = c.at('about') / c.fps;
	const ts = c.at('second') / c.fps;
	const w0 = Math.PI / half;
	const w1 = w0 * 6;
	const D = Math.max(0.1, ts - ta);
	const phaseAt = (t: number) => {
		const s = clamp01((t - ta) / D);
		const extra = t < ta ? 0 : ((w1 - w0) * D * (s * s * s)) / 3 + (t > ts ? (w1 - w0) * (t - ts) : 0);
		return w0 * (t - tb) + extra;
	};
	const speed = 1 + 5 * clamp01((c.t - ta) / D) ** 2;
	const E0 = -Math.cos(phaseAt(c.t));
	const ghost = clamp01((speed - 1.8) / 2.5) * field;
	const arrowY = 1440;
	const lines = [700, 860, 1180, 1340];
	const hp = v.P(H.x, H.y);
	return (
		<AbsoluteFill>
			{/* we arrive out of the gold light of the last picture */}
			{lightOut < 1 && (
				<div style={{position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none'}}>
					<GoldLight p={1 - lightOut} />
				</div>
			)}
			{/* warm haze once the heat is named */}
			<div style={{position: 'absolute', inset: 0, background: 'radial-gradient(70% 55% at 50% 55%, rgba(255,110,50,0.42), rgba(255,90,40,0.12) 55%, transparent 80%)', opacity: heat}} />
			<World v={v}>
				<WSvg>
					<MoleculeDefs />
					{/* field lines with chevrons pointing along the field */}
					{field > 0 &&
						lines.map((ly, i) => {
							const op = field * (0.18 + 0.55 * Math.abs(E0));
							const dir = Math.sign(E0) || 1;
							const shift = ((c.t * 220 * dir) % 120 + 120) % 120;
							return (
								<g key={i} opacity={op} style={{filter: `drop-shadow(0 0 6px ${heat > 0.5 ? '#FF8A3D' : GOLD})`}}>
									<line x1={-400} y1={ly} x2={1480} y2={ly} stroke={heat > 0.5 ? '#FFB070' : GOLD} strokeWidth={2.5} />
									{Array.from({length: 17}, (_, k) => {
										const x = -400 + k * 120 + shift;
										return <path key={k} d={`M ${x - dir * 12} ${ly - 11} L ${x} ${ly} L ${x - dir * 12} ${ly + 11}`} fill="none" stroke={heat > 0.5 ? '#FFB070' : GOLD} strokeWidth={3} strokeLinecap="round" />;
									})}
								</g>
							);
						})}
					{MOLS.map((m, i) => {
						const lag = (i % 5) * 0.03;
						const e = -Math.cos(phaseAt(c.t - lag));
						const ang = m.a + 42 * field * e;
						const blur = m.d > 1.2 ? 7 : m.d < 0.8 ? 3.2 : 0;
						const s = m.d;
						const gl = heat * (0.6 + 0.4 * Math.sin(c.t * 9 + i));
						const ghosts = ghost > 0.05 && m.d === 1 ? [-1, 1] : [];
						return (
							<g key={i} style={{filter: blur ? `blur(${blur}px)` : undefined}} opacity={m.d < 0.8 ? 0.55 : 1}>
								{ghosts.map((gs) => (
									<g key={gs} opacity={0.22 * ghost}>
										<Molecule x={m.x} y={m.y} ang={m.a + 42 * field * gs} s={s} tilt={m.tilt} id={`g${i}${gs}`} />
									</g>
								))}
								<Molecule x={m.x} y={m.y} ang={ang} s={s} tilt={m.tilt} glow={gl} id={`m${i}`} />
							</g>
						);
					})}
					{/* the field itself: one big arrow swinging */}
					{field > 0 && Math.abs(E0) > 0.04 && (
						<g opacity={field} style={{filter: `drop-shadow(0 0 12px ${GOLD})`}}>
							<line x1={540 - 330 * E0} y1={arrowY} x2={540 + 330 * E0} y2={arrowY} stroke={GOLD_HI} strokeWidth={10} strokeLinecap="round" />
							<path d={`M ${540 + 330 * E0 - Math.sign(E0) * 36} ${arrowY - 28} L ${540 + 330 * E0} ${arrowY} L ${540 + 330 * E0 - Math.sign(E0) * 36} ${arrowY + 28}`} fill="none" stroke={GOLD_HI} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
						</g>
					)}
				</WSvg>
			</World>
			<Callout x={hp.x} y={hp.y - 30 * v.s} lx={hp.x} ly={hp.y - 150 * v.s} p={water * (1 - counter)} text="WATER · H₂O" size={28} />
			<Callout x={v.P(540 + 330 * Math.max(0.3, Math.abs(E0)), arrowY).x} y={v.P(540, arrowY).y} lx={v.P(540, arrowY).x} ly={v.P(540, arrowY).y + 34} p={field * (1 - water) + (c.on('back') ? field * 0 : 0)} text="FIELD" size={22} dot={false} />
			{counter > 0 && (
				<div
					style={{
						position: 'absolute',
						left: v.band.x0,
						width: v.band.w,
						top: v.band.y0 - 20,
						height: 330,
						opacity: clamp01(counter * 1.5),
						background: 'radial-gradient(62% 85% at 50% 30%, rgba(9,10,13,0.94) 0%, rgba(9,10,13,0.7) 55%, rgba(9,10,13,0) 100%)',
						backdropFilter: 'blur(10px)',
						WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 55%, transparent 100%)',
						maskImage: 'linear-gradient(to bottom, black 0%, black 55%, transparent 100%)',
					}}
				/>
			)}
			{counter > 0 && (
				<div style={{position: 'absolute', left: v.band.cx, top: v.band.y0 + 40, transform: `translate(-50%, 0) scale(${mix(0.7, 1, counter)})`, transformOrigin: '50% 0', opacity: clamp01(counter * 2), textAlign: 'center', whiteSpace: 'nowrap'}}>
					<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 88, color: GOLD_HI, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em', textShadow: '0 0 30px rgba(245,181,61,0.45)'}}>{fmt(Math.round(n))}</div>
					<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 28, letterSpacing: '0.2em', color: PAPER, opacity: second, marginTop: 8}}>
						TIMES A SECOND <span style={{fontFamily: fonts.mono, letterSpacing: 0, color: MUTED, fontWeight: 600}}>· 2.45 GHz</span>
					</div>
				</div>
			)}
			<Honest x={v.band.x0 + 40} y={v.band.y1 - 52}>
				Magnified, slowed-down illustration
			</Honest>
		</AbsoluteFill>
	);
};
void HERO;

/* ============================================================ 5 · the middle warms as the heat seeps in */

/** "The middle only warms when that heat seeps inward." */
export const Seep: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const v = useCam(FRONT, IN_BAND, [
		{at: 'The', ...ON_CUT, dur: 0.55, off: -0.05},
		{at: 'heat', x: 540, y: 1255, fw: 520, fh: 310, dur: 0.6},
		{at: 'inward', x: 540, y: CORE.y, fw: 420, fh: 260, dur: 0.6},
	]);
	const seep = 0.78 * c.between('warms', 'inward@end', E.inOut);
	const meter = c.p('middle', c.sec(0.3), E.back);
	const bar = c.p('warms', c.sec(0.3), E.out);
	const arrows = c.p('heat', c.sec(0.3)) * (1 - c.p('inward', c.sec(0.4)));
	const flow = c.p('seeps', c.sec(0.3));
	const cP = v.P(CORE.x, CORE.y);
	const T = coreTemp(seep);
	const secs = Math.round(seep / 0.78 * 120);
	// conduction arrows: from the hot band toward the core
	const starts = [196, 222, 248, 270, 292, 318, 344].map((deg) => {
		const a = (deg * Math.PI) / 180;
		return {x: CORE.x + Math.cos(a) * 190, y: CORE.y + Math.sin(a) * 120};
	});
	return (
		<AbsoluteFill>
			<World v={v}>
				<ThermalWorld seep={seep} frame={c.frame} />
				<WSvg>
					{arrows > 0 &&
						starts.map((s, i) => {
							const dx = CORE.x - s.x;
							const dy = CORE.y - s.y;
							const L = Math.hypot(dx, dy);
							const ux = dx / L;
							const uy = dy / L;
							const d0 = 10 + (flow > 0 ? ((c.t * 70 + i * 17) % 40) * flow : 0) + seep * 60;
							const d1 = d0 + 70;
							const ax = s.x + ux * d1;
							const ay = s.y + uy * d1;
							return (
								<g key={i} opacity={clamp01(arrows * 1.4)} stroke="#FFF3D6" strokeWidth={5} strokeLinecap="round" fill="none" style={{filter: 'drop-shadow(0 0 5px rgba(0,0,0,0.8))'}}>
									<line x1={s.x + ux * d0} y1={s.y + uy * d0} x2={ax} y2={ay} />
									<path d={`M ${ax - ux * 16 - uy * 12} ${ay - uy * 16 + ux * 12} L ${ax} ${ay} L ${ax - ux * 16 + uy * 12} ${ay - uy * 16 - ux * 12}`} />
								</g>
							);
						})}
				</WSvg>
			</World>
			<ThermalUI band={v.band} p={1} />
			<SpotMeter x={cP.x} y={cP.y} T={T} p={meter} label="MIDDLE" side="right" cold={T < 5} below />
			{bar > 0 && (
				<div style={{position: 'absolute', left: v.band.cx, top: v.band.y1 - 120, width: Math.min(620, v.band.w - 200), transform: 'translateX(-50%)', opacity: bar}}>
					<div style={{display: 'flex', justifyContent: 'space-between', fontFamily: fonts.mono, fontSize: 22, fontWeight: 700, color: 'rgba(255,255,255,0.85)', marginBottom: 10}}>
						<span>{`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`}</span>
						<span style={{fontFamily: fonts.caption, letterSpacing: '0.18em', fontWeight: 800, fontSize: 20, color: MUTED}}>FAST-FORWARD ▸▸</span>
					</div>
					<div style={{position: 'relative', height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.18)'}}>
						<div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(seep / 0.78) * 100}%`, borderRadius: 3, background: '#fff'}} />
						<div style={{position: 'absolute', left: `${(seep / 0.78) * 100}%`, top: -7, width: 20, height: 20, borderRadius: 10, background: '#fff', transform: 'translateX(-50%)', boxShadow: '0 0 12px rgba(255,255,255,0.8)'}} />
					</div>
				</div>
			)}
			<Honest x={v.band.x0 + 40} y={v.band.y1 - 52}>
				Thermal view · values illustrative
			</Honest>
		</AbsoluteFill>
	);
};

/* ============================================================ 6 · "let it stand" on the box */

/** "That's what "let it stand" on the box is for." */
export const BoxScene: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const band = useBand();
	const land = band.land || band.square;
	// portrait: the box on top, the stopwatch and a small thermal section in a row under it; landscape: a column right
	const L = land
		? {BX: {x: 440, y: 1000}, SW: {x: 990, y: 820}, IN: {x: 1010, y: 1190}, box: {x: 20, y: 640, w: 1220, h: 760}}
		: {BX: {x: 540, y: 880}, SW: {x: 330, y: 1392}, IN: {x: 712, y: 1404}, box: {x: 90, y: 560, w: 900, h: 1000}};
	const {BX, SW, IN, box} = L;
	// "LET STAND 3 MIN." on the turned box (its middle, world px)
	const LINE = {x: BX.x - 215, y: BX.y + 64};
	const k0 = Math.min(band.w / box.w, band.h / box.h);
	// on "let" the camera drops onto the line, but never so far that the box rises under the caption
	const lineFY = band.cy + band.h * 0.1;
	const sLet = Math.min(land ? 1.5 : 1.75, (lineFY - band.y0 - 24) / (LINE.y - (BX.y - 280)));
	const letCam = {x: LINE.x + (land ? 170 : 150), y: LINE.y - (lineFY - band.cy) / sLet, z: sLet / k0};
	const home = {x: box.x + box.w / 2, y: box.y + box.h / 2, z: 1};
	const v = useCam(box, home, [
		{at: 'let', ...letCam, dur: 0.5},
		{at: 'box', ...home, dur: 0.6},
	]);
	const inP = c.p("That's", c.sec(0.45), E.out);
	const mark = c.between('let', 'stand@end', E.inOut);
	const timer = c.p('stand', c.sec(0.3), E.back);
	const run = c.between('stand', 'for@end', E.linear);
	const done = c.p('for', c.sec(0.3), E.back);
	const inset = c.p('box', c.sec(0.35), E.out);
	const fly = c.p('box', c.sec(0.6), E.inOut, -c.lead);
	const seep = mix(0.78, 1, clamp01(run));
	const rem = Math.round(180 * (1 - run));
	// the stopwatch starts beside the marked line, and moves to its place as the camera pulls back
	const SW0 = {x: LINE.x + 360, y: LINE.y - 6};
	const swW = {x: mix(SW0.x, SW.x, fly), y: mix(SW0.y, SW.y, fly)};
	const swP = v.P(swW.x, swW.y);
	const swSize = Math.min(230, 170 * v.s);
	const coreP = v.P(IN.x, IN.y);
	const topIn = v.P(IN.x, IN.y - (CORE.y - (BW.rimY - 70)) * 0.7);
	return (
		<AbsoluteFill>
			<World v={v}>
				<div style={{position: 'absolute', left: BX.x, top: BX.y, transform: `translateY(${(1 - inP) * 260}px) rotate(${(1 - inP) * -6}deg)`, opacity: clamp01(inP * 2)}}>
					<div style={{position: 'absolute', left: -430, top: 250, width: 860, height: 90, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(0,0,0,0.7), transparent)', filter: 'blur(8px)'}} />
					<MealBox w={800} h={560} mark={mark} glow={done} rotY={mix(-24, -16, inP)} rotX={9} sheen={clamp01(c.t / 2.4)} />
				</div>
				{inset > 0 && (
					<div style={{position: 'absolute', left: 0, top: 0, opacity: clamp01(inset * 2), transform: `translate(${IN.x}px, ${IN.y + (1 - inset) * 60}px) scale(0.7) translate(${-CORE.x}px, ${-CORE.y}px)`, transformOrigin: '0 0'}}>
						<div style={{position: 'absolute', left: BW.cx - 330, top: BW.footY - 10, width: 660, height: 60, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(0,0,0,0.6), transparent)', filter: 'blur(6px)'}} />
						<ThermalBowl seep={seep} frame={c.frame} ambient={22} />
					</div>
				)}
			</World>
			{timer > 0 && (
				<div style={{position: 'absolute', left: swP.x, top: swP.y, transform: `translate(-50%, -50%) scale(${mix(0.6, 1, timer)})`, opacity: clamp01(timer * 2), filter: 'drop-shadow(0 10px 18px rgba(0,0,0,0.6))'}}>
					<Stopwatch p={run} text={done > 0.5 ? '✓' : `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`} size={swSize} done={done} />
				</div>
			)}
			<SpotMeter x={coreP.x} y={coreP.y} T={coreTemp(seep)} p={inset} label="MIDDLE" side={land ? 'left' : 'right'} />
			{done > 0 && (
				<div style={{position: 'absolute', left: coreP.x, top: topIn.y - 18, transform: `translate(-50%, -100%) scale(${mix(0.6, 1, done)})`, transformOrigin: '50% 100%', opacity: clamp01(done * 2), fontFamily: fonts.caption, fontWeight: 800, fontSize: 26, letterSpacing: '0.16em', color: '#34D399', whiteSpace: 'nowrap', textShadow: '0 2px 12px #000'}}>
					✓ EVENED OUT
				</div>
			)}
			<Honest x={v.band.x0 + 40} y={v.band.y1 - 40} p={inP}>
				Generic packaging · values illustrative
			</Honest>
		</AbsoluteFill>
	);
};

/** a stopwatch dial counting down (fast-forward), frame px */
const Stopwatch: React.FC<{p: number; text: string; size?: number; done?: number}> = ({p, text, size = 150, done = 0}) => {
	const {fonts} = useKit();
	const r = size / 2;
	const a = -Math.PI / 2 + (1 - p) * Math.PI * 2;
	return (
		<div style={{position: 'relative', width: size, height: size}}>
			<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{overflow: 'visible'}}>
				<defs>
					<radialGradient id="sw-face" cx="0.4" cy="0.35" r="0.75">
						<stop offset="0" stopColor="#2A2C33" />
						<stop offset="1" stopColor="#0E0F12" />
					</radialGradient>
				</defs>
				<rect x={r - 12} y={-16} width={24} height={18} rx={5} fill="#C9CED6" />
				<circle cx={r} cy={r} r={r - 3} fill="url(#sw-face)" stroke={done > 0.5 ? '#34D399' : '#D5DAE1'} strokeWidth={5} />
				{p < 1 && <path d={`M ${r} ${r} L ${r} ${14} A ${r - 14} ${r - 14} 0 ${1 - p > 0.5 ? 1 : 0} 1 ${r + Math.cos(a) * (r - 14)} ${r + Math.sin(a) * (r - 14)} Z`} fill={GOLD} opacity={0.32} />}
				{Array.from({length: 12}, (_, i) => {
					const t = (i / 12) * Math.PI * 2;
					return <line key={i} x1={r + Math.cos(t) * (r - 12)} y1={r + Math.sin(t) * (r - 12)} x2={r + Math.cos(t) * (r - 22)} y2={r + Math.sin(t) * (r - 22)} stroke="rgba(255,255,255,0.6)" strokeWidth={3} strokeLinecap="round" />;
				})}
				<line x1={r} y1={r} x2={r + Math.cos(a) * (r - 26)} y2={r + Math.sin(a) * (r - 26)} stroke={GOLD_HI} strokeWidth={6} strokeLinecap="round" />
				<circle cx={r} cy={r} r={7} fill={GOLD_HI} />
			</svg>
			<div style={{position: 'absolute', left: 0, right: 0, top: r + size * 0.12, textAlign: 'center', fontFamily: fonts.mono, fontWeight: 800, fontSize: size * 0.17, color: done > 0.5 ? '#34D399' : '#fff', fontVariantNumeric: 'tabular-nums'}}>{text}</div>
		</div>
	);
};

/* ============================================================ 7 · why the plate spins: hot spots ≈ 6 cm apart */

/** "And your plate spins because the waves leave hot spots about six centimetres apart." */
export const PlateScene: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	const {fonts} = useKit();
	const mid = {x: (SPOT_A.x + SPOT_B.x) / 2, y: SPOT_A.y};
	const v = useCam({x: 90, y: 550, w: 900, h: 900}, {x: TOP.cx, y: TOP.cy, z: 1.06}, [
		{at: 'plate', x: TOP.cx, y: TOP.cy, z: 1, dur: 0.6},
		{at: 'six', x: mid.x, y: mid.y + 40, fw: 520, fh: 340, dur: 0.55},
		{at: 'apart', x: mid.x, y: mid.y + 60, fw: 640, fh: 420, dur: 0.5},
	], {tilt: 24});
	const ts = c.at('spins') / c.fps;
	const tt = Math.max(0, c.t - ts);
	const plateAng = SPIN * g + 0.9 * (tt < 0.5 ? (tt * tt) / 1.0 : tt - 0.25);
	const trail = c.p('spins', c.sec(0.4)) * (1 - c.p('hot', c.sec(0.4)));
	const spots = c.p('waves', c.sec(0.6));
	const flash = c.p('hot', c.sec(0.12)) * (1 - c.p('spots', c.sec(0.5)));
	const label = c.p('spots', c.sec(0.3), E.back);
	const ruler = c.p('about', c.sec(0.4), E.out);
	const six = c.p('six', c.sec(0.3), E.back);
	const wave = c.p('apart', c.sec(0.45), E.inOut);
	const bw = bowlTop(plateAng);
	const A = v.P(SPOT_A.x, SPOT_A.y);
	const B = v.P(SPOT_B.x, SPOT_B.y);
	const lam = SPOT_S * 2;
	const wavePts: string[] = [];
	const wavePts2: string[] = [];
	for (let i = 0; i <= 80; i++) {
		const x = SPOT_A.x - lam / 4 + (i / 80) * lam * wave;
		const y = Math.cos(((x - SPOT_A.x) / lam) * Math.PI * 2) * 46;
		const p1 = v.P(x, SPOT_A.y - 100 + y);
		const p2 = v.P(x, SPOT_A.y - 100 - y);
		wavePts.push(`${i ? 'L' : 'M'} ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`);
		wavePts2.push(`${i ? 'L' : 'M'} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`);
	}
	const sp = v.P(SPOT_A.x - SPOT_S, SPOT_A.y + SPOT_S);
	return (
		<AbsoluteFill>
			<World v={v}>
				<WSvg>
					<OvenFromAbove id="pl" plateAng={plateAng} t={g} dim={0.12 * spots} />
					{trail > 0 && (
						<g opacity={trail} fill="none" stroke={PAPER} strokeWidth={4} strokeLinecap="round">
							<circle cx={TOP.cx} cy={TOP.cy} r={TOP.path} strokeDasharray="4 18" opacity={0.7} />
							<path d={`M ${TOP.cx + Math.cos(plateAng - Math.PI * 0.75 - 1.1) * (TOP.bowlR + TOP.path + 30)} ${TOP.cy + Math.sin(plateAng - Math.PI * 0.75 - 1.1) * (TOP.bowlR + TOP.path + 30)} A ${TOP.bowlR + TOP.path + 30} ${TOP.bowlR + TOP.path + 30} 0 0 1 ${TOP.cx + Math.cos(plateAng - Math.PI * 0.75) * (TOP.bowlR + TOP.path + 30)} ${TOP.cy + Math.sin(plateAng - Math.PI * 0.75) * (TOP.bowlR + TOP.path + 30)}`} strokeWidth={6} />
						</g>
					)}
				</WSvg>
				{spots > 0 && <HotSpotMap p={spots} flash={flash} frame={c.frame} t={c.t} />}
				{ruler > 0 && (
					<WSvg>
						<g transform={`translate(0 ${(1 - ruler) * 40})`}>
							<Ruler x={SPOT_A.x} y={SPOT_A.y + 34} cm={9} p={ruler} />
						</g>
					</WSvg>
				)}
			</World>
			{six > 0 && (
				<FSvg>
					<g stroke="#fff" strokeWidth={3} opacity={six}>
						<line x1={A.x} y1={A.y} x2={mix(A.x, B.x, clamp01(six))} y2={B.y} />
						<line x1={A.x} y1={A.y - 14} x2={A.x} y2={A.y + 14} />
						<line x1={B.x} y1={B.y - 14} x2={B.x} y2={B.y + 14} opacity={clamp01(six * 2 - 1)} />
					</g>
					<circle cx={A.x} cy={A.y} r={7} fill="#fff" opacity={six} />
					<circle cx={B.x} cy={B.y} r={7} fill="#fff" opacity={clamp01(six * 2 - 1)} />
				</FSvg>
			)}
			{six > 0 && (
				<div style={{position: 'absolute', left: (A.x + B.x) / 2, top: A.y - 18, transform: `translate(-50%, -100%) scale(${mix(0.6, 1, six)})`, transformOrigin: '50% 100%', opacity: clamp01(six * 2), fontFamily: fonts.mono, fontWeight: 800, fontSize: 46, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 2px 14px rgba(0,0,0,0.9)'}}>
					≈ 6 cm
				</div>
			)}
			{wave > 0 && (
				<>
					<FSvg>
						<g fill="none" stroke={GOLD} strokeWidth={4} opacity={0.95} style={{filter: `drop-shadow(0 0 8px ${GOLD})`}}>
							<path d={wavePts.join(' ')} />
							<path d={wavePts2.join(' ')} opacity={0.55} />
						</g>
					</FSvg>
					<div style={{position: 'absolute', left: (A.x + B.x) / 2, top: v.P(0, SPOT_A.y - 100 - 70).y, transform: 'translate(-50%, -100%)', opacity: clamp01(wave * 2 - 0.6), fontFamily: fonts.caption, fontWeight: 800, fontSize: 24, letterSpacing: '0.16em', color: GOLD_HI, whiteSpace: 'nowrap', textShadow: '0 2px 12px #000'}}>
						HALF OF A 12.2 CM WAVE
					</div>
				</>
			)}
			<Callout x={sp.x} y={sp.y} lx={sp.x} ly={sp.y + 120} p={label * (1 - six)} text="HOT SPOTS" size={26} />
			<Honest x={v.band.x0 + 40} y={v.band.y1 - 52} p={spots}>
				Seen from above · pattern simplified
			</Honest>
			{void bw}
		</AbsoluteFill>
	);
};

/* ============================================================ 8 · stir it or wait — back to frame 0 */

/** "Stir it or wait: which are you?" The options leave on "which"; the last frames are frame 0 again. */
export const Choice: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const {g, total} = useClock();
	const tb = g - total;
	const v = useCam(FRONT, F0, [], {drift: 0, float: 0});
	const stir = c.p('Stir', c.sec(0.32), E.back);
	const wait = c.p('wait', c.sec(0.32), E.back);
	const away = c.p('which', c.sec(0.45), E.inOut);
	const ph = c.t * 5.2;
	const rx = wIn(BW.y0);
	const tip = {x: BW.cx + rx * 0.45 * Math.cos(ph), y: BW.y0 + rx * BW.e * 0.45 * Math.sin(ph)};
	const run = c.between('wait', 'you@end', E.linear);
	const sP = v.P(tip.x - 150, tip.y - 230);
	const wP = v.P(BW.cx + 250, BW.y0 - 160);
	const opt = (p: number, text: string, sub: string, x: number, y: number, color: string) =>
		p > 0 && (
			<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${mix(0.6, 1, p)})`, opacity: clamp01(p * 2) * (1 - away), textAlign: 'center', whiteSpace: 'nowrap'}}>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 64, letterSpacing: '0.12em', color: '#fff', textShadow: '0 4px 24px rgba(0,0,0,0.8)'}}>{text}</div>
				<div style={{height: 5, width: 90, margin: '6px auto 0', borderRadius: 3, background: color, boxShadow: `0 0 14px ${color}`}} />
				<div style={{fontFamily: fonts.mono, fontWeight: 600, fontSize: 24, color: 'rgba(255,255,255,0.8)', marginTop: 8, textShadow: '0 2px 10px #000'}}>{sub}</div>
			</div>
		);
	const rem = Math.round(180 * (1 - run * 0.4));
	return (
		<AbsoluteFill>
			<World v={v}>
				<OvenFront id="ch" g={tb}>
					{stir > 0 && away < 1 && (
						<g transform={`translate(${-away * 300} ${-away * 160})`} opacity={1 - away}>
							<Spoon x={tip.x} y={tip.y} ang={-34 + 6 * Math.sin(ph)} p={stir} id="ch-sp" />
						</g>
					)}
				</OvenFront>
			</World>
			<World v={v} par={1.9}>
				<WSvg>
					<DoorGlass id="ch-gl" p={meshAt(v.z)} blur={1.9} />
				</WSvg>
			</World>
			{opt(stir, 'STIR', 'it now', v.band.x0 + v.band.w * 0.25, v.band.y0 + 90, '#3B82F6')}
			{opt(wait, 'WAIT', `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`, v.band.x0 + v.band.w * 0.75, v.band.y0 + 90, GOLD)}
			{void sP}
			{void wP}
			{void RED}
		</AbsoluteFill>
	);
};
