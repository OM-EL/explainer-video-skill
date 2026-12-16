import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {continueRender, delayRender, interpolateColors, useCurrentFrame, useVideoConfig} from 'remotion';
import {useTimeline} from './cues';
import {EMOJI, fontsLoaded, useFonts} from './fonts';
import {useLook} from './look';
import {E, clamp01, mix, prog} from './motion';

/* ------------------------------------------------------------------ measuring */
// Every caption word is measured once, INSIDE the caption's own subtree (same parent,
// same inherited styles, same loaded font), so measured width == rendered width.
const wkey = (weight: number, text: string) => `${weight}|${text}`;

const Measurer: React.FC<{texts: string[]; weights: number[]; family: string; size: number; ls: number; onDone: (m: Map<string, number>) => void}> = ({
	texts,
	weights,
	family,
	size,
	ls,
	onDone,
}) => {
	const ref = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const m = new Map<string, number>();
		// the layout width, not getBoundingClientRect: a reel drawn scaled or tilted inside another composition
		// (the product film) must still measure its words in its own pixels
		ref.current?.querySelectorAll<HTMLElement>('[data-k]').forEach((n) => m.set(n.dataset.k!, parseFloat(getComputedStyle(n).width) || n.offsetWidth));
		onDone(m);
	}, []); // eslint-disable-line react-hooks/exhaustive-deps
	return (
		<div ref={ref} style={{position: 'absolute', left: 0, top: 0, visibility: 'hidden', pointerEvents: 'none'}}>
			{weights.flatMap((w) =>
				texts.map((t) => (
					<span key={wkey(w, t)} data-k={wkey(w, t)} style={{position: 'absolute', whiteSpace: 'pre', fontFamily: family, fontSize: size, fontWeight: w, letterSpacing: ls, lineHeight: 1}}>
						{t}
					</span>
				)),
			)}
		</div>
	);
};

/** Holds the frame until the caption font is really loaded, so widths are exact. */
export function useFontReady(family: string, weights: number[], size: number) {
	const [ready, setReady] = useState(false);
	const [handle] = useState(() => delayRender(`font ${family}`));
	useEffect(() => {
		let done = false;
		// the Google Fonts loader adds a face to document.fonts only once it has downloaded,
		// so wait for the loader itself first, then for the exact weights to be usable
		fontsLoaded()
			.then(() => Promise.all(weights.map((w) => document.fonts.load(`${w} ${size}px ${family}`))))
			.catch(() => undefined)
			.then(() => document.fonts.ready)
			.then(() => {
				if (done) return;
				done = true;
				setReady(true);
				continueRender(handle);
			});
		return () => {
			done = true;
		};
	}, [family, handle, size, weights.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
	return ready;
}

/* ------------------------------------------------------------------ the caption */
export type CaptionProps = {
	/** 0 = dark theme colours, 1 = light theme colours (the Reel animates this) */
	lightness?: number;
	/** vertical anchor of the first line, fraction of the frame height */
	y?: number;
	hidden?: boolean;
};

/**
 * Word-by-word caption: the line builds as the voice speaks. The word being said is
 * white and bold, the words before it turn grey, and the one key word of the line
 * gets a selection box. Built from words.json, so it can never drift from the voice.
 */
export const Caption: React.FC<CaptionProps> = ({lightness = 0, y, hidden}) => {
	const tl = useTimeline();
	const look = useLook();
	const fonts = useFonts(look);
	const frame = useCurrentFrame();
	const {fps, width, height} = useVideoConfig();
	const C = look.caption;
	// sizes are written for a 1080-px short side, so they hold at every aspect
	const size = C.size * (Math.min(width, height) / 1080);
	const ready = useFontReady(fonts.caption, [C.weight, C.pastWeight], size);
	const ls = -0.01 * size;
	const [widths, setWidths] = useState<Map<string, number> | null>(null);
	const [mHandle] = useState(() => delayRender('caption widths'));
	const texts = useMemo(() => Array.from(new Set([...tl.words.map((w) => (C.uppercase ? w.text.toUpperCase() : w.text)), 'a a', 'aa'])), [tl, C.uppercase]);
	const widthOf = (weight: number, text: string) => widths?.get(wkey(weight, text)) ?? text.length * size * 0.55;
	// release the frame only AFTER the render that uses the measured widths has committed
	useEffect(() => {
		if (widths) continueRender(mHandle);
	}, [widths, mHandle]);
	const lead = Math.round(look.motion.lead * fps);
	const enterF = Math.max(3, Math.round(0.11 * fps));
	const pastF = Math.max(3, Math.round(0.12 * fps));
	const exitF = Math.max(3, Math.round(0.08 * fps));
	const t = frame / fps;

	// which page is on screen
	const pageIdx = useMemo(() => {
		let k = -1;
		for (const pg of tl.pages) if (tl.words[pg.w0].t0 - lead / fps - exitF / fps <= t + 1e-6) k = pg.i;
		return k;
	}, [tl, t, lead, fps, exitF]);

	if (!ready) return null;
	if (!widths)
		return (
			<Measurer
				texts={texts}
				weights={[C.weight, C.pastWeight]}
				family={fonts.caption}
				size={size}
				ls={ls}
				onDone={(m) => setWidths(m)}
			/>
		);
	if (hidden || pageIdx < 0) return null;
	const page = tl.pages[pageIdx];
	const next = tl.pages[pageIdx + 1];
	const startF = (w: number) => Math.round(tl.words[w].t0 * fps) - lead;
	const exitQ = next ? prog(frame, startF(next.w0) - exitF, exitF, E.in) : 0;
	if (exitQ >= 1) return null;

	const cur = interpolateColors(lightness, [0, 1], [C.current, C.currentLight]);
	const past = interpolateColors(lightness, [0, 1], [C.past, C.pastLight]);
	const keyFill = interpolateColors(lightness, [0, 1], [C.keyFill, C.keyFillLight]);
	const lineH = size * C.lineHeight;
	const anchorY = (y ?? C.y) * height;
	const space = Math.max(size * 0.18, widthOf(C.weight, 'a a') - widthOf(C.weight, 'aa'));
	const emojiW = size * 1.02 + size * 0.16;

	// the most recent word that has started (inside this page)
	let lastStarted = -1;
	for (let w = page.w0; w <= page.w1; w++) if (frame >= startF(w)) lastStarted = w;

	const items: React.ReactNode[] = [];
	page.lines.forEach(([a, b], li) => {
		// effective widths this frame (entering words grow in, so the line re-centres smoothly)
		const parts: {w: number; appear: number; pastness: number; width: number; text: string; key: boolean}[] = [];
		for (let w = a; w <= b; w++) {
			const word = tl.words[w];
			const text = C.uppercase ? word.text.toUpperCase() : word.text;
			const appear = prog(frame, startF(w), enterF, E.out);
			const isKey = !!word.key;
			const pastness = isKey || w >= lastStarted ? 0 : prog(frame, startF(w + 1), pastF, E.outSoft);
			const wb = widthOf(C.weight, text);
			const wp = widthOf(C.pastWeight, text);
			const ew = word.emoji && C.emoji ? emojiW : 0;
			parts.push({w, appear, pastness: isKey ? 0 : pastness, width: mix(wb, wp, isKey ? 0 : pastness) + ew, text, key: isKey});
		}
		const visible = parts.filter((p) => p.appear > 0);
		if (visible.length === 0) return;
		const grow = (p: (typeof parts)[number]) => Math.min(1, p.appear * 1.35);
		const total = visible.reduce((s, p, i) => s + p.width * grow(p) + (i > 0 ? space * grow(p) : 0), 0);
		let x = (C.x ?? 0.5) * width - total / 2;
		const baseY = anchorY + li * lineH;
		visible.forEach((p, i) => {
			if (i > 0) x += space * grow(p);
			const word = tl.words[p.w];
			const isCurrent = p.w === lastStarted;
			const color = p.key || isCurrent ? cur : interpolateColors(p.pastness, [0, 1], [cur, past]);
			const weight = Math.round(mix(C.weight, C.pastWeight, p.pastness) / 100) * 100;
			const blur = (1 - p.appear) * C.blur;
			const ew = word.emoji && C.emoji ? emojiW : 0;
			const textW = p.width - ew;
			const left = x;
			items.push(
				<div
					key={p.w}
					style={{
						position: 'absolute',
						left,
						top: baseY - lineH / 2,
						height: lineH,
						display: 'flex',
						alignItems: 'center',
						whiteSpace: 'nowrap',
						opacity: clamp01(p.appear * 1.4),
						filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
						transform: `translateY(${(1 - p.appear) * size * 0.16}px)`,
					}}
				>
					{ew > 0 && (
						<span style={{fontFamily: EMOJI, fontSize: size * 0.86, width: ew, display: 'inline-block', lineHeight: 1}}>{word.emoji}</span>
					)}
					{p.key && (
						<KeyBox frame={frame - startF(p.w)} fps={fps} x={ew} w={textW} h={size} fill={keyFill} stroke={C.keyStroke} handles={C.handles} />
					)}
					<span
						style={{
							position: 'relative',
							fontFamily: fonts.caption,
							fontSize: size,
							fontWeight: weight,
							color,
							letterSpacing: ls,
							lineHeight: 1,
						}}
					>
						{p.text}
					</span>
				</div>,
			);
			x += p.width * grow(p);
		});
	});

	return (
		<div
			style={{
				position: 'absolute',
				inset: 0,
				pointerEvents: 'none',
				opacity: 1 - exitQ,
				filter: exitQ > 0.01 ? `blur(${exitQ * 10}px)` : undefined,
			}}
		>
			{items}
		</div>
	);
};

/**
 * The boxed key word, drawn like a design-tool selection: two handles pop at opposite
 * corners, the outline draws itself from both, then the fill settles in.
 */
const KeyBox: React.FC<{frame: number; fps: number; x: number; w: number; h: number; fill: string; stroke: string; handles: boolean}> = ({
	frame,
	fps,
	x,
	w,
	h,
	fill,
	stroke,
	handles,
}) => {
	const padX = h * 0.12;
	const padY = h * 0.06;
	const bw = w + padX * 2;
	const bh = h * 1.06 + padY * 2;
	const sw = Math.max(2, h * 0.045);
	const r = h * 0.07;
	const f = (s: number) => s * fps;
	const handle = prog(frame, 0, f(0.07), E.back);
	const draw = prog(frame, f(0.02), f(0.13), E.out);
	const fillP = prog(frame, f(0.08), f(0.12), E.outSoft);
	const half = bw + bh;
	const hr = Math.max(5, h * 0.085);
	return (
		<svg
			width={bw + hr * 2 + 4}
			height={bh + hr * 2 + 4}
			style={{position: 'absolute', left: x - padX - hr - 2, top: `calc(50% - ${(bh + hr * 2 + 4) / 2}px)`, overflow: 'visible'}}
		>
			<g transform={`translate(${hr + 2}, ${hr + 2})`}>
				<rect x={0} y={0} width={bw} height={bh} rx={r} fill={fill} opacity={fillP} />
				{/* top-left → top-right → bottom-right */}
				<path
					d={`M 0 ${bh} L 0 0 L ${bw} 0`}
					fill="none"
					stroke={stroke}
					strokeWidth={sw}
					strokeDasharray={half}
					strokeDashoffset={half * (1 - draw)}
					strokeLinecap="round"
				/>
				<path
					d={`M ${bw} 0 L ${bw} ${bh} L 0 ${bh}`}
					fill="none"
					stroke={stroke}
					strokeWidth={sw}
					strokeDasharray={half}
					strokeDashoffset={half * (1 - draw)}
					strokeLinecap="round"
				/>
				{handles && (
					<>
						<circle cx={0} cy={0} r={hr * handle} fill={stroke} stroke="#ffffff" strokeWidth={sw * 0.8 * handle} />
						<circle cx={bw} cy={bh} r={hr * handle} fill={stroke} stroke="#ffffff" strokeWidth={sw * 0.8 * handle} />
					</>
				)}
			</g>
		</svg>
	);
};
