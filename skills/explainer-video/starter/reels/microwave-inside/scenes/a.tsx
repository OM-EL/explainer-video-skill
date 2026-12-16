import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Arrow, Camera, Chip, Counter, E, Note, clamp01, mix, useCue, useKit} from '../../../src/engine';
import {
	BLUE,
	BOWL,
	BowlClip,
	BowlFront,
	BowlSection,
	DoorMesh,
	FRAME0_CAM,
	FrozenBox,
	GOLD,
	HOT,
	HotSpots,
	INK,
	Interior,
	KitchenTimer,
	coreCentre,
	OvenTop,
	PAPER,
	RED,
	SEC,
	SEC_CAM,
	SPIN,
	SPOT,
	Spoon,
	Squiggle,
	Steam,
	Water,
	insetPath,
	insetPoint,
	useClock,
} from './props';

const Full: React.FC<{children: React.ReactNode}> = ({children}) => (
	<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
		{children}
	</svg>
);

const Pop: React.FC<{p: number; x: number; y: number; children: React.ReactNode; origin?: string; style?: React.CSSProperties}> = ({p, x, y, children, origin = '50% 50%', style}) =>
	p > 0 ? (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${mix(0.55, 1, p)})`, transformOrigin: origin, opacity: clamp01(p * 2.2), ...style}}>{children}</div>
	) : null;

const Thermo: React.FC<{color?: string}> = ({color = '#fff'}) => (
	<svg width={18} height={34} viewBox="0 0 18 34">
		<rect x={6} y={2} width={6} height={22} rx={3} fill="none" stroke={color} strokeWidth={2.5} />
		<circle cx={9} cy={27} r={6} fill={color} />
		<rect x={7.5} y={10} width={3} height={16} fill={color} />
	</svg>
);

/* ------------------------------------------------------------ 1 · hook: the lit microwave (also the last frames) */

/** The frame-0 picture: a lit microwave, a bowl of stew turning on the glass plate, steam. `tb` is its clock. */
const MicrowaveShot: React.FC<{tb: number; glow?: number; id: string; children?: React.ReactNode}> = ({tb, glow = 0, id, children}) => (
	<Full>
		<Interior id={`${id}-in`} glow={glow} />
		<BowlFront ang={SPIN * tb} id={`${id}-bw`} />
		{children}
		<Steam x={540} y={996} t={tb} id={`${id}-st`} />
	</Full>
);

/** "Your microwave cooks food from the inside out. It doesn't." */
export const Hook: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const {g} = useClock();
	const glow = c.p('microwave', c.sec(0.3)) * (1 - c.p('food', c.sec(0.7)));
	const rings = c.p('inside', c.sec(0.3));
	const reach = c.between('inside', 'out@end', E.inOut);
	const atRim = c.p('out', c.sec(0.35));
	const rev = c.p("doesn't", c.sec(0.35), E.inOut);
	const card = c.p('inside', c.sec(0.35), E.back);
	const stamp = c.p("doesn't", c.sec(0.28), E.back);
	const hit = c.p("doesn't", c.sec(0.3), E.out);
	const shake = hit > 0 && hit < 1 ? Math.sin(c.t * 70) * 9 * (1 - hit) : 0;
	const centre = {x: 540, y: 1092};
	const ringEls: React.ReactNode[] = [];
	if (rings > 0) {
		for (let k = 0; k < 4; k++) {
			const ph = (c.t * 1.25 + k / 4) % 1;
			const out = mix(14, mix(70, 262, reach), ph);
			ringEls.push(<circle key={`o${k}`} cx={centre.x} cy={centre.y} r={out} fill="none" stroke={HOT} strokeWidth={10} opacity={rings * (1 - rev) * (1 - ph * 0.85)} />);
			const inn = mix(262, 120, ph);
			ringEls.push(<circle key={`i${k}`} cx={centre.x} cy={centre.y} r={inn} fill="none" stroke={HOT} strokeWidth={10} opacity={rev * Math.sin(Math.PI * ph)} />);
		}
	}
	return (
		<AbsoluteFill style={{transform: `translateX(${shake}px)`}}>
			<Camera initial={FRAME0_CAM} keys={[{at: 'food', x: 540, y: 1120, zoom: 1.24, dur: 0.6}]} drift={0.03} float={0}>
				<MicrowaveShot tb={g} glow={glow} id="hk">
					<defs>
						<BowlClip id="hk-clip" />
					</defs>
					{rings > 0 && (
						<g clipPath="url(#hk-clip)" style={{filter: `drop-shadow(0 0 10px ${HOT})`}}>
							<circle cx={centre.x} cy={centre.y} r={30} fill={HOT} opacity={0.55 * rings * (1 - rev)} />
							{ringEls}
						</g>
					)}
					{atRim > 0 && (
						<g opacity={atRim}>
							<BowlFront ang={SPIN * g} id="hk-rim" rim={1} />
						</g>
					)}
				</MicrowaveShot>
			</Camera>
			<DoorMesh id="hk-mesh" />
			<Pop p={card} x={540} y={588}>
				<div style={{position: 'relative', background: 'rgba(255,253,246,0.94)', borderRadius: 24, padding: '14px 40px 18px', boxShadow: '0 18px 40px rgba(90,55,10,0.25)', textAlign: 'center', transform: `rotate(${-3 * stamp}deg)`}}>
					<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 26, letterSpacing: '0.18em', color: '#8a6a3a'}}>THE MYTH</div>
					<div style={{position: 'relative', fontFamily: fonts.caption, fontWeight: 800, fontSize: 64, color: stamp > 0.5 ? '#7d7466' : INK, whiteSpace: 'nowrap', lineHeight: 1.05}}>
						INSIDE → OUT
						{stamp > 0 && <div style={{position: 'absolute', left: -8, right: -8, top: '52%', height: 8, borderRadius: 4, background: RED, transform: `scaleX(${clamp01(stamp)})`, transformOrigin: '0 50%'}} />}
					</div>
				</div>
				{stamp > 0 && (
					<svg width={190} height={190} viewBox="-95 -95 190 190" style={{position: 'absolute', left: '50%', top: '50%', transform: `translate(-50%, -50%) scale(${mix(2, 1, stamp)}) rotate(-8deg)`, opacity: clamp01(stamp * 3), overflow: 'visible'}}>
						<g stroke={RED} strokeWidth={26} strokeLinecap="round" style={{filter: 'drop-shadow(0 6px 14px rgba(120,0,0,0.35))'}}>
							<line x1={-62} y1={-62} x2={62} y2={62} />
							<line x1={62} y1={-62} x2={-62} y2={62} />
						</g>
					</svg>
				)}
			</Pop>
		</AbsoluteFill>
	);
};

/* ------------------------------------------------------------ 2 · cut it open: hot edges, cold middle */

/** "Cut your leftovers open: hot edges, cold middle." */
export const CutOpen: React.FC = () => {
	const c = useCue();
	const {g, gAt} = useClock();
	const ang = SPIN * Math.min(g, gAt('Cut') + 0.1);
	const knife = c.p('Cut', c.sec(0.32), E.out, c.sec(0.06));
	const split = c.p('leftovers', c.sec(0.25));
	const open = c.p('open', c.sec(0.45), E.inOut);
	const hot = c.p('hot', c.sec(0.32), E.back);
	const edges = c.p('edges', c.sec(0.32), E.back);
	const cold = c.p('cold', c.sec(0.32), E.back);
	const middle = c.p('middle', c.sec(0.35));
	const b = BOWL;
	const R = b.rx + b.wall;
	const y0 = b.top - b.lip - 90;
	const y1 = b.top + b.ry + b.wall + 30;
	const ky = mix(y0, y1, knife);
	const glowBand = Math.max(hot, edges) * (0.6 + 0.4 * Math.sin(c.t * 6));
	return (
		<AbsoluteFill>
			<Camera initial={{x: 540, y: 1075, zoom: 1.5}} keys={[{at: 'leftovers', ...SEC_CAM, dur: 0.5}]} drift={0} float={0}>
				<Full>
					<Interior id="ct-in" />
					{open > 0 && (
						<g opacity={clamp01(open * 1.6)}>
							<BowlSection b={b} front={b.band} heat={1} ice={cold} id="ct-sec" ang={ang} coreRing={middle} t={c.t} />
						</g>
					)}
					{glowBand > 0 && open > 0.9 && (
						<path d={insetPath(b, 0)} fill="none" stroke={HOT} strokeWidth={6} opacity={0.75 * glowBand} style={{filter: `drop-shadow(0 0 10px ${HOT})`}} />
					)}
					<g opacity={1 - open}>
						<BowlFront ang={ang} id="ct-bw" drop={open} />
					</g>
					{split > 0 && open < 1 && <line x1={540} y1={b.top - b.lip - 4} x2={540} y2={b.top + b.ry + b.wall} stroke="#3a2412" strokeWidth={4} opacity={split * (1 - open)} />}
					{knife > 0 && knife < 1 && (
						<g>
							<line x1={540} y1={y0} x2={540} y2={ky} stroke="#fff" strokeWidth={6} strokeLinecap="round" style={{filter: 'drop-shadow(0 0 8px #fff)'}} />
							<path d={`M 540 ${ky} L 552 ${ky - 30} L 552 ${ky - 170} L 534 ${ky - 170} Z`} fill="#dfe3e8" stroke="#8b929c" strokeWidth={2} />
							<rect x={530} y={ky - 250} width={26} height={84} rx={8} fill="#2b2b30" />
						</g>
					)}
					<Steam x={b.cx - R * 0.78} y={b.top - 4} t={g} amount={hot * 0.8} spread={0.35} id="ct-stl" />
					<Steam x={b.cx + R * 0.78} y={b.top - 4} t={g + 1.3} amount={edges * 0.8} spread={0.35} id="ct-str" />
				</Full>
			</Camera>
			<Pop p={hot} x={250} y={650}>
				<Chip variant="solid" color={RED} size={36} icon={<Thermo />}>
					82 °C
				</Chip>
			</Pop>
			{hot > 0 && <Arrow x1={250} y1={692} x2={SEC.cx - SEC.rx + 30} y2={SEC.top + 46} p={clamp01(hot)} color={RED} bend={0.2} width={5} />}
			<Pop p={edges} x={830} y={650}>
				<Chip variant="solid" color={RED} size={36} icon={<Thermo />}>
					79 °C
				</Chip>
			</Pop>
			{edges > 0 && <Arrow x1={830} y1={692} x2={SEC.cx + SEC.rx - 30} y2={SEC.top + 46} p={clamp01(edges)} color={RED} bend={-0.2} width={5} />}
			<Pop p={cold} x={540} y={1330}>
				<Chip variant="solid" color="#2F7FC1" size={36} icon={<Thermo />}>
					−2 °C
				</Chip>
			</Pop>
			{cold > 0 && <Arrow x1={540} y1={1288} x2={540} y2={coreCentre(SEC).y + 30} p={clamp01(cold)} color="#2F7FC1" bend={0} width={5} />}
			<Note x={72} y={1432} style={{background: 'rgba(255,253,246,0.82)', padding: '5px 12px', borderRadius: 10, opacity: clamp01(hot * 2)}}>
				Values illustrative
			</Note>
		</AbsoluteFill>
	);
};

/* ------------------------------------------------------------ 3 · the waves reach about an inch */

const edgeX = (y: number, side: -1 | 1) => SEC.cx + side * SEC.rx * Math.sqrt(Math.max(0, 1 - ((y - SEC.top) / SEC.ry) ** 2));

type Wave = {x0: number; y0: number; x1: number; y1: number; surf: number; ph: number};
const WAVES: Wave[] = (() => {
	const out: Wave[] = [];
	const B = SEC.band;
	const add = (x0: number, y0: number, sx: number, sy: number, ex: number, ey: number, ph: number) => {
		const L = Math.hypot(ex - x0, ey - y0);
		const surf = Math.hypot(sx - x0, sy - y0) / L;
		out.push({x0, y0, x1: ex, y1: ey, surf, ph});
	};
	for (const [x, ph] of [
		[330, 0],
		[750, 1.7],
	] as const)
		add(x, 470, x, SEC.top, x, SEC.top + B, ph);
	for (const [y, ph] of [
		[930, 0.6],
		[1040, 2.2],
	] as const) {
		add(20, y, edgeX(y, -1), y, edgeX(y, -1) + B * 1.05, y, ph);
		add(1060, y, edgeX(y, 1), y, edgeX(y, 1) - B * 1.05, y, ph + 1);
	}
	for (const [a, x0, ph] of [
		[122, 250, 0.9],
		[58, 830, 2.6],
	] as const) {
		const r = (a * Math.PI) / 180;
		const s = insetPoint(SEC, 0, r);
		const e = insetPoint(SEC, B, r);
		add(x0, 1480, s.x, s.y, e.x, e.y, ph);
	}
	return out;
})();

/** "The waves only reach an inch or so in." */
export const Reach: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const waves = c.p('waves', c.sec(0.45));
	const reach = c.p('reach', c.sec(0.4), E.inOut);
	const line = c.p('reach', c.sec(0.5), E.inOut, c.sec(0.1));
	const inch = c.p('inch', c.sec(0.32), E.back);
	const cm = c.p('in', c.sec(0.32), E.back);
	const bracket = c.p('inch', c.sec(0.25));
	const B = SEC.band;
	const bandPath = insetPath(SEC, B);
	const per = 2 * (SEC.rx - B) + Math.PI * (SEC.rx - B);
	return (
		<AbsoluteFill>
			<Full>
				<BowlSection b={SEC} k={SEC_CAM.zoom} front={B} heat={1} ice={1} back={0.85} id="rc-sec" ang={SPIN * 3.9} t={c.t} />
				{reach > 0 && <path d={insetPath(SEC, 0)} fill="none" stroke={HOT} strokeWidth={8} opacity={0.7 * reach * (0.7 + 0.3 * Math.sin(c.t * 7))} style={{filter: `drop-shadow(0 0 16px ${HOT})`}} />}
				{WAVES.map((w, i) => {
					const grow = reach > 0 ? mix(w.surf, 1, reach) : w.surf * waves;
					return <Squiggle key={i} x0={w.x0} y0={w.y0} x1={w.x1} y1={w.y1} grow={grow} fadeAt={reach > 0 ? mix(1, w.surf, reach) : 1} phase={c.t * 10 + w.ph} amp={15} wl={50} width={7} color={GOLD} head={reach <= 0} />;
				})}
				{line > 0 && <path d={bandPath} fill="none" stroke={PAPER} strokeWidth={5} strokeDasharray={`16 12`} opacity={line} strokeDashoffset={per * (1 - line)} />}
				{bracket > 0 && (
					<g stroke={PAPER} strokeWidth={6} strokeLinecap="round" opacity={bracket}>
						<line x1={540} y1={SEC.top} x2={540} y2={SEC.top + B * bracket} />
						<line x1={522} y1={SEC.top} x2={558} y2={SEC.top} />
						<line x1={522} y1={SEC.top + B * bracket} x2={558} y2={SEC.top + B * bracket} />
						<line x1={540} y1={700} x2={540} y2={SEC.top - 6} strokeWidth={3} opacity={0.7} />
					</g>
				)}
			</Full>
			<Pop p={inch} x={540} y={600}>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 60, color: PAPER, whiteSpace: 'nowrap', textShadow: '0 4px 20px rgba(0,0,0,0.8)'}}>≈ 1–1½ in</div>
			</Pop>
			<Pop p={cm} x={540} y={668}>
				<div style={{display: 'flex', gap: 12, alignItems: 'center'}}>
					<div style={{fontFamily: fonts.mono, fontWeight: 700, fontSize: 34, color: GOLD, whiteSpace: 'nowrap'}}>2.5–3.8 cm</div>
					<Chip variant="soft" color={PAPER} size={24}>
						USDA
					</Chip>
				</div>
			</Pop>
			<Note x={540} y={1290} align="center" style={{opacity: 0.8}}>
				Simplified cross-section
			</Note>
		</AbsoluteFill>
	);
};

/* ------------------------------------------------------------ 4 · inside the outer inch: water twisting */

const MOLS = [
	{x: 200, y: 860, a: 20},
	{x: 425, y: 820, a: -140},
	{x: 660, y: 870, a: 160},
	{x: 880, y: 830, a: -30},
	{x: 300, y: 1035, a: 100},
	{x: 540, y: 1000, a: 0},
	{x: 785, y: 1045, a: -100},
	{x: 160, y: 1235, a: -60},
	{x: 400, y: 1225, a: 40},
	{x: 660, y: 1240, a: 200},
	{x: 900, y: 1215, a: 70},
	{x: 280, y: 1405, a: 150},
	{x: 530, y: 1395, a: -20},
	{x: 790, y: 1410, a: 120},
];

/** "There, they twist the water in your food back and forth, about two and a half billion times a second. That's the heat." */
export const Twist: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const amp = c.p('twist', c.sec(0.35));
	const water = c.p('water', c.sec(0.3), E.back);
	const food = c.p('food', c.sec(0.4));
	const counter = c.p('two', c.sec(0.25), E.back);
	const n = c.count('two', 'second', 0, 2_450_000_000, E.inOut);
	const second = c.p('second', c.sec(0.3), E.back);
	const heat = c.p('heat', c.sec(0.45));
	const tb = c.at('back') / c.fps;
	const half = c.at('forth') / c.fps - tb;
	const ta = c.at('about') / c.fps;
	const ts = c.at('second') / c.fps;
	const w0 = Math.PI / half;
	const w1 = w0 * 5;
	const D = Math.max(0.1, ts - ta);
	const phaseAt = (t: number) => {
		const s = clamp01((t - ta) / D);
		const extra = t < ta ? 0 : (w1 - w0) * D * (s * s * s) / 3 + (t > ts ? (w1 - w0) * (t - ts) : 0);
		return w0 * (t - tb) + extra;
	};
	const speed = 1 + 4 * clamp01((c.t - ta) / D) ** 2;
	const ghost = clamp01((speed - 1.6) / 2);
	const E0 = -Math.cos(phaseAt(c.t));
	const len = 230 * E0 * amp;
	return (
		<AbsoluteFill>
			<div style={{position: 'absolute', left: 0, top: 470, width: 1080, height: 1020, background: 'radial-gradient(ellipse at 50% 55%, rgba(185,81,42,0.42), rgba(120,50,25,0.18) 55%, transparent 80%)', opacity: food}} />
			<div style={{position: 'absolute', left: 0, top: 470, width: 1080, height: 1020, background: 'radial-gradient(ellipse at 50% 60%, rgba(255,106,61,0.55), rgba(255,106,61,0.12) 60%, transparent 85%)', opacity: heat}} />
			<Full>
				{MOLS.map((m, i) => {
					const lag = (i % 4) * 0.035;
					const e = -Math.cos(phaseAt(c.t - lag));
					return <Water key={i} x={m.x} y={m.y} ang={m.a + 38 * amp * e} s={0.92} glow={heat} ghost={ghost * amp} />;
				})}
				{amp > 0 && Math.abs(len) > 8 && (
					<g opacity={amp * clamp01(Math.abs(E0) * 1.6)} style={{filter: `drop-shadow(0 0 10px ${GOLD})`}}>
						<line x1={540 - len} y1={735} x2={540 + len} y2={735} stroke={GOLD} strokeWidth={12} strokeLinecap="round" />
						<path d={`M ${540 + len - Math.sign(len) * 34} ${735 - 26} L ${540 + len} 735 L ${540 + len - Math.sign(len) * 34} ${735 + 26}`} fill="none" stroke={GOLD} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
					</g>
				)}
				{water > 0 && <circle cx={540} cy={1012} r={mix(130, 92, water)} fill="none" stroke={PAPER} strokeWidth={5} strokeDasharray="12 10" opacity={clamp01(water * 2) * (1 - heat * 0.7)} />}
			</Full>
			<Pop p={water} x={540} y={1132}>
				<Chip variant="solid" color={PAPER} size={32} style={{color: INK}}>
					water · H₂O
				</Chip>
			</Pop>
			<Pop p={counter} x={540} y={540}>
				<Counter value={Math.round(n)} size={84} color={GOLD} />
			</Pop>
			<Pop p={second} x={540} y={626}>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 36, color: PAPER, letterSpacing: '0.08em', whiteSpace: 'nowrap'}}>
					TIMES A SECOND <span style={{fontFamily: fonts.mono, color: GOLD, letterSpacing: 0, fontWeight: 700}}>(2.45 GHz)</span>
				</div>
			</Pop>
			<Note x={72} y={1452} style={{opacity: 0.8}}>
				Magnified, slowed-down illustration
			</Note>
		</AbsoluteFill>
	);
};

/* ------------------------------------------------------------ 5 · the middle warms only as heat seeps in */

/** "The middle only warms when that heat seeps inward." */
export const Seep: React.FC = () => {
	const c = useCue();
	const B = SEC.band;
	const dmax = SEC.ry / 2;
	const creep = c.between('warms', 'inward@end', E.inOut);
	const front = mix(B, dmax * 0.99, creep);
	const ring = c.p('middle', c.sec(0.35)) * (1 - c.p('inward', c.sec(0.4)));
	const arrows = c.p('heat', c.sec(0.3));
	const flow = c.p('seeps', c.sec(0.3));
	const done = c.p('inward', c.sec(0.45));
	const core = coreCentre(SEC);
	const starts = [180, 0, 140, 90, 40].map((a) => insetPoint(SEC, 0, (a * Math.PI) / 180));
	starts.push({x: SEC.cx - 150, y: SEC.top}, {x: SEC.cx + 150, y: SEC.top});
	return (
		<AbsoluteFill>
			<Camera initial={{x: 540, y: 960, zoom: 1}} keys={[{at: 'middle', x: 540, y: 990, zoom: 1.12, dur: 0.6}]} drift={0.02} float={0}>
				<Full>
					<BowlSection b={SEC} k={SEC_CAM.zoom} front={front} heat={1} ice={1} back={0.85} id="sp-sec" ang={SPIN * 3.9} coreRing={ring} t={c.t} />
					{arrows > 0 &&
						starts.map((s, i) => {
							const dx = core.x - s.x;
							const dy = core.y - s.y;
							const L = Math.hypot(dx, dy);
							const ux = dx / L;
							const uy = dy / L;
							const d0 = Math.min(L - 60, front * 0.35 + (flow > 0 ? ((c.t * 60 + i * 13) % 26) * flow : 0));
							const d1 = Math.min(L - 10, d0 + 90);
							return <Arrow key={i} x1={s.x + ux * d0} y1={s.y + uy * d0} x2={s.x + ux * d1} y2={s.y + uy * d1} p={clamp01(arrows * 1.2)} color="#FFE2B8" bend={0} width={7} head={20} />;
						})}
					{done > 0 && <circle cx={core.x} cy={core.y} r={mix(40, 170, done)} fill="#FFE7B0" opacity={0.5 * (1 - done)} style={{filter: 'blur(10px)'}} />}
				</Full>
			</Camera>
			<Note x={72} y={1432} style={{opacity: 0.8}}>
				Simplified
			</Note>
		</AbsoluteFill>
	);
};

/* ------------------------------------------------------------ 6 · "let it stand" on the box */

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** "That's what "let it stand" on the box is for." */
export const BoxScene: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const box = c.p("That's", c.sec(0.35), E.back);
	const mark = c.between('let', 'stand@end', E.inOut);
	const timer = c.p('stand', c.sec(0.3), E.back);
	const run = c.between('stand', 'for@end', E.linear);
	const mini = c.p('box', c.sec(0.3), E.back);
	const done = c.p('for', c.sec(0.3), E.back);
	const mb = {cx: 745, top: 1238, rx: 150, ry: 132, wall: 16, lip: 10, rs: 36, band: 38};
	const front = mix(mb.band, (mb.ry / 2) * 0.98, E.inOut(clamp01(run * 1.05)));
	return (
		<AbsoluteFill>
			<Camera initial={{x: 540, y: 960, zoom: 1}} keys={[{at: 'let', x: 470, y: 990, zoom: 1.1, dur: 0.6}, {at: 'box', x: 540, y: 960, zoom: 1.0, dur: 0.6}]} drift={0.02} float={4}>
				<div style={{position: 'absolute', left: 168, top: 548, transform: `rotate(-2.5deg) translateY(${(1 - E.out(clamp01(box))) * 80}px) scale(${mix(0.9, 1, clamp01(box))})`, opacity: clamp01(box * 2), transformOrigin: '50% 100%'}}>
					<FrozenBox w={700} mark={mark} glowStep={done} />
				</div>
			</Camera>
			<Pop p={timer} x={280} y={1335}>
				<KitchenTimer size={200} p={run} text={mmss(run * 180)} />
			</Pop>
			<Pop p={timer} x={500} y={1335}>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 30, color: '#1d1d1f', letterSpacing: '0.1em', textAlign: 'center', lineHeight: 1.2}}>
					STAND
					<br />
					<span style={{fontFamily: fonts.mono, fontSize: 26, color: '#5f6470', letterSpacing: 0, fontWeight: 600}}>fast-forward</span>
				</div>
			</Pop>
			{mini > 0 && (
				<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, opacity: clamp01(mini * 2)}}>
					<Full>
						<BowlSection b={mb} k={0.73} front={front} heat={1} ice={1 - run} back={0} id="bx-sec" t={c.t} />
					</Full>
				</div>
			)}
			<Pop p={done} x={890} y={1210}>
				<div style={{width: 64, height: 64, borderRadius: 32, background: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 20px rgba(16,185,129,0.4)'}}>
					<svg width={36} height={36} viewBox="0 0 36 36">
						<path d="M 8 19 L 15 26 L 29 10" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
					</svg>
				</div>
			</Pop>
			<Note x={1008} y={1452} align="right" style={{opacity: 0.8 * clamp01(box * 2)}}>
				Generic packaging · values illustrative
			</Note>
		</AbsoluteFill>
	);
};

/* ------------------------------------------------------------ 7 · why the plate spins: hot spots ≈ 6 cm apart */

/** "And your plate spins because the waves leave hot spots about six centimetres apart." */
export const PlateScene: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const ring = c.p('plate', c.sec(0.4)) * (1 - c.p('waves', c.sec(0.4)));
	const ts = c.at('spins') / c.fps;
	const tt = Math.max(0, c.t - ts);
	const plateAng = 1.0 * (tt < 0.4 ? (tt * tt) / 0.8 : tt - 0.2);
	const arrow = c.p('spins', c.sec(0.4)) * (1 - c.p('hot', c.sec(0.4)));
	const spots = c.p('waves', c.sec(0.6));
	const hot = c.p('hot', c.sec(0.3)) * (0.75 + 0.25 * Math.sin(c.t * 8));
	const label = c.p('spots', c.sec(0.3), E.back);
	const ruler = c.p('about', c.sec(0.35), E.inOut);
	const six = c.p('six', c.sec(0.3), E.back);
	const half = c.p('apart', c.sec(0.3), E.back);
	const ry = SPOT.cy - 1.5 * SPOT.s;
	const rx0 = SPOT.cx - 0.5 * SPOT.s;
	const rx1 = SPOT.cx + 0.5 * SPOT.s;
	const P = {x: 540, y: 990, r: 392};
	const a0 = -0.55;
	const a1 = a0 + 1.0 * arrow;
	return (
		<AbsoluteFill>
			<Camera initial={{x: 540, y: 980, zoom: 1.0}} keys={[{at: 'about', x: 540, y: 900, zoom: 1.12, dur: 0.6}]} drift={0.02} float={3}>
				<Full>
					<OvenTop id="pl" plateAng={plateAng} t={c.t} ring={ring} />
					<HotSpots id="pl-hs" p={spots} hot={hot} t={c.t} />
					{arrow > 0 && (
						<g stroke={BLUE} strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={clamp01(arrow * 2)}>
							<path d={`M ${P.x + Math.cos(a0) * (P.r + 34)} ${P.y + Math.sin(a0) * (P.r + 34)} A ${P.r + 34} ${P.r + 34} 0 0 1 ${P.x + Math.cos(a1) * (P.r + 34)} ${P.y + Math.sin(a1) * (P.r + 34)}`} />
							{arrow > 0.85 && (
								<path
									d={`M ${P.x + Math.cos(a1 - 0.07) * (P.r + 10)} ${P.y + Math.sin(a1 - 0.07) * (P.r + 10)} L ${P.x + Math.cos(a1) * (P.r + 34)} ${P.y + Math.sin(a1) * (P.r + 34)} L ${P.x + Math.cos(a1 - 0.07) * (P.r + 58)} ${P.y + Math.sin(a1 - 0.07) * (P.r + 58)}`}
								/>
							)}
						</g>
					)}
					{ruler > 0 && (
						<g stroke={INK} strokeWidth={6} strokeLinecap="round">
							<line x1={rx0} y1={ry} x2={mix(rx0, rx1, ruler)} y2={ry} />
							<line x1={rx0} y1={ry - 20} x2={rx0} y2={ry + 20} />
							{ruler > 0.95 && <line x1={rx1} y1={ry - 20} x2={rx1} y2={ry + 20} />}
							<circle cx={rx0} cy={ry} r={9} fill={INK} />
							{ruler > 0.95 && <circle cx={rx1} cy={ry} r={9} fill={INK} />}
						</g>
					)}
				</Full>
				<Pop p={six} x={540} y={ry - 62}>
					<div style={{background: '#fffdf8', borderRadius: 18, padding: '6px 22px', boxShadow: '0 10px 26px rgba(90,55,10,0.25)', fontFamily: fonts.mono, fontWeight: 800, fontSize: 52, color: INK, whiteSpace: 'nowrap'}}>≈ 6 cm</div>
				</Pop>
				<Pop p={half} x={540} y={ry + 64}>
					<div style={{background: 'rgba(255,253,248,0.92)', borderRadius: 14, padding: '6px 16px', fontFamily: fonts.ui, fontWeight: 600, fontSize: 30, color: '#2a2a2e', whiteSpace: 'nowrap'}}>half of the 12.2 cm wave</div>
				</Pop>
			</Camera>
			<Pop p={label} x={250} y={1442}>
				<Chip variant="solid" color={HOT} size={32}>
					hot spots
				</Chip>
			</Pop>
		</AbsoluteFill>
	);
};

/* ------------------------------------------------------------ 8 · stir it or wait — back to frame 0 */

/** "Stir it or wait: which are you?" The options leave on "which"; the last frames are frame 0 again. */
export const Choice: React.FC = () => {
	const c = useCue();
	const {g, total} = useClock();
	const tb = g - total;
	const stir = c.p('Stir', c.sec(0.32), E.back);
	const wait = c.p('wait', c.sec(0.32), E.back);
	const away = c.p('which', c.sec(0.45), E.inOut);
	const ph = c.t * 5.5;
	const tip = {x: 540 + 105 * Math.cos(ph), y: 1012 + 26 * Math.sin(ph)};
	const run = c.between('wait', 'you@end', E.linear);
	return (
		<AbsoluteFill>
			<Camera initial={FRAME0_CAM} drift={0} float={0}>
				<MicrowaveShot tb={tb} id="ch">
					{stir > 0 && away < 1 && (
						<g transform={`translate(${-away * 260} ${-away * 120})`} opacity={1 - away}>
							<Spoon x={tip.x} y={tip.y} ang={-36 + 6 * Math.sin(ph)} p={stir} />
						</g>
					)}
				</MicrowaveShot>
			</Camera>
			<DoorMesh id="ch-mesh" />
			<Pop p={stir * (1 - away)} x={285} y={585}>
				<Chip variant="solid" color={BLUE} size={52} style={{letterSpacing: '0.06em', fontWeight: 800}}>
					STIR
				</Chip>
			</Pop>
			<Pop p={wait * (1 - away)} x={800} y={585}>
				<Chip variant="solid" color="#E89B12" size={52} style={{color: INK, letterSpacing: '0.06em', fontWeight: 800}}>
					WAIT
				</Chip>
			</Pop>
			<Pop p={wait * (1 - away)} x={800} y={745}>
				<KitchenTimer size={170} p={run * 0.6} text={mmss(run * 108)} />
			</Pop>
		</AbsoluteFill>
	);
};

