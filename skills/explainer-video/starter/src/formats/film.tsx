import React from 'react';
import {E, clamp01, mix, prog} from '../engine/motion';
import {useKit} from '../kit/ui';

/* Product-film pieces. They take the brand from the look (palette + fonts), so a film
   made from brand.json looks like the product, not like the house look. */

/** Two-tone headline: line 1 in ink, line 2 in the brand accent; words rise in, staggered. */
export const Headline: React.FC<{lines: [string, string?]; p: number; size?: number; align?: 'left' | 'center'; color?: string; accent?: string; style?: React.CSSProperties}> = ({
	lines,
	p,
	size = 96,
	align = 'center',
	color,
	accent,
	style,
}) => {
	const {pal, fonts} = useKit();
	let k = 0;
	const total = lines.filter(Boolean).reduce((n, l) => n + (l ?? '').split(' ').length, 0);
	return (
		<div style={{textAlign: align, fontFamily: fonts.caption, fontWeight: 800, fontSize: size, lineHeight: 1.06, letterSpacing: '-0.035em', ...style}}>
			{lines.filter(Boolean).map((l, li) => (
				<div key={li} style={{color: li === 0 ? color ?? pal.ink : accent ?? pal.accent}}>
					{l!.split(' ').map((w, wi) => {
						const q = prog(p, (k++ / Math.max(1, total)) * 0.55, 0.45, E.out);
						return (
							<span key={wi} style={{display: 'inline-block', marginRight: '0.26em', opacity: clamp01(q * 1.6), transform: `translateY(${(1 - q) * 0.5}em)`, filter: q < 1 ? `blur(${(1 - q) * 10}px)` : undefined}}>
								{w}
							</span>
						);
					})}
				</div>
			))}
		</div>
	);
};

export const EndCard: React.FC<{logo: React.ReactNode; lines: [string, string?]; cta?: string; url?: string; p: number; bg?: string; ink?: string}> = ({logo, lines, cta, url, p, bg, ink = '#ffffff'}) => {
	const {pal, fonts} = useKit();
	const a = prog(p, 0, 1, E.out);
	return (
		<div style={{position: 'absolute', inset: 0, background: bg ?? pal.accent, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 36, clipPath: `circle(${mix(0, 150, a)}% at 50% 50%)`}}>
			<div style={{transform: `scale(${mix(0.8, 1, a)})`, opacity: a}}>{logo}</div>
			<Headline lines={lines} p={clamp01((p - 0.2) / 0.8)} size={84} color={ink} accent={ink} />
			{cta && (
				<div style={{display: 'flex', alignItems: 'center', gap: 12, padding: '18px 34px', borderRadius: 999, background: ink, color: bg ?? pal.accent, fontFamily: fonts.ui, fontWeight: 700, fontSize: 30, opacity: clamp01((p - 0.5) * 3)}}>
					{cta} →
				</div>
			)}
			{url && <div style={{fontFamily: fonts.mono, fontSize: 26, color: ink, opacity: clamp01((p - 0.6) * 3) * 0.8}}>{url}</div>}
		</div>
	);
};

export const Toggle: React.FC<{on: number; size?: number; color?: string}> = ({on, size = 64, color}) => {
	const {pal} = useKit();
	const c = color ?? pal.accent;
	const q = prog(on, 0, 1, E.back);
	return (
		<div style={{width: size * 1.7, height: size, borderRadius: size, background: `color-mix(in srgb, ${c} ${Math.round(clamp01(on) * 100)}%, ${pal.panelEdge})`, position: 'relative', transition: 'none'}}>
			<div style={{position: 'absolute', top: size * 0.08, left: mix(size * 0.08, size * 0.78, q), width: size * 0.84, height: size * 0.84, borderRadius: '50%', background: '#fff', boxShadow: '0 4px 12px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: c, fontSize: size * 0.45, fontWeight: 800}}>
				{on > 0.6 ? '✓' : ''}
			</div>
		</div>
	);
};

export const SearchField: React.FC<{text: string; p: number; placeholder?: string; w?: number; frame?: number}> = ({text, p, placeholder = 'Search', w = 760, frame = 0}) => {
	const {pal, fonts} = useKit();
	const shown = text.slice(0, Math.round(text.length * clamp01(p)));
	return (
		<div style={{width: w, height: 92, borderRadius: 999, background: pal.panel, border: `2px solid ${pal.panelEdge}`, display: 'flex', alignItems: 'center', gap: 18, padding: '0 34px', boxSizing: 'border-box', boxShadow: '0 20px 50px rgba(0,0,0,0.18)', fontFamily: fonts.ui, fontSize: 36, color: pal.ink}}>
			<span style={{opacity: 0.5}}>⌕</span>
			<span style={{whiteSpace: 'pre'}}>{shown || <span style={{opacity: 0.4}}>{placeholder}</span>}</span>
			<span style={{width: 3, height: 40, background: pal.accent, opacity: Math.floor(frame / 16) % 2 === 0 || p < 1 ? 1 : 0}} />
			<div style={{flex: 1}} />
			<div style={{width: 58, height: 58, borderRadius: '50%', background: pal.accent, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30}}>→</div>
		</div>
	);
};

export const DataTable: React.FC<{columns: string[]; rows: string[][]; w?: number; highlight?: number; hp?: number; reveal?: number; avatar?: boolean}> = ({columns, rows, w = 1300, highlight = -1, hp = 0, reveal = 1, avatar = true}) => {
	const {pal, fonts} = useKit();
	return (
		<div style={{width: w, borderRadius: 26, background: pal.panel, border: `1.5px solid ${pal.panelEdge}`, boxShadow: '0 30px 80px rgba(20,24,40,0.16)', overflow: 'hidden', fontFamily: fonts.ui}}>
			<div style={{display: 'grid', gridTemplateColumns: `repeat(${columns.length}, 1fr)`, padding: '18px 34px', fontSize: 22, fontWeight: 600, color: pal.muted, borderBottom: `1.5px solid ${pal.panelEdge}`}}>
				{columns.map((c) => (
					<div key={c}>{c}</div>
				))}
			</div>
			{rows.map((r, i) => {
				const q = clamp01(reveal * rows.length * 1.2 - i);
				const hl = i === highlight ? hp : 0;
				return (
					<div key={i} style={{display: 'grid', gridTemplateColumns: `repeat(${columns.length}, 1fr)`, alignItems: 'center', padding: '16px 34px', fontSize: 26, color: pal.ink, opacity: q, transform: `translateY(${(1 - q) * 14}px)`, background: hl > 0 ? `color-mix(in srgb, ${pal.accent} ${Math.round(hl * 12)}%, transparent)` : undefined, borderLeft: `5px solid ${hl > 0 ? pal.accent : 'transparent'}`}}>
						{r.map((cell, j) => (
							<div key={j} style={{display: 'flex', alignItems: 'center', gap: 14, fontWeight: j === 0 ? 600 : 400}}>
								{j === 0 && avatar && <div style={{width: 40, height: 40, borderRadius: '50%', background: `hsl(${(i * 67) % 360} 55% 62%)`, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 700}}>{cell.slice(0, 1)}</div>}
								{cell}
							</div>
						))}
					</div>
				);
			})}
		</div>
	);
};
