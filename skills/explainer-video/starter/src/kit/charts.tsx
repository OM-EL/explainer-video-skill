import React from 'react';
import {E, clamp01, fmt, mix, prog, rand} from '../engine/motion';
import {useKit} from './ui';

export const Bars: React.FC<{
	w?: number;
	h?: number;
	data: {label: string; value: number; color?: string; note?: string}[];
	max?: number;
	p?: number;
	unit?: string;
	digits?: number;
	horizontal?: boolean;
	focus?: number;
}> = ({w = 860, h = 560, data, max, p = 1, unit = '', digits = 0, horizontal = true, focus = -1}) => {
	const {pal, fonts} = useKit();
	const m = max ?? Math.max(...data.map((d) => d.value)) * 1.08;
	if (horizontal) {
		const rowH = h / data.length;
		const labelW = w * 0.3;
		return (
			<div style={{position: 'relative', width: w, height: h}}>
				{data.map((d, i) => {
					const q = prog(p, i * 0.08, 0.6, E.out);
					const bw = (w - labelW - 140) * (d.value / m) * q;
					const dim = focus >= 0 && focus !== i;
					return (
						<div key={i} style={{position: 'absolute', left: 0, top: i * rowH, width: w, height: rowH, display: 'flex', alignItems: 'center', opacity: dim ? 0.35 : 1}}>
							<div style={{width: labelW, fontFamily: fonts.ui, fontWeight: 700, fontSize: Math.min(34, rowH * 0.36), color: pal.ink, textAlign: 'right', paddingRight: 22, boxSizing: 'border-box'}}>{d.label}</div>
							<div style={{height: rowH * 0.56, width: Math.max(4, bw), borderRadius: rowH * 0.14, background: d.color ?? pal.accent, boxShadow: focus === i ? `0 0 30px ${d.color ?? pal.accent}` : undefined}} />
							<div style={{marginLeft: 16, fontFamily: fonts.mono, fontWeight: 700, fontSize: Math.min(32, rowH * 0.34), color: pal.ink, opacity: clamp01(q * 2), fontVariantNumeric: 'tabular-nums'}}>
								{fmt(d.value * q, digits)}
								{unit}
							</div>
						</div>
					);
				})}
			</div>
		);
	}
	const colW = w / data.length;
	return (
		<div style={{position: 'relative', width: w, height: h}}>
			{data.map((d, i) => {
				const q = prog(p, i * 0.08, 0.6, E.out);
				const bh = (h - 100) * (d.value / m) * q;
				return (
					<div key={i} style={{position: 'absolute', left: i * colW, bottom: 0, width: colW, textAlign: 'center', opacity: focus >= 0 && focus !== i ? 0.35 : 1}}>
						<div style={{fontFamily: fonts.mono, fontWeight: 700, fontSize: 28, color: pal.ink, opacity: clamp01(q * 2), marginBottom: 8}}>
							{fmt(d.value * q, digits)}
							{unit}
						</div>
						<div style={{margin: '0 auto', width: colW * 0.6, height: Math.max(4, bh), borderRadius: 12, background: d.color ?? pal.accent}} />
						<div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 24, color: pal.muted, marginTop: 12}}>{d.label}</div>
					</div>
				);
			})}
		</div>
	);
};

export const Gauge: React.FC<{size?: number; value: number; label?: string; text?: string; color?: string}> = ({size = 520, value, label, text, color}) => {
	const {pal, fonts} = useKit();
	const c = color ?? pal.accent;
	const r = size * 0.4;
	const cx = size / 2;
	const cy = size * 0.55;
	const a0 = Math.PI;
	const a = a0 + Math.PI * clamp01(value);
	const arc = (from: number, to: number) => `M ${cx + r * Math.cos(from)} ${cy + r * Math.sin(from)} A ${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${cx + r * Math.cos(to)} ${cy + r * Math.sin(to)}`;
	return (
		<div style={{position: 'relative', width: size, height: size * 0.72}}>
			<svg width={size} height={size * 0.72}>
				<path d={arc(a0, a0 + Math.PI - 0.0001)} stroke={pal.panelEdge} strokeWidth={size * 0.05} fill="none" strokeLinecap="round" />
				<path d={arc(a0, Math.max(a0 + 0.001, a))} stroke={c} strokeWidth={size * 0.05} fill="none" strokeLinecap="round" style={{filter: `drop-shadow(0 0 12px ${c})`}} />
				{Array.from({length: 11}).map((_, i) => {
					const t = a0 + (Math.PI * i) / 10;
					return <line key={i} x1={cx + (r - size * 0.07) * Math.cos(t)} y1={cy + (r - size * 0.07) * Math.sin(t)} x2={cx + (r - size * 0.1) * Math.cos(t)} y2={cy + (r - size * 0.1) * Math.sin(t)} stroke={pal.muted} strokeWidth={3} />;
				})}
				<line x1={cx} y1={cy} x2={cx + (r - size * 0.12) * Math.cos(a)} y2={cy + (r - size * 0.12) * Math.sin(a)} stroke={pal.ink} strokeWidth={8} strokeLinecap="round" />
				<circle cx={cx} cy={cy} r={size * 0.03} fill={pal.ink} />
			</svg>
			<div style={{position: 'absolute', left: 0, right: 0, top: cy + size * 0.04, textAlign: 'center', fontFamily: fonts.mono, fontWeight: 800, fontSize: size * 0.11, color: pal.ink}}>{text}</div>
			{label && <div style={{position: 'absolute', left: 0, right: 0, top: cy + size * 0.17, textAlign: 'center', fontFamily: fonts.caption, fontWeight: 800, fontSize: size * 0.04, letterSpacing: '0.14em', textTransform: 'uppercase', color: pal.muted}}>{label}</div>}
		</div>
	);
};

/** A wall of numbers (model weights, sensor readings…), some cells lit. */
export const NumberGrid: React.FC<{cols?: number; rows?: number; seed?: number; size?: number; lit?: number[]; litColor?: string; p?: number; fmtFn?: (v: number) => string; values?: number[]}> = ({
	cols = 8,
	rows = 10,
	seed = 1,
	size = 26,
	lit = [],
	litColor,
	p = 1,
	fmtFn = (v) => (v >= 0 ? ' ' : '') + v.toFixed(2),
	values,
}) => {
	const {pal, fonts} = useKit();
	const c = litColor ?? pal.danger;
	return (
		<div style={{display: 'grid', gridTemplateColumns: `repeat(${cols}, auto)`, gap: `${size * 0.35}px ${size * 0.6}px`, fontFamily: fonts.mono, fontSize: size, fontVariantNumeric: 'tabular-nums'}}>
			{Array.from({length: cols * rows}).map((_, i) => {
				const v = values?.[i] ?? rand(seed * 1000 + i) * 2 - 1;
				const q = clamp01(p * (cols * rows) - i * 0.6);
				const isLit = lit.includes(i);
				return (
					<div key={i} style={{color: isLit ? c : pal.muted, fontWeight: isLit ? 800 : 500, opacity: q * (isLit ? 1 : 0.75), textShadow: isLit ? `0 0 14px ${c}` : undefined, background: isLit ? `color-mix(in srgb, ${c} 16%, transparent)` : undefined, borderRadius: 6, padding: '0 4px'}}>
						{fmtFn(v)}
					</div>
				);
			})}
		</div>
	);
};

export const Meter: React.FC<{w?: number; value: number; label?: string; color?: string; text?: string}> = ({w = 760, value, label, color, text}) => {
	const {pal, fonts} = useKit();
	const c = color ?? pal.accent;
	return (
		<div style={{width: w}}>
			<div style={{display: 'flex', justifyContent: 'space-between', fontFamily: fonts.caption, fontWeight: 800, fontSize: 24, letterSpacing: '0.12em', textTransform: 'uppercase', color: pal.muted, marginBottom: 12}}>
				<span>{label}</span>
				<span style={{fontFamily: fonts.mono, color: pal.ink, letterSpacing: 0}}>{text}</span>
			</div>
			<div style={{height: 26, borderRadius: 13, background: pal.panelEdge, overflow: 'hidden'}}>
				<div style={{width: `${clamp01(value) * 100}%`, height: '100%', borderRadius: 13, background: c, boxShadow: `0 0 20px ${c}`}} />
			</div>
		</div>
	);
};

