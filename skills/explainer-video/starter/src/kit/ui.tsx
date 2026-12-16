import React from 'react';
import {useFonts} from '../engine/fonts';
import {useLook, usePalette} from '../engine/look';
import {E, clamp01, fmt, mix, prog} from '../engine/motion';

/* Small, sharp building blocks. Every one takes progress values (0→1) from the scene,
   so the scene decides WHEN (on which word) and the kit decides HOW it looks. */

export const useKit = () => {
	const look = useLook();
	const pal = usePalette();
	const fonts = useFonts(look);
	return {look, pal, fonts};
};

export const Card: React.FC<{
	w?: number | string;
	h?: number | string;
	pad?: number;
	radius?: number;
	glass?: boolean;
	style?: React.CSSProperties;
	children?: React.ReactNode;
}> = ({w, h, pad = 32, radius = 30, glass, style, children}) => {
	const {pal} = useKit();
	return (
		<div
			style={{
				width: w,
				height: h,
				padding: pad,
				borderRadius: radius,
				background: glass ? (pal.mode === 'dark' ? 'rgba(28,30,38,0.72)' : 'rgba(255,255,255,0.8)') : pal.panel,
				border: `1.5px solid ${pal.panelEdge}`,
				boxShadow: pal.mode === 'dark' ? '0 30px 80px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.06)' : '0 24px 60px rgba(20,24,40,0.14), 0 2px 6px rgba(20,24,40,0.06)',
				backdropFilter: glass ? 'blur(18px)' : undefined,
				color: pal.ink,
				boxSizing: 'border-box',
				position: 'relative',
				overflow: 'hidden',
				...style,
			}}
		>
			{children}
		</div>
	);
};

/** Callout: a dot on the thing, a leader line, a letter-spaced label. Draws on with p. */
export const Label: React.FC<{
	x: number;
	y: number;
	text: string;
	side?: 'up' | 'down' | 'left' | 'right';
	len?: number;
	p: number;
	color?: string;
	size?: number;
	sub?: string;
}> = ({x, y, text, side = 'up', len = 110, p, color, size = 30, sub}) => {
	const {pal, fonts} = useKit();
	const c = color ?? pal.ink;
	const line = clamp01(p * 1.6);
	const txt = clamp01((p - 0.35) / 0.65);
	const dx = side === 'left' ? -1 : side === 'right' ? 1 : 0;
	const dy = side === 'up' ? -1 : side === 'down' ? 1 : 0;
	const ex = x + dx * len * line;
	const ey = y + dy * len * line;
	const tx = x + dx * (len + 14);
	const ty = y + dy * (len + 14);
	return (
		<>
			<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}} width={1} height={1}>
				<line x1={x} y1={y} x2={ex} y2={ey} stroke={c} strokeWidth={2.5} opacity={0.85} />
				<circle cx={x} cy={y} r={7 * clamp01(p * 3)} fill={c} />
				<circle cx={x} cy={y} r={14 * clamp01(p * 3)} fill="none" stroke={c} strokeOpacity={0.35} strokeWidth={2} />
			</svg>
			<div
				style={{
					position: 'absolute',
					left: tx,
					top: ty,
					transform: `translate(${dx === 0 ? '-50%' : dx < 0 ? '-100%' : '0%'}, ${dy === 0 ? '-50%' : dy < 0 ? '-100%' : '0%'}) translateY(${(1 - txt) * 10}px)`,
					opacity: txt,
					fontFamily: fonts.caption,
					fontWeight: 800,
					fontSize: size,
					letterSpacing: '0.14em',
					textTransform: 'uppercase',
					color: c,
					whiteSpace: 'nowrap',
					textShadow: pal.mode === 'dark' ? '0 2px 18px rgba(0,0,0,0.8)' : undefined,
					textAlign: dx < 0 ? 'right' : dx > 0 ? 'left' : 'center',
				}}
			>
				{text}
				{sub && <div style={{fontSize: size * 0.62, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'none', color: pal.muted, marginTop: 4}}>{sub}</div>}
			</div>
		</>
	);
};

export const Chip: React.FC<{
	children: React.ReactNode;
	color?: string;
	variant?: 'solid' | 'soft' | 'outline';
	size?: number;
	icon?: React.ReactNode;
	mono?: boolean;
	style?: React.CSSProperties;
}> = ({children, color, variant = 'soft', size = 30, icon, mono, style}) => {
	const {pal, fonts} = useKit();
	const c = color ?? pal.accent;
	const bg = variant === 'solid' ? c : variant === 'soft' ? `color-mix(in srgb, ${c} 16%, transparent)` : 'transparent';
	return (
		<div
			style={{
				display: 'inline-flex',
				alignItems: 'center',
				gap: size * 0.35,
				padding: `${size * 0.3}px ${size * 0.62}px`,
				borderRadius: 999,
				background: bg,
				border: `2px solid ${variant === 'solid' ? 'transparent' : `color-mix(in srgb, ${c} ${variant === 'outline' ? 90 : 40}%, transparent)`}`,
				color: variant === 'solid' ? '#fff' : c,
				fontFamily: mono ? fonts.mono : fonts.ui,
				fontWeight: 700,
				fontSize: size,
				lineHeight: 1,
				whiteSpace: 'nowrap',
				...style,
			}}
		>
			{icon}
			{children}
		</div>
	);
};

/** A number that is always a real, computed value (never a painted guess). */
export const Counter: React.FC<{
	value: number;
	digits?: number;
	prefix?: string;
	suffix?: string;
	size?: number;
	color?: string;
	label?: string;
	mono?: boolean;
	align?: 'left' | 'center' | 'right';
	/** false for years and IDs: 1994, not 1,994 */
	group?: boolean;
	style?: React.CSSProperties;
}> = ({value, digits = 0, prefix = '', suffix = '', size = 120, color, label, mono = true, align = 'center', group = true, style}) => {
	const {pal, fonts} = useKit();
	return (
		<div style={{textAlign: align, ...style}}>
			<div
				style={{
					fontFamily: mono ? fonts.mono : fonts.caption,
					fontWeight: 800,
					fontSize: size,
					lineHeight: 1,
					color: color ?? pal.ink,
					fontVariantNumeric: 'tabular-nums',
					letterSpacing: mono ? '-0.02em' : '-0.03em',
					whiteSpace: 'nowrap',
				}}
			>
				{prefix}
				{group ? fmt(value, digits) : value.toFixed(digits)}
				{suffix && <span style={{fontSize: size * 0.5, marginLeft: size * 0.08}}>{suffix}</span>}
			</div>
			{label && (
				<div style={{fontFamily: fonts.caption, fontWeight: 700, fontSize: Math.max(22, size * 0.24), letterSpacing: '0.14em', textTransform: 'uppercase', color: pal.muted, marginTop: size * 0.14}}>
					{label}
				</div>
			)}
		</div>
	);
};

/** Honesty label, small and quiet: "Magnified illustration", "Values illustrative". */
export const Note: React.FC<{children: React.ReactNode; x?: number; y?: number; align?: 'left' | 'center' | 'right'; style?: React.CSSProperties}> = ({
	children,
	x,
	y,
	align = 'left',
	style,
}) => {
	const {pal, fonts} = useKit();
	return (
		<div
			style={{
				position: x !== undefined ? 'absolute' : 'relative',
				left: x,
				top: y,
				transform: align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : undefined,
				fontFamily: fonts.ui,
				fontWeight: 500,
				fontSize: 22,
				color: pal.muted,
				opacity: 0.85,
				whiteSpace: 'nowrap',
				...style,
			}}
		>
			{children}
		</div>
	);
};

export const Ring: React.FC<{cx: number; cy: number; r: number; p: number; color?: string; width?: number; dashed?: boolean}> = ({cx, cy, r, p, color, width = 4, dashed}) => {
	const {pal} = useKit();
	const c = 2 * Math.PI * r;
	return (
		<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}} width={1} height={1}>
			<circle
				cx={cx}
				cy={cy}
				r={r * mix(1.25, 1, prog(p, 0, 1, E.out))}
				fill="none"
				stroke={color ?? pal.ink}
				strokeWidth={width}
				strokeDasharray={dashed ? '10 10' : `${c}`}
				strokeDashoffset={dashed ? 0 : c * (1 - p)}
				opacity={clamp01(p * 2)}
				transform={`rotate(-90 ${cx} ${cy})`}
				strokeLinecap="round"
			/>
		</svg>
	);
};

export const Arrow: React.FC<{x1: number; y1: number; x2: number; y2: number; bend?: number; p: number; color?: string; width?: number; head?: number; dashed?: boolean}> = ({
	x1,
	y1,
	x2,
	y2,
	bend = 0.25,
	p,
	color,
	width = 5,
	head = 22,
	dashed,
}) => {
	const {pal} = useKit();
	const c = color ?? pal.ink;
	const mx = (x1 + x2) / 2 - (y2 - y1) * bend;
	const my = (y1 + y2) / 2 + (x2 - x1) * bend;
	const len = Math.hypot(x2 - x1, y2 - y1) * (1 + Math.abs(bend) * 0.6);
	const ang = Math.atan2(y2 - my, x2 - mx);
	const hp = clamp01((p - 0.82) / 0.18);
	return (
		<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}} width={1} height={1}>
			<path
				d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
				fill="none"
				stroke={c}
				strokeWidth={width}
				strokeLinecap="round"
				strokeDasharray={dashed ? `${width * 2.4} ${width * 2.4}` : `${len}`}
				strokeDashoffset={dashed ? -p * 60 : len * (1 - p)}
				opacity={dashed ? clamp01(p * 3) : 1}
			/>
			<path
				d={`M ${x2 - head * Math.cos(ang - 0.5)} ${y2 - head * Math.sin(ang - 0.5)} L ${x2} ${y2} L ${x2 - head * Math.cos(ang + 0.5)} ${y2 - head * Math.sin(ang + 0.5)}`}
				fill="none"
				stroke={c}
				strokeWidth={width}
				strokeLinecap="round"
				strokeLinejoin="round"
				opacity={hp}
			/>
		</svg>
	);
};

/** Chapter tracker: where we are in the explanation (BUILD → DEPLOY → CDN …). */
export const Steps: React.FC<{labels: string[]; active: number; p?: number; w?: number; right?: React.ReactNode}> = ({labels, active, p = 1, w = 936, right}) => {
	const {pal, fonts} = useKit();
	const n = labels.length;
	const step = w / Math.max(1, n - 1);
	const fill = clamp01((active + clamp01(p)) / Math.max(1, n - 1));
	return (
		<div style={{position: 'relative', width: w, height: 70}}>
			<div style={{position: 'absolute', left: 0, right: 0, top: 18, height: 3, background: pal.panelEdge, borderRadius: 2}} />
			<div style={{position: 'absolute', left: 0, width: w * Math.min(1, fill), top: 18, height: 3, background: pal.accent, borderRadius: 2, boxShadow: `0 0 12px ${pal.accent}`}} />
			{labels.map((l, i) => {
				const on = i <= active;
				return (
					<div key={l} style={{position: 'absolute', left: i * step, top: 0, transform: 'translateX(-50%)', textAlign: 'center'}}>
						<div
							style={{
								width: i === active ? 22 : 14,
								height: i === active ? 22 : 14,
								margin: `${i === active ? 8 : 12}px auto 0`,
								borderRadius: '50%',
								background: on ? pal.accent : pal.panel,
								border: `3px solid ${on ? pal.accent : pal.panelEdge}`,
								boxShadow: i === active ? `0 0 0 8px ${pal.accentSoft}` : undefined,
							}}
						/>
						<div style={{marginTop: 10, fontFamily: fonts.caption, fontWeight: 800, fontSize: 19, letterSpacing: '0.16em', color: on ? pal.ink : pal.faint}}>{l}</div>
					</div>
				);
			})}
			{right && <div style={{position: 'absolute', right: -8, top: -46}}>{right}</div>}
		</div>
	);
};

/** Text that types itself; p is 0→1 over the whole string. */
export const Typewriter: React.FC<{text: string; p: number; caret?: boolean; frame?: number; style?: React.CSSProperties}> = ({text, p, caret = true, frame = 0, style}) => {
	const n = Math.round(text.length * clamp01(p));
	const blink = Math.floor(frame / 16) % 2 === 0 || p < 1;
	return (
		<span style={{whiteSpace: 'pre', ...style}}>
			{text.slice(0, n)}
			{caret && <span style={{opacity: blink ? 1 : 0, borderLeft: '0.08em solid currentColor', marginLeft: '0.04em'}}>&#8203;</span>}
		</span>
	);
};

/** Marker highlight behind inline text, sweeping left → right. */
export const Mark: React.FC<{p: number; color?: string; children: React.ReactNode}> = ({p, color, children}) => {
	const {pal} = useKit();
	const c = color ?? (pal.mode === 'dark' ? 'rgba(245,181,61,0.38)' : 'rgba(250,204,21,0.55)');
	return (
		<span
			style={{
				backgroundImage: `linear-gradient(${c}, ${c})`,
				backgroundRepeat: 'no-repeat',
				backgroundSize: `${clamp01(p) * 100}% 0.9em`,
				backgroundPosition: '0 70%',
				padding: '0 0.08em',
				borderRadius: 4,
			}}
		>
			{children}
		</span>
	);
};
