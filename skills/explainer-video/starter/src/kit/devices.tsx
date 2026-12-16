import React from 'react';
import {E, clamp01, mix, prog} from '../engine/motion';
import {useKit} from './ui';

/* ------------------------------------------------------------------ Phone */
export const phoneSize = (w: number) => {
	const h = w * 2.08;
	const bezel = w * 0.034;
	return {w, h, bezel, sw: w - bezel * 2, sh: h - bezel * 2, statusH: w * 0.13};
};

/** A modern phone: titanium edge, dynamic island, status bar, home bar. Children fill the screen. */
export const Phone: React.FC<{
	w?: number;
	theme?: 'dark' | 'light';
	time?: string;
	screen?: string;
	status?: boolean;
	children?: React.ReactNode;
	style?: React.CSSProperties;
	glare?: boolean;
}> = ({w = 520, theme, time = '9:41', screen, status = true, children, style, glare = true}) => {
	const {pal, fonts} = useKit();
	const t = theme ?? pal.mode;
	const {h, bezel, sw, sh} = phoneSize(w);
	const ink = t === 'dark' ? '#ffffff' : '#0b0b0d';
	const bg = screen ?? (t === 'dark' ? '#000000' : '#ffffff');
	const r = w * 0.165;
	return (
		<div style={{position: 'relative', width: w, height: h, ...style}}>
			{/* side buttons */}
			{[
				[-0.012, 0.2, 0.06],
				[-0.012, 0.3, 0.1],
				[-0.012, 0.42, 0.1],
				[1.004, 0.32, 0.15],
			].map(([x, y, hh], i) => (
				<div key={i} style={{position: 'absolute', left: x * w, top: y * h, width: w * 0.012, height: hh * h, borderRadius: 4, background: 'linear-gradient(90deg,#3a3d44,#23252a)'}} />
			))}
			<div
				style={{
					position: 'absolute',
					inset: 0,
					borderRadius: r,
					background: 'linear-gradient(145deg, #4a4e57 0%, #2a2d33 35%, #1b1d22 70%, #3b3f47 100%)',
					boxShadow: '0 50px 120px rgba(0,0,0,0.55), 0 10px 30px rgba(0,0,0,0.35)',
				}}
			/>
			<div style={{position: 'absolute', inset: w * 0.008, borderRadius: r - w * 0.008, background: '#050506'}} />
			<div style={{position: 'absolute', left: bezel, top: bezel, width: sw, height: sh, borderRadius: r - bezel, overflow: 'hidden', background: bg}}>
				{children}
				{status && (
					<div style={{position: 'absolute', left: 0, top: 0, width: sw, height: w * 0.12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${w * 0.085}px`, boxSizing: 'border-box', color: ink, zIndex: 5}}>
						<div style={{fontFamily: fonts.ui, fontWeight: 650 as any, fontSize: w * 0.048, letterSpacing: '-0.01em', paddingTop: w * 0.012}}>{time}</div>
						<StatusIcons w={w} color={ink} />
					</div>
				)}
				<div style={{position: 'absolute', left: sw / 2 - w * 0.155, top: w * 0.028, width: w * 0.31, height: w * 0.088, borderRadius: 999, background: '#000', zIndex: 6}} />
				<div style={{position: 'absolute', left: sw / 2 - w * 0.17, bottom: w * 0.022, width: w * 0.34, height: Math.max(5, w * 0.011), borderRadius: 99, background: ink, opacity: 0.9, zIndex: 6}} />
			</div>
			{glare && (
				<div
					style={{
						position: 'absolute',
						inset: 0,
						borderRadius: r,
						background: 'linear-gradient(115deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 28%, rgba(255,255,255,0) 72%, rgba(255,255,255,0.05) 100%)',
						pointerEvents: 'none',
					}}
				/>
			)}
		</div>
	);
};

const StatusIcons: React.FC<{w: number; color: string}> = ({w, color}) => {
	const s = w / 520;
	return (
		<svg width={120 * s} height={26 * s} viewBox="0 0 120 26" style={{paddingTop: w * 0.012}}>
			{[0, 1, 2, 3].map((i) => (
				<rect key={i} x={i * 8} y={18 - i * 5} width={5.5} height={6 + i * 5} rx={1.5} fill={color} />
			))}
			<path d="M 50 10 Q 61 1 72 10 M 54 14.5 Q 61 9 68 14.5 M 58.5 19 Q 61 17 63.5 19" stroke={color} strokeWidth={3.4} fill="none" strokeLinecap="round" />
			<rect x={82} y={4} width={32} height={18} rx={5} fill="none" stroke={color} strokeOpacity={0.45} strokeWidth={2} />
			<rect x={85} y={7} width={24} height={12} rx={3} fill={color} />
			<rect x={115.5} y={10} width={2.5} height={6} rx={1} fill={color} opacity={0.5} />
		</svg>
	);
};

/* ------------------------------------------------------------------ Browser */
export const Browser: React.FC<{w?: number; h?: number; url?: string; theme?: 'dark' | 'light'; children?: React.ReactNode; style?: React.CSSProperties}> = ({
	w = 900,
	h = 640,
	url = 'example.com',
	theme,
	children,
	style,
}) => {
	const {pal, fonts} = useKit();
	const t = theme ?? pal.mode;
	const bar = t === 'dark' ? '#1d1f25' : '#eceef2';
	const body = t === 'dark' ? '#121318' : '#ffffff';
	const ink = t === 'dark' ? '#e9ebef' : '#1a1c22';
	return (
		<div style={{width: w, height: h, borderRadius: 26, overflow: 'hidden', background: body, border: `1.5px solid ${pal.panelEdge}`, boxShadow: '0 40px 100px rgba(0,0,0,0.45)', position: 'relative', ...style}}>
			<div style={{height: 74, background: bar, display: 'flex', alignItems: 'center', padding: '0 26px', gap: 12, borderBottom: `1px solid ${pal.panelEdge}`}}>
				{['#ff5f57', '#febc2e', '#28c840'].map((c) => (
					<div key={c} style={{width: 18, height: 18, borderRadius: 9, background: c}} />
				))}
				<div style={{flex: 1, marginLeft: 26, height: 44, borderRadius: 12, background: t === 'dark' ? '#2a2d35' : '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: ink, fontFamily: fonts.ui, fontSize: 24, fontWeight: 500}}>
					<svg width={16} height={20} viewBox="0 0 16 20">
						<rect x={1} y={8} width={14} height={11} rx={2.5} fill={ink} opacity={0.7} />
						<path d="M 4 8 V 5.5 a 4 4 0 0 1 8 0 V 8" stroke={ink} strokeWidth={2.2} fill="none" opacity={0.7} />
					</svg>
					{url}
				</div>
				<div style={{width: 60}} />
			</div>
			<div style={{position: 'absolute', left: 0, top: 74, width: w, height: h - 74, color: ink}}>{children}</div>
		</div>
	);
};

/* ------------------------------------------------------------------ Terminal */
export const Terminal: React.FC<{
	w?: number;
	h?: number;
	title?: string;
	lines: {text: string; color?: string; prompt?: boolean}[];
	typed?: number; // 0→1 progress of the LAST line
	frame?: number;
	style?: React.CSSProperties;
}> = ({w = 900, h = 520, title = 'zsh', lines, typed = 1, frame = 0, style}) => {
	const {fonts} = useKit();
	return (
		<div style={{width: w, height: h, borderRadius: 24, overflow: 'hidden', background: '#0c0f14', border: '1.5px solid rgba(255,255,255,0.10)', boxShadow: '0 40px 100px rgba(0,0,0,0.55)', ...style}}>
			<div style={{height: 58, display: 'flex', alignItems: 'center', padding: '0 22px', gap: 10, background: '#151a22', borderBottom: '1px solid rgba(255,255,255,0.06)'}}>
				{['#ff5f57', '#febc2e', '#28c840'].map((c) => (
					<div key={c} style={{width: 15, height: 15, borderRadius: 8, background: c}} />
				))}
				<div style={{flex: 1, textAlign: 'center', color: '#8b949e', fontFamily: fonts.ui, fontSize: 21, fontWeight: 600, marginRight: 60}}>{title}</div>
			</div>
			<div style={{padding: '22px 28px', fontFamily: fonts.mono, fontSize: 27, lineHeight: 1.55, color: '#e6edf3'}}>
				{lines.map((l, i) => {
					const last = i === lines.length - 1;
					const text = last ? l.text.slice(0, Math.round(l.text.length * clamp01(typed))) : l.text;
					return (
						<div key={i} style={{whiteSpace: 'pre', color: l.color ?? '#e6edf3'}}>
							{l.prompt && <span style={{color: '#3fb950'}}>❯ </span>}
							{text}
							{last && <span style={{display: 'inline-block', width: 14, height: 30, marginLeft: 4, verticalAlign: -5, background: '#e6edf3', opacity: Math.floor(frame / 18) % 2 === 0 || typed < 1 ? 0.9 : 0}} />}
						</div>
					);
				})}
			</div>
		</div>
	);
};

/* ------------------------------------------------------------------ Code */
const KW = /\b(const|let|var|function|return|if|else|import|from|export|default|await|async|for|while|new|class|extends|def|print|in|of|true|false|null|None|True|False|type|interface)\b/;
export const Code: React.FC<{code: string; w?: number; size?: number; reveal?: number; highlight?: number[]; title?: string; style?: React.CSSProperties}> = ({
	code,
	w = 900,
	size = 26,
	reveal = 1,
	highlight = [],
	title,
	style,
}) => {
	const {fonts} = useKit();
	const lines = code.replace(/\t/g, '  ').split('\n');
	const shown = Math.ceil(lines.length * clamp01(reveal));
	const tok = (line: string) => {
		const out: React.ReactNode[] = [];
		const re = /(\/\/.*$|#.*$)|("[^"]*"|'[^']*'|`[^`]*`)|(\b\d[\d_.,]*\b)|([A-Za-z_$][\w$]*)(?=\()|([A-Za-z_$][\w$]*)|(\s+)|(.)/g;
		let m;
		let k = 0;
		while ((m = re.exec(line))) {
			const [all, com, str, num, fn, id, ws] = m;
			const color = com ? '#8b949e' : str ? '#a5d6ff' : num ? '#79c0ff' : fn ? '#d2a8ff' : id ? (KW.test(id) ? '#ff7b72' : '#e6edf3') : ws ? undefined : '#c9d1d9';
			out.push(
				<span key={k++} style={{color}}>
					{all}
				</span>,
			);
		}
		return out;
	};
	return (
		<div style={{width: w, borderRadius: 24, overflow: 'hidden', background: '#0d1117', border: '1.5px solid rgba(255,255,255,0.10)', boxShadow: '0 40px 100px rgba(0,0,0,0.5)', ...style}}>
			{title && <div style={{padding: '16px 26px', fontFamily: fonts.mono, fontSize: 20, color: '#8b949e', borderBottom: '1px solid rgba(255,255,255,0.07)'}}>{title}</div>}
			<div style={{padding: '22px 0', fontFamily: fonts.mono, fontSize: size, lineHeight: 1.6}}>
				{lines.slice(0, shown).map((l, i) => (
					<div key={i} style={{display: 'flex', padding: '0 26px', background: highlight.includes(i + 1) ? 'rgba(56,139,253,0.16)' : undefined, borderLeft: `4px solid ${highlight.includes(i + 1) ? '#388bfd' : 'transparent'}`}}>
						<span style={{width: size * 1.8, color: '#484f58', flexShrink: 0}}>{i + 1}</span>
						<span style={{whiteSpace: 'pre'}}>{tok(l)}</span>
					</div>
				))}
			</div>
		</div>
	);
};

/* ------------------------------------------------------------------ pointers */
export const Cursor: React.FC<{x: number; y: number; click?: number; size?: number}> = ({x, y, click = 0, size = 46}) => (
	<div style={{position: 'absolute', left: x, top: y, pointerEvents: 'none', zIndex: 50}}>
		{click > 0 && click < 1 && (
			<div style={{position: 'absolute', left: -size * 0.9 * click, top: -size * 0.9 * click, width: size * 1.8 * click, height: size * 1.8 * click, borderRadius: '50%', border: `3px solid rgba(59,130,246,${0.8 * (1 - click)})`, background: `rgba(59,130,246,${0.18 * (1 - click)})`}} />
		)}
		<svg width={size} height={size * 1.4} viewBox="0 0 20 28" style={{transform: `scale(${1 - 0.12 * Math.sin(Math.PI * clamp01(click * 2))})`, transformOrigin: '0 0', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.4))'}}>
			<path d="M 1 1 L 1 22 L 6.5 17 L 10.5 26 L 14 24.5 L 10 15.5 L 17 15.5 Z" fill="#fff" stroke="#000" strokeWidth={1.6} strokeLinejoin="round" />
		</svg>
	</div>
);

/** A real-looking fingertip (shaded, with a nail). (x, y) is the touching tip. */
export const Finger: React.FC<{x: number; y: number; size?: number; from?: 'top' | 'bottom' | 'right' | 'left'; press?: number; angle?: number; skin?: string}> = ({
	x,
	y,
	size = 170,
	from = 'bottom',
	press = 0,
	angle = 0,
	skin = '#EBB592',
}) => {
	const rot = (from === 'bottom' ? 0 : from === 'top' ? 180 : from === 'right' ? -90 : 90) + angle;
	const w = size;
	const h = size * 3.2;
	const sq = 1 - press * 0.05;
	return (
		<div style={{position: 'absolute', left: x - w / 2, top: y, width: w, height: h, transformOrigin: '50% 0%', transform: `rotate(${rot}deg) scale(${1 + press * 0.04}, ${sq})`, pointerEvents: 'none'}}>
			<svg width={w} height={h} viewBox="0 0 100 320" style={{overflow: 'visible', filter: `drop-shadow(0 ${18 - press * 12}px ${30 - press * 16}px rgba(0,0,0,${0.35 + press * 0.2}))`}}>
				<defs>
					<linearGradient id="fskin" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0" stopColor="#c98a68" />
						<stop offset="0.22" stopColor={skin} />
						<stop offset="0.6" stopColor="#f6cdb1" />
						<stop offset="1" stopColor="#c8876a" />
					</linearGradient>
					<linearGradient id="fnail" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#fbe4dc" />
						<stop offset="1" stopColor="#f0c4b4" />
					</linearGradient>
				</defs>
				<path d="M 6 320 L 6 62 C 6 20, 28 0, 50 0 C 72 0, 94 20, 94 62 L 94 320 Z" fill="url(#fskin)" />
				<path d="M 25 72 C 25 36, 36 16, 50 16 C 64 16, 75 36, 75 72 L 75 86 C 75 93, 70 97, 63 97 L 37 97 C 30 97, 25 93, 25 86 Z" fill="url(#fnail)" opacity={0.95} />
				<path d="M 31 70 C 31 42, 40 28, 50 28" stroke="rgba(255,255,255,0.55)" strokeWidth={3} fill="none" strokeLinecap="round" />
				<path d="M 20 205 Q 50 214 80 205 M 24 219 Q 50 226 76 219" stroke="rgba(150,90,60,0.35)" strokeWidth={2.2} fill="none" />
				<ellipse cx={50} cy={10} rx={30} ry={6} fill="rgba(255,255,255,0.18)" />
			</svg>
		</div>
	);
};

export const TapRipple: React.FC<{x: number; y: number; p: number; color?: string; size?: number}> = ({x, y, p, color = '255,255,255', size = 120}) => {
	if (p <= 0 || p >= 1) return null;
	const a = prog(p, 0, 1, E.out);
	return (
		<div style={{position: 'absolute', left: x, top: y, pointerEvents: 'none'}}>
			{[0, 0.25].map((d) => {
				const q = clamp01((a - d) / (1 - d));
				return (
					<div
						key={d}
						style={{position: 'absolute', left: (-size * q) / 2, top: (-size * q) / 2, width: size * q, height: size * q, borderRadius: '50%', border: `3px solid rgba(${color},${0.7 * (1 - q)})`, background: `rgba(${color},${0.12 * (1 - q)})`}}
					/>
				);
			})}
			<div style={{position: 'absolute', left: -12, top: -12, width: 24, height: 24, borderRadius: 12, background: `rgba(${color},${0.6 * (1 - a)})`, transform: `scale(${mix(1, 0.6, a)})`}} />
		</div>
	);
};
