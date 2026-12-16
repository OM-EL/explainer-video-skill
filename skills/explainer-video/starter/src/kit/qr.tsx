import QRCode from 'qrcode';
import React, {useMemo} from 'react';
import {E, clamp01, mix, prog, rand} from '../engine/motion';
import {useKit} from './ui';

type Matrix = {size: number; data: Uint8Array; reserved: Uint8Array; version: number};
const cache = new Map<string, Matrix>();
export function qrMatrix(text: string, ecc: 'L' | 'M' | 'Q' | 'H' = 'H'): Matrix {
	const k = `${ecc}|${text}`;
	let m = cache.get(k);
	if (!m) {
		const q = QRCode.create(text, {errorCorrectionLevel: ecc});
		m = {size: q.modules.size, data: q.modules.data, reserved: q.modules.reservedBit, version: q.version};
		cache.set(k, m);
	}
	return m;
}

export type QRRegion = 'finder' | 'timing' | 'align' | 'format' | 'data';
export function moduleRegion(m: Matrix, r: number, c: number): QRRegion {
	const s = m.size;
	const inFinder = (r < 8 && c < 8) || (r < 8 && c >= s - 8) || (r >= s - 8 && c < 8);
	if (inFinder) return 'finder';
	if (!m.reserved[r * s + c]) return 'data';
	if (r === 6 || c === 6) return 'timing';
	if (r === 8 || c === 8 || (m.version >= 7 && (r < 6 || c < 6))) return 'format';
	return 'align';
}

/** A tear line from the bottom edge to the right edge, jagged like ripped paper (module units). */
export function tearLine(size: number, a = 0.5, b = 0.42, seed = 3): [number, number][] {
	const pts: [number, number][] = [];
	const n = 14;
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const x = mix(size * a, size, t);
		const y = mix(size, size * b, t);
		const j = i === 0 || i === n ? 0 : (rand(seed + i) - 0.5) * 2.2;
		pts.push([x + j * 0.6, y + j]);
	}
	return pts;
}

function inTorn(x: number, y: number, line: [number, number][], size: number) {
	// the torn piece is the bottom-right side of the line
	for (let i = 0; i < line.length - 1; i++) {
		const [x1, y1] = line[i];
		const [x2, y2] = line[i + 1];
		if (x >= Math.min(x1, x2) - 0.001 && x <= Math.max(x1, x2) + 0.001) {
			const t = (x - x1) / Math.max(0.0001, x2 - x1);
			const ly = y1 + (y2 - y1) * t;
			return y > ly;
		}
	}
	return x > line[line.length - 1][0] && y > line[line.length - 1][1] && x <= size;
}

/**
 * A real, scannable QR code (encoded by the `qrcode` library), with the parts a phone
 * relies on made visible: finder squares, timing rows, the data, a torn corner and the
 * error correction that rebuilds it.
 */
export const QR: React.FC<{
	text: string;
	ecc?: 'L' | 'M' | 'Q' | 'H';
	px?: number;
	quiet?: number;
	dark?: string;
	light?: string;
	reveal?: number;
	finders?: number;
	timing?: number;
	data?: number;
	tear?: {p: number; fall?: number; a?: number; b?: number};
	repair?: number;
	/** dashed outlines where torn squares used to be (0→1) */
	ghost?: number;
	/** glow on the squares that survived (0→1) */
	keptGlow?: number;
	/** a logo badge over the centre: lift (0→1) shows the covered squares, repair fills them */
	logo?: {modules: number; content: React.ReactNode; lift?: number; repair?: number; bg?: string; p?: number};
	dots?: boolean;
	style?: React.CSSProperties;
}> = ({text, ecc = 'H', px = 26, quiet = 2, dark = '#0b0b0d', light = '#ffffff', reveal = 1, finders = 0, timing = 0, data = 0, tear, repair = 0, ghost = 0, keptGlow = 0, logo, dots, style}) => {
	const {pal} = useKit();
	const m = useMemo(() => qrMatrix(text, ecc), [text, ecc]);
	const s = m.size;
	const W = (s + quiet * 2) * px;
	const line = useMemo(() => tearLine(s, tear?.a, tear?.b), [s, tear?.a, tear?.b]);
	const tearP = tear ? clamp01(tear.p) : 0;
	const fall = tear?.fall ?? 0;
	const accent = pal.accent;
	const warm = pal.warm;
	const kept: React.ReactNode[] = [];
	const torn: React.ReactNode[] = [];
	const ghosts: React.ReactNode[] = [];
	const outlines: React.ReactNode[] = [];
	const covered: React.ReactNode[] = [];
	const coveredFill: React.ReactNode[] = [];
	const lo = logo ? Math.floor((s - logo.modules) / 2) : -1;
	const hi = logo ? lo + logo.modules : -1;
	for (let r = 0; r < s; r++)
		for (let c = 0; c < s; c++) {
			const on = m.data[r * s + c];
			const reg = moduleRegion(m, r, c);
			const order = (r + c) / (2 * s);
			const vis = clamp01((reveal - order * 0.7) / 0.3);
			if (vis <= 0) continue;
			const isTorn = tear && tearP > 0 && inTorn(c + 0.5, r + 0.5, line, s);
			const isCovered = logo && r >= lo && r < hi && c >= lo && c < hi;
			if (!on) continue;
			let fill = dark;
			if (reg === 'finder' && finders > 0) fill = mixColor(dark, warm, finders);
			if (reg === 'timing' && timing > 0) fill = mixColor(dark, accent, timing);
			if (reg === 'data' && data > 0) fill = mixColor(dark, accent, data * 0.7);
			const x = (c + quiet) * px;
			const y = (r + quiet) * px;
			const el = dots ? (
				<circle key={`${r}-${c}`} cx={x + px / 2} cy={y + px / 2} r={px * 0.46 * vis} fill={fill} />
			) : (
				<rect key={`${r}-${c}`} x={x + (px * (1 - vis)) / 2} y={y + (px * (1 - vis)) / 2} width={px * vis + 0.6} height={px * vis + 0.6} rx={px * 0.12} fill={fill} />
			);
			if (isCovered) {
				coveredFill.push(el);
				const lift = logo!.lift ?? 0;
				const rp = clamp01(((logo!.repair ?? 0) - rand(r * 17 + c) * 0.5) / 0.5);
				covered.push(
					<rect key={`c${r}-${c}`} x={x + px * 0.08} y={y + px * 0.08} width={px * 0.84} height={px * 0.84} rx={px * 0.18} fill={rp > 0 ? accent : 'none'} fillOpacity={rp} stroke={rp > 0.5 ? accent : pal.danger} strokeWidth={2.5} strokeDasharray={rp > 0.5 ? undefined : '5 4'} opacity={clamp01(lift * 2)} />,
				);
			} else if (isTorn) {
				torn.push(el);
				if (repair > 0) {
					const q = clamp01((repair - rand(r * 31 + c) * 0.5) / 0.5);
					ghosts.push(<rect key={`g${r}-${c}`} x={x + px * 0.1} y={y + px * 0.1} width={px * 0.8} height={px * 0.8} rx={px * 0.2} fill={accent} opacity={q * 0.95} />);
				}
				if (ghost > 0) {
					const q = clamp01((ghost - rand(r * 13 + c) * 0.4) / 0.6);
					outlines.push(<rect key={`o${r}-${c}`} x={x + px * 0.12} y={y + px * 0.12} width={px * 0.76} height={px * 0.76} rx={px * 0.16} fill="none" stroke={warm} strokeWidth={2.2} strokeDasharray="4 4" opacity={q * 0.9} />);
				}
			} else kept.push(el);
		}
	const toPx = ([x, y]: [number, number]) => `${(x + quiet) * px},${(y + quiet) * px}`;
	const keptPoly = tear && tearP > 0 ? [`0,0`, `${W},0`, `${W},${(line[line.length - 1][1] + quiet) * px}`, ...[...line].reverse().map(toPx), `${(line[0][0] + quiet) * px},${W}`, `0,${W}`].join(' ') : null;
	const tornPoly = [...line.map(toPx), `${W},${(line[line.length - 1][1] + quiet) * px}`, `${W},${W}`, `${(line[0][0] + quiet) * px},${W}`].join(' ');
	const fallA = prog(fall, 0, 1, E.in);
	return (
		<svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} style={{overflow: 'visible', ...style}}>
			<defs>
				<filter id="qrshadow" x="-20%" y="-20%" width="140%" height="140%">
					<feDropShadow dx="0" dy="18" stdDeviation="22" floodColor="#000" floodOpacity="0.35" />
				</filter>
				<clipPath id="qrkept">{keptPoly ? <polygon points={keptPoly} /> : <rect x={0} y={0} width={W} height={W} />}</clipPath>
				<clipPath id="qrtorn">
					<polygon points={tornPoly} />
				</clipPath>
			</defs>
			<g filter="url(#qrshadow)">
				<g clipPath="url(#qrkept)">
					<rect x={0} y={0} width={W} height={W} rx={px * 0.8} fill={light} />
					<g style={keptGlow > 0 ? {filter: `drop-shadow(0 0 ${8 * keptGlow}px ${warm})`} : undefined}>{kept}</g>
				</g>
			</g>
			{ghosts.length > 0 && <g>{ghosts}</g>}
			{outlines.length > 0 && <g>{outlines}</g>}
			{logo && (
				<>
					<g opacity={1 - clamp01((logo.lift ?? 0) * 2)}>{coveredFill}</g>
					<g>{covered}</g>
					<g
						transform={`translate(0 ${-(logo.lift ?? 0) * px * (logo.modules + 2)}) translate(${W / 2} ${W / 2}) scale(${mix(0.2, 1, prog(logo.p ?? 1, 0, 1, E.back))}) translate(${-W / 2} ${-W / 2})`}
						opacity={clamp01((logo.p ?? 1) * 3)}
						style={{filter: `drop-shadow(0 ${12 + (logo.lift ?? 0) * 30}px ${18 + (logo.lift ?? 0) * 20}px rgba(0,0,0,0.35))`}}
					>
						<rect x={(lo + quiet) * px - px * 0.3} y={(lo + quiet) * px - px * 0.3} width={(logo.modules + 0.6) * px} height={(logo.modules + 0.6) * px} rx={px * 1.6} fill={logo.bg ?? light} />
						<foreignObject x={(lo + quiet) * px} y={(lo + quiet) * px} width={logo.modules * px} height={logo.modules * px}>
							<div style={{width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: logo.modules * px * 0.62, lineHeight: 1}}>{logo.content}</div>
						</foreignObject>
					</g>
				</>
			)}
			{tear && tearP > 0 && fallA < 1 && (
				<g
					transform={`translate(${fallA * W * 0.18} ${fallA * W * 0.75}) rotate(${fallA * 24} ${W} ${W})`}
					opacity={1 - fallA}
				>
					<g clipPath="url(#qrtorn)" filter="url(#qrshadow)">
						<rect x={0} y={0} width={W} height={W} rx={px * 0.8} fill={light} />
						{torn}
					</g>
				</g>
			)}
			{tear && tearP > 0 && <polyline points={line.map(toPx).join(' ')} fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth={3} />}
		</svg>
	);
};

function mixColor(a: string, b: string, t: number) {
	return `color-mix(in srgb, ${b} ${Math.round(clamp01(t) * 100)}%, ${a})`;
}

/** All codewords as a grid (real counts: version 3-H = 26 data + 44 error-correction). */
export const CodewordGrid: React.FC<{data: number; parity: number; cols?: number; cell?: number; p?: number; parityP?: number; lost?: number[]; lostP?: number; rebuilt?: number}> = ({
	data,
	parity,
	cols = 10,
	cell = 70,
	p = 1,
	parityP = 1,
	lost = [],
	lostP = 0,
	rebuilt = 0,
}) => {
	const {pal, fonts} = useKit();
	const n = data + parity;
	const gap = cell * 0.18;
	return (
		<div style={{display: 'grid', gridTemplateColumns: `repeat(${cols}, ${cell}px)`, gap}}>
			{Array.from({length: n}).map((_, i) => {
				const isP = i >= data;
				const q = isP ? clamp01(parityP * 1.4 - ((i - data) / parity) * 0.4) : clamp01(p * 1.4 - (i / data) * 0.4);
				const k = lost.indexOf(i);
				const gone = k >= 0 ? clamp01(lostP) : 0;
				const back = k >= 0 ? clamp01((rebuilt - k * 0.08) / 0.4) : 0;
				const c = isP ? pal.warm : pal.accent;
				return (
					<div key={i} style={{position: 'relative', width: cell, height: cell, transform: `scale(${mix(0.4, 1, prog(q, 0, 1, E.back))})`, opacity: q}}>
						<div style={{position: 'absolute', inset: 0, borderRadius: cell * 0.2, background: back > 0 ? pal.ok : c, opacity: back > 0 ? back : 1 - gone * 0.92, boxShadow: back > 0.5 ? `0 0 18px ${pal.ok}` : undefined}} />
						{gone > 0 && back < 1 && <div style={{position: 'absolute', inset: 0, borderRadius: cell * 0.2, border: `3px dashed ${pal.danger}`, opacity: gone * (1 - back)}} />}
						{!isP && q > 0.9 && <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.mono, fontSize: cell * 0.3, fontWeight: 700, color: 'rgba(255,255,255,0.85)'}}>{"https://example.com/menu"[i - 1] ?? ''}</div>}
					</div>
				);
			})}
		</div>
	);
};

/** The codewords: data blocks then error-correction blocks; some are lost, then rebuilt. */
export const Codewords: React.FC<{data: number; parity: number; lost?: number[]; lostP?: number; rebuilt?: number; w?: number; label?: boolean}> = ({
	data,
	parity,
	lost = [],
	lostP = 0,
	rebuilt = 0,
	w = 900,
	label = true,
}) => {
	const {pal, fonts} = useKit();
	const n = data + parity;
	const gap = 10;
	const bw = (w - gap * (n - 1)) / n;
	return (
		<div style={{width: w}}>
			<div style={{display: 'flex', gap}}>
				{Array.from({length: n}).map((_, i) => {
					const isP = i >= data;
					const gone = lost.includes(i);
					const lostA = gone ? clamp01(lostP) : 0;
					const back = gone ? clamp01((rebuilt - lost.indexOf(i) * 0.12) / 0.4) : 0;
					const base = isP ? pal.warm : pal.accent;
					return (
						<div key={i} style={{position: 'relative', width: bw, height: bw * 1.25}}>
							<div style={{position: 'absolute', inset: 0, borderRadius: 10, background: base, opacity: (1 - lostA) * 0.92 + back * 0.92, boxShadow: back > 0 ? `0 0 22px ${pal.ok}` : undefined, border: back > 0 ? `3px solid ${pal.ok}` : undefined}} />
							{lostA > 0 && back < 1 && <div style={{position: 'absolute', inset: 0, borderRadius: 10, border: `3px dashed ${pal.danger}`, opacity: lostA * (1 - back)}} />}
						</div>
					);
				})}
			</div>
			{label && (
				<div style={{display: 'flex', marginTop: 16, fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.14em'}}>
					<div style={{width: data * (bw + gap) - gap, color: pal.accent, textAlign: 'center'}}>YOUR DATA</div>
					<div style={{width: gap}} />
					<div style={{width: parity * (bw + gap) - gap, color: pal.warm, textAlign: 'center'}}>SPARE MATH</div>
				</div>
			)}
		</div>
	);
};
