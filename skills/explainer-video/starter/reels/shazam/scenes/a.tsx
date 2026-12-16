import React from 'react';
import {AbsoluteFill} from 'remotion';
import {E, clamp01, mix, rand, useCue, useKit, useLook} from '../../../src/engine';
import {
	BLUE,
	BackBar,
	BandNote,
	COOL,
	Callout,
	Counter,
	F,
	Fist,
	GOLD,
	GREEN,
	ListenScreen,
	StatusBar,
	UI_BG,
	MUTED,
	PH,
	PAPER,
	People,
	Phone,
	Pint,
	Plastic,
	RED,
	Readout,
	RecordScreen,
	SoundRings,
	Spark,
	Speaker,
	StarDefs,
	StarDot,
	StarStrip,
	T,
	WSvg,
	Waveform,
	World,
	flare,
	phoneScreen,
	shakeAt,
	starXY,
	useCam,
	useClock,
	useSong,
} from './props';
import type {Cam, View, WBox} from './props';

/* ------------------------------------------------------------ the bar world (world px) */

export const BAR: WBox = {x: 0, y: 500, w: 1080, h: 1150};
/** frame 0: the phone in the bar, close (the last frame lands here again: the loop) */
export const F0: Cam = {x: 540, y: 1080, fw: 600, fh: 930};
export const WIDE: Cam = {x: 540, y: 1010, fw: 1080, fh: 1150};
const SC = phoneScreen(PH.w, PH.h);
/** the phone screen's top-left corner in world px */
export const SCR = {x: PH.x - PH.w / 2 + SC.x, y: PH.y - PH.h / 2 + SC.y, w: SC.w, h: SC.h};
/** the live picture on the listening screen (world px) */
export const PANEL = {x: SCR.x + SC.w * 0.07, y: SCR.y + SC.h * 0.2, w: SC.w * 0.86, h: SC.h * 0.36};
/** bottom of the 5-second clock under the panel (world px) */
const CLOCK_BOT = PANEL.y + PANEL.h + SC.h * 0.06 + SC.w * 0.21;
/** the live picture and the clock under it, filling the stage */
export const ON_PANEL: Cam = {x: PANEL.x + PANEL.w / 2, y: (PANEL.y - 16 + CLOCK_BOT) / 2, fw: PANEL.w * 1.1, fh: (CLOCK_BOT - PANEL.y + 16) * 1.04};
export const ON_SCREEN: Cam = {x: PH.x, y: PH.y, fw: SC.w * 1.06, fh: SC.h * 1.04};
/** where the sounds come from */
export const SPK = {x: 930, y: 640};
export const MOUTH_A = {x: 158, y: 882};
export const MOUTH_B = {x: 282, y: 904};
export const GLASS_A = {x: 790, y: 1150};
export const GLASS_B = {x: 960, y: 1150};
export const MIC = {x: PH.x, y: PH.y + PH.h / 2 - 8};

/** listening progress on the hook's phone (and on the last frames, so the reel loops) */
export const recAt = (g: number) => clamp01(0.62 + g * 0.45);

/** A far layer in its own svg so its blur stays cheap. */
const BSvg: React.FC<{blur: number; children: React.ReactNode; box?: [number, number, number, number]}> = ({blur, children, box = [-520, 330, 2120, 1800]}) => (
	<svg width={box[2]} height={box[3]} viewBox={box.join(' ')} style={{position: 'absolute', left: box[0], top: box[1], overflow: 'visible', filter: blur > 0.2 ? `blur(${blur.toFixed(2)}px)` : undefined}}>
		{children}
	</svg>
);

/**
 * The bar, the phone held up in it, and the sounds. Everything is on the camera `v`; depth comes from parallax and
 * focus (the closer the camera is to the phone, the softer the room).
 */
export const BarWorld: React.FC<{
	v: View;
	g: number;
	id: string;
	screen: React.ReactNode;
	song?: number;
	talk?: number;
	clink?: number;
	clinkAt?: number;
	glasses?: number;
	converge?: number;
	room?: number;
	phoneY?: number;
}> = ({v, g, id, screen, song = 1, talk = 0.4, clink = -1, glasses = 0, converge = 0, room = 1, phoneY = 0}) => {
	const {total} = useClock();
	// whole ring cycles over the reel, so the last frame's rings match frame 0's
	const per = (base: number) => total / Math.max(1, Math.round(total / base));
	const focus = clamp01((v.z - 1) / 1.6);
	const backBlur = mix(2.4, 7, focus);
	const midBlur = mix(0.8, 5, focus);
	// the glasses meet for the clink (0 apart → 1 touching → back)
	const meet = clink >= 0 ? Math.sin(Math.PI * clamp01(clink * 1.25)) : 0;
	const ax = GLASS_A.x + meet * 70;
	const bx = GLASS_B.x - meet * 70;
	const sparkP = clink >= 0 ? clamp01((clink - 0.32) / 0.5) : 0;
	return (
		<>
			<World v={v} par={0.72}>
				<BSvg blur={backBlur}>
					<BackBar id={`${id}-bb`} glow={room} />
					<Speaker x={SPK.x} y={SPK.y} t={g} id={`${id}-spk`} on={song} />
				</BSvg>
			</World>
			<World v={v} par={0.72}>
				<WSvg>
					<SoundRings x={SPK.x} y={SPK.y + 30} t={g} kind="song" p={song} n={5} reach={mix(760, 980, converge)} period={per(1.5)} arc={[Math.PI * 0.55, Math.PI * 1.18]} />
				</WSvg>
			</World>
			<World v={v} par={0.86}>
				<BSvg blur={midBlur}>
					<People x={120} y={860} t={g} talk={talk} />
				</BSvg>
			</World>
			<World v={v} par={0.86}>
				<WSvg>
					<SoundRings x={MOUTH_A.x + 10} y={MOUTH_A.y} t={g} kind="talk" p={talk} n={3} reach={300} period={per(1.1)} arc={[-0.9, 0.9]} />
					<SoundRings x={MOUTH_B.x - 10} y={MOUTH_B.y} t={g + 0.4} kind="talk" p={talk * 0.8} n={3} reach={260} period={per(1.3)} arc={[Math.PI - 0.9, Math.PI + 0.9]} />
				</WSvg>
			</World>
			<World v={v} par={0.93}>
				<BSvg blur={midBlur * 0.6}>
					<Counter id={`${id}-ct`} />
					<g opacity={glasses}>
						<Fist x={ax - 6} y={GLASS_A.y - 70} flip={-1} s={0.9} />
						<Pint x={ax} y={GLASS_A.y} rot={8 + meet * 6} id={`${id}-pa`} />
						<Fist x={bx + 6} y={GLASS_B.y - 70} flip={1} s={0.9} />
						<Pint x={bx} y={GLASS_B.y} rot={-8 - meet * 6} id={`${id}-pb`} />
					</g>
				</BSvg>
			</World>
			<World v={v} par={0.93}>
				<WSvg>
					<Spark x={(ax + bx) / 2} y={GLASS_A.y - 175} p={sparkP} />
					{clink >= 0 && <SoundRings x={(ax + bx) / 2} y={GLASS_A.y - 175} t={g} kind="clink" n={3} reach={360} burst={clamp01((clink - 0.32) / 0.68)} />}
				</WSvg>
			</World>
			<World v={v}>
				{phoneY < 1400 && (
					<Phone x={PH.x} y={PH.y + phoneY}>
						{screen}
					</Phone>
				)}
			</World>
		</>
	);
};

/** the stars on the hook's live picture (world px over PANEL), the ones kept */
const PanelStars: React.FC<{id: string; o: number; flareP?: number; focus?: number; tw: number}> = ({id, o, flareP = 1, focus = -1, tw}) => {
	const song = useSong();
	if (o <= 0) return null;
	return (
		<WSvg>
			<StarDefs id={id} />
			{song.noisy.map((s, i) => {
				const p = starXY(s, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
				const tws = 0.85 + 0.15 * Math.sin(tw * 3 + i * 1.7);
				return <StarDot key={i} x={p.x} y={p.y} r={(1.1 + s.e * 1.6) * (i === focus ? flareP : 1)} id={id} kind="g" o={o} tw={tws} spike={i === focus ? (flareP - 1) * 0.8 : 0} />;
			})}
		</WSvg>
	);
};

/** pixels of the picture blown away (world px over PANEL) */
const Debris: React.FC<{p: number}> = ({p}) => {
	const song = useSong();
	if (p <= 0 || p >= 1) return null;
	const els: React.ReactNode[] = [];
	for (let i = 0; i < 220; i++) {
		const t = Math.floor(rand(i * 3.3) * T);
		const f = Math.floor(rand(i * 7.1) * F * 0.8);
		const v = song.clean[t * F + f] + song.noise[t * F + f];
		if (v < song.max * 0.04) continue;
		const start = (t / T) * 0.55 + rand(i * 1.9) * 0.2;
		const q = clamp01((p - start) / 0.4);
		if (q <= 0 || q >= 1) continue;
		const x0 = PANEL.x + (t / T) * PANEL.w;
		const y0 = PANEL.y + PANEL.h - (f / F) * PANEL.h;
		const dx = (40 + rand(i * 5.5) * 180) * q;
		const dy = (-30 - rand(i * 2.7) * 120) * q + q * q * 60;
		const sz = 3 + rand(i) * 4;
		els.push(<rect key={i} x={x0 + dx} y={y0 + dy} width={sz} height={sz} fill={rand(i * 9) > 0.5 ? '#F5B53D' : '#B06A1A'} opacity={(1 - q) * 0.9} transform={`rotate(${q * 140 * (rand(i) - 0.5)} ${x0 + dx} ${y0 + dy})`} />);
	}
	return <WSvg>{els}</WSvg>;
};

/* ============================================================ 1 · hook */

/** "Shazam can name a song in a loud bar from five seconds of sound. And to do it, it throws away almost
 *  everything it hears. So what does it keep?" */
export const Hook: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const {g} = useClock();
	const song = useSong();
	// the star the camera drops onto on "keep": a bright one near the panel's middle
	const focusIdx = React.useMemo(() => {
		let best = 0;
		let score = -1;
		song.noisy.forEach((s, i) => {
			const sc = s.e - Math.abs(s.t - 110) / 400 - Math.abs(s.f - 30) / 200;
			if (sc > score) {
				score = sc;
				best = i;
			}
		});
		return best;
	}, [song]);
	const fp = starXY(song.noisy[focusIdx], PANEL.x, PANEL.y, PANEL.w, PANEL.h);
	const v = useCam(BAR, F0, [
		{at: 'bar', ...WIDE, dur: 0.7},
		{at: 'five', x: 540, y: 1040, fw: 640, fh: 980, dur: 0.6},
		{at: 'sound', ...ON_PANEL, dur: 0.75},
		{at: 'keep', x: fp.x, y: fp.y, fw: 120, fh: 110, dur: 0.55},
	]);
	const result = c.p('name', c.sec(0.4), E.out) * (1 - c.p('five', c.sec(0.35), E.inOut));
	const rec = recAt(g);
	const scan = c.p('do', c.sec(0.7), E.inOut);
	const cut = c.between('throws', 'hears@end', E.inOut);
	const gone = c.p('throws', c.sec(1.6), E.linear);
	const stars = c.p('So', c.sec(0.4));
	const keep = flare(c, 'keep', 1.2);
	const thrown = c.count('throws', 'everything@end', 0, 100 * (1 - song.noisy.length / (T * F)));
	const tP = c.p('throws', c.sec(0.3), E.out, c.sec(0.02)) * (1 - c.p('So', c.sec(0.3), E.in));
	const five = c.p('five', c.sec(0.3), E.back);
	const sec5 = c.p('seconds', c.sec(0.3));
	const panelTop = v.P(PANEL.x + PANEL.w / 2, PANEL.y);
	const clockAt = v.P(PH.x, PANEL.y + PANEL.h + SC.h * 0.06 + SC.w * 0.09);
	const look = useLook();
	const veil = (look.caption.zone ?? 'top') === 'top' ? clamp01((v.z - 1.8) / 0.6) : 0;
	const phoneTop = v.P(PH.x, PH.y - PH.h / 2);
	// "5 SECONDS" goes above the phone if there is room under the captions, else beside it, level with the bracket
	const bracketEnd = v.P(PANEL.x + PANEL.w, PANEL.y - 26);
	const phoneRight = v.P(PH.x + PH.w / 2, PH.y);
	const fiveAt =
		phoneTop.y - 24 >= v.band.y0 + 110
			? {x: panelTop.x, y: phoneTop.y - 23, lx: panelTop.x, ly: phoneTop.y - 24}
			: {x: phoneRight.x + 34, y: bracketEnd.y + 1, lx: phoneRight.x + 34, ly: bracketEnd.y, align: 'left' as const};
	const scanX = PANEL.x + scan * PANEL.w;
	return (
		<AbsoluteFill>
			<BarWorld
				v={v}
				g={g}
				id="hk"
				talk={mix(0.4, 1, c.p('bar', c.sec(0.4)))}
				glasses={1}
				clink={c.between('bar', 'seconds', E.linear)}
				screen={<ListenScreen sw={SCR.w} sh={SCR.h} rec={rec} result={result} cut={cut} labelO={1 - c.p('sound', c.sec(0.4))} clockO={1 - c.p('throws', c.sec(0.2), E.linear, -c.sec(0.25))} />}
			/>
			{/* the 5-second bracket over the live picture */}
			{five > 0 && five < 1.2 && (
				<World v={v}>
					<WSvg>
						<g opacity={clamp01(five) * (1 - c.p('sound', c.sec(0.3)))}>
							<path d={`M ${PANEL.x} ${PANEL.y - 14} L ${PANEL.x} ${PANEL.y - 26} L ${PANEL.x + PANEL.w * clamp01(five)} ${PANEL.y - 26} L ${PANEL.x + PANEL.w * clamp01(five)} ${PANEL.y - 14}`} fill="none" stroke={GOLD} strokeWidth={3} />
						</g>
					</WSvg>
				</World>
			)}
			{scan > 0 && scan < 1 && (
				<World v={v}>
					<WSvg>
						<rect x={scanX - 2} y={PANEL.y} width={4} height={PANEL.h} fill="#FFF4D8" opacity={0.9} style={{filter: 'drop-shadow(0 0 6px #F5B53D)'}} />
					</WSvg>
				</World>
			)}
			<World v={v}>
				<Debris p={gone} />
			</World>
			<World v={v}>
				<PanelStars id="hk-st" o={stars} flareP={keep} focus={focusIdx} tw={c.t} />
			</World>
			{/* close on the white screen, the caption zone keeps the dark ground behind the words */}
			{veil > 0 && <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: v.band.y0 + 8, background: `linear-gradient(to bottom, ${look.dark.bg} 0%, ${look.dark.bg} calc(100% - 70px), transparent 100%)`, opacity: veil}} />}
			<Callout {...fiveAt} dot={false} p={five * (1 - c.p('sound', c.sec(0.25)))} text="5 SECONDS" sub={sec5 > 0 ? 'of sound' : undefined} />
			<Readout x={v.band.cx} y={Math.min(v.band.y1 - 110, clockAt.y)} p={tP}>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.16em', color: MUTED, textAlign: 'center'}}>THROWN AWAY</div>
				<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 64, color: '#fff', fontVariantNumeric: 'tabular-nums', textAlign: 'center'}}>{thrown.toFixed(1)} %</div>
				<div style={{fontFamily: fonts.mono, fontSize: 19, color: MUTED, textAlign: 'center'}}>
					{(T * F).toLocaleString('en-US')} values → {song.noisy.length} kept
				</div>
				<div style={{fontFamily: fonts.ui, fontSize: 15, color: '#8a909c', textAlign: 'center', marginTop: 6}}>Song and values illustrative</div>
			</Readout>

		</AbsoluteFill>
	);
};

/* ============================================================ 2 · it compares star maps, not sounds */

export const STRIPS: WBox = {x: 40, y: 520, w: 1000, h: 1000};
const SX = 90;
const SW = 900;
const TOP_Y = 600;
const BOT_Y = 1060;
const SH = 300;

/** the song's stars, repeated so a strip can show a little before and after the clip */
const songAround = (stars: {t: number; f: number; e: number}[]) => [...stars.map((s) => ({...s, t: s.t - T})), ...stars, ...stars.map((s) => ({...s, t: s.t + T}))];

const StripFrame: React.FC<{y: number; label: string; sub: string; p: number; tone?: string}> = ({y, label, sub, p, tone = PAPER}) => (
	<g opacity={p}>
		<rect x={SX - 20} y={y - 20} width={SW + 40} height={SH + 40} rx={20} fill="#101218" stroke="#fff" strokeOpacity={0.08} />
		<text x={SX} y={y - 36} fontFamily="Plus Jakarta Sans" fontWeight={800} fontSize={24} letterSpacing="0.16em" fill={tone}>
			{label}
		</text>
		<text x={SX + SW} y={y - 36} textAnchor="end" fontFamily="JetBrains Mono" fontSize={20} fill={MUTED}>
			{sub}
		</text>
	</g>
);

/** "Because Shazam doesn't compare sounds. It compares star maps." */
export const StarMaps: React.FC = () => {
	const c = useCue();
	const song = useSong();
	const v = useCam(STRIPS, {x: 540, y: 1000, z: 1.04}, [
		{at: 'sounds', x: 540, y: 1150, z: 1.07, dur: 0.5},
		{at: 'It', x: 540, y: 1010, z: 1.0, dur: 0.5},
		{at: 'maps', x: 540, y: 1130, z: 1.06, dur: 0.6},
	]);
	const arrive = c.p('Because', c.sec(0.4));
	const down = c.p('compare', c.sec(0.45), E.inOut) * (1 - c.p('It', c.sec(0.4), E.inOut));
	const bad = c.p('sounds', c.sec(0.25), E.back);
	const sh = shakeAt(c, 'sounds', 10);
	const toStars = c.p('compares', c.sec(0.45), E.inOut);
	const lit = c.p('star', c.sec(0.3));
	const slide = c.p('maps', c.sec(0.55), E.inOut);
	const lock = c.p('maps', c.sec(0.3), E.out, c.sec(0.45));
	const dy = down * (BOT_Y - TOP_Y) + slide * (BOT_Y - TOP_Y);
	const offX = mix(130, 0, slide);
	const noisy = [...song.noisy];
	const songS = songAround(song.stars);
	const near = (a: {t: number; f: number}, b: {t: number; f: number}) => Math.abs(a.t - b.t) <= 1 && Math.abs(a.f - b.f) <= 1;
	const hit = noisy.map((s) => song.stars.some((x) => near(x, s)));
	const xMid = v.P(540, BOT_Y + SH / 2);
	return (
		<AbsoluteFill>
			<World v={v}>
				<WSvg>
					<StarDefs id="sm" />
					<StripFrame y={TOP_Y} label="YOUR CLIP · IN THE BAR" sub="5 s" p={arrive * (1 - slide)} />
					<StripFrame y={BOT_Y} label="THE SONG · IN THE DATABASE" sub="3:41" p={arrive} tone={GOLD} />
					<defs>
						<clipPath id="sm-bot">
							<rect x={SX - 20} y={BOT_Y - 20} width={SW + 40} height={SH + 40} rx={20} />
						</clipPath>
					</defs>
					{/* the song, as sound, then as a star map */}
					<g clipPath="url(#sm-bot)">
						<g opacity={arrive * (1 - toStars)}>
							<Waveform x={SX} y={BOT_Y + SH / 2} w={SW} h={SH * 0.9} color="#F5B53D" o={0.85} seed={2} />
						</g>
						<StarStrip x={SX} y={BOT_Y} w={SW} h={SH} stars={songS} id="sm" kind="g" o={toStars * (0.6 + 0.4 * lit)} size={0.9} ring={(i) => (i >= song.stars.length && i < song.stars.length * 2 ? lock * (hit.length ? 1 : 0) : 0) * (noisy.some((n) => near(n, songS[i])) ? 1 : 0)} />
					</g>
					{/* your clip, as sound (it slides down to compare), then as stars on clear plastic */}
					<g transform={`translate(${toStars > 0.5 ? offX : 0} ${dy + sh * bad})`}>
						<g opacity={arrive * (1 - toStars) * (down > 0 ? 0.85 : 1)}>
							<Waveform x={SX} y={TOP_Y + SH / 2} w={SW} h={SH * 0.95} mess={1} color="#DDE2EA" o={down > 0 ? 0.75 : 0.95} seed={5} />
						</g>
						{toStars > 0 && <Plastic x={SX - 20} y={TOP_Y - 20} w={SW + 40} h={SH + 40} id="sm-pl" o={toStars} />}
						<StarStrip x={SX} y={TOP_Y} w={SW} h={SH} stars={noisy} id="sm" kind="w" o={toStars} size={0.85} ring={(i) => (hit[i] ? lock : 0)} />
					</g>
				</WSvg>
			</World>
			{/* the mismatch */}
			{bad > 0 && down > 0.2 && (
				<div style={{position: 'absolute', left: xMid.x, top: xMid.y, transform: `translate(-50%, -50%) scale(${mix(0.6, 1, bad)})`, opacity: clamp01(bad) * clamp01(down * 2)}}>
					<svg width={150} height={150} viewBox="-75 -75 150 150">
						<circle r={64} fill="rgba(240,82,82,0.16)" stroke={RED} strokeWidth={5} />
						<path d="M -26 -26 L 26 26 M 26 -26 L -26 26" stroke={RED} strokeWidth={10} strokeLinecap="round" />
					</svg>
				</div>
			)}
			<Callout x={v.P(SX + SW * 0.7, BOT_Y + 40).x} y={v.P(SX + SW * 0.7, BOT_Y + 40).y} lx={v.P(SX + SW * 0.7, BOT_Y - 110).x} ly={v.P(SX + SW * 0.7, BOT_Y - 110).y} p={bad * (1 - toStars)} text="SOUNDS" sub="don't line up" color={RED} ink={PAPER} />
			<Callout x={v.P(SX + SW * 0.32, BOT_Y + SH * 0.4).x} y={v.P(SX + SW * 0.32, BOT_Y + SH * 0.4).y} lx={v.P(SX + SW * 0.32, BOT_Y - 120).x} ly={v.P(SX + SW * 0.32, BOT_Y - 120).y} p={lock} text="STAR MAPS" sub={`${hit.filter(Boolean).length} stars coincide`} color={GREEN} ink={PAPER} />
		</AbsoluteFill>
	);
};

/* ============================================================ 3 · imagine you're in a loud bar */

const ON_PEOPLE: Cam = {x: 260, y: 960, fw: 620, fh: 700};
const ON_GLASSES: Cam = {x: 870, y: 1010, fw: 560, fh: 620};

/** "Imagine you're in a loud bar. People are talking, glasses are clinking, and your phone records five seconds of
 *  that mess." */
export const BarScene: React.FC = () => {
	const c = useCue();
	const {g} = useClock();
	const v = useCam(BAR, {x: 540, y: 1040, fw: 820, fh: 980}, [
		{at: 'bar', ...WIDE, dur: 0.7},
		{at: 'talking', ...ON_PEOPLE, dur: 0.6},
		{at: 'glasses', ...ON_GLASSES, dur: 0.6},
		{at: 'phone', ...F0, dur: 0.6},
		{at: 'mess', x: 540, y: 1060, fw: 760, fh: 1080, dur: 0.6},
	]);
	const talk = c.p('talking', c.sec(0.3));
	const clink = c.between('clinking', 'and', E.linear);
	const recording = c.on('records');
	const rec = c.between('records', 'seconds@end', E.linear);
	const mess = c.p('mess', c.sec(0.3));
	const song = c.p('bar', c.sec(0.4));
	const pA = v.P(MOUTH_A.x - 20, MOUTH_A.y - 60);
	const pG = v.P((GLASS_A.x + GLASS_B.x) / 2, GLASS_A.y - 200);
	const pP = v.P(PH.x - PH.w / 2 + 4, PH.y - 300);
	const pM = v.P(PH.x, PH.y + PH.h / 2 + 10);
	return (
		<AbsoluteFill>
			<BarWorld
				v={v}
				g={g}
				id="br"
				song={mix(0.55, 1, song)}
				talk={mix(0.15, 1, talk) * (1 - 0.3 * c.p('phone', c.sec(0.4)))}
				glasses={1}
				clink={c.on('clinking') ? clink : -1}
				converge={mess}
				phoneY={mix(1500, 0, c.p('phone', c.sec(0.6), E.out, -c.sec(0.15)))}
				screen={
					recording ? (
						<RecordScreen sw={SCR.w} sh={SCR.h} rec={rec} t={c.t} mess={mess} />
					) : (
						<div style={{position: 'absolute', inset: 0, background: UI_BG}}>
							<StatusBar w={SCR.w} />
							<div style={{position: 'absolute', left: '50%', top: '46%', width: SCR.w * 0.5, height: SCR.w * 0.5, transform: 'translate(-50%,-50%)', borderRadius: '50%', border: '3px solid rgba(59,130,246,0.7)', boxShadow: `0 0 0 ${10 + 6 * Math.sin(c.t * 4)}px rgba(59,130,246,0.12)`}} />
							<div style={{position: 'absolute', left: 0, right: 0, top: '66%', textAlign: 'center', fontFamily: 'Inter', fontWeight: 600, fontSize: SCR.w * 0.06, color: 'rgba(21,23,28,0.7)'}}>Tap to listen</div>
						</div>
					)
				}
			/>
			<Callout x={pA.x + 30} y={pA.y + 40} lx={Math.max(v.band.x0 + 120, pA.x)} ly={Math.max(v.band.y0 + 70, pA.y - 90)} p={talk * (1 - c.p('glasses', c.sec(0.3)))} text="TALKING" color={COOL} ink={PAPER} />
			<Callout x={pG.x} y={pG.y + 30} lx={pG.x} ly={Math.max(v.band.y0 + 70, pG.y - 80)} p={c.p('clinking', c.sec(0.3)) * (1 - c.p('phone', c.sec(0.3)))} text="CLINK" color="#ffffff" />
			<Callout x={pP.x} y={pP.y} lx={Math.max(v.band.x0 + 230, pP.x - 46)} ly={pP.y - 46} p={c.p('records', c.sec(0.3)) * (1 - mess)} text="REC" sub="5 s, sped up" color={RED} ink={PAPER} align="right" />
			<Callout x={pM.x} y={pM.y - 30} lx={pM.x} ly={Math.min(v.band.y1 - 40, pM.y + 30)} p={mess} text="SONG + TALKING + CLINKS" color={GOLD} ink={PAPER} />
		</AbsoluteFill>
	);
};

export {BLUE};
