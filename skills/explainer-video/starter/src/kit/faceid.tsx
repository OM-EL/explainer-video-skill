import React from 'react';
import {E, clamp01, mix, prog, rand} from '../engine/motion';
import {useKit} from './ui';

/* Pieces of the real Face ID experience, redrawn: the glyph, the padlock, the parts
   next to the front camera, the chip, the settings — plus a spectrum and a crowd. */

/** The iOS Face ID glyph: four corner brackets around a face. scan → brackets breathe; ok → the face becomes a check. */
export const FaceIDGlyph: React.FC<{size?: number; scan?: number; ok?: number; color?: string; frame?: number}> = ({size = 160, scan = 0, ok = 0, color = '#ffffff', frame = 0}) => {
	const breathe = scan > 0 && ok < 1 ? Math.sin(frame * 0.35) * 0.06 * scan : 0;
	const s = size;
	const c = s / 2;
	const inset = s * (0.08 - breathe);
	const L = s * 0.22;
	const sw = s * 0.055;
	const corner = (sx: number, sy: number) => {
		const x = sx < 0 ? inset : s - inset;
		const y = sy < 0 ? inset : s - inset;
		return `M ${x} ${y - sy * L} L ${x} ${y + (sy < 0 ? 0 : 0)} Q ${x} ${y} ${x - sx * 0} ${y} M ${x} ${y} L ${x - sx * L} ${y}`;
	};
	const f = 1 - clamp01(ok * 2);
	const chk = clamp01(ok * 2 - 0.6);
	return (
		<svg width={s} height={s} viewBox={`0 0 ${s} ${s}`}>
			<g stroke={ok > 0.5 ? '#34C759' : color} strokeWidth={sw} strokeLinecap="round" fill="none" style={{transition: 'none'}}>
				{[
					[-1, -1],
					[1, -1],
					[1, 1],
					[-1, 1],
				].map(([sx, sy], i) => (
					<path key={i} d={corner(sx, sy)} />
				))}
				<g opacity={f}>
					<line x1={c - s * 0.14} y1={c - s * 0.12} x2={c - s * 0.14} y2={c - s * 0.04} />
					<line x1={c + s * 0.14} y1={c - s * 0.12} x2={c + s * 0.14} y2={c - s * 0.04} />
					<path d={`M ${c} ${c - s * 0.1} L ${c} ${c + s * 0.06} L ${c - s * 0.04} ${c + s * 0.06}`} />
					<path d={`M ${c - s * 0.16} ${c + s * 0.15} Q ${c} ${c + s * 0.26} ${c + s * 0.16} ${c + s * 0.15}`} />
				</g>
				{chk > 0 && <path d={`M ${c - s * 0.18} ${c} L ${c - s * 0.04} ${c + s * 0.14} L ${c + s * 0.2} ${c - s * 0.14}`} strokeDasharray={s} strokeDashoffset={s * (1 - chk)} />}
			</g>
		</svg>
	);
};

/** The lock-screen padlock: the shackle lifts and swings open. */
export const Padlock: React.FC<{size?: number; open?: number; color?: string}> = ({size = 60, open = 0, color = '#ffffff'}) => {
	const o = prog(open, 0, 1, E.back);
	const w = size;
	const h = size * 1.25;
	return (
		<svg width={w * 1.5} height={h} viewBox={`0 0 ${w * 1.5} ${h}`} style={{overflow: 'visible'}}>
			<g transform={`translate(${w * 0.25} 0)`}>
				<g transform={`translate(0 ${-o * h * 0.12}) rotate(${-o * 28} ${w * 0.78} ${h * 0.45})`}>
					<path d={`M ${w * 0.22} ${h * 0.46} L ${w * 0.22} ${h * 0.3} A ${w * 0.28} ${w * 0.28} 0 0 1 ${w * 0.78} ${h * 0.3} L ${w * 0.78} ${h * 0.46}`} fill="none" stroke={color} strokeWidth={w * 0.11} strokeLinecap="round" />
				</g>
				<rect x={0} y={h * 0.44} width={w} height={h * 0.56} rx={w * 0.14} fill={color} />
			</g>
		</svg>
	);
};

/** Visible light → infrared, with your eyes' range bracketed. */
export const Spectrum: React.FC<{w?: number; p?: number; ir?: number; eye?: number}> = ({w = 900, p = 1, ir = 0, eye = 0}) => {
	const {pal, fonts} = useKit();
	const visW = w * 0.62;
	const h = 120;
	return (
		<div style={{position: 'relative', width: w, height: h + 140}}>
			<div style={{position: 'absolute', left: 0, top: 70, width: visW * clamp01(p * 1.3), height: h, borderRadius: '24px 0 0 24px', overflow: 'hidden'}}>
				<div style={{width: visW, height: h, background: 'linear-gradient(90deg,#7b2ff7,#3a5cff,#18b8f5,#22d36e,#f8e71c,#ff8a00,#ff2a2a)'}} />
			</div>
			<div
				style={{
					position: 'absolute',
					left: visW,
					top: 70,
					width: (w - visW) * clamp01(p * 1.3 - 0.3),
					height: h,
					borderRadius: '0 24px 24px 0',
					background: `linear-gradient(90deg, #5a0d12, ${ir > 0 ? `color-mix(in srgb, #ff4f7a ${Math.round(ir * 60)}%, #1a0306)` : '#1a0306'})`,
					boxShadow: ir > 0 ? `0 0 ${40 * ir}px rgba(255,79,122,${0.6 * ir})` : undefined,
				}}
			/>
			<div style={{position: 'absolute', left: visW + 26, top: 70 + h / 2, transform: 'translateY(-50%)', fontFamily: fonts.caption, fontWeight: 800, fontSize: 34, letterSpacing: '0.14em', color: '#fff', opacity: clamp01(ir * 2)}}>INFRARED</div>
			<div style={{position: 'absolute', left: 0, top: 70 + h + 16, width: visW, opacity: clamp01(eye * 2)}}>
				<div style={{height: 3, background: pal.ink, opacity: 0.7}} />
				<div style={{display: 'flex', justifyContent: 'space-between'}}>
					<div style={{width: 3, height: 18, background: pal.ink, marginTop: -18, opacity: 0.7}} />
					<div style={{width: 3, height: 18, background: pal.ink, marginTop: -18, opacity: 0.7}} />
				</div>
				<div style={{textAlign: 'center', fontFamily: fonts.caption, fontWeight: 800, fontSize: 28, letterSpacing: '0.14em', color: pal.ink, marginTop: 4}}>WHAT YOUR EYES SEE</div>
			</div>
			<div style={{position: 'absolute', left: 0, top: 18, fontFamily: fonts.ui, fontSize: 24, color: pal.muted, opacity: clamp01(p * 2)}}>violet</div>
			<div style={{position: 'absolute', left: visW - 50, top: 18, fontFamily: fonts.ui, fontSize: 24, color: pal.muted, opacity: clamp01(p * 2)}}>red</div>
		</div>
	);
};

/** The parts next to the front camera, magnified. Each part lights and labels on its word. */
export const TrueDepthModule: React.FC<{w?: number; flood?: number; dot?: number; ir?: number; cam?: number}> = ({w = 940, flood = 0, dot = 0, ir = 0, cam = 1}) => {
	const {fonts, pal} = useKit();
	const h = w * 0.3;
	const parts = [
		{k: 'ir', x: 0.14, r: 0.06, label: 'infrared camera', p: ir, glow: '#ff4f7a'},
		{k: 'flood', x: 0.32, r: 0.042, label: 'flood illuminator', p: flood, glow: '#ff4f7a'},
		{k: 'cam', x: 0.62, r: 0.062, label: 'front camera', p: cam * 0.6, glow: '#60a5fa'},
		{k: 'dot', x: 0.84, r: 0.05, label: 'dot projector', p: dot, glow: '#ff4f7a'},
	];
	return (
		<div style={{position: 'relative', width: w, height: h + 200}}>
			<div style={{position: 'absolute', left: 0, top: 100, width: w, height: h, borderRadius: h / 2, background: 'linear-gradient(180deg,#121317,#050507)', boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.06), 0 30px 80px rgba(0,0,0,0.35)'}} />
			{parts.map((pt, i) => {
				const cx = pt.x * w;
				const cy = 100 + h / 2;
				const r = pt.r * w;
				const on = clamp01(pt.p);
				const up = i % 2 === 0;
				return (
					<React.Fragment key={pt.k}>
						<div
							style={{
								position: 'absolute',
								left: cx - r,
								top: cy - r,
								width: r * 2,
								height: r * 2,
								borderRadius: '50%',
								background: pt.k === 'cam' ? 'radial-gradient(circle at 40% 35%, #3b4a6b, #0b1020 60%, #000 100%)' : 'radial-gradient(circle at 40% 35%, #3a2a30, #120a0d 60%, #000 100%)',
								boxShadow: on > 0 ? `0 0 ${50 * on}px ${pt.glow}, inset 0 0 ${20 * on}px ${pt.glow}` : 'inset 0 0 0 2px rgba(255,255,255,0.06)',
								border: '2px solid rgba(255,255,255,0.08)',
							}}
						/>
						<div style={{position: 'absolute', left: cx, top: up ? 100 - 18 : 100 + h + 18, transform: `translate(-50%, ${up ? '-100%' : '0'})`, opacity: on, textAlign: 'center'}}>
							<div style={{width: 3, height: 40, background: pal.ink, opacity: 0.8, margin: '0 auto'}} />
						</div>
						<div
							style={{
								position: 'absolute',
								left: cx,
								top: up ? 100 - 66 : 100 + h + 62,
								transform: `translate(-50%, ${up ? '-100%' : '0'}) translateY(${(1 - on) * 10}px)`,
								opacity: on,
								fontFamily: fonts.caption,
								fontWeight: 800,
								fontSize: 28,
								letterSpacing: '0.12em',
								textTransform: 'uppercase',
								color: pal.ink,
								whiteSpace: 'nowrap',
							}}
						>
							{pt.label}
						</div>
					</React.Fragment>
				);
			})}
		</div>
	);
};

/** The phone's main chip with its isolated Secure Enclave. */
export const EnclaveChip: React.FC<{size?: number; p?: number; enclave?: number; lock?: number}> = ({size = 520, p = 1, enclave = 0, lock = 0}) => {
	const {pal, fonts} = useKit();
	const pins = 14;
	const a = prog(p, 0, 1, E.out);
	return (
		<div style={{position: 'relative', width: size, height: size, transform: `scale(${mix(0.85, 1, a)})`, opacity: clamp01(p * 2)}}>
			{Array.from({length: pins}).map((_, i) =>
				['top', 'bottom', 'left', 'right'].map((side) => {
					const t = (i + 0.5) / pins;
					const st: React.CSSProperties = side === 'top' || side === 'bottom' ? {left: size * 0.12 + t * size * 0.76 - 5, width: 10, height: size * 0.08, [side]: 0} : {top: size * 0.12 + t * size * 0.76 - 5, height: 10, width: size * 0.08, [side]: 0};
					return <div key={`${side}${i}`} style={{position: 'absolute', background: 'linear-gradient(180deg,#d9c48f,#a8894a)', borderRadius: 3, ...st}} />;
				}),
			)}
			<div style={{position: 'absolute', inset: size * 0.08, borderRadius: size * 0.05, background: 'linear-gradient(145deg,#2a2d35,#14161b)', boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.08), 0 30px 80px rgba(0,0,0,0.5)'}}>
				{Array.from({length: 6}).map((_, r) =>
					Array.from({length: 6}).map((_, c) => (
						<div key={`${r}${c}`} style={{position: 'absolute', left: `${10 + c * 13.5}%`, top: `${10 + r * 13.5}%`, width: '10%', height: '10%', borderRadius: 6, background: `rgba(120,140,180,${0.08 + rand(r * 6 + c) * 0.12})`}} />
					)),
				)}
				<div
					style={{
						position: 'absolute',
						right: '8%',
						bottom: '8%',
						width: '40%',
						height: '34%',
						borderRadius: 14,
						background: `color-mix(in srgb, ${pal.ok} ${Math.round(enclave * 30)}%, #1b1e25)`,
						border: `3px solid ${enclave > 0 ? pal.ok : 'rgba(255,255,255,0.12)'}`,
						boxShadow: enclave > 0 ? `0 0 ${40 * enclave}px ${pal.ok}` : undefined,
						display: 'flex',
						flexDirection: 'column',
						alignItems: 'center',
						justifyContent: 'center',
						gap: 8,
					}}
				>
					<div style={{fontSize: size * 0.09, opacity: clamp01(lock * 2)}}>🔒</div>
					<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: size * 0.045, letterSpacing: '0.1em', color: '#fff', textAlign: 'center', opacity: clamp01(enclave * 2)}}>SECURE ENCLAVE</div>
				</div>
			</div>
		</div>
	);
};

/** The old Touch ID home button with fingerprint ridges. */
export const TouchIDButton: React.FC<{size?: number; scan?: number}> = ({size = 220, scan = 0}) => (
	<svg width={size} height={size} viewBox="0 0 100 100">
		<circle cx={50} cy={50} r={47} fill="#15171c" stroke="#b7bcc6" strokeWidth={3} />
		<circle cx={50} cy={50} r={41} fill="#0d0e12" />
		{Array.from({length: 7}).map((_, i) => (
			<path
				key={i}
				d={`M ${50 - 6 - i * 4} ${62 + i * 1.5} Q ${50 - 6 - i * 4} ${36 - i * 4} 50 ${34 - i * 4} Q ${50 + 6 + i * 4} ${36 - i * 4} ${50 + 6 + i * 4} ${62 + i * 1.5}`}
				fill="none"
				stroke={scan > 0 ? `rgba(52,199,89,${0.35 + 0.65 * scan})` : '#6b7280'}
				strokeWidth={2.2}
				strokeLinecap="round"
				strokeDasharray={i % 2 ? '8 3' : undefined}
			/>
		))}
	</svg>
);

/** A crowd as dots (each dot = `per` people); one is the stranger who gets in. */
export const CrowdGrid: React.FC<{n: number; cols: number; dot?: number; gap?: number; p?: number; odd?: number; oddP?: number; color?: string}> = ({n, cols, dot = 14, gap = 6, p = 1, odd = -1, oddP = 0, color}) => {
	const {pal} = useKit();
	const c = color ?? pal.muted;
	return (
		<div style={{display: 'grid', gridTemplateColumns: `repeat(${cols}, ${dot}px)`, gap}}>
			{Array.from({length: n}).map((_, i) => {
				const q = clamp01(p * 1.5 - (i / n) * 0.5);
				const isOdd = i === odd;
				return (
					<div
						key={i}
						style={{
							width: dot,
							height: dot,
							borderRadius: '50%',
							background: isOdd && oddP > 0 ? pal.danger : c,
							opacity: q * (isOdd ? 1 : 0.55),
							transform: isOdd ? `scale(${1 + oddP * 0.9})` : undefined,
							boxShadow: isOdd && oddP > 0 ? `0 0 ${18 * oddP}px ${pal.danger}` : undefined,
						}}
					/>
				);
			})}
		</div>
	);
};

/** An iOS Settings screen with toggle rows. */
export const SettingsList: React.FC<{w?: number; path?: string; title: string; rows: {label: string; on: number; note?: string}[]; theme?: 'dark' | 'light'}> = ({w = 640, path, title, rows, theme}) => {
	const {pal, fonts} = useKit();
	const t = theme ?? pal.mode;
	const bg = t === 'dark' ? '#000' : '#f2f2f7';
	const cell = t === 'dark' ? '#1c1c1e' : '#ffffff';
	const ink = t === 'dark' ? '#fff' : '#000';
	return (
		<div style={{width: w, background: bg, fontFamily: fonts.ui, padding: '24px 0 30px', boxSizing: 'border-box'}}>
			{path && <div style={{padding: '0 34px', fontSize: w * 0.034, color: '#0a84ff'}}>‹ {path}</div>}
			<div style={{padding: '10px 34px 18px', fontSize: w * 0.06, fontWeight: 700, color: ink}}>{title}</div>
			<div style={{margin: '0 24px', borderRadius: 18, background: cell, overflow: 'hidden'}}>
				{rows.map((r, i) => (
					<div key={i} style={{display: 'flex', alignItems: 'center', padding: '22px 24px', borderTop: i ? `1px solid ${t === 'dark' ? '#2c2c2e' : '#e5e5ea'}` : undefined}}>
						<div style={{flex: 1, fontSize: w * 0.04, color: ink}}>{r.label}</div>
						<div style={{width: w * 0.13, height: w * 0.078, borderRadius: 999, background: `color-mix(in srgb, #34C759 ${Math.round(clamp01(r.on) * 100)}%, ${t === 'dark' ? '#39393d' : '#e9e9ea'})`, position: 'relative'}}>
							<div style={{position: 'absolute', top: w * 0.006, left: mix(w * 0.006, w * 0.058, prog(r.on, 0, 1, E.out)), width: w * 0.066, height: w * 0.066, borderRadius: '50%', background: '#fff', boxShadow: '0 2px 6px rgba(0,0,0,0.25)'}} />
						</div>
					</div>
				))}
			</div>
			{rows.some((r) => r.note) && <div style={{padding: '14px 44px 0', fontSize: w * 0.03, color: pal.muted, lineHeight: 1.35}}>{rows.find((r) => r.note)?.note}</div>}
		</div>
	);
};

/** A printed photo (instant-film frame) around any picture. */
export const Polaroid: React.FC<{w?: number; tilt?: number; children: React.ReactNode; caption?: string}> = ({w = 460, tilt = 0, children, caption}) => {
	const {fonts} = useKit();
	return (
		<div style={{width: w, padding: w * 0.06, paddingBottom: w * 0.22, background: '#fbfaf6', borderRadius: 8, boxShadow: '0 30px 70px rgba(0,0,0,0.35)', transform: `rotate(${tilt}deg)`, position: 'relative'}}>
			<div style={{width: '100%', aspectRatio: '1 / 1.1', background: '#1b1c21', overflow: 'hidden', position: 'relative'}}>{children}</div>
			{caption && <div style={{position: 'absolute', left: 0, right: 0, bottom: w * 0.06, textAlign: 'center', fontFamily: fonts.hand, fontSize: w * 0.09, color: '#333'}}>{caption}</div>}
		</div>
	);
};

/** A flat wall with the projected dot pattern (structured light on a plane). */
export const DotWall: React.FC<{w: number; h: number; n?: number; p?: number; color?: string; seed?: number}> = ({w, h, n = 700, p = 1, color = '#ff4f7a', seed = 5}) => (
	<svg width={w} height={h} style={{overflow: 'visible'}}>
		{Array.from({length: n}).map((_, i) => {
			const q = clamp01(p * 1.6 - rand(seed + i * 9) * 0.6);
			if (q <= 0) return null;
			return <circle key={i} cx={rand(seed + i) * w} cy={rand(seed + i * 3) * h} r={2.4} fill={color} opacity={0.4 + 0.6 * q} style={{filter: `drop-shadow(0 0 4px ${color})`}} />;
		})}
	</svg>
);

/** The Face ID setup ring: ticks around the face turn green as the head moves. */
export const EnrollRing: React.FC<{size: number; p: number; ticks?: number}> = ({size, p, ticks = 72}) => {
	const r0 = size * 0.42;
	return (
		<svg width={size} height={size} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
			{Array.from({length: ticks}).map((_, i) => {
				const a = (i / ticks) * Math.PI * 2 - Math.PI / 2;
				const done = i / ticks < p;
				const len = done ? size * 0.07 : size * 0.04;
				return (
					<line
						key={i}
						x1={size / 2 + Math.cos(a) * r0}
						y1={size / 2 + Math.sin(a) * r0}
						x2={size / 2 + Math.cos(a) * (r0 + len)}
						y2={size / 2 + Math.sin(a) * (r0 + len)}
						stroke={done ? '#34C759' : 'rgba(255,255,255,0.35)'}
						strokeWidth={size * 0.012}
						strokeLinecap="round"
					/>
				);
			})}
		</svg>
	);
};

/** The phone camera app: viewfinder + mode labels + shutter. `children` is what the lens sees. */
export const CameraView: React.FC<{w: number; h: number; children?: React.ReactNode; warn?: string}> = ({w, h, children, warn}) => {
	const {fonts} = useKit();
	return (
		<div style={{position: 'relative', width: w, height: h, background: '#000', borderRadius: 28, overflow: 'hidden', fontFamily: fonts.ui}}>
			<div style={{position: 'absolute', left: 0, top: h * 0.08, width: w, height: h * 0.68, overflow: 'hidden', background: '#050505'}}>{children}</div>
			{warn && <div style={{position: 'absolute', left: '50%', top: h * 0.1, transform: 'translateX(-50%)', padding: '8px 18px', borderRadius: 999, background: 'rgba(0,0,0,0.6)', color: '#FFD60A', fontSize: w * 0.045, fontWeight: 600, whiteSpace: 'nowrap'}}>{warn}</div>}
			<div style={{position: 'absolute', left: 0, top: h * 0.79, width: w, display: 'flex', justifyContent: 'center', gap: w * 0.06, fontSize: w * 0.04, fontWeight: 600, letterSpacing: '0.04em'}}>
				<span style={{color: '#888'}}>VIDEO</span>
				<span style={{color: '#FFD60A'}}>PHOTO</span>
				<span style={{color: '#888'}}>PORTRAIT</span>
			</div>
			<div style={{position: 'absolute', left: w / 2 - w * 0.1, top: h * 0.86, width: w * 0.2, height: w * 0.2, borderRadius: '50%', border: `${w * 0.012}px solid #fff`, boxSizing: 'border-box', padding: w * 0.012}}>
				<div style={{width: '100%', height: '100%', borderRadius: '50%', background: '#fff'}} />
			</div>
		</div>
	);
};

/** A bed and a bedside lamp; `on` 1 → 0 turns the light off. */
export const Bedroom: React.FC<{w?: number; on?: number; phoneGlow?: number}> = ({w = 940, on = 1, phoneGlow = 0}) => {
	const h = w * 0.62;
	const lamp = clamp01(on);
	return (
		<div style={{position: 'relative', width: w, height: h}}>
			<div style={{position: 'absolute', inset: 0, borderRadius: 30, background: `linear-gradient(180deg, ${`color-mix(in srgb, #3a2c1e ${Math.round(lamp * 100)}%, #07080c)`} 0%, ${`color-mix(in srgb, #1d1712 ${Math.round(lamp * 100)}%, #030305)`} 100%)`, overflow: 'hidden'}}>
				<div style={{position: 'absolute', left: w * 0.06, top: h * 0.08, width: w * 0.5, height: w * 0.5, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,196,120,0.55), transparent 65%)', opacity: lamp}} />
				{/* bed: headboard, pillow, blanket */}
				<div style={{position: 'absolute', left: w * 0.32, top: h * 0.3, width: w * 0.62, height: h * 0.3, borderRadius: 24, background: `color-mix(in srgb, #5b4636 ${Math.round(lamp * 100)}%, #101116)`}} />
				<div style={{position: 'absolute', left: w * 0.38, top: h * 0.46, width: w * 0.24, height: h * 0.14, borderRadius: 40, background: `color-mix(in srgb, #efe7da ${Math.round(lamp * 100)}%, #15171d)`}} />
				<div style={{position: 'absolute', left: w * 0.3, top: h * 0.58, width: w * 0.68, height: h * 0.44, borderRadius: '40px 40px 0 0', background: `color-mix(in srgb, #3f6aa8 ${Math.round(lamp * 100)}%, #0c0f18)`}} />
				{/* lamp on the nightstand */}
				<div style={{position: 'absolute', left: w * 0.06, top: h * 0.62, width: w * 0.2, height: h * 0.4, borderRadius: 10, background: `color-mix(in srgb, #6b4f37 ${Math.round(lamp * 100)}%, #0d0e12)`}} />
				<div style={{position: 'absolute', left: w * 0.135, top: h * 0.4, width: w * 0.05, height: h * 0.22, background: `color-mix(in srgb, #b9a27a ${Math.round(lamp * 100)}%, #15161a)`}} />
				<div style={{position: 'absolute', left: w * 0.08, top: h * 0.2, width: w * 0.16, height: h * 0.22, clipPath: 'polygon(20% 0, 80% 0, 100% 100%, 0 100%)', background: lamp > 0.05 ? `color-mix(in srgb, #ffe2a8 ${Math.round(lamp * 100)}%, #24252b)` : '#24252b', boxShadow: lamp > 0.05 ? `0 0 ${80 * lamp}px rgba(255,200,120,${0.8 * lamp})` : undefined}} />
				{/* the phone in the dark, on the pillow */}
				<div style={{position: 'absolute', left: w * 0.46, top: h * 0.5, width: w * 0.07, height: w * 0.13, borderRadius: 10, background: '#0d0f14', border: '2px solid #2a2d35', transform: 'rotate(-14deg)', boxShadow: phoneGlow > 0 ? `0 0 ${50 * phoneGlow}px rgba(140,170,255,${0.6 * phoneGlow})` : undefined}}>
					<div style={{position: 'absolute', inset: 4, borderRadius: 7, background: `rgba(120,150,255,${0.6 * phoneGlow})`}} />
				</div>
			</div>
		</div>
	);
};

/** A cloud backup that the data never reaches (the path is blocked on `block`). */
export const CloudBlocked: React.FC<{w?: number; p?: number; block?: number; label?: string}> = ({w = 360, p = 1, block = 0, label = 'iCloud backup'}) => {
	const {pal, fonts} = useKit();
	return (
		<div style={{position: 'relative', width: w, height: w * 0.62, opacity: clamp01(p * 2)}}>
			<svg width={w} height={w * 0.5} viewBox="0 0 100 50">
				<path d="M 25 45 C 10 45, 6 30, 18 26 C 16 12, 34 6, 42 16 C 48 4, 70 6, 70 20 C 84 18, 94 30, 86 40 C 84 44, 80 45, 76 45 Z" fill={pal.mode === 'dark' ? '#1d2230' : '#e9eef7'} stroke={pal.muted} strokeWidth={1.5} />
			</svg>
			<div style={{textAlign: 'center', fontFamily: fonts.ui, fontWeight: 600, fontSize: w * 0.07, color: pal.muted}}>{label}</div>
			{block > 0 && (
				<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={w} height={w * 0.5}>
					<line x1={w * 0.3} y1={w * 0.08} x2={w * 0.3 + w * 0.4 * clamp01(block * 2)} y2={w * 0.08 + w * 0.34 * clamp01(block * 2)} stroke={pal.danger} strokeWidth={10} strokeLinecap="round" />
					<line x1={w * 0.7} y1={w * 0.08} x2={w * 0.7 - w * 0.4 * clamp01(block * 2 - 1)} y2={w * 0.08 + w * 0.34 * clamp01(block * 2 - 1)} stroke={pal.danger} strokeWidth={10} strokeLinecap="round" />
				</svg>
			)}
		</div>
	);
};
