import React from 'react';
import {E, clamp01, mix, prog} from '../engine/motion';
import {useKit} from './ui';

/* ------------------------------------------------------------------ Keyboard */
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

export type KeyRect = {x: number; y: number; w: number; h: number};

/** Geometry of the keyboard at width w, so scenes can aim a finger or a label at a key. */
export function keyboardLayout(w: number, suggestions = true) {
	const pad = w * 0.011;
	const g = w * 0.0125;
	const kw = (w - pad * 2 - g * 9) / 10;
	const kh = kw * 1.36;
	const sugH = suggestions ? kh * 0.92 : 0;
	const rowGap = kh * 0.3;
	const keys: Record<string, KeyRect> = {};
	const top = sugH + pad * 1.2;
	ROWS.forEach((row, r) => {
		const n = row.length;
		const rowW = n * kw + (n - 1) * g;
		let x0 = (w - rowW) / 2;
		const y = top + r * (kh + rowGap);
		row.split('').forEach((k, i) => (keys[k] = {x: x0 + i * (kw + g), y, w: kw, h: kh}));
	});
	const y3 = top + 2 * (kh + rowGap);
	keys.shift = {x: pad, y: y3, w: kw * 1.32, h: kh};
	keys.delete = {x: w - pad - kw * 1.32, y: y3, w: kw * 1.32, h: kh};
	const y4 = top + 3 * (kh + rowGap);
	keys['123'] = {x: pad, y: y4, w: kw * 2.45, h: kh};
	keys.return = {x: w - pad - kw * 2.45, y: y4, w: kw * 2.45, h: kh};
	keys.space = {x: pad + kw * 2.45 + g, y: y4, w: w - pad * 2 - kw * 4.9 - g * 2, h: kh};
	const h = y4 + kh + kh * 0.9;
	return {keys, kw, kh, h, sugH, pad};
}

export const Keyboard: React.FC<{
	w?: number;
	theme?: 'dark' | 'light';
	suggestions?: string[];
	selected?: number;
	highlight?: Record<string, number>;
	zones?: Record<string, number>;
	zoneOpacity?: number;
	zoneLabels?: Record<string, string>;
	pop?: {key: string; p: number};
	pressed?: Record<string, number>;
	upper?: boolean;
	style?: React.CSSProperties;
}> = ({w = 940, theme, suggestions, selected = -1, highlight = {}, zones, zoneOpacity = 0, zoneLabels = {}, pop, pressed = {}, upper, style}) => {
	const {pal, fonts} = useKit();
	const t = theme ?? pal.mode;
	const L = keyboardLayout(w, !!suggestions);
	const tray = t === 'dark' ? '#2a2a2d' : '#d2d4da';
	const key = t === 'dark' ? '#6a6a6e' : '#ffffff';
	const special = t === 'dark' ? '#454548' : '#aeb2bd';
	const ink = t === 'dark' ? '#ffffff' : '#0b0b0d';
	const shadow = t === 'dark' ? '0 2px 0 rgba(0,0,0,0.55)' : '0 2px 0 rgba(0,0,0,0.28)';
	const warm = pal.warm;
	return (
		<div style={{position: 'relative', width: w, height: L.h, background: tray, borderRadius: w * 0.035, overflow: 'visible', ...style}}>
			{suggestions && (
				<div style={{position: 'absolute', left: 0, top: 0, width: w, height: L.sugH, display: 'flex', alignItems: 'center'}}>
					{suggestions.map((s, i) => (
						<React.Fragment key={i}>
							{i > 0 && <div style={{width: 2, height: L.sugH * 0.45, background: t === 'dark' ? '#4a4a4e' : '#b8bbc4'}} />}
							<div
								style={{
									flex: 1,
									margin: '0 10px',
									height: L.sugH * 0.74,
									borderRadius: 14,
									display: 'flex',
									alignItems: 'center',
									justifyContent: 'center',
									background: i === selected ? (t === 'dark' ? '#505055' : '#ffffff') : 'transparent',
									color: ink,
									fontFamily: fonts.ui,
									fontWeight: i === selected ? 600 : 400,
									fontSize: L.kh * 0.4,
								}}
							>
								{s}
							</div>
						</React.Fragment>
					))}
				</div>
			)}
			{Object.entries(L.keys).map(([k, r]) => {
				const isLetter = k.length === 1;
				const glow = highlight[k] ?? 0;
				const press = pressed[k] ?? 0;
				const label = k === 'shift' ? '⇧' : k === 'delete' ? '⌫' : k === 'space' ? 'space' : k === 'return' ? 'return' : k === '123' ? '123' : upper ? k.toUpperCase() : k;
				return (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: r.x,
							top: r.y + press * 3,
							width: r.w,
							height: r.h,
							borderRadius: L.kw * 0.16,
							background: glow > 0 ? `color-mix(in srgb, ${warm} ${Math.round(glow * 85)}%, ${isLetter ? key : special})` : isLetter || k === 'space' ? key : special,
							boxShadow: glow > 0 ? `${shadow}, 0 0 ${40 * glow}px ${warm}` : shadow,
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							color: glow > 0.5 ? '#1a1205' : ink,
							fontFamily: fonts.ui,
							fontWeight: 400,
							fontSize: isLetter ? L.kh * 0.5 : L.kh * 0.34,
							paddingBottom: isLetter ? L.kh * 0.06 : 0,
							boxSizing: 'border-box',
							filter: press > 0 ? `brightness(${1 - press * 0.25})` : undefined,
						}}
					>
						{label}
					</div>
				);
			})}
			{zones &&
				zoneOpacity > 0 &&
				Object.entries(zones).map(([k, s]) => {
					const r = L.keys[k];
					if (!r) return null;
					const zw = (r.w + L.kw * 0.13) * s;
					const zh = (r.h + L.kh * 0.3) * Math.sqrt(s);
					return (
						<div
							key={`z${k}`}
							style={{
								position: 'absolute',
								left: r.x + r.w / 2 - zw / 2,
								top: r.y + r.h / 2 - zh / 2,
								width: zw,
								height: zh,
								borderRadius: L.kw * 0.2,
								border: `3px solid ${warm}`,
								background: `color-mix(in srgb, ${warm} ${Math.round(18 + s * 14)}%, transparent)`,
								opacity: zoneOpacity,
								display: 'flex',
								alignItems: 'flex-end',
								justifyContent: 'center',
								boxShadow: s > 1.1 ? `0 0 30px ${warm}` : undefined,
								zIndex: s > 1 ? 3 : 2,
							}}
						>
							{zoneLabels[k] && <div style={{fontFamily: fonts.mono, fontWeight: 700, fontSize: L.kh * 0.24, color: '#fff', textShadow: '0 1px 6px rgba(0,0,0,0.9)', marginBottom: 4}}>{zoneLabels[k]}</div>}
						</div>
					);
				})}
			{pop && pop.p > 0 && L.keys[pop.key] && <KeyPop r={L.keys[pop.key]} p={pop.p} letter={upper ? pop.key.toUpperCase() : pop.key} kw={L.kw} theme={t} fontFamily={fonts.ui} />}
		</div>
	);
};

const KeyPop: React.FC<{r: KeyRect; p: number; letter: string; kw: number; theme: 'dark' | 'light'; fontFamily: string}> = ({r, p, letter, kw, theme, fontFamily}) => {
	const a = prog(p, 0, 0.4, E.back);
	const bw = r.w * 1.55;
	const bh = r.h * 2.3;
	const bg = theme === 'dark' ? '#8a8a8f' : '#ffffff';
	return (
		<div
			style={{
				position: 'absolute',
				left: r.x + r.w / 2 - bw / 2,
				top: r.y + r.h - bh,
				width: bw,
				height: bh,
				transformOrigin: '50% 100%',
				transform: `scale(${mix(0.6, 1, a)})`,
				opacity: clamp01(a * 2),
				zIndex: 10,
				filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.45))',
			}}
		>
			<svg width={bw} height={bh} viewBox={`0 0 ${bw} ${bh}`} style={{position: 'absolute', inset: 0}}>
				<path
					d={`M ${bw * 0.08} ${bh * 0.08} Q ${bw * 0.08} 0 ${bw * 0.2} 0 L ${bw * 0.8} 0 Q ${bw * 0.92} 0 ${bw * 0.92} ${bh * 0.08} L ${bw * 0.92} ${bh * 0.42}
             Q ${bw * 0.92} ${bh * 0.5} ${bw * 0.82} ${bh * 0.56} L ${bw * 0.82} ${bh * 0.94} Q ${bw * 0.82} ${bh} ${bw * 0.74} ${bh} L ${bw * 0.26} ${bh}
             Q ${bw * 0.18} ${bh} ${bw * 0.18} ${bh * 0.94} L ${bw * 0.18} ${bh * 0.56} Q ${bw * 0.08} ${bh * 0.5} ${bw * 0.08} ${bh * 0.42} Z`}
					fill={bg}
				/>
			</svg>
			<div style={{position: 'absolute', left: 0, top: bh * 0.04, width: bw, height: bh * 0.42, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily, fontSize: kw * 1.05, color: theme === 'dark' ? '#fff' : '#000'}}>
				{letter}
			</div>
		</div>
	);
};

/* ------------------------------------------------------------------ Messages */
export type Bubble = {from: 'me' | 'them'; text: string; p: number};

export const Messages: React.FC<{
	w?: number;
	h?: number;
	contact?: string;
	initials?: string;
	bubbles: Bubble[];
	draft?: string;
	caret?: boolean;
	frame?: number;
	theme?: 'dark' | 'light';
	top?: number;
	style?: React.CSSProperties;
}> = ({w = 640, h = 900, contact = 'Sam', initials, bubbles, draft = '', caret = true, frame = 0, theme, top = 70, style}) => {
	const {pal, fonts} = useKit();
	const t = theme ?? pal.mode;
	const them = t === 'dark' ? '#2c2c30' : '#e9e9eb';
	const ink = t === 'dark' ? '#fff' : '#000';
	const fs = w * 0.052;
	return (
		<div style={{position: 'relative', width: w, height: h, background: t === 'dark' ? '#000' : '#fff', fontFamily: fonts.ui, ...style}}>
			<div style={{position: 'absolute', left: 0, top, width: w, textAlign: 'center'}}>
				<div style={{width: w * 0.13, height: w * 0.13, borderRadius: '50%', margin: '0 auto', background: 'linear-gradient(160deg,#a5adbb,#6d7584)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: w * 0.05}}>
					{initials ?? contact.slice(0, 1)}
				</div>
				<div style={{marginTop: 8, fontSize: w * 0.032, color: ink, opacity: 0.9}}>{contact} ›</div>
			</div>
			<div style={{position: 'absolute', left: 0, right: 0, bottom: w * 0.2, display: 'flex', flexDirection: 'column', gap: w * 0.018, padding: `0 ${w * 0.04}px`}}>
				{bubbles.map((b, i) => {
					const a = prog(b.p, 0, 1, E.back);
					if (b.p <= 0) return null;
					return (
						<div key={i} style={{display: 'flex', justifyContent: b.from === 'me' ? 'flex-end' : 'flex-start'}}>
							<div
								style={{
									maxWidth: '76%',
									padding: `${fs * 0.42}px ${fs * 0.7}px`,
									borderRadius: fs * 1.1,
									background: b.from === 'me' ? '#0a84ff' : them,
									color: b.from === 'me' ? '#fff' : ink,
									fontSize: fs,
									lineHeight: 1.25,
									transformOrigin: b.from === 'me' ? '100% 100%' : '0% 100%',
									transform: `scale(${mix(0.5, 1, a)})`,
									opacity: clamp01(b.p * 3),
								}}
							>
								{b.text}
							</div>
						</div>
					);
				})}
			</div>
			<div style={{position: 'absolute', left: w * 0.035, right: w * 0.035, bottom: w * 0.05, display: 'flex', alignItems: 'center', gap: w * 0.025}}>
				<div style={{width: w * 0.085, height: w * 0.085, borderRadius: '50%', background: t === 'dark' ? '#2c2c30' : '#e9e9eb', color: ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: w * 0.06, fontWeight: 300}}>+</div>
				<div style={{flex: 1, height: w * 0.09, borderRadius: 999, border: `2px solid ${t === 'dark' ? '#3a3a3e' : '#d0d0d5'}`, display: 'flex', alignItems: 'center', padding: `0 ${w * 0.03}px`, fontSize: fs * 0.9, color: ink}}>
					<span style={{whiteSpace: 'pre'}}>{draft || <span style={{opacity: 0.35}}>iMessage</span>}</span>
					{caret && <span style={{width: 3, height: fs * 1.05, background: '#0a84ff', marginLeft: 3, opacity: Math.floor(frame / 16) % 2 === 0 ? 1 : 0}} />}
					<div style={{flex: 1}} />
					{draft && (
						<div style={{width: w * 0.065, height: w * 0.065, borderRadius: '50%', background: '#0a84ff', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: w * 0.04, fontWeight: 700}}>↑</div>
					)}
				</div>
			</div>
		</div>
	);
};

/* ------------------------------------------------------------------ Notification / Lock screen */
export const Notification: React.FC<{
	w?: number;
	app: string;
	icon?: React.ReactNode;
	iconBg?: string;
	title: string;
	body?: string;
	time?: string;
	p?: number;
	theme?: 'dark' | 'light';
	style?: React.CSSProperties;
}> = ({w = 640, app, icon, iconBg = '#0a84ff', title, body, time = 'now', p = 1, theme, style}) => {
	const {pal, fonts} = useKit();
	const t = theme ?? pal.mode;
	const a = prog(p, 0, 1, E.out);
	if (p <= 0) return null;
	return (
		<div
			style={{
				width: w,
				borderRadius: w * 0.06,
				padding: w * 0.035,
				boxSizing: 'border-box',
				display: 'flex',
				gap: w * 0.03,
				alignItems: 'center',
				background: t === 'dark' ? 'rgba(48,48,54,0.78)' : 'rgba(255,255,255,0.82)',
				backdropFilter: 'blur(20px)',
				boxShadow: '0 20px 50px rgba(0,0,0,0.3)',
				transform: `translateY(${(1 - a) * -40}px) scale(${mix(0.94, 1, a)})`,
				opacity: clamp01(p * 2.5),
				fontFamily: fonts.ui,
				color: t === 'dark' ? '#fff' : '#000',
				...style,
			}}
		>
			<div style={{width: w * 0.105, height: w * 0.105, borderRadius: w * 0.026, background: iconBg, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: w * 0.06, color: '#fff'}}>{icon}</div>
			<div style={{flex: 1, minWidth: 0}}>
				<div style={{display: 'flex', justifyContent: 'space-between', fontSize: w * 0.034, opacity: 0.6, marginBottom: 2}}>
					<span style={{textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600}}>{app}</span>
					<span>{time}</span>
				</div>
				<div style={{fontWeight: 650 as any, fontSize: w * 0.04}}>{title}</div>
				{body && <div style={{fontSize: w * 0.037, opacity: 0.85, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{body}</div>}
			</div>
		</div>
	);
};

export const LockScreen: React.FC<{w: number; h: number; time?: string; date?: string; wallpaper?: [string, string]; children?: React.ReactNode}> = ({
	w,
	h,
	time = '9:41',
	date = 'Tuesday 8 September',
	wallpaper = ['#1b2a4a', '#0b0f1c'],
	children,
}) => {
	const {fonts} = useKit();
	return (
		<div style={{position: 'absolute', inset: 0, width: w, height: h, background: `linear-gradient(170deg, ${wallpaper[0]} 0%, ${wallpaper[1]} 100%)`, color: '#fff'}}>
			<div style={{position: 'absolute', top: w * 0.2, width: w, textAlign: 'center', fontFamily: fonts.ui, fontSize: w * 0.05, fontWeight: 600, opacity: 0.9}}>{date}</div>
			<div style={{position: 'absolute', top: w * 0.25, width: w, textAlign: 'center', fontFamily: fonts.caption, fontSize: w * 0.24, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1}}>{time}</div>
			<div style={{position: 'absolute', left: w * 0.04, right: w * 0.04, top: w * 0.62, display: 'flex', flexDirection: 'column', gap: w * 0.025}}>{children}</div>
		</div>
	);
};
