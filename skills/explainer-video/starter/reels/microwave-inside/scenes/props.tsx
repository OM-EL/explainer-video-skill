import React from 'react';
import {useVideoConfig} from 'remotion';
import {E, clamp01, mix, rand, useCue, useKit} from '../../../src/engine';

/* ------------------------------------------------------------ palette */

export const CX = 540;
export const INK = '#0b0c0f';
export const PAPER = '#f4f5f7';
export const GOLD = '#F5B53D';
export const HOT = '#FF6A3D';
export const RED = '#E5322D';
export const ICE = '#8CCBF2';
export const BLUE = '#2563EB';

/* ------------------------------------------------------------ clock */

/**
 * Global time (seconds from frame 0) inside any scene, and the reel's length. The turning bowl and the
 * steam run on it, so the last scene can use `g - total` and land on frame 0's exact phase for the loop.
 */
export const useClock = () => {
	const c = useCue();
	const {durationInFrames, fps} = useVideoConfig();
	return {
		g: (c.frame + c.scene.seqStart) / fps,
		total: durationInFrames / fps,
		gAt: (ref: string) => (c.at(ref) + c.scene.seqStart) / fps,
	};
};

/** turntable speed, rad/s (a real one turns about once every 10–12 s) */
export const SPIN = 0.6;

/* ------------------------------------------------------------ the bowl (scene coordinates of the hook) */

export type BowlGeom = {cx: number; top: number; rx: number; ry: number; wall: number; lip: number; rs: number; band: number};
/** food line y = top; food half-width rx, depth ry; ceramic `wall`; rim `lip` above the food; surface ellipse ry = rs */
export const BOWL: BowlGeom = {cx: 540, top: 1014, rx: 204, ry: 180, wall: 22, lip: 14, rs: 50, band: 48};

/** the camera that frames the cut-open bowl (scene 2) — scenes 3 and 5 draw the section at the same screen spot */
export const SEC_CAM = {x: 540, y: 1090, zoom: 1.75};
export const toScreen = (b: BowlGeom, cam = SEC_CAM): BowlGeom => {
	const k = cam.zoom;
	return {cx: 540 + (b.cx - cam.x) * k, top: 960 + (b.top - cam.y) * k, rx: b.rx * k, ry: b.ry * k, wall: b.wall * k, lip: b.lip * k, rs: b.rs * k, band: b.band * k};
};
export const SEC = toScreen(BOWL);
/** frame 0's framing (the hook starts here and the last scene ends here, for the loop) */
export const FRAME0_CAM = {x: 540, y: 1030, zoom: 1.1};

type Piece = {r: number; a: number; kind: number; s: number};
const PIECES: Piece[] = Array.from({length: 26}, (_, i) => ({
	r: 0.12 + 0.8 * Math.sqrt(rand(i * 3.1 + 1)),
	a: rand(i * 7.7 + 2) * Math.PI * 2,
	kind: Math.floor(rand(i * 5.3 + 3) * 5),
	s: 0.75 + rand(i * 2.9 + 4) * 0.5,
}));
const PIECE_COL = ['#F28A2E', '#6FAE3C', '#F3D9A0', '#7A3A1E', '#4E8F2E'];

/** The stew's surface: a sauce with carrot, peas, potato and beef, turning with the plate. */
const FoodSurface: React.FC<{b: BowlGeom; ang: number; id: string; half?: 'all' | 'back'}> = ({b, ang, id, half = 'all'}) => {
	const pts = PIECES.map((p) => {
		const a = p.a + ang;
		return {...p, x: b.cx + Math.cos(a) * p.r * b.rx * 0.9, y: b.top + Math.sin(a) * p.r * b.rs * 0.86, d: Math.sin(a)};
	})
		.filter((p) => half === 'all' || p.y < b.top - 3)
		.sort((p, q) => p.y - q.y);
	const k = b.rx / 204;
	return (
		<g>
			<defs>
				<radialGradient id={`${id}-sauce`} cx="0.45" cy="0.4" r="0.7">
					<stop offset="0" stopColor="#D8743A" />
					<stop offset="0.7" stopColor="#B9512A" />
					<stop offset="1" stopColor="#8E3A1E" />
				</radialGradient>
				<clipPath id={`${id}-fclip`}>
					{half === 'all' ? <ellipse cx={b.cx} cy={b.top} rx={b.rx} ry={b.rs} /> : <path d={`M ${b.cx - b.rx} ${b.top} A ${b.rx} ${b.rs} 0 0 1 ${b.cx + b.rx} ${b.top} Z`} />}
				</clipPath>
			</defs>
			<g clipPath={`url(#${id}-fclip)`}>
				<rect x={b.cx - b.rx} y={b.top - b.rs} width={b.rx * 2} height={b.rs * 2} fill={`url(#${id}-sauce)`} />
				{pts.map((p, i) => {
					const sz = 13 * p.s * (0.86 + 0.14 * p.d) * k;
					const col = PIECE_COL[p.kind];
					if (p.kind === 1) return <circle key={i} cx={p.x} cy={p.y} r={sz * 0.55} fill={col} stroke="#3f6b1f" strokeWidth={1.5 * k} />;
					if (p.kind === 4) return <ellipse key={i} cx={p.x} cy={p.y} rx={sz * 0.6} ry={sz * 0.25} fill={col} transform={`rotate(${(p.a * 57) % 180} ${p.x} ${p.y})`} />;
					return <rect key={i} x={p.x - sz / 2} y={p.y - sz * 0.32} width={sz} height={sz * 0.64} rx={sz * 0.22} fill={col} stroke="rgba(0,0,0,0.18)" strokeWidth={1.2 * k} />;
				})}
				<ellipse cx={b.cx + b.rx * 0.25} cy={b.top - b.rs * 0.35} rx={b.rx * 0.35} ry={b.rs * 0.22} fill="#fff" opacity={0.16} />
			</g>
		</g>
	);
};

/** Bowl seen from the front and a little above, on the turntable. `drop` slides the front half away (the cut). */
export const BowlFront: React.FC<{b?: BowlGeom; ang: number; id: string; rim?: number; drop?: number}> = ({b = BOWL, ang, id, rim = 0, drop = 0}) => {
	const R = b.rx + b.wall;
	const rimY = b.top - b.lip;
	const rimRy = b.rs + 10;
	const body = `M ${b.cx - R} ${rimY} A ${R} ${rimRy} 0 0 0 ${b.cx + R} ${rimY} L ${b.cx + R} ${b.top} A ${R} ${b.ry + b.wall} 0 0 1 ${b.cx - R} ${b.top} Z`;
	const bandY = rimY + 30;
	const dots = Array.from({length: 16}, (_, k) => {
		const a = (k / 16) * Math.PI * 2 + ang;
		const s = Math.sin(a);
		return {x: b.cx + (R - 8) * Math.cos(a), y: bandY + (rimRy + 6) * s, s};
	}).filter((d) => d.s > 0.04);
	const op = 1 - clamp01(drop);
	return (
		<g>
			<defs>
				<linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stopColor="#CFC8BC" />
					<stop offset="0.55" stopColor="#F7F3EC" />
					<stop offset="0.85" stopColor="#FFFFFF" />
					<stop offset="1" stopColor="#E3DDD2" />
				</linearGradient>
				<linearGradient id={`${id}-inner`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#D9D1C3" />
					<stop offset="1" stopColor="#F3EEE6" />
				</linearGradient>
			</defs>
			{/* inside of the bowl (the back wall shows above the food) */}
			<ellipse cx={b.cx} cy={rimY} rx={R} ry={rimRy} fill={`url(#${id}-inner)`} />
			<g opacity={op} transform={`translate(0 ${drop * 60})`}>
				<FoodSurface b={b} ang={ang} id={`${id}-f`} />
			</g>
			<g opacity={1 - op}>
				<FoodSurface b={b} ang={ang} id={`${id}-fb`} half="back" />
			</g>
			<g opacity={op} transform={`translate(0 ${drop * 60})`}>
				<path d={body} fill={`url(#${id}-body)`} stroke="rgba(90,70,40,0.35)" strokeWidth={2} />
				{/* the blue band and its dots turn with the plate */}
				<path d={`M ${b.cx - R + 4} ${bandY} A ${R - 4} ${rimRy + 6} 0 0 0 ${b.cx + R - 4} ${bandY}`} fill="none" stroke="#2F5E9E" strokeWidth={5} opacity={0.9} />
				{dots.map((d, i) => (
					<ellipse key={i} cx={d.x} cy={d.y + 16} rx={7 * Math.max(0.25, Math.sqrt(d.s))} ry={7} fill="#2F5E9E" opacity={0.9} />
				))}
				<path d={`M ${b.cx + R * 0.55} ${b.top + 40} Q ${b.cx + R * 0.82} ${b.top + 70} ${b.cx + R * 0.7} ${b.top + 150}`} fill="none" stroke="#fff" strokeWidth={10} strokeLinecap="round" opacity={0.7} />
				<rect x={b.cx - 84} y={b.top + b.ry + b.wall - 8} width={168} height={22} rx={8} fill="#D6CFC2" />
				<ellipse cx={b.cx} cy={rimY} rx={R} ry={rimRy} fill="none" stroke="#FFFDF8" strokeWidth={7} />
				<ellipse cx={b.cx} cy={rimY} rx={R - 5} ry={rimRy - 4} fill="none" stroke="rgba(120,100,70,0.25)" strokeWidth={2} />
			</g>
			{drop > 0 && (
				<path d={`M ${b.cx - R} ${rimY} A ${R} ${rimRy} 0 0 1 ${b.cx + R} ${rimY}`} fill="none" stroke="#FFFDF8" strokeWidth={7} opacity={1 - op} />
			)}
			{rim > 0 && (
				<g opacity={clamp01(rim)} style={{filter: `drop-shadow(0 0 14px ${HOT})`}}>
					<ellipse cx={b.cx} cy={rimY} rx={R} ry={rimRy} fill="none" stroke={HOT} strokeWidth={9} />
					<path d={`M ${b.cx - R} ${b.top} A ${R} ${b.ry + b.wall} 0 0 0 ${b.cx + R} ${b.top}`} fill="none" stroke={HOT} strokeWidth={9} />
				</g>
			)}
		</g>
	);
};

/** clip path id helper: the bowl's silhouette (rim ellipse ∪ body) */
export const BowlClip: React.FC<{id: string; b?: BowlGeom}> = ({id, b = BOWL}) => {
	const R = b.rx + b.wall;
	const rimY = b.top - b.lip;
	return (
		<clipPath id={id}>
			<ellipse cx={b.cx} cy={rimY} rx={R} ry={b.rs + 10} />
			<path d={`M ${b.cx - R} ${rimY} L ${b.cx + R} ${rimY} L ${b.cx + R} ${b.top} A ${R} ${b.ry + b.wall} 0 0 1 ${b.cx - R} ${b.top} Z`} />
		</clipPath>
	);
};

/* ------------------------------------------------------------ the cross-section (thermal view) */

const HEAT_STOPS: [number, [number, number, number]][] = [
	[0, [118, 190, 240]],
	[0.22, [190, 226, 248]],
	[0.42, [255, 222, 140]],
	[0.66, [255, 146, 62]],
	[1, [222, 52, 38]],
];
/** 0 = cold (icy blue) … 1 = hot (red), a thermal-camera ramp */
export function heatColor(v: number) {
	const x = clamp01(v);
	for (let i = 1; i < HEAT_STOPS.length; i++) {
		const [o1, c1] = HEAT_STOPS[i];
		const [o0, c0] = HEAT_STOPS[i - 1];
		if (x <= o1) {
			const t = (x - o0) / (o1 - o0);
			return `rgb(${Math.round(mix(c0[0], c1[0], t))},${Math.round(mix(c0[1], c1[1], t))},${Math.round(mix(c0[2], c1[2], t))})`;
		}
	}
	return 'rgb(222,52,38)';
}

const smooth = (x: number) => {
	const t = clamp01(x);
	return t * t * (3 - 2 * t);
};

/**
 * The food shape inset by d: d px below the surface on top, d px in from the sides and bottom. Near the surface
 * the top is flat; deeper in it domes, so the cold middle reads as a core wrapped in hot food, not a layer.
 */
const insetGeom = (b: BowlGeom, d: number) => {
	const a = Math.max(0.5, b.rx - d);
	const yt = b.top + d;
	const yb = Math.max(yt + 0.5, b.top + b.ry - d);
	const ym = yt + (yb - yt) * 0.42 * smooth(d / Math.max(1, b.band * 0.9));
	return {a, yt, yb, ym};
};
export const insetPath = (b: BowlGeom, d: number) => {
	const {a, yt, yb, ym} = insetGeom(b, d);
	const up = Math.max(0.01, ym - yt);
	return `M ${b.cx - a} ${ym} A ${a} ${up} 0 0 1 ${b.cx + a} ${ym} A ${a} ${Math.max(0.5, yb - ym)} 0 0 1 ${b.cx - a} ${ym} Z`;
};
/** a point on the inset boundary; ang 0 = right, 90° = bottom, −90° = top */
export const insetPoint = (b: BowlGeom, d: number, ang: number) => {
	const {a, yt, yb, ym} = insetGeom(b, d);
	const s = Math.sin(ang);
	return {x: b.cx + a * Math.cos(ang), y: ym + (s >= 0 ? yb - ym : ym - yt) * s};
};
/** the middle of the cold core */
export const coreCentre = (b: BowlGeom) => {
	const {ym} = insetGeom(b, b.band);
	return {x: b.cx, y: ym};
};
/** how deep (px from the nearest edge) a point lies in the food */
const depthOf = (b: BowlGeom, x: number, y: number) => {
	let lo = 0;
	let hi = b.ry / 2;
	for (let i = 0; i < 18; i++) {
		const d = (lo + hi) / 2;
		const {a, yt, yb, ym} = insetGeom(b, d);
		const ry = y <= ym ? ym - yt : yb - ym;
		const inside = y >= yt && y <= yb && ry > 0.01 && ((x - b.cx) / a) ** 2 + ((y - ym) / ry) ** 2 <= 1;
		if (inside) lo = d;
		else hi = d;
	}
	return lo;
};
const CRYSTALS = Array.from({length: 26}, (_, i) => ({u: rand(i * 4.3 + 11) * 2 - 1, v: 0.12 + rand(i * 6.1 + 13) * 0.62, s: 0.7 + rand(i * 1.7 + 17) * 0.6, r: rand(i * 9.9 + 19) * 60}));

/**
 * The bowl cut in half, facing us: the ceramic as a white U, the food as a thermal map. `front` is how deep the
 * heat has got (px); `heat` fades the colours in; `ice` shows crystals in the still-cold middle; `back` draws the
 * back half of the rim and the food surface above the cut. `k` scales line widths (1 in the hook's coordinates).
 */
export const BowlSection: React.FC<{b: BowlGeom; k?: number; front: number; heat?: number; ice?: number; back?: number; id: string; ang?: number; coreRing?: number; t?: number}> = ({
	b,
	k = 1,
	front,
	heat = 1,
	ice = 0,
	back = 1,
	id,
	ang = 0,
	coreRing = 0,
	t = 0,
}) => {
	const R = b.rx + b.wall;
	const rimY = b.top - b.lip;
	const rimRy = b.rs + 10 * k;
	const N = 30;
	const dmax = b.ry / 2;
	const soft = Math.max(6 * k, b.band * 0.32);
	const tempAt = (d: number) => {
		const v = d < front ? 1 - 0.32 * (d / Math.max(1, front)) : 0.68 * (1 - smooth((d - front) / soft));
		return v * heat;
	};
	const bands: React.ReactNode[] = [];
	for (let i = 0; i < N; i++) {
		const d = (i / N) * dmax;
		bands.push(<path key={i} d={insetPath(b, d)} fill={heatColor(tempAt(d + dmax / N / 2))} />);
	}
	const cuts = `M ${b.cx - R} ${rimY} L ${b.cx - R} ${b.top} A ${R} ${b.ry + b.wall} 0 0 0 ${b.cx + R} ${b.top} L ${b.cx + R} ${rimY} L ${b.cx + b.rx} ${rimY} L ${b.cx + b.rx} ${b.top} A ${b.rx} ${b.ry} 0 0 1 ${b.cx - b.rx} ${b.top} L ${b.cx - b.rx} ${rimY} Z`;
	const crystals = ice > 0 ? CRYSTALS.map((q) => ({...q, x: b.cx + q.u * b.rx * 0.78, y: b.top + q.v * b.ry})).map((q) => ({...q, d: depthOf(b, q.x, q.y)})) : [];
	return (
		<g>
			{back > 0 && (
				<g opacity={clamp01(back)}>
					<path d={`M ${b.cx - R} ${rimY} A ${R} ${rimRy} 0 0 1 ${b.cx + R} ${rimY} Z`} fill="#E7DFD2" />
					<FoodSurface b={b} ang={ang} id={`${id}-fs`} half="back" />
					<path d={`M ${b.cx - R} ${rimY} A ${R} ${rimRy} 0 0 1 ${b.cx + R} ${rimY}`} fill="none" stroke="#FFFDF8" strokeWidth={7 * k} />
				</g>
			)}
			{bands}
			{crystals.map((q, i) =>
				q.d > front + soft * 0.4 ? (
					<g key={i} transform={`translate(${q.x} ${q.y}) rotate(${q.r + t * 20}) scale(${q.s * k})`} opacity={clamp01(ice) * clamp01((q.d - front - soft * 0.4) / (soft * 0.6))}>
						{[0, 60, 120].map((a) => (
							<line key={a} x1={-9} y1={0} x2={9} y2={0} stroke="#fff" strokeWidth={3} strokeLinecap="round" transform={`rotate(${a})`} />
						))}
						<circle r={2.5} fill="#E6F6FF" />
					</g>
				) : null,
			)}
			{coreRing > 0 && (
				<path
					d={insetPath(b, Math.min(dmax * 0.92, front + soft * 0.35))}
					fill="none"
					stroke={BLUE}
					strokeWidth={5 * k}
					strokeDasharray={`${14 * k} ${10 * k}`}
					strokeDashoffset={-t * 40 * k}
					opacity={clamp01(coreRing)}
				/>
			)}
			{/* the cut ceramic */}
			<path d={cuts} fill="#F4F0E8" stroke="rgba(70,55,35,0.55)" strokeWidth={2.5 * k} strokeLinejoin="round" />
			<path d={`M ${b.cx - b.rx} ${b.top} A ${b.rx} ${b.ry} 0 0 0 ${b.cx + b.rx} ${b.top}`} fill="none" stroke="rgba(70,55,35,0.35)" strokeWidth={2 * k} />
			<rect x={b.cx - 84 * k} y={b.top + b.ry + b.wall - 8 * k} width={168 * k} height={22 * k} rx={8 * k} fill="#E3DCCF" stroke="rgba(70,55,35,0.4)" strokeWidth={2 * k} />
			<line x1={b.cx - b.rx} y1={b.top} x2={b.cx + b.rx} y2={b.top} stroke="rgba(255,255,255,0.65)" strokeWidth={2 * k} />
		</g>
	);
};

/* ------------------------------------------------------------ steam */

const WISPS = Array.from({length: 7}, (_, i) => ({x: -150 + i * 50 + (rand(i * 3.3) - 0.5) * 30, ph: rand(i * 8.1 + 5), w: 0.8 + rand(i * 2.2) * 0.5}));

/** Soft steam rising from (x, y), spread `spread` px wide; `t` is the clock it runs on. */
export const Steam: React.FC<{x: number; y: number; t: number; amount?: number; spread?: number; k?: number; id: string; color?: string}> = ({x, y, t, amount = 1, spread = 1, k = 1, id, color = '#ffffff'}) => (
	<g style={{filter: `blur(${7 * k}px)`}} opacity={clamp01(amount)}>
		{WISPS.map((w, i) => {
			const ph = (((t * 0.32 + w.ph) % 1) + 1) % 1;
			const x0 = x + w.x * spread * k;
			const y0 = y - ph * 150 * k;
			const sway = Math.sin(t * 1.3 + i * 1.7) * 16 * k;
			const h = 230 * k;
			return (
				<path
					key={`${id}${i}`}
					d={`M ${x0} ${y0} C ${x0 + 30 * k + sway} ${y0 - h * 0.3}, ${x0 - 34 * k - sway} ${y0 - h * 0.6}, ${x0 + sway * 0.6} ${y0 - h}`}
					fill="none"
					stroke={color}
					strokeWidth={22 * w.w * k}
					strokeLinecap="round"
					opacity={0.62 * Math.sin(Math.PI * ph)}
				/>
			);
		})}
	</g>
);

/* ------------------------------------------------------------ the microwave interior (frame 0) */

/** Looking into a lit microwave: warm walls, a ceiling light, the glass turntable. Scene coordinates 1080 × 1920. */
export const Interior: React.FC<{id: string; glow?: number}> = ({id, glow = 0}) => (
	<g>
		<defs>
			<linearGradient id={`${id}-back`} x1="0" y1="0" x2="1" y2="1">
				<stop offset="0" stopColor="#F3C766" />
				<stop offset="0.6" stopColor="#F7D27A" />
				<stop offset="1" stopColor="#E9B04F" />
			</linearGradient>
			<linearGradient id={`${id}-ceil`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#F9E3A6" />
				<stop offset="1" stopColor="#F6D48A" />
			</linearGradient>
			<linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#E2A84C" />
				<stop offset="1" stopColor="#F0C063" />
			</linearGradient>
			<radialGradient id={`${id}-bulb`} cx="0.76" cy="0.25" r="0.55">
				<stop offset="0" stopColor="#FFF7DC" stopOpacity="0.9" />
				<stop offset="0.45" stopColor="#FFF2C8" stopOpacity="0.25" />
				<stop offset="1" stopColor="#FFF2C8" stopOpacity="0" />
			</radialGradient>
			<radialGradient id={`${id}-plate`} cx="0.5" cy="0.4" r="0.6">
				<stop offset="0" stopColor="#ffffff" stopOpacity="0.18" />
				<stop offset="0.8" stopColor="#ffffff" stopOpacity="0.32" />
				<stop offset="1" stopColor="#ffffff" stopOpacity="0.55" />
			</radialGradient>
			<pattern id={`${id}-vent`} width={16} height={16} patternUnits="userSpaceOnUse">
				<circle cx={8} cy={8} r={3.6} fill="#8A6220" opacity={0.45} />
			</pattern>
		</defs>
		{/* ceiling, walls, floor, back wall */}
		<polygon points="0,0 1080,0 1080,464 930,560 150,560 0,464" fill={`url(#${id}-ceil)`} />
		<polygon points="0,464 150,560 150,1060 0,1156" fill="#E0A647" />
		<polygon points="1080,464 930,560 930,1060 1080,1156" fill="#EDB956" />
		<polygon points="0,1156 150,1060 930,1060 1080,1156 1080,1920 0,1920" fill={`url(#${id}-floor)`} />
		<rect x={150} y={560} width={780} height={500} fill={`url(#${id}-back)`} />
		{/* edges of the cavity */}
		<g stroke="rgba(150,95,20,0.28)" strokeWidth={3} fill="none">
			<rect x={150} y={560} width={780} height={500} />
			<line x1={0} y1={464} x2={150} y2={560} />
			<line x1={1080} y1={464} x2={930} y2={560} />
			<line x1={0} y1={1156} x2={150} y2={1060} />
			<line x1={1080} y1={1156} x2={930} y2={1060} />
		</g>
		{/* vent holes on the back wall, the waveguide cover on the right wall */}
		<rect x={700} y={610} width={180} height={120} fill={`url(#${id}-vent)`} />
		<polygon points="958,640 1040,600 1040,800 958,790" fill="#D9C7A4" stroke="rgba(120,90,40,0.3)" strokeWidth={2} />
		{/* the ceiling light */}
		<polygon points="720,500 880,500 900,536 700,536" fill="#FFF8E2" stroke="rgba(160,120,40,0.35)" strokeWidth={2} />
		<rect x={0} y={0} width={1080} height={1920} fill={`url(#${id}-bulb)`} />
		{/* the glass turntable on its roller ring */}
		<ellipse cx={540} cy={1262} rx={300} ry={82} fill="none" stroke="rgba(110,70,20,0.22)" strokeWidth={6} />
		<ellipse cx={540} cy={1252} rx={440} ry={128} fill="rgba(120,75,20,0.16)" />
		<ellipse cx={540} cy={1240} rx={430} ry={122} fill={`url(#${id}-plate)`} stroke="rgba(255,255,255,0.85)" strokeWidth={5} />
		<ellipse cx={540} cy={1240} rx={380} ry={104} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={3} />
		<path d="M 180 1210 Q 300 1150 480 1135" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.55} />
		{/* the bowl's shadow on the glass */}
		<ellipse cx={555} cy={1236} rx={210} ry={34} fill="rgba(90,55,15,0.28)" />
		{glow > 0 && <rect x={0} y={0} width={1080} height={1920} fill="#FFF4D2" opacity={0.22 * clamp01(glow)} />}
	</g>
);

/** The door's metal mesh, sharp at the frame edges (we look through it), clear in the middle. Screen space. */
export const DoorMesh: React.FC<{id: string; p?: number}> = ({id, p = 1}) => (
	<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', left: 0, top: 0, opacity: p}}>
		<defs>
			<pattern id={`${id}-holes`} width={22} height={22} patternUnits="userSpaceOnUse">
				<circle cx={11} cy={11} r={5.2} fill="#17120c" />
			</pattern>
			<radialGradient id={`${id}-fade`} cx="0.5" cy="0.5" r="0.75">
				<stop offset="0.63" stopColor="#000" />
				<stop offset="0.74" stopColor="#fff" />
			</radialGradient>
			<mask id={`${id}-mask`}>
				<rect width={1080} height={1920} fill={`url(#${id}-fade)`} />
			</mask>
		</defs>
		<rect width={1080} height={1920} fill={`url(#${id}-holes)`} mask={`url(#${id}-mask)`} opacity={0.5} />
		<rect x={0} y={0} width={1080} height={1920} fill="none" stroke="#120e09" strokeWidth={34} rx={0} />
		<rect x={17} y={17} width={1046} height={1886} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={3} rx={26} />
	</svg>
);

/* ------------------------------------------------------------ microwaves and molecules */

/**
 * A travelling wave (a sine squiggle with an arrowhead) from (x0, y0) toward (x1, y1). `grow` draws it on from the
 * start; the part after `fadeAt` (0–1 along the path) fades out, as the wave's power is used up in the food.
 */
export const Squiggle: React.FC<{x0: number; y0: number; x1: number; y1: number; grow: number; fadeAt?: number; phase: number; amp?: number; wl?: number; width?: number; color?: string; head?: boolean}> = ({
	x0,
	y0,
	x1,
	y1,
	grow,
	fadeAt = 1,
	phase,
	amp = 14,
	wl = 46,
	width = 6,
	color = GOLD,
	head = true,
}) => {
	if (grow <= 0) return null;
	const L = Math.hypot(x1 - x0, y1 - y0);
	const ux = (x1 - x0) / L;
	const uy = (y1 - y0) / L;
	const nx = -uy;
	const ny = ux;
	const segs = 46;
	const end = clamp01(grow);
	const lines: React.ReactNode[] = [];
	let px = x0;
	let py = y0;
	for (let i = 1; i <= segs; i++) {
		const f = (i / segs) * end;
		const s = f * L;
		const off = Math.sin((s / wl) * Math.PI * 2 - phase) * amp * Math.min(1, s / 40);
		const x = x0 + ux * s + nx * off;
		const y = y0 + uy * s + ny * off;
		const op = f < fadeAt ? 1 : clamp01(1 - (f - fadeAt) / Math.max(0.001, 1 - fadeAt));
		lines.push(<line key={i} x1={px} y1={py} x2={x} y2={y} stroke={color} strokeWidth={width} strokeLinecap="round" opacity={op} />);
		px = x;
		py = y;
	}
	const showHead = head && fadeAt >= 0.999;
	const hx = x0 + ux * L * end;
	const hy = y0 + uy * L * end;
	return (
		<g style={{filter: `drop-shadow(0 0 8px ${color})`}}>
			{lines}
			{showHead && <path d={`M ${hx - ux * 22 + nx * 14} ${hy - uy * 22 + ny * 14} L ${hx} ${hy} L ${hx - ux * 22 - nx * 14} ${hy - uy * 22 - ny * 14}`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />}
		</g>
	);
};

/** A water molecule: red oxygen, two white hydrogens at 104.5°. `ang` in degrees (0 = hydrogens pointing down). */
export const Water: React.FC<{x: number; y: number; ang: number; s?: number; glow?: number; ghost?: number}> = ({x, y, ang, s = 1, glow = 0, ghost = 0}) => {
	const half = (104.5 / 2) * (Math.PI / 180);
	const L = 50;
	const h1 = {x: Math.sin(half) * L, y: Math.cos(half) * L};
	const h2 = {x: -Math.sin(half) * L, y: Math.cos(half) * L};
	const one = (a: number, op: number, key: string) => (
		<g key={key} transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} opacity={op}>
			<line x1={0} y1={0} x2={h1.x} y2={h1.y} stroke="#cfd4dc" strokeWidth={12} strokeLinecap="round" />
			<line x1={0} y1={0} x2={h2.x} y2={h2.y} stroke="#cfd4dc" strokeWidth={12} strokeLinecap="round" />
			<circle cx={h1.x} cy={h1.y} r={20} fill="#F4F5F7" />
			<circle cx={h2.x} cy={h2.y} r={20} fill="#F4F5F7" />
			<circle cx={h1.x - 6} cy={h1.y - 6} r={6} fill="#fff" />
			<circle cx={h2.x - 6} cy={h2.y - 6} r={6} fill="#fff" />
			<circle cx={0} cy={0} r={34} fill="#E5484D" />
			<circle cx={-10} cy={-12} r={11} fill="#FF8A8D" opacity={0.75} />
		</g>
	);
	return (
		<g>
			{glow > 0 && <circle cx={x} cy={y + 14 * s} r={95 * s} fill={HOT} opacity={0.32 * clamp01(glow)} style={{filter: 'blur(18px)'}} />}
			{ghost > 0 && one(ang - 30, 0.22 * ghost, 'a')}
			{ghost > 0 && one(ang + 30, 0.22 * ghost, 'b')}
			{one(ang, 1, 'm')}
		</g>
	);
};

/* ------------------------------------------------------------ a generic frozen-meal box (back panel) */

const Pictogram: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => (
	<g transform={`translate(${x} ${y}) scale(${s})`}>
		<rect x={0} y={0} width={70} height={46} rx={6} fill="none" stroke="#1d1d1f" strokeWidth={4} />
		<rect x={7} y={7} width={40} height={32} rx={3} fill="none" stroke="#1d1d1f" strokeWidth={3} />
		<circle cx={58} cy={14} r={3.5} fill="#1d1d1f" />
		<circle cx={58} cy={27} r={3.5} fill="#1d1d1f" />
	</g>
);

/** The back of an unbranded frozen meal: cooking instructions, the last step marked as it's said. */
export const FrozenBox: React.FC<{w?: number; mark: number; glowStep?: number}> = ({w = 660, mark, glowStep = 0}) => {
	const {fonts} = useKit();
	const steps: [string, string][] = [
		['1', 'Pierce film. Cook on HIGH 3 min.'],
		['2', 'Peel back film and stir.'],
		['3', 'Cook on HIGH 1½ min.'],
	];
	return (
		<div style={{position: 'relative', width: w, fontFamily: fonts.ui}}>
			{/* the top flap and side give it depth */}
			<div style={{position: 'absolute', left: 14, top: -26, width: w - 6, height: 30, background: '#9E1F24', transform: 'skewX(-28deg)', transformOrigin: '0 100%', borderRadius: '6px 6px 0 0'}} />
			<div style={{position: 'absolute', right: -30, top: -12, width: 32, height: '100%', background: '#7F171B', transform: 'skewY(-28deg)', transformOrigin: '0 0', borderRadius: '0 6px 6px 0'}} />
			<div style={{position: 'relative', background: '#C4262C', borderRadius: 10, padding: 22, boxShadow: '0 30px 70px rgba(30,20,10,0.28)'}}>
				<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', color: '#fff', padding: '4px 6px 18px'}}>
					<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 34, letterSpacing: '0.04em'}}>BEEF STEW</div>
					<div style={{fontWeight: 600, fontSize: 24, opacity: 0.85}}>keep frozen · 400 g</div>
				</div>
				<div style={{background: '#fffdf8', borderRadius: 8, padding: '0 0 22px', overflow: 'hidden'}}>
					<div style={{background: '#1d1d1f', color: '#fff', fontWeight: 800, fontSize: 26, letterSpacing: '0.14em', padding: '12px 22px'}}>COOKING INSTRUCTIONS</div>
					<div style={{display: 'flex', alignItems: 'center', gap: 16, padding: '18px 22px 6px'}}>
						<svg width={74} height={50} style={{overflow: 'visible'}}>
							<Pictogram x={2} y={2} />
						</svg>
						<div style={{fontWeight: 800, fontSize: 30, color: '#1d1d1f'}}>MICROWAVE</div>
					</div>
					{steps.map(([n, s]) => (
						<div key={n} style={{display: 'flex', gap: 14, padding: '8px 22px', fontSize: 30, color: '#2a2a2e', fontWeight: 500}}>
							<span style={{fontWeight: 800, width: 22}}>{n}</span>
							<span>{s}</span>
						</div>
					))}
					<div style={{display: 'flex', gap: 14, padding: '10px 22px 4px', fontSize: 42, color: '#111', fontWeight: 800, alignItems: 'baseline'}}>
						<span style={{fontSize: 30, width: 22}}>4</span>
						<span style={{textShadow: glowStep > 0 ? `0 0 ${18 * glowStep}px rgba(250,204,21,${0.9 * glowStep})` : undefined}}>
							<HighlightText p={mark}>LET STAND 3 MIN.</HighlightText>
						</span>
					</div>
					<div style={{padding: '12px 22px 0', fontSize: 23, color: '#6a6a70'}}>Check it is piping hot all the way through.</div>
				</div>
				<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', padding: '18px 6px 0'}}>
					<div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
						{[220, 180, 200].map((ww, i) => (
							<div key={i} style={{width: ww, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.45)'}} />
						))}
					</div>
					<svg width={170} height={64}>
						<rect width={170} height={64} rx={4} fill="#fff" />
						{Array.from({length: 34}, (_, i) => (
							<rect key={i} x={10 + i * 4.4} y={8} width={rand(i * 3.7) > 0.5 ? 3 : 1.6} height={48} fill="#111" />
						))}
					</svg>
				</div>
			</div>
		</div>
	);
};

/** A yellow marker sweeping across the words (like a highlighter on the box). */
const HighlightText: React.FC<{p: number; children: React.ReactNode}> = ({p, children}) => (
	<span
		style={{
			backgroundImage: 'linear-gradient(rgba(250,204,21,0.85), rgba(250,204,21,0.85))',
			backgroundRepeat: 'no-repeat',
			backgroundSize: `${clamp01(p) * 100}% 0.92em`,
			backgroundPosition: '0 60%',
			padding: '0 0.12em',
			borderRadius: 6,
		}}
	>
		{children}
	</span>
);

/* ------------------------------------------------------------ a kitchen timer */

/** A white kitchen timer: a dial whose hand sweeps `p` of a turn, and the time in mono. */
export const KitchenTimer: React.FC<{size?: number; p: number; text: string; accent?: string; label?: string}> = ({size = 220, p, text, accent = '#E5484D', label}) => {
	const {fonts} = useKit();
	const r = size / 2;
	const a = p * Math.PI * 2 - Math.PI / 2;
	return (
		<div style={{position: 'relative', width: size, height: size + (label ? 50 : 0)}}>
			<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{overflow: 'visible'}}>
				<rect x={r - 16} y={-14} width={32} height={22} rx={6} fill="#cfd3da" />
				<circle cx={r} cy={r} r={r - 4} fill="#fff" stroke="#d9dde3" strokeWidth={6} style={{filter: 'drop-shadow(0 18px 30px rgba(20,20,30,0.22))'}} />
				{p > 0 && <path d={`M ${r} ${r} L ${r} ${18} A ${r - 18} ${r - 18} 0 ${p > 0.5 ? 1 : 0} 1 ${r + Math.cos(a) * (r - 18)} ${r + Math.sin(a) * (r - 18)} Z`} fill={accent} opacity={0.22} />}
				{Array.from({length: 12}, (_, i) => {
					const t = (i / 12) * Math.PI * 2;
					return <line key={i} x1={r + Math.cos(t) * (r - 16)} y1={r + Math.sin(t) * (r - 16)} x2={r + Math.cos(t) * (r - 30)} y2={r + Math.sin(t) * (r - 30)} stroke="#8a9099" strokeWidth={4} strokeLinecap="round" />;
				})}
				<line x1={r} y1={r} x2={r + Math.cos(a) * (r - 34)} y2={r + Math.sin(a) * (r - 34)} stroke={accent} strokeWidth={8} strokeLinecap="round" />
				<circle cx={r} cy={r} r={10} fill={accent} />
			</svg>
			<div style={{position: 'absolute', left: 0, right: 0, top: r + size * 0.12, textAlign: 'center', fontFamily: fonts.mono, fontWeight: 800, fontSize: size * 0.2, color: '#1d1d1f', fontVariantNumeric: 'tabular-nums'}}>{text}</div>
			{label && <div style={{position: 'absolute', left: -40, right: -40, top: size + 10, textAlign: 'center', fontFamily: fonts.caption, fontWeight: 800, fontSize: 30, letterSpacing: '0.12em', color: '#1d1d1f'}}>{label}</div>}
		</div>
	);
};

/* ------------------------------------------------------------ top view into the oven */

/** Hot-spot grid: neighbouring antinodes sit half a wavelength (≈ 6 cm) apart. Spacing in px. */
export const SPOT = {cx: 540, cy: 990, s: 163};
export const spotCentres = () => {
	const out: {x: number; y: number; v: number; i: number; j: number}[] = [];
	for (let j = -2; j <= 2; j++)
		for (let i = -3; i <= 2; i++) {
			const x = SPOT.cx + (i + 0.5) * SPOT.s;
			const y = SPOT.cy + (j - 0.5) * SPOT.s;
			const v = 0.55 + 0.45 * rand(i * 7.3 + j * 13.1 + 40);
			out.push({x, y, v: (j === -1 && (i === -1 || i === 0)) ? 1 : v, i, j});
		}
	return out;
};

/** Looking down into the oven: the warm floor, the glass plate (turning), a bowl riding on it. */
export const OvenTop: React.FC<{id: string; plateAng: number; t: number; ring?: number}> = ({id, plateAng, t, ring = 0}) => {
	const P = {x: 540, y: 990, r: 392};
	const bowlR = 168;
	const ba = plateAng - Math.PI / 2;
	const bx = P.x + Math.cos(ba) * bowlR;
	const by = P.y + Math.sin(ba) * bowlR;
	const tb: BowlGeom = {cx: 0, top: 0, rx: 100, ry: 100, wall: 18, lip: 0, rs: 100, band: 0};
	return (
		<g>
			<defs>
				<radialGradient id={`${id}-fl`} cx="0.62" cy="0.3" r="0.8">
					<stop offset="0" stopColor="#FBDC92" />
					<stop offset="0.6" stopColor="#F0C063" />
					<stop offset="1" stopColor="#DFA346" />
				</radialGradient>
				<radialGradient id={`${id}-glass`} cx="0.5" cy="0.5" r="0.5">
					<stop offset="0" stopColor="#fff" stopOpacity="0.1" />
					<stop offset="0.86" stopColor="#fff" stopOpacity="0.26" />
					<stop offset="1" stopColor="#fff" stopOpacity="0.6" />
				</radialGradient>
			</defs>
			{/* walls seen from above, then the floor */}
			<rect x={40} y={490} width={1000} height={1000} rx={18} fill="#D99B3E" />
			<polygon points="40,490 1040,490 990,540 90,540" fill="#F2CB78" />
			<polygon points="40,490 90,540 90,1440 40,1490" fill="#E2AA4E" />
			<polygon points="1040,490 990,540 990,1440 1040,1490" fill="#EDBB5E" />
			<polygon points="40,1490 90,1440 990,1440 1040,1490" fill="#D2913A" />
			<rect x={90} y={540} width={900} height={900} fill={`url(#${id}-fl)`} />
			{/* roller ring and the plate */}
			<circle cx={P.x} cy={P.y} r={250} fill="none" stroke="rgba(110,70,20,0.22)" strokeWidth={7} strokeDasharray="4 30" />
			<g transform={`rotate(${(plateAng * 180) / Math.PI} ${P.x} ${P.y})`}>
				<circle cx={P.x + 10} cy={P.y + 14} r={P.r} fill="rgba(110,70,20,0.18)" />
				<circle cx={P.x} cy={P.y} r={P.r} fill={`url(#${id}-glass)`} stroke="rgba(255,255,255,0.9)" strokeWidth={6} />
				<circle cx={P.x} cy={P.y} r={P.r - 48} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={4} />
				<circle cx={P.x} cy={P.y} r={26} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={4} />
				{/* a moulded mark on the glass so the turn reads */}
				<path d={`M ${P.x - 40} ${P.y + P.r - 26} L ${P.x + 40} ${P.y + P.r - 26}`} stroke="rgba(255,255,255,0.75)" strokeWidth={8} strokeLinecap="round" />
				<path d={`M ${P.x - 120} ${P.y - P.r + 60} Q ${P.x} ${P.y - P.r + 20} ${P.x + 120} ${P.y - P.r + 60}`} fill="none" stroke="#fff" strokeWidth={6} opacity={0.5} strokeLinecap="round" />
			</g>
			{ring > 0 && <circle cx={P.x} cy={P.y} r={P.r + 14} fill="none" stroke={BLUE} strokeWidth={7} opacity={clamp01(ring)} strokeDasharray={`${2 * Math.PI * (P.r + 14) * clamp01(ring)} 4000`} transform={`rotate(-90 ${P.x} ${P.y})`} />}
			{/* the bowl, from above */}
			<g transform={`translate(${bx} ${by})`}>
				<circle cx={8} cy={12} r={124} fill="rgba(90,55,15,0.25)" />
				<circle r={122} fill="#F7F3EC" stroke="rgba(90,70,40,0.35)" strokeWidth={2} />
				<circle r={104} fill="#E9E1D3" />
				<g transform={`rotate(${(plateAng * 180) / Math.PI})`}>
					<TopFood g={tb} />
				</g>
				<circle r={122} fill="none" stroke="#2F5E9E" strokeWidth={5} opacity={0.85} />
			</g>
			<Steam x={bx} y={by - 10} t={t} amount={0.5} spread={0.6} k={0.7} id={`${id}-st`} />
		</g>
	);
};

const TopFood: React.FC<{g: BowlGeom}> = () => (
	<g>
		<circle r={96} fill="#B9512A" />
		<circle r={70} cx={-8} cy={-8} fill="#C9622F" />
		{PIECES.map((p, i) => {
			const x = Math.cos(p.a) * p.r * 86;
			const y = Math.sin(p.a) * p.r * 86;
			const sz = 14 * p.s;
			const col = PIECE_COL[p.kind];
			if (p.kind === 1) return <circle key={i} cx={x} cy={y} r={sz * 0.5} fill={col} stroke="#3f6b1f" strokeWidth={1.5} />;
			return <rect key={i} x={x - sz / 2} y={y - sz / 2} width={sz} height={sz * 0.8} rx={sz * 0.25} fill={col} stroke="rgba(0,0,0,0.18)" strokeWidth={1.2} transform={`rotate(${(p.a * 57) % 90} ${x} ${y})`} />;
		})}
	</g>
);

/** The hot spots, fixed in space while the plate turns under them. */
export const HotSpots: React.FC<{id: string; p: number; hot?: number; t: number}> = ({id, p, hot = 0, t}) => {
	if (p <= 0) return null;
	return (
		<g>
			<defs>
				<radialGradient id={`${id}-blob`}>
					<stop offset="0" stopColor="#FF3B1F" stopOpacity="0.95" />
					<stop offset="0.45" stopColor="#FF6A3D" stopOpacity="0.55" />
					<stop offset="1" stopColor="#FF8A3D" stopOpacity="0" />
				</radialGradient>
				<clipPath id={`${id}-floor`}>
					<rect x={90} y={540} width={900} height={900} />
				</clipPath>
			</defs>
			<g clipPath={`url(#${id}-floor)`}>
				{spotCentres().map((s, i) => {
					const appear = clamp01(p * 1.6 - (i % 7) * 0.08);
					const pulse = 1 + 0.06 * Math.sin(t * 5 + i) + hot * 0.18;
					const r = 78 * s.v * pulse * mix(0.3, 1, E.out(appear));
					return <circle key={i} cx={s.x} cy={s.y} r={r} fill={`url(#${id}-blob)`} opacity={appear * (0.7 + 0.3 * hot)} style={{mixBlendMode: 'multiply'}} />;
				})}
			</g>
		</g>
	);
};

/* ------------------------------------------------------------ a spoon */

/** A steel spoon dipped into the food at (x, y), handle out to the upper left. */
export const Spoon: React.FC<{x: number; y: number; ang?: number; p?: number}> = ({x, y, ang = -38, p = 1}) => (
	<g transform={`translate(${x} ${y}) rotate(${ang})`} opacity={clamp01(p * 2)}>
		<defs>
			<linearGradient id="spoon-metal" x1="0" y1="0" x2="1" y2="0">
				<stop offset="0" stopColor="#8E959F" />
				<stop offset="0.45" stopColor="#F2F4F7" />
				<stop offset="1" stopColor="#A9B0BA" />
			</linearGradient>
		</defs>
		<path d="M -11 0 L -15 -330 Q 0 -350 15 -330 L 11 0 Z" fill="url(#spoon-metal)" stroke="#6f7680" strokeWidth={2} />
		<ellipse cx={0} cy={6} rx={24} ry={12} fill="#9a4426" opacity={0.85} />
	</g>
);
