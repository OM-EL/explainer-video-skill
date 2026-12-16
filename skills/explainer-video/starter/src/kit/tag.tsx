import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {useKit} from './ui';

/* A signature payoff device: a flat price tag that swings in on its string and stamps the key number.
   Use it ONCE per video, at the payoff, the same design in every video (it is part of the channel's identity,
   like the voice). Builders may place it; they never restyle it per video.

     <PriceTag from={cue.at('hours')} big="13 h" small="OF A TEEN JOB" />
     sfx: {at: 'hours', src: 'thunk.wav', offset: 0.17}   ← the settle lands ~10 frames after `from` at 60 fps

   SignOff is the matching end pill for the last ~1.3 s ("new one every day"), small and low, never over the hero. */

const TAG_POINTS = '0,150 118,0 520,0 520,300 118,300'; // the tag in its own 520×300 units; the hole sits at x 96

// rough advance widths in em for fitting text into the tag body (a bold grotesk)
const EM: Record<string, number> = {' ': 0.26, ',': 0.26, '.': 0.26, ':': 0.28, i: 0.3, l: 0.3, I: 0.32, m: 0.92, w: 0.86, M: 0.95, W: 1.0};
const widthEm = (s: string) => [...s].reduce((a, c) => a + (EM[c] ?? 0.62), 0);

/** split a label into one or two balanced lines (two when it's longer than `max` characters) */
const splitLines = (s: string, max = 16): string[] => {
	if (s.length <= max) return [s];
	const mid = s.length / 2;
	let best = -1;
	for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
	return best > 0 ? [s.slice(0, best).trim(), s.slice(best + 1).trim()] : [s];
};

export const PriceTag: React.FC<{
	/** frame the tag starts falling (it settles ~40 frames later at 60 fps) */
	from: number;
	/** the number, short: "13 h", "+25 h", "3 days" */
	big: string;
	/** what it is, caps: "OF A TEEN JOB", "OF PAY, EVERY WEEK" (split into two lines past 16 characters) */
	small?: string;
	/** centre of the tag in frame px (default: centred, 61.5 % down) */
	x?: number;
	y?: number;
	width?: number;
	/** frame to fade out (optional) */
	until?: number;
	/** tag colour and ink (text + hole); default gold on navy */
	color?: string;
	ink?: string;
	/** display font (default: the look's caption font) */
	font?: string;
	/** draw the string up to the top of the frame */
	string?: boolean;
}> = ({from, big, small, x, y, width = 560, until, color = '#F5B700', ink = '#14213D', font, string = true}) => {
	const frame = useCurrentFrame();
	const {fps, width: W, height: H} = useVideoConfig();
	const {fonts} = useKit();
	const t = frame - from;
	if (t < 0) return null;
	const k = fps / 60; // motion constants were tuned at 60 fps
	const cx = x ?? W / 2;
	const cy = y ?? H * 0.615;
	// swing in from above on its string, settle at −14°
	const drop = spring({frame: t, fps, config: {damping: 11, stiffness: 140, mass: 0.7}});
	const swing = Math.exp(-t / (14 * k)) * Math.sin(t / (3.2 * k)) * 16;
	const rot = -14 + swing * (1 - Math.min(1, t / (40 * k)));
	const ty = interpolate(drop, [0, 1], [-700, 0]);
	const fade = until !== undefined ? interpolate(frame, [until, until + 8 * k], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 1;
	const h = (width * 300) / 520;
	const family = font ?? fonts.caption;
	const bigSize = Math.min(230, 350 / Math.max(widthEm(big), 0.1));
	const lines = small ? splitLines(small) : [];
	const smallSize = lines.length ? Math.min(36, ...lines.map((l) => 360 / (widthEm(l) * 1.05 + l.length * 0.004))) : 0;
	const bigY = lines.length === 0 ? 150 : lines.length === 1 ? 128 : 112;
	const smallY0 = lines.length === 1 ? 250 : 222;
	return (
		<div
			style={{
				position: 'absolute',
				left: cx - width / 2,
				top: cy - h / 2 + ty,
				width,
				height: h,
				opacity: fade,
				transformOrigin: '18% 50%',
				transform: `rotate(${rot}deg)`,
				filter: 'drop-shadow(0 18px 28px rgba(0,0,0,0.45))',
			}}
		>
			{string && (
				<div style={{position: 'absolute', left: width * 0.18 - 2, top: -1400, width: 4, height: 1400 + h / 2, background: 'rgba(255,255,255,0.85)', transform: 'rotate(14deg)', transformOrigin: 'bottom center'}} />
			)}
			<svg width={width} height={h} viewBox="-30 -30 580 360" style={{overflow: 'visible', position: 'absolute', inset: 0}}>
				<polygon points={TAG_POINTS} fill={color} stroke={color} strokeWidth={44} strokeLinejoin="round" />
				<circle cx={96} cy={150} r={27} fill={ink} />
				<text x={332} y={bigY} textAnchor="middle" dominantBaseline="central" fontFamily={family} fontWeight={800} fontSize={bigSize} letterSpacing={-bigSize * 0.025} fill={ink}>
					{big}
				</text>
				{lines.map((l, i) => (
					<text key={i} x={332} y={smallY0 + i * smallSize * 1.15} textAnchor="middle" dominantBaseline="central" fontFamily={family} fontWeight={800} fontSize={smallSize} letterSpacing={1} fill={ink}>
						{l}
					</text>
				))}
			</svg>
		</div>
	);
};

/** The end pill for the last ~1.3 s: a small tag glyph + the channel's promise. Same in every video. */
export const SignOff: React.FC<{
	from: number;
	/** the promise, e.g. <>Your channel · <span>new one every day</span></> */
	children: React.ReactNode;
	/** text inside the small tag glyph (e.g. "1h"); omit for a plain pill */
	glyph?: string;
	/** top of the pill in frame px (default 83 % down) */
	y?: number;
	color?: string;
	ink?: string;
	font?: string;
}> = ({from, children, glyph, y, color = '#F5B700', ink = '#14213D', font}) => {
	const frame = useCurrentFrame();
	const {fps, height: H} = useVideoConfig();
	const {fonts} = useKit();
	const t = frame - from;
	if (t < 0) return null;
	const k = fps / 60;
	const o = interpolate(t, [0, 6 * k], [0, 1], {extrapolateRight: 'clamp'});
	const dy = interpolate(t, [0, 8 * k], [30, 0], {extrapolateRight: 'clamp'});
	const family = font ?? fonts.caption;
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: (y ?? H * 0.833) + dy, display: 'flex', justifyContent: 'center', opacity: o}}>
			<div style={{display: 'flex', alignItems: 'center', gap: 18, background: 'rgba(10,18,48,0.88)', border: `3px solid ${color}`, borderRadius: 999, padding: glyph ? '14px 30px 14px 18px' : '14px 30px'}}>
				{glyph && (
					<svg width={96} height={56} viewBox="-30 -30 580 360" style={{overflow: 'visible', transform: 'rotate(-14deg)'}}>
						<polygon points={TAG_POINTS} fill={color} stroke={color} strokeWidth={44} strokeLinejoin="round" />
						<circle cx={96} cy={150} r={27} fill={ink} />
						<text x={338} y={150} textAnchor="middle" dominantBaseline="central" fontFamily={family} fontWeight={800} fontSize={Math.min(238, 330 / Math.max(widthEm(glyph), 0.1))} letterSpacing={-10} fill={ink}>
							{glyph}
						</text>
					</svg>
				)}
				<div style={{fontFamily: family, fontWeight: 800, fontSize: 40, color: '#fff', letterSpacing: '-0.01em'}}>{children}</div>
			</div>
		</div>
	);
};
