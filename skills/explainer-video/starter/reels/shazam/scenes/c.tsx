import React from 'react';
import {AbsoluteFill} from 'remotion';
import {E, clamp01, mix, rand, useCue, useKit} from '../../../src/engine';
import {BAR, BarWorld, F0, ON_SCREEN, PANEL, SCR, STRIPS, WIDE, recAt} from './a';
import {NightSky, ON_WALL, SKY, SkyStars, WALL} from './b';
import {
	AlbumArt,
	BLUE,
	BandNote,
	Honest,
	COOL,
	Callout,
	CoverWall,
	F,
	GOLD,
	GOLD_HI,
	GREEN,
	ListenScreen,
	MUTED,
	MatchChart,
	PAPER,
	PAPER_W,
	PaperPage,
	Plastic,
	RED,
	RETRO,
	Readout,
	RetroPhone,
	SONG,
	UI_BG,
	UI_GOLD,
	UI_INK,
	SoundRings,
	Speaker,
	StarDefs,
	StarStrip,
	T,
	WSvg,
	World,
	chartXY,
	flare,
	fmtInt,
	shakeAt,
	targets,
	useCam,
	useClock,
	useSong,
} from './props';
import type {Cam, Dot, Star, WBox} from './props';

/* ============================================================ 9 · random hits scatter; the right song draws a line */

const CA = {x: 90, y: 2260, w: 900, h: 470};
const CB = {x: 90, y: 2820, w: 900, h: 540};
const ON_A: Cam = {x: 540, y: CA.y + CA.h / 2, fw: 980, fh: CA.h + 80};
const ON_B: Cam = {x: 540, y: CB.y + CB.h / 2, fw: 980, fh: CB.h + 90};

/** chance hits for a song (random, no line) */
const randomDots = (n: number, seed: number): Dot[] => Array.from({length: n}, (_, i) => ({x: 0.03 + rand(seed + i * 3.1) * 0.94, y: 0.04 + rand(seed + i * 7.7) * 0.92}));
/** the matches of the right song: time in the clip u, time in the song = u + offset (the diagonal) */
const lineDots = (n: number, seed: number) => Array.from({length: n}, (_, i) => {
	const u = 0.04 + ((i + rand(seed + i) * 0.8) / n) * 0.92;
	return {u, v: 0.06 + u * 0.88, v0: 0.05 + rand(seed + i * 5.3) * 0.9};
});

/** "Some numbers hit random songs, scattered all over. But for the right song, the matches line up in time, in one
 *  straight diagonal line. Even if only one or two percent of the numbers survive the noise, that line still shows up." */
export const Scatter: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const {g} = useClock();
	const song = useSong();
	const v = useCam(SKY, {x: 540, y: 1700, fw: 1300, fh: 1150}, [
		{at: 'hit', ...ON_WALL, dur: 0.5},
		{at: 'random', ...ON_A, dur: 0.6},
		{at: 'right', ...ON_B, dur: 0.6},
		{at: 'noise', x: 540, y: CB.y + CB.h / 2 + 10, fw: 1060, fh: CB.h + 200, dur: 0.6},
		{at: 'shows', ...ON_B, dur: 0.5},
	]);
	const hits = c.p('hit', c.sec(0.5));
	const goldTile = c.p('right', c.sec(0.4));
	const aIn = c.p('random', c.sec(0.45));
	const aDots = c.between('random', 'over@end', E.out);
	const bIn = c.p('right', c.sec(0.45));
	const bDots = c.p('song', c.sec(0.6));
	const align = c.between('line', 'time@end', E.inOut);
	const lineP = c.p('straight', c.sec(0.6), E.inOut);
	const glow = flare(c, 'diagonal', 1) - 1 + c.p('line#2', c.sec(0.3)) * 0.3;
	const fade = c.between('Even', 'percent@end', E.inOut);
	const noiseIn = c.between('survive', 'noise@end', E.out);
	const still = flare(c, 'line#3', 1.2) - 1;
	const ok = c.p('up#2', c.sec(0.3), E.back);
	let total = 0;
	for (const a of song.noisy) total += targets(song.noisy, a).length;
	const survive = Math.round(total * 0.015);
	const A = React.useMemo(() => randomDots(52, 11), []);
	const Bn = React.useMemo(() => randomDots(40, 71), []);
	const Bx = React.useMemo(() => randomDots(70, 131), []);
	const L = React.useMemo(() => lineDots(64, 5), []);
	const keepL = (i: number) => i % Math.round(64 / survive) === 0;
	const dotsA: Dot[] = A.map((d, i) => ({...d, o: clamp01((aDots * 1.6 - i / A.length) / 0.15), r: 6, c: '#cfd3da'}));
	const dotsB: Dot[] = [
		...Bn.map((d, i) => ({...d, o: bDots * clamp01((bDots * 1.6 - i / Bn.length) / 0.2) * (1 - 0.35 * fade), r: 6, c: '#aeb4bf'})),
		...Bx.map((d, i) => ({...d, o: clamp01((noiseIn * 1.4 - i / Bx.length) / 0.2) * 0.8, r: 5.5, c: '#8b93a1'})),
		...L.map((d, i) => {
			const k = keepL(i);
			return {x: d.u, y: mix(d.v0, d.v, align), o: bDots * (k ? 1 : 1 - fade), r: k ? 6 + 2 * fade + 3 * still : 6, c: align > 0.6 ? GOLD : '#cfd3da'};
		}),
	];
	const tileTop = v.P(540, WALL.y);
	const endB = chartXY(CB.x, CB.y, CB.w, CB.h, 0.96, 0.06 + 0.96 * 0.88);
	const endBF = v.P(endB.x, endB.y);
	return (
		<AbsoluteFill>
			<World v={v}>
				<WSvg>
					<NightSky o={0.3} id="sc" />
					<SkyStars id="sc-s" o={0.4} t={c.t} />
				</WSvg>
				<CoverWall x={WALL.x} y={WALL.y} w={WALL.w} h={WALL.h} p={1} t={g} recede={1} rows={9} cols={13} hits={hits} gold={goldTile} />
				<MatchChart x={CA.x} y={CA.y} w={CA.w} h={CA.h} dots={dotsA} title="A RANDOM SONG" p={aIn * (1 - c.p('right', c.sec(0.5), E.inOut))} />
				<MatchChart x={CB.x} y={CB.y} w={CB.w} h={CB.h} dots={dotsB} line={lineP * (1 - 0.0)} glow={Math.max(glow, still)} title="THE RIGHT SONG" tone="gold" p={bIn} />
			</World>
			<Callout x={v.P(CA.x + CA.w * 0.6, CA.y + CA.h * 0.4).x} y={v.P(CA.x + CA.w * 0.6, CA.y + CA.h * 0.4).y} lx={v.P(CA.x + CA.w - 10, CA.y - 16).x} ly={v.P(CA.x + CA.w - 10, CA.y - 16).y} p={c.p('scattered', c.sec(0.3)) * (1 - bIn)} text="NO LINE" align="right" color="#cfd3da" />
			<Callout x={endBF.x} y={endBF.y} lx={Math.min(v.band.x1 - 40, endBF.x)} ly={Math.max(v.band.y0 + 60, endBF.y - 40)} p={c.p('line#2', c.sec(0.3)) * (1 - fade)} text="SAME TIME OFFSET" color={GOLD_HI} align="right" dot={false} />
			<Readout x={v.band.cx} y={Math.max(v.band.y0 + 70, tileTop.y - 70)} p={1 - c.p('hit', c.sec(0.35))}>
				<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 56, color: '#fff', textAlign: 'center', fontVariantNumeric: 'tabular-nums'}}>{fmtInt(1_800_000)}</div>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 18, letterSpacing: '0.16em', color: MUTED, textAlign: 'center'}}>TRACKS IN THE 2003 DATABASE</div>
			</Readout>
			<Readout x={v.band.cx} y={v.band.y1 - 104} p={c.p('percent', c.sec(0.35)) * (1 - ok)}>
				<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 40, color: '#fff', fontVariantNumeric: 'tabular-nums', textAlign: 'center'}}>
					{survive} of {fmtInt(total)} survive · {((100 * survive) / total).toFixed(1)} %
				</div>
			</Readout>
			<Readout x={v.band.cx} y={v.band.y1 - 104} p={ok}>
				<div style={{display: 'flex', alignItems: 'center', gap: 16, fontFamily: fonts.caption, fontWeight: 800, fontSize: 36, color: GREEN, letterSpacing: '0.08em'}}>
					<svg width={40} height={40} viewBox="0 0 40 40">
						<circle cx={20} cy={20} r={18} fill="none" stroke={GREEN} strokeWidth={3} />
						<path d="M 11 21 L 18 28 L 30 13" fill="none" stroke={GREEN} strokeWidth={4} strokeLinecap="round" />
					</svg>
					MATCH
				</div>
			</Readout>
			<BandNote v={v} p={aIn}>
				Values illustrative
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 10 · 2002: dial 2580, get the song back by text (light) */

const Y2: WBox = {x: 40, y: 520, w: 1000, h: 1000};
const RP = {x: 440, y: 1040};
const SPK2 = {x: 860, y: 760};

/** the LCD, pixel-font style */
const LCD: React.FC<{mode: 'standby' | 'dial' | 'call' | 'msg' | 'read'; digits: string; secs: number; date: number}> = ({mode, digits, secs, date}) => {
	const W = RETRO.lcd.w;
	const H = RETRO.lcd.h;
	const ink = '#1f2a12';
	const top = (
		<div style={{position: 'absolute', left: 10, right: 10, top: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end'}}>
			<div style={{display: 'flex', gap: 3, alignItems: 'flex-end'}}>
				{[6, 10, 14, 18].map((h, i) => (
					<div key={i} style={{width: 5, height: h, background: ink}} />
				))}
			</div>
			<div style={{width: 26, height: 12, border: `2px solid ${ink}`, position: 'relative'}}>
				<div style={{position: 'absolute', left: 1, top: 1, bottom: 1, width: '72%', background: ink}} />
			</div>
		</div>
	);
	const txt = (s: React.ReactNode, size: number, y: number, extra?: React.CSSProperties) => (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: size, color: ink, letterSpacing: '0.04em', ...extra}}>{s}</div>
	);
	return (
		<div style={{position: 'absolute', inset: 0, width: W, height: H}}>
			{top}
			{mode === 'standby' && (
				<>
					{txt('UK·NET', 22, 42)}
					{txt('14:22', 44, 74)}
					{txt(`AUG ${Math.round(date)}`, 20, 132, {opacity: 0.9})}
					{txt('Menu', 16, 166, {opacity: 0.7})}
				</>
			)}
			{mode === 'dial' && (
				<>
					{txt('Dial:', 16, 44, {textAlign: 'left', left: 14})}
					{txt(digits, 64, 76, {letterSpacing: '0.08em'})}
				</>
			)}
			{mode === 'call' && (
				<>
					{txt('Calling', 18, 44)}
					{txt('2580', 46, 70)}
					{txt(`00:${String(Math.min(59, Math.floor(secs))).padStart(2, '0')}`, 22, 136)}
				</>
			)}
			{mode === 'msg' && (
				<>
					<svg width={86} height={60} viewBox="0 0 86 60" style={{position: 'absolute', left: W / 2 - 43, top: 50}}>
						<rect x={3} y={3} width={80} height={54} fill="none" stroke={ink} strokeWidth={5} />
						<path d="M 3 3 L 43 34 L 83 3" fill="none" stroke={ink} strokeWidth={5} />
					</svg>
					{txt('1 message', 20, 128)}
					{txt('received', 16, 156, {opacity: 0.8})}
				</>
			)}
			{mode === 'read' && (
				<>
					{txt('From: 2580', 14, 38, {textAlign: 'left', left: 12, opacity: 0.8})}
					{txt('Jeepster', 32, 70, {textAlign: 'left', left: 12})}
					{txt('T. Rex', 28, 112, {textAlign: 'left', left: 12})}
					{txt('Reply   Back', 14, 164, {opacity: 0.7})}
				</>
			)}
		</div>
	);
};

/** "It's been doing this since 2002, before smartphones: you dialed 2580, held your phone up to the music, and got
 *  the song back by text." */
export const Y2002: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const {g} = useClock();
	const v = useCam(Y2, {x: 540, y: 1010, fw: 900, fh: 980}, [
		{at: 'smartphones', x: RP.x, y: 1040, fw: 560, fh: 760, dur: 0.6},
		{at: 'held', x: 620, y: 960, fw: 960, fh: 1000, dur: 0.7},
		{at: 'back', x: RP.x + 10, y: 880, fw: 460, fh: 460, dur: 0.55},
	]);
	const arrive = c.p("It's", c.sec(0.5), E.out);
	const year = c.count('since', '2002@end', 2026, 2002);
	const yearP = c.p('since', c.sec(0.3)) * (1 - c.p('you', c.sec(0.35)));
	const dt = [0, 0.2, 0.52, 0.68];
	const at2580 = c.at('2580');
	const typed = dt.filter((d) => c.frame >= at2580 + Math.round(d * c.fps) - c.lead).length;
	const lastKey = typed > 0 ? '2580'[typed - 1] : null;
	const sinceKey = typed > 0 ? (c.frame - (at2580 + Math.round(dt[typed - 1] * c.fps))) / c.fps : 9;
	const press = clamp01(1 - sinceKey / 0.18);
	const dialed = c.on('dialed');
	const pressedKey = typed === 0 && dialed ? null : lastKey;
	const held = c.p('held', c.sec(0.7), E.inOut);
	const music = c.p('music', c.sec(0.4));
	const back = c.on('back');
	const read = c.on('text');
	const mode: 'standby' | 'dial' | 'call' | 'msg' | 'read' = read ? 'read' : back ? 'msg' : c.on('held') ? 'call' : dialed ? 'dial' : 'standby';
	const secs = (c.frame - c.at('held')) / c.fps * 4;
	const buzz = shakeAt(c, 'back', 6);
	const txtFlare = flare(c, 'text', 0.3);
	const rot = mix(0, -14, held) * (1 - c.p('back', c.sec(0.5), E.inOut));
	const tx = mix(0, 70, held) * (1 - c.p('back', c.sec(0.5), E.inOut));
	const ty = mix(0, -60, held) * (1 - c.p('back', c.sec(0.5), E.inOut));
	const rp = v.P(RP.x, RP.y - RETRO.H / 2 - 30);
	const noApps = v.P(RP.x - RETRO.W / 2 + 6, RP.y - 120);
	const phoneTop = v.P(RP.x, RP.y - RETRO.H / 2);
	return (
		<AbsoluteFill>
			<World v={v}>
				<WSvg>
					<defs>
						<radialGradient id="y2-floor" cx="0.5" cy="0.5" r="0.5">
							<stop offset="0" stopColor="#000" stopOpacity="0.16" />
							<stop offset="1" stopColor="#000" stopOpacity="0" />
						</radialGradient>
					</defs>
					<ellipse cx={RP.x + 10} cy={RP.y + RETRO.H / 2 + 40} rx={220} ry={40} fill="url(#y2-floor)" opacity={arrive} />
					<g opacity={c.p('held', c.sec(0.5))}>
						<Speaker x={SPK2.x} y={SPK2.y} t={g} id="y2-spk" on={music} />
						<SoundRings x={SPK2.x - 40} y={SPK2.y + 34} t={g} kind="song" p={music} n={5} reach={520} period={1.2} arc={[Math.PI * 0.6, Math.PI * 1.25]} />
					</g>
				</WSvg>
				<div style={{position: 'absolute', left: 0, top: 0, transform: `translate(${tx + buzz}px, ${ty + (1 - arrive) * 140}px)`, opacity: clamp01(arrive * 1.4)}}>
					<RetroPhone x={RP.x} y={RP.y} rot={rot} pressed={pressedKey} press={press}>
						<div style={{filter: `brightness(${txtFlare})`}}>
							<LCD mode={mode} digits={'2580'.slice(0, typed)} secs={Math.max(0, secs)} date={year} />
						</div>
					</RetroPhone>
				</div>
			</World>
			{yearP > 0 && (
				<div style={{position: 'absolute', left: rp.x, top: Math.max(v.band.y0 + 20, rp.y - 150), transform: `translate(-50%, 0) translateY(${(1 - yearP) * 14}px)`, opacity: yearP, fontFamily: fonts.mono, fontWeight: 800, fontSize: 112, lineHeight: 1, color: '#14161b', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em'}}>
					{Math.round(year)}
				</div>
			)}
			<Callout x={noApps.x} y={noApps.y} lx={Math.max(v.band.x0 + 230, noApps.x - 70)} ly={noApps.y + 60} p={c.p('before', c.sec(0.3)) * (1 - c.p('dialed', c.sec(0.3)))} text="NO APPS" sub="a text service" color="#2f3540" ink="#111" align="right" />
			{/* the honesty note rides just above the phone, so the zoomed-in phone never covers it */}
			<Honest x={phoneTop.x} y={Math.max(v.band.y0 + 12, phoneTop.y - 44)} align="center" light p={c.p('back', c.sec(0.3), E.out, c.sec(0.25))}>
				Screen redrawn · first song identified, per Apple (2022)
			</Honest>
		</AbsoluteFill>
	);
};

/* ============================================================ 11 · so strict: only the exact recording */

const DB_Y = 640;
const CL_Y0 = 1110;
const SSX = 90;
const SSW = 900;
const SSH = 300;

/** "And it's so strict, it only matches the exact recording." */
export const Strict: React.FC = () => {
	const c = useCue();
	const song = useSong();
	const v = useCam(STRIPS, {x: 540, y: 1000, z: 1.02}, [
		{at: 'matches', x: 540, y: 900, z: 1.05, dur: 0.55},
		{at: 'exact', x: 540, y: 980, z: 1.01, dur: 0.5},
		{at: 'recording', x: 540, y: 900, z: 1.05, dur: 0.5},
	]);
	const arrive = c.p('And', c.sec(0.4));
	const clip = c.p('strict', c.sec(0.4), E.back);
	const up1 = c.p('matches', c.sec(0.5), E.inOut) * (1 - c.p('exact', c.sec(0.4), E.inOut));
	const lock1 = c.p('matches', c.sec(0.3), E.out, c.sec(0.45)) * (1 - c.p('exact', c.sec(0.2)));
	const live = c.p('exact', c.sec(0.45), E.inOut);
	const up2 = c.p('recording', c.sec(0.45), E.inOut);
	const miss = c.p('recording', c.sec(0.3), E.back, c.sec(0.4));
	const sh = shakeAt(c, 'recording', 8) * (miss > 0 ? 1 : 0);
	const clipStars = React.useMemo(() => song.stars.filter((s) => s.t >= 0 && s.t < T), [song]);
	// the same song played live: every note a little early or late, some missing, some new
	const liveStars = React.useMemo(
		() =>
			song.stars
				.filter((_, i) => rand(i * 3.3) > 0.18)
				.map((s, i) => ({...s, t: s.t + Math.round((rand(i * 7.1) - 0.5) * 9), f: Math.max(0, Math.min(F - 1, s.f + Math.round((rand(i * 2.9) - 0.5) * 4)))})),
		[song],
	);
	const stars = clipStars.map((s, i) => {
		const l = liveStars[i % liveStars.length];
		return {t: mix(s.t, l.t, live), f: mix(s.f, l.f, live), e: s.e};
	});
	const y = mix(CL_Y0, DB_Y, Math.max(up1, up2)) + sh;
	const dbStars = [...song.stars.map((s) => ({...s, t: s.t - T})), ...song.stars, ...song.stars.map((s) => ({...s, t: s.t + T}))];
	const mid = v.P(540, DB_Y + SSH / 2);
	return (
		<AbsoluteFill>
			<World v={v}>
				<WSvg>
					<StarDefs id="st" />
					<g opacity={arrive}>
						<rect x={SSX - 20} y={DB_Y - 20} width={SSW + 40} height={SSH + 40} rx={20} fill="#101218" stroke={GOLD} strokeOpacity={0.3} />
						<text x={SSX} y={DB_Y - 38} fontFamily="Plus Jakarta Sans" fontWeight={800} fontSize={24} letterSpacing="0.16em" fill={GOLD}>
							THE STUDIO RECORDING · DATABASE
						</text>
						<StarStrip x={SSX} y={DB_Y} w={SSW} h={SSH} stars={dbStars} id="st" kind="g" o={0.75} size={0.9} />
					</g>
					<g opacity={clip} transform={`translate(0 ${y - DB_Y})`}>
						<Plastic x={SSX - 20} y={DB_Y - 20} w={SSW + 40} h={SSH + 40} id="st-pl" />
						<text x={SSX + SSW} y={DB_Y + SSH + 56} textAnchor="end" fontFamily="Plus Jakarta Sans" fontWeight={800} fontSize={24} letterSpacing="0.16em" fill={live > 0.5 ? COOL : PAPER}>
							{live > 0.5 ? 'YOUR CLIP · AT A CONCERT' : 'YOUR CLIP · SAME RECORDING'}
						</text>
						<StarStrip x={SSX} y={DB_Y} w={SSW} h={SSH} stars={stars} id="st" kind="w" size={0.85} ring={() => lock1} />
					</g>
				</WSvg>
			</World>
			{miss > 0 && (
				<div style={{position: 'absolute', left: mid.x, top: mid.y, transform: `translate(-50%, -50%) scale(${mix(0.6, 1, miss)})`, opacity: clamp01(miss)}}>
					<svg width={150} height={150} viewBox="-75 -75 150 150">
						<circle r={64} fill="rgba(240,82,82,0.16)" stroke={RED} strokeWidth={5} />
						<path d="M -26 -26 L 26 26 M 26 -26 L -26 26" stroke={RED} strokeWidth={10} strokeLinecap="round" />
					</svg>
				</div>
			)}
			<Callout x={mid.x + 200} y={mid.y - 40} lx={Math.min(v.band.x1 - 60, mid.x + 260)} ly={Math.max(v.band.y0 + 60, mid.y - 210)} p={lock1} text="MATCH" color={GREEN} ink={PAPER} align="left" />
			<Callout x={mid.x + 90} y={mid.y + 60} lx={Math.min(v.band.x1 - 60, mid.x + 220)} ly={Math.min(v.band.y1 - 60, mid.y + 240)} p={miss} text="NO MATCH" sub="not the same recording" color={RED} ink={PAPER} align="left" />
			<BandNote v={v}>Simplified · values illustrative</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 12 · the inventor's paper (light) */

const PAPER_BOX: WBox = {x: 60, y: 520, w: 960, h: 1000};
const PX = 110;
const PY = 560;

/** "Its inventor wrote that it still recognized some artists live in concert. So either they have millisecond-perfect
 *  timing, or, more likely, they were lip-syncing." */
export const Paper: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const v = useCam(PAPER_BOX, {x: 540, y: 1080, fw: 980, fh: 1000}, [
		{at: 'inventor', x: 540, y: 670, fw: 860, fh: 560, dur: 0.55},
		{at: 'wrote', x: 540, y: 1270, fw: 940, fh: 700, dur: 0.7},
		{at: 'either', x: 540, y: 1330, fw: 860, fh: 560, dur: 0.6},
		{at: 'more', x: 560, y: 1380, fw: 760, fh: 480, dur: 0.6},
	]);
	const arrive = c.p('Its', c.sec(0.5));
	const marks = {
		author: c.p('inventor', c.sec(0.45), E.inOut),
		anec: c.between('recognized', 'concert@end', E.inOut),
		timing: c.between('millisecond-perfect', 'timing@end', E.inOut),
		lip: c.p('lip-syncing', c.sec(0.45), E.inOut),
	};
	const tilt = mix(10, 0, arrive);
	const ring = c.p('lip-syncing', c.sec(0.5), E.inOut, c.sec(0.3));
	const ms = c.p('millisecond-perfect', c.sec(0.35), E.back) * (1 - c.p('more', c.sec(0.3)));
	const pageBot = v.P(540, 1510);
	const pageTop = v.P(540, PY);
	const pageL = v.P(PX, PY);
	const pageR = v.P(PX + PAPER_W, PY);
	return (
		<AbsoluteFill>
			<World v={v}>
				<div style={{position: 'absolute', left: 0, top: 0, transform: `perspective(1600px) rotateX(${tilt}deg) translateY(${(1 - arrive) * 120}px)`, transformOrigin: '540px 900px', opacity: clamp01(arrive * 1.5)}}>
					<PaperPage x={PX} y={PY} marks={marks} />
				</div>
			</World>
			{/* the page's lines fade out into the paper before they reach the captions */}
			{pageTop.y < v.band.y0 + 40 && (
				<div style={{position: 'absolute', left: pageL.x, width: pageR.x - pageL.x, top: Math.max(0, pageTop.y), height: v.band.y0 + 40 - Math.max(0, pageTop.y), background: 'linear-gradient(to bottom, #fffefb 0%, #fffefb calc(100% - 56px), rgba(255,254,251,0) 100%)', opacity: clamp01(arrive * 1.5)}} />
			)}
			<Readout x={v.band.cx} y={Math.min(v.band.y1 - 110, pageBot.y + 100)} p={ms} light>
				<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 44, color: '#111', fontVariantNumeric: 'tabular-nums'}}>± 0.001 s</div>
			</Readout>
			<BandNote v={v} light p={arrive}>
				Wang, ISMIR 2003 · §3.3, redrawn
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 13 · the same stars, in the same order → frame 0 */

/** the match on the phone screen: the song's stars, your clip's stars on clear plastic sliding up, then locking in
 *  order (screen px) */
const MatchScreen: React.FC<{sw: number; sh: number; slide: number; order: number; lock: number; t: number}> = ({sw, sh, slide, order, lock}) => {
	const song = useSong();
	const {fonts} = useKit();
	const pw = sw * 0.86;
	const ph = sh * 0.3;
	const px = (sw - pw) / 2;
	const yTop = sh * 0.13;
	const yBot = sh * 0.5;
	const y = mix(yBot, yTop, slide);
	const off = mix(pw * 0.18, 0, slide);
	const near = (a: Star, b: Star) => Math.abs(a.t - b.t) <= 1 && Math.abs(a.f - b.f) <= 1;
	const hit = song.noisy.map((s) => song.stars.some((x) => near(x, s)));
	const lit = (i: number) => (hit[i] ? clamp01((order * 1.25 - song.noisy[i].t / T) / 0.12) : 0);
	// counted like "99 of 121 still in place": the song's stars that survived the noise, lit in time order
	const nHit = song.kept.filter(Boolean).length;
	const nLit = song.stars.reduce((n, x, i) => n + (song.kept[i] && clamp01((order * 1.25 - x.t / T) / 0.12) >= 0.5 ? 1 : 0), 0);
	const db = [...song.stars, ...song.stars.map((s) => ({...s, t: s.t + T}))];
	return (
		<div style={{position: 'absolute', inset: 0, background: UI_BG}}>
			<svg width={sw} height={sh} style={{position: 'absolute', left: 0, top: 0}}>
				<StarDefs id="ms" />
				<rect x={px - 6} y={yTop - 6} width={pw + 12} height={ph + 12} rx={12} fill="#0c0e13" stroke={GOLD} strokeOpacity={0.3} />
				<text x={px} y={yTop - 16} fontFamily="Plus Jakarta Sans" fontWeight={800} fontSize={13} letterSpacing="0.16em" fill={UI_GOLD}>
					THE SONG
				</text>
				<StarStrip x={px} y={yTop} w={pw * 2} h={ph} stars={db} id="ms" kind="g" o={0.7} size={0.5} tspan={T * 2} />
				<g transform={`translate(${off} ${y - yTop})`}>
					<Plastic x={px - 6} y={yTop - 6} w={pw / 2 + 12} h={ph + 12} id="ms-pl" />
					<text x={px} y={yTop + ph + 26} fontFamily="Plus Jakarta Sans" fontWeight={800} fontSize={13} letterSpacing="0.16em" fill={UI_INK}>
						YOUR CLIP
					</text>
					<StarStrip x={px} y={yTop} w={pw / 2} h={ph} stars={song.noisy} id="ms" kind="w" size={0.5} ring={lit} />
				</g>
			</svg>
			{/* how many of the clip's song stars have lined up, counted in time order */}
			<div style={{position: 'absolute', left: px, right: px, top: yTop + ph + sh * 0.075, opacity: clamp01(slide * 2 - 1), display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: sw * 0.036, letterSpacing: '0.14em', color: 'rgba(21,23,28,0.55)'}}>IN ORDER</div>
				<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: sw * 0.075, color: nLit === nHit && nHit > 0 ? '#0E9F6E' : UI_INK, fontVariantNumeric: 'tabular-nums'}}>
					{nLit}
					<span style={{color: 'rgba(21,23,28,0.45)', fontSize: sw * 0.05}}> / {nHit}</span>
				</div>
			</div>
			{/* the answer slides up, as in the first second */}
			{lock > 0 && (
				<div style={{position: 'absolute', left: sw * 0.06, right: sw * 0.06, bottom: sw * 0.07, transform: `translateY(${(1 - lock) * sh * 0.4}px)`, opacity: clamp01(lock * 2), borderRadius: sw * 0.07, padding: sw * 0.05, background: '#ffffff', boxShadow: '0 -6px 30px rgba(0,0,0,0.16), inset 0 0 0 1px rgba(0,0,0,0.06)', display: 'flex', gap: sw * 0.045, alignItems: 'center'}}>
					<AlbumArt size={sw * 0.26} />
					<div>
						<div style={{fontFamily: fonts.ui, fontWeight: 600, fontSize: sw * 0.04, color: '#0E9F6E', letterSpacing: '0.12em'}}>MATCH</div>
						<div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: sw * 0.068, color: UI_INK, marginTop: 4}}>{SONG.title}</div>
						<div style={{fontFamily: fonts.ui, fontWeight: 500, fontSize: sw * 0.05, color: 'rgba(21,23,28,0.6)', marginTop: 2}}>{SONG.artist}</div>
					</div>
				</div>
			)}
		</div>
	);
};

/** "So Shazam never needed to hear your song clearly. It just found the same stars, in the same order." */
export const Ending: React.FC = () => {
	const c = useCue();
	const {g, total} = useClock();
	const endF = c.len;
	const backAt = (endF - c.sec(0.95)) / c.fps;
	const v = useCam(BAR, WIDE, [
		{at: 'never', x: 540, y: 1030, fw: 900, fh: 1060, dur: 0.8},
		{at: 'hear', ...F0, dur: 0.7},
		{at: 'found', ...ON_SCREEN, dur: 0.6},
		{at: 'order', x: F0.x, y: F0.y, fw: F0.fw, fh: F0.fh, dur: 0.85, off: Math.max(0.3, backAt - c.at('order') / c.fps)},
	], {drift: 0});
	const blur = c.p('clearly', c.sec(0.4), E.inOut) * (1 - c.p('found', c.sec(0.3)));
	const match = c.p('found', c.sec(0.35)) ;
	const slide = c.p('same', c.sec(0.6), E.inOut);
	const order = c.between('same#2', 'order@end', E.linear);
	const lock = c.p('order', c.sec(0.3), E.back);
	const toLoop = clamp01((c.frame - (endF - c.sec(0.95))) / c.sec(0.5));
	const rec = recAt(g - total);
	const screen = (
		<>
			<div style={{position: 'absolute', inset: 0, filter: blur > 0 ? `blur(${(blur * 6).toFixed(2)}px)` : undefined}}>
				<ListenScreen sw={SCR.w} sh={SCR.h} rec={toLoop > 0 ? rec : 1} />
			</div>
			{match > 0 && toLoop < 1 && (
				<div style={{position: 'absolute', inset: 0, opacity: match * (1 - toLoop)}}>
					<MatchScreen sw={SCR.w} sh={SCR.h} slide={slide} order={order} lock={lock} t={c.t} />
				</div>
			)}
		</>
	);
	const pP = v.P(PANEL.x + PANEL.w / 2, PANEL.y + PANEL.h);
	return (
		<AbsoluteFill>
			<BarWorld v={v} g={g} id="en" talk={mix(1 - 0.5 * match, 0.4, toLoop)} glasses={1} clink={c.between('So', 'hear', E.linear)} screen={screen} />
			<Callout x={pP.x} y={pP.y} lx={pP.x} ly={Math.min(v.band.y1 - 50, pP.y + 120)} p={blur} text="NEVER CLEAR" sub="and it doesn't need to be" color={BLUE} ink={UI_INK} />
		</AbsoluteFill>
	);
};

export {BLUE, MUTED};
