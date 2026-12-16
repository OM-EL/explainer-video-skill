import React from 'react';
import {AbsoluteFill} from 'remotion';
import {E, clamp01, mix, rand, useCue, useKit} from '../../../src/engine';
import {
	BLUE,
	BLUE_HI,
	BandNote,
	COOL,
	Callout,
	CoverWall,
	F,
	FSvg,
	GOLD,
	GOLD_HI,
	GREEN,
	HZ,
	HashCard,
	MUTED,
	PAPER,
	PF,
	PT,
	Readout,
	SEC,
	Spectro,
	StarDefs,
	StarDot,
	T,
	WSvg,
	Waveform,
	World,
	cell,
	flare,
	fmtInt,
	hashOf,
	heatCss,
	hzOf,
	starXY,
	targets,
	useCam,
	useClock,
	useSong,
} from './props';
import type {Cam, Star, View, WBox} from './props';

/* ------------------------------------------------------------ the sky world: the spectrogram, then the stars */

export const SKY: WBox = {x: 40, y: 520, w: 1000, h: 960};
/** the picture of the sound (world px): 200 columns × 96 rows */
export const SP = {x: 120, y: 590, w: 870, h: 760};
const CW = SP.w / T;
const RH = SP.h / F;
export const WHOLE: Cam = {x: 548, y: 1000, z: 1};
/** the loud corner (kick and bass, bottom left) */
const LOUD: Cam = {x: SP.x + 80 * CW, y: SP.y + SP.h - 22 * RH, fw: 600, fh: 560};
/** the patch the camera drops into: columns 60–69, rows 24–35; its brightest point is the anchor later */
const PA = {t0: 60, t1: 70, f0: 24, f1: 36};
const patchBox = {x: SP.x + PA.t0 * CW, y: SP.y + SP.h - PA.f1 * RH, w: (PA.t1 - PA.t0) * CW, h: (PA.f1 - PA.f0) * RH};
const ON_PATCH: Cam = {x: patchBox.x + patchBox.w / 2, y: patchBox.y + patchBox.h / 2, fw: patchBox.w * 3.4, fh: patchBox.h * 2.2};
export const ANCHOR = {t: 62, f: 29};
export const PAIR = {t: 82, f: 54};
const sxy = (s: {t: number; f: number}) => starXY(s, SP.x, SP.y, SP.w, SP.h);

/** the panel's frame + axes (world svg) */
const Axes: React.FC<{time: number; pitch: number; o?: number}> = ({time, pitch, o = 1}) => {
	if (o <= 0) return null;
	const y = SP.y + SP.h;
	return (
		<g opacity={o}>
			{time > 0 && (
				<g>
					<line x1={SP.x} y1={y + 22} x2={SP.x + SP.w * clamp01(time)} y2={y + 22} stroke={PAPER} strokeOpacity={0.7} strokeWidth={3} />
					<path d={`M ${SP.x + SP.w * clamp01(time)} ${y + 22} l -14 -9 l 0 18 Z`} fill={PAPER} opacity={0.8 * clamp01(time * 3)} />
					{[0, 1, 2, 3, 4, 5].map((s) =>
						s / 5 <= time + 0.01 ? (
							<g key={s}>
								<line x1={SP.x + (s / 5) * SP.w} y1={y + 14} x2={SP.x + (s / 5) * SP.w} y2={y + 30} stroke={PAPER} strokeOpacity={0.6} strokeWidth={2} />
								<text x={SP.x + (s / 5) * SP.w} y={y + 60} textAnchor="middle" fontFamily="JetBrains Mono" fontSize={22} fill={MUTED}>
									{s} s
								</text>
							</g>
						) : null,
					)}
				</g>
			)}
			{pitch > 0 && (
				<g>
					<line x1={SP.x - 22} y1={y} x2={SP.x - 22} y2={y - SP.h * clamp01(pitch)} stroke={PAPER} strokeOpacity={0.7} strokeWidth={3} />
					<path d={`M ${SP.x - 22} ${y - SP.h * clamp01(pitch)} l -9 14 l 18 0 Z`} fill={PAPER} opacity={0.8 * clamp01(pitch * 3)} />
					{[0, 1, 2, 3, 4].map((k) =>
						k / 4 <= pitch + 0.01 ? (
							<g key={k}>
								<line x1={SP.x - 30} y1={y - (k / 4) * SP.h} x2={SP.x - 14} y2={y - (k / 4) * SP.h} stroke={PAPER} strokeOpacity={0.6} strokeWidth={2} />
								<text x={SP.x - 40} y={y - (k / 4) * SP.h + 8} textAnchor="end" fontFamily="JetBrains Mono" fontSize={20} fill={MUTED}>
									{k === 0 ? '0' : `${k}k`}
								</text>
							</g>
						) : null,
					)}
				</g>
			)}
		</g>
	);
};

/** the panel itself: a dark plate with a thin edge, so the picture reads as an object */
const Plate: React.FC<{o?: number}> = ({o = 1}) => (
	<rect x={SP.x - 8} y={SP.y - 8} width={SP.w + 16} height={SP.h + 16} rx={14} fill="#07080b" stroke="#fff" strokeOpacity={0.1 * o} strokeWidth={2} opacity={o} />
);

/** the picture: a smooth copy, and a pixel copy for close-ups (cross-faded by zoom) */
const Picture2: React.FC<{v: View; reveal?: number; cut?: number; gain?: number; o?: number; hot?: {t0: number; t1: number; f0: number; f1: number; amt: number}}> = ({v, reveal = 1, cut = 0, gain = 1, o = 1, hot}) => {
	const px = clamp01((v.z - 2.2) / 1.2);
	return (
		<>
			{px < 1 && <Spectro x={SP.x} y={SP.y} w={SP.w} h={SP.h} reveal={reveal} cut={cut} gain={gain} opacity={o * (1 - px)} hot={hot} />}
			{px > 0 && <Spectro x={SP.x} y={SP.y} w={SP.w} h={SP.h} reveal={reveal} cut={cut} gain={gain} opacity={o * px} pixel hot={hot} />}
		</>
	);
};

/* ============================================================ 4 · first, the sound becomes a picture */

/** "First, it turns the sound into a picture: time going right, pitch going up, and loud sounds glowing bright." */
export const PictureScene: React.FC = () => {
	const c = useCue();
	const v = useCam(SKY, {x: 548, y: 990, z: 1.06}, [
		{at: 'picture', ...WHOLE, dur: 0.5},
		{at: 'time', x: 548, y: 1030, z: 1.0, dur: 0.6},
		{at: 'pitch', x: 505, y: 990, z: 0.97, dur: 0.6},
		{at: 'loud', ...LOUD, dur: 0.55},
	]);
	const build = c.between('sound', 'picture@end', E.inOut);
	const wave = 1 - clamp01(build * 1.6);
	const pic = c.p('picture', c.sec(0.3));
	const picFlare = flare(c, 'picture', 0.35);
	const time = c.p('time', c.sec(0.5), E.inOut);
	const right = c.p('right', c.sec(0.7), E.inOut);
	const pitch = c.p('pitch', c.sec(0.5), E.inOut);
	const up = c.p('up', c.sec(0.3), E.back);
	const bright = flare(c, 'bright', 1.0);
	const loudP = c.p('loud', c.sec(0.3));
	const brightP = c.p('bright', c.sec(0.3));
	const lp = v.P(SP.x + 60.5 * CW, SP.y + SP.h - 2 * RH);
	const ax = v.P(SP.x + SP.w, SP.y + SP.h + 22);
	const ay = v.P(SP.x - 22, SP.y);
	const phX = SP.x + right * SP.w;
	return (
		<AbsoluteFill>
			<World v={v}>
				<WSvg>
					<Plate />
				</WSvg>
				<Picture2 v={v} reveal={build} gain={picFlare * (1 + (bright - 1) * 0.25)} hot={{t0: 0, t1: T, f0: 0, f1: 9, amt: (bright - 1) * 0.6}} />
				<WSvg>
					{/* the recording, as a sound wave, before it becomes the picture */}
					<g opacity={wave}>
						<Waveform x={SP.x} y={SP.y + SP.h / 2} w={SP.w} h={SP.h * 0.7} mess={1} color="#E4E8EF" o={0.92} seed={5} reveal={1} />
					</g>
					{/* the sweep line that builds the picture */}
					{build > 0 && build < 1 && <rect x={SP.x + build * SP.w - 2} y={SP.y} width={4} height={SP.h} fill="#FFF4D8" opacity={0.9} style={{filter: 'drop-shadow(0 0 8px #F5B53D)'}} />}
					{right > 0 && right < 1 && <rect x={phX - 2} y={SP.y} width={4} height={SP.h} fill="#fff" opacity={0.75} />}
					<Axes time={time} pitch={pitch} />
				</WSvg>
			</World>
			<Callout x={Math.min(v.band.x1 - 40, ax.x)} y={ax.y + 62} lx={Math.min(v.band.x1 - 40, ax.x)} ly={ax.y + 62} p={c.p('right', c.sec(0.3))} text="TIME →" align="right" dot={false} />
			<Callout x={ay.x} y={ay.y} lx={ay.x + 24} ly={ay.y - 10} p={up * (1 - loudP)} text="PITCH ↑" sub="frequency, Hz" align="left" dot={false} />
			<Callout x={lp.x} y={lp.y} lx={lp.x + 90} ly={Math.max(v.band.y0 + 80, lp.y - 210)} p={brightP} text="LOUD = BRIGHT" color={GOLD_HI} align="left" />
			<BandNote v={v} p={pic}>
				Spectrogram of an illustrative song + bar noise
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 5 · keep the brightest point of each patch */

const PATCH_CELLS = (() => {
	const out: {t: number; f: number}[] = [];
	for (let t = PA.t0; t < PA.t1; t++) for (let f = PA.f0; f < PA.f1; f++) out.push({t, f});
	return out;
})();

/** the star field the picture leaves behind (world svg) */
export const SkyStars: React.FC<{
	id: string;
	o: number;
	t: number;
	color?: (s: Star, i: number) => 'g' | 'c' | 'w';
	size?: (s: Star, i: number) => number;
	op?: (s: Star, i: number) => number;
	stars?: Star[];
}> = ({id, o, t, color, size, op, stars}) => {
	const song = useSong();
	const list = stars ?? song.noisy;
	if (o <= 0) return null;
	return (
		<g>
			<StarDefs id={id} />
			{list.map((s, i) => {
				const p = sxy(s);
				const tw = 0.82 + 0.18 * Math.sin(t * (1.4 + rand(i) * 2) + i * 2.1);
				return <StarDot key={i} x={p.x} y={p.y} r={(2.6 + s.e * 4.5) * (size ? size(s, i) : 1)} id={id} kind={color ? color(s, i) : 'w'} o={o * (op ? op(s, i) : 1)} tw={tw} />;
			})}
		</g>
	);
};

/** a night sky behind the stars (world svg) */
export const NightSky: React.FC<{o: number; id: string}> = ({o, id}) =>
	o > 0 ? (
		<g opacity={o}>
			<defs>
				<linearGradient id={`${id}-ns`} gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="1800">
					<stop offset="0" stopColor="#05070d" />
					<stop offset="0.65" stopColor="#0a1122" />
					<stop offset="1" stopColor="#16223d" />
				</linearGradient>
			</defs>
			<rect x={-1600} y={-600} width={4300} height={3400} fill={`url(#${id}-ns)`} />
			{Array.from({length: 220}, (_, i) => (
				<circle key={i} cx={-1300 + rand(i * 3.7) * 3700} cy={-300 + rand(i * 5.3) * 2700} r={0.6 + rand(i * 1.1) * 1.3} fill="#fff" opacity={0.08 + rand(i * 2.9) * 0.18} />
			))}
		</g>
	) : null;

/** "Then, in every small patch, it keeps only the brightest point, and throws the rest away. What's left looks like
 *  stars in a night sky." */
export const Peaks: React.FC = () => {
	const c = useCue();
	const song = useSong();
	const v = useCam(SKY, LOUD, [
		{at: 'Then', ...WHOLE, dur: 0.6},
		{at: 'patch', ...ON_PATCH, dur: 0.65},
		{at: 'away', ...WHOLE, dur: 0.7},
		{at: 'sky', x: 548, y: 980, z: 0.94, dur: 0.9},
	]);
	const grid = c.p('every', c.sec(0.6), E.inOut);
	const dimOthers = c.p('patch', c.sec(0.45), E.inOut, c.sec(0.2)) * (1 - c.p('away', c.sec(0.4)));
	const boxOn = c.p('patch', c.sec(0.25)) * (1 - c.p('away', c.sec(0.4)));
	const scan = c.p('keeps', c.sec(0.6), E.inOut);
	const ring = c.p('brightest', c.sec(0.3), E.back);
	const lit = flare(c, 'point', 0.8);
	const pointP = c.p('point', c.sec(0.3));
	const drop = c.p('throws', c.sec(0.55), E.in);
	const cut = c.between('away', 'left@end', E.inOut);
	const left = c.p('left', c.sec(0.4));
	const stars = c.p('stars', c.sec(0.4));
	const starsFl = flare(c, 'stars', 0.45);
	const sky = c.p('sky', c.sec(0.6), E.inOut);
	const gridOut = 1 - c.p('left', c.sec(0.4));
	const ap = sxy(ANCHOR);
	const apF = v.P(ap.x, ap.y);
	const pb = patchBox;
	return (
		<AbsoluteFill>
			<World v={v}>
				<WSvg>
					<NightSky o={sky} id="pk" />
					<Plate o={1 - sky} />
				</WSvg>
				<WSvg>
					<Axes time={1} pitch={1} o={1 - c.p('every', c.sec(0.4))} />
				</WSvg>
				<Picture2 v={v} cut={cut} o={1 - left * 0.0} />
				<WSvg>
					{/* the patch grid */}
					{grid > 0 && (
						<g opacity={0.55 * gridOut} stroke={BLUE_HI} strokeWidth={1.2}>
							{Array.from({length: T / PT + 1}, (_, i) => (
								<line key={`v${i}`} x1={SP.x + i * PT * CW} y1={SP.y + SP.h} x2={SP.x + i * PT * CW} y2={SP.y + SP.h - SP.h * clamp01(grid * 1.4 - (i / (T / PT)) * 0.4)} />
							))}
							{Array.from({length: F / PF + 1}, (_, i) => (
								<line key={`h${i}`} x1={SP.x} y1={SP.y + SP.h - i * PF * RH} x2={SP.x + SP.w * clamp01(grid * 1.4 - (i / (F / PF)) * 0.4)} y2={SP.y + SP.h - i * PF * RH} />
							))}
						</g>
					)}
					{/* everything but the focused patch dims */}
					{dimOthers > 0 && (
						<path d={`M ${SP.x - 10} ${SP.y - 10} h ${SP.w + 20} v ${SP.h + 20} h ${-SP.w - 20} Z M ${pb.x} ${pb.y} v ${pb.h} h ${pb.w} v ${-pb.h} Z`} fill="#05060a" opacity={0.6 * dimOthers} fillRule="evenodd" />
					)}
					{boxOn > 0 && <rect x={pb.x} y={pb.y} width={pb.w} height={pb.h} fill="none" stroke={BLUE} strokeWidth={1.6} opacity={boxOn} />}
					{/* the patch's cells: a scan reads them, then all but the brightest drop away */}
					{drop > 0 && dimOthers > 0 && <rect x={pb.x} y={pb.y} width={pb.w} height={pb.h} fill="#07080b" />}
					{(scan > 0 || drop > 0) &&
						dimOthers > 0 &&
						PATCH_CELLS.map((q, i) => {
							const isPeak = q.t === ANCHOR.t && q.f === ANCHOR.f;
							const x = SP.x + q.t * CW;
							const y = SP.y + SP.h - (q.f + 1) * RH;
							const u = cell(song, q.t, q.f);
							const sc = clamp01((scan * 1.3 - ((q.t - PA.t0) * 12 + (PA.f1 - q.f)) / 132) / 0.15) * (1 - clamp01((scan - 0.85) / 0.15));
							if (drop <= 0) return sc > 0.02 ? <rect key={i} x={x} y={y} width={CW} height={RH} fill="none" stroke="#fff" strokeOpacity={0.55 * sc} strokeWidth={0.6} /> : null;
							if (isPeak) return null;
							const d = clamp01((drop * 1.6 - rand(i * 3.1) * 0.6) / 1);
							return <rect key={i} x={x} y={y + d * d * 70} width={CW} height={RH} fill={heatCss(u)} opacity={1 - d} />;
						})}
					{/* the brightest point */}
					{ring > 0 && dimOthers > 0.02 && (
						<g>
							<rect x={SP.x + ANCHOR.t * CW} y={SP.y + SP.h - (ANCHOR.f + 1) * RH} width={CW} height={RH} fill={heatCss(Math.min(1, cell(song, ANCHOR.t, ANCHOR.f) * lit))} style={{filter: lit > 1.05 ? `drop-shadow(0 0 ${4 * (lit - 1)}px #FFE2A0)` : undefined}} />
							<circle cx={ap.x} cy={ap.y} r={mix(14, 6.5, clamp01(ring))} fill="none" stroke="#fff" strokeWidth={0.9} opacity={clamp01(ring)} />
						</g>
					)}
					{/* each kept point lights as the sweep passes its column, so the picture is never empty; "stars" makes them shine */}
					<SkyStars id="pk-s" o={cut > 0 ? 1 : 0} t={c.t} op={(st) => Math.max(stars, clamp01((cut * 1.3 - st.t / T) / 0.12)) * (0.7 + 0.3 * stars)} size={() => starsFl} />
				</WSvg>
			</World>
			<Callout x={apF.x} y={apF.y} lx={apF.x + Math.min(160, (v.band.x1 - apF.x) * 0.5)} ly={Math.max(v.band.y0 + 70, apF.y - 150)} p={pointP * dimOthers} text="BRIGHTEST" sub="kept" align="left" />
			<Callout x={v.P(pb.x + pb.w, pb.y + pb.h).x} y={v.P(pb.x + pb.w, pb.y + pb.h).y} lx={Math.min(v.band.x1 - 120, v.P(pb.x + pb.w, pb.y + pb.h).x + 50)} ly={Math.min(v.band.y1 - 70, v.P(pb.x + pb.w, pb.y + pb.h).y + 90)} p={c.p('patch', c.sec(0.3), E.out, c.sec(0.15)) * (1 - ring)} text="ONE PATCH" color={BLUE_HI} align="left" />
			<BandNote v={v} p={grid}>
				Simplified
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 6 · noise adds a few stars; the song's stay */

/** "Talking and clinking add a few extra stars, but most of the song's brightest ones stay right where they were." */
export const NoiseStars: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const song = useSong();
	const v = useCam(SKY, {x: 548, y: 980, z: 0.94}, [
		{at: 'Talking', x: 600, y: 1040, z: 1.08, dur: 0.6},
		{at: 'but', x: 548, y: 990, z: 0.98, dur: 0.6},
		{at: 'stay', x: 548, y: 1000, z: 1.05, dur: 0.7},
	]);
	const talk = c.p('Talking', c.sec(0.3), E.back);
	const clink = c.p('clinking', c.sec(0.3), E.back);
	const extraP = c.p('stars', c.sec(0.3));
	const gold = c.p("song's", c.sec(0.35));
	const bright = flare(c, 'brightest', 0.7);
	const ghosts = c.p('stay', c.sec(0.55), E.inOut);
	const were = c.p('were', c.sec(0.3), E.back);
	const near = (a: Star, b: Star) => Math.abs(a.t - b.t) <= 1 && Math.abs(a.f - b.f) <= 1;
	const kind = React.useMemo(
		() =>
			song.noisy.map((s) => {
				if (song.extraTalk.some((x) => near(x, s))) return 'talk';
				if (song.extraClink.some((x) => near(x, s))) return 'clink';
				return 'song';
			}),
		[song],
	);
	const keptN = song.kept.filter(Boolean).length;
	const top = React.useMemo(() => new Set([...song.stars].sort((a, b) => b.e - a.e).slice(0, 24).map((s) => `${s.t},${s.f}`)), [song]);
	const clinkCol = sxy({t: song.clinks[0], f: 88});
	const talkStar = sxy({t: 70, f: 21});
	const cP = v.P(clinkCol.x, clinkCol.y - 10);
	const tP = v.P(talkStar.x, talkStar.y);
	return (
		<AbsoluteFill>
			<World v={v}>
				<WSvg>
					<NightSky o={1} id="ns" />
					<SkyStars
						id="ns"
						o={1}
						t={c.t}
						color={(s, i) => (kind[i] === 'talk' && talk > 0) || (kind[i] === 'clink' && clink > 0) ? 'c' : kind[i] === 'song' && gold > 0.5 ? 'g' : 'w'}
						size={(s, i) => {
							const k = kind[i];
							if (k === 'talk') return 1 + 0.6 * Math.max(0, 1 - Math.abs(talk - 0.6) * 2) + 0.15 * talk;
							if (k === 'clink') return 1 + 0.6 * Math.max(0, 1 - Math.abs(clink - 0.6) * 2) + 0.15 * clink;
							return (1 + 0.25 * gold) * (top.has(`${s.t},${s.f}`) ? bright : 1);
						}}
						op={(s, i) => (kind[i] === 'song' ? 1 : 1 - 0.45 * gold)}
					/>
					{/* rings on the noise stars */}
					{song.noisy.map((s, i) => {
						const k = kind[i];
						const p = k === 'talk' ? talk : k === 'clink' ? clink : 0;
						if (p <= 0) return null;
						const q = sxy(s);
						return <circle key={i} cx={q.x} cy={q.y} r={mix(26, 13, clamp01(p))} fill="none" stroke={COOL} strokeWidth={2} opacity={clamp01(p) * (1 - 0.6 * gold)} />;
					})}
					{/* where the song's stars were in the clean recording: rings drop onto them */}
					{ghosts > 0 &&
						song.stars.map((s, i) => {
							const q = sxy(s);
							const d = clamp01((ghosts * 1.5 - rand(i * 2.3) * 0.5) / 1);
							const ok = song.kept[i];
							return <circle key={i} cx={q.x} cy={q.y - (1 - d) * 60} r={11} fill="none" stroke={ok && were > 0 ? GREEN : '#ffffff'} strokeWidth={2.2} opacity={d * (ok ? 0.9 : 0.35)} />;
						})}
				</WSvg>
			</World>
			<Callout x={tP.x} y={tP.y} lx={Math.max(v.band.x0 + 130, tP.x - 60)} ly={Math.min(v.band.y1 - 80, tP.y + 120)} p={talk * (1 - gold)} text="TALKING" color={COOL} />
			<Callout x={cP.x} y={cP.y} lx={cP.x + 40} ly={Math.max(v.band.y0 + 60, cP.y - 110)} p={clink * (1 - gold)} text="CLINK" color={COOL} align="left" />
			<Readout x={v.band.x1 - 40} y={v.band.y1 - 66} align="right" p={Math.max(extraP * (1 - were), 0)}>
				<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 44, color: COOL, fontVariantNumeric: 'tabular-nums', textAlign: 'center'}}>+{song.extra.length} extra stars</div>
			</Readout>
			<Readout x={v.band.x1 - 40} y={v.band.y1 - 66} align="right" p={were}>
				<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 44, color: GREEN, fontVariantNumeric: 'tabular-nums', textAlign: 'center'}}>
					{keptN} of {song.stars.length} still in place
				</div>
			</Readout>
			<BandNote v={v}>Simplified · values illustrative</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 7 · pairs of stars become numbers */

const ZONE = {t0: ANCHOR.t + 1, t1: ANCHOR.t + 60, f0: Math.max(0, ANCHOR.f - 32), f1: Math.min(F, ANCHOR.f + 32)};
const zoneBox = {x: SP.x + ZONE.t0 * CW, y: SP.y + SP.h - ZONE.f1 * RH, w: (ZONE.t1 - ZONE.t0) * CW, h: (ZONE.f1 - ZONE.f0) * RH};
const ON_ANCHOR: Cam = {x: sxy(ANCHOR).x + 60, y: sxy(ANCHOR).y + 30, fw: 400, fh: 400};
const ON_ZONE: Cam = {x: zoneBox.x + zoneBox.w / 2 - 50, y: zoneBox.y + zoneBox.h / 2 + 20, fw: zoneBox.w + 220, fh: zoneBox.h + 160};

/** "Next, it links each star to a few stars right after it. Each pair becomes one number: two pitches, and the
 *  time between them." */
export const Pairs: React.FC = () => {
	const c = useCue();
	const song = useSong();
	const v = useCam(SKY, {x: 548, y: 1000, z: 1.05}, [
		{at: 'Next', x: 470, y: 1060, z: 1.4, dur: 0.6},
		{at: 'links', ...ON_ANCHOR, dur: 0.55},
		{at: 'after', ...ON_ZONE, dur: 0.6},
		{at: 'number', x: ON_ZONE.x, y: ON_ZONE.y + 60, fw: ON_ZONE.fw! + 60, fh: ON_ZONE.fh! + 300, dur: 0.55},
	]);
	const anchor = song.noisy.find((s) => s.t === ANCHOR.t && s.f === ANCHOR.f)!;
	const tg = React.useMemo(() => targets(song.noisy, anchor), [song, anchor]);
	const pairIdx = tg.findIndex((s) => s.t === PAIR.t && s.f === PAIR.f);
	const dim = c.p('Next', c.sec(0.5));
	const aRing = c.p('Next', c.sec(0.35), E.back, c.sec(0.08));
	const pulse = flare(c, 'star', 0.6);
	const tRings = c.p('stars', c.sec(0.3), E.back);
	const zone = c.p('after', c.sec(0.45), E.inOut);
	const links = c.p('after', c.sec(0.5), E.out, c.sec(0.15));
	const pair = c.p('pair', c.sec(0.3));
	const card = c.p('number', c.sec(0.4));
	const fill = c.p('two', c.sec(0.3)) + c.p('pitches', c.sec(0.3)) + c.p('between', c.sec(0.3));
	const gap = c.p('time', c.sec(0.4), E.inOut);
	const num = c.p('between', c.sec(0.5), E.out, c.sec(0.2));
	const ap = sxy(anchor);
	const bp = sxy(PAIR);
	const AF = v.P(ap.x, ap.y);
	const BF = v.P(bp.x, bp.y);
	const inT = (s: Star) => tg.some((x) => x.t === s.t && x.f === s.f);
	const zLab = v.P(zoneBox.x + zoneBox.w, zoneBox.y);
	const gy = Math.max(ap.y, bp.y) + 40;
	const g1 = v.P(ap.x, gy);
	const g2 = v.P(bp.x, gy);
	return (
		<AbsoluteFill>
			<World v={v}>
				<WSvg>
					<NightSky o={1} id="pr" />
					<SkyStars id="pr" o={1} t={c.t} color={(s) => (s.t === anchor.t && s.f === anchor.f) || (inT(s) && tRings > 0) ? 'g' : 'w'} op={(s) => (s.t === anchor.t && s.f === anchor.f ? 1 : inT(s) ? 1 - 0.35 * dim * (1 - tRings) : 1 - 0.55 * dim)} size={(s) => (s.t === anchor.t && s.f === anchor.f ? pulse * 1.3 : 1)} />
					{zone > 0 && <rect x={zoneBox.x} y={zoneBox.y} width={zoneBox.w * zone} height={zoneBox.h} rx={10} fill="rgba(59,130,246,0.07)" stroke={BLUE} strokeWidth={2} strokeDasharray="10 7" opacity={zone * (1 - 0.5 * card)} />}
					{tg.map((s, i) => {
						const q = sxy(s);
						const on = clamp01(links * 1.5 - i * 0.05);
						if (on <= 0) return null;
						const isPair = i === pairIdx;
						const o = isPair ? 1 : 1 - 0.75 * pair;
						return <line key={i} x1={ap.x} y1={ap.y} x2={mix(ap.x, q.x, on)} y2={mix(ap.y, q.y, on)} stroke={GOLD} strokeWidth={isPair ? 2 + 2 * pair : 2} opacity={0.85 * o} style={{filter: `drop-shadow(0 0 ${isPair ? 3 + 5 * pair : 3}px ${GOLD})`}} />;
					})}
					{tRings > 0 &&
						tg.map((s, i) => {
							const q = sxy(s);
							return <circle key={i} cx={q.x} cy={q.y} r={mix(20, 10, tRings)} fill="none" stroke={GOLD_HI} strokeWidth={1.5} opacity={tRings * (i === pairIdx ? 1 : 1 - 0.7 * pair)} />;
						})}
					{aRing > 0 && <circle cx={ap.x} cy={ap.y} r={mix(30, 14, clamp01(aRing))} fill="none" stroke="#fff" strokeWidth={2.4} opacity={clamp01(aRing)} />}
				</WSvg>
			</World>
			{/* the time gap between the two stars */}
			{gap > 0 && (
				<FSvg>
					<g stroke={BLUE_HI} strokeWidth={3} fill="none" opacity={clamp01(gap * 2)}>
						<path d={`M ${g1.x} ${g1.y - 10} L ${g1.x} ${g1.y} L ${mix(g1.x, g2.x, gap)} ${g1.y} ${gap > 0.98 ? `L ${g2.x} ${g2.y - 10}` : ''}`} />
					</g>
					<text x={(g1.x + g2.x) / 2} y={g1.y + 40} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={28} fill={BLUE_HI} opacity={clamp01((gap - 0.5) * 2)}>
						{((PAIR.t - ANCHOR.t) * SEC).toFixed(3)} s
					</text>
				</FSvg>
			)}
			<Callout x={AF.x} y={AF.y} lx={Math.max(v.band.x0 + 110, AF.x - 70)} ly={Math.min(v.band.y1 - 120, AF.y + 150)} p={aRing * (1 - c.p('two', c.sec(0.3)))} text="ANCHOR" />
			<Callout x={zLab.x} y={zLab.y} lx={Math.min(v.band.x1 - 40, zLab.x)} ly={Math.max(v.band.y0 + 60, zLab.y - 60)} p={zone * (1 - pair)} text="TARGET ZONE" color={BLUE_HI} align="right" dot={false} />
			<Callout x={AF.x} y={AF.y} lx={Math.max(v.band.x0 + 120, AF.x - 80)} ly={Math.max(v.band.y0 + 60, AF.y - 120)} p={c.p('two', c.sec(0.3))} text="PITCH 1" sub={`${fmtInt(hzOf(ANCHOR.f))} Hz`} color={GOLD_HI} align="right" />
			<Callout x={BF.x} y={BF.y} lx={Math.min(v.band.x1 - 60, BF.x + 40)} ly={Math.max(v.band.y0 + 60, BF.y - 110)} p={c.p('pitches', c.sec(0.3))} text="PITCH 2" sub={`${fmtInt(hzOf(PAIR.f))} Hz`} color={GOLD_HI} align="left" />
			<HashCard x={v.band.cx} y={v.band.y1 - (v.band.land ? 150 : 170)} p={card} f1={ANCHOR.f} f2={PAIR.f} dt={PAIR.t - ANCHOR.t} fill={fill} num={num} scale={v.band.square ? 0.86 : 1} />
			<BandNote v={v} p={card * 0}>
				Values illustrative
			</BandNote>
		</AbsoluteFill>
	);
};

/* ============================================================ 8 · ~10 numbers per star, looked up in a database */

export const WALL = {x: 90, y: 1520, w: 900, h: 640};
export const ON_WALL: Cam = {x: 540, y: 1780, fw: 1040, fh: 860};
const WALL_BACK: Cam = {x: 540, y: 1700, fw: 1300, fh: 1150};

/** the hash numbers of the whole clip, in the order they are made */
const useHashes = () => {
	const song = useSong();
	return React.useMemo(() => {
		const out: {h: number; a: Star; b: Star}[] = [];
		for (const a of song.noisy) for (const b of targets(song.noisy, a)) out.push({h: hashOf(a, b), a, b});
		return out;
	}, [song]);
};

/** "Every star makes about ten of these numbers, and each one is looked up in a database built from millions of
 *  songs." */
export const Database: React.FC = () => {
	const c = useCue();
	const {fonts} = useKit();
	const {g} = useClock();
	const song = useSong();
	const hashes = useHashes();
	const v = useCam(SKY, {x: ON_ZONE.x, y: ON_ZONE.y + 60, fw: ON_ZONE.fw! + 60, fh: ON_ZONE.fh! + 300}, [
		{at: 'Every', ...WHOLE, dur: 0.6},
		{at: 'ten', x: sxy(ANCHOR).x + 120, y: sxy(ANCHOR).y - 30, fw: 560, fh: 620, dur: 0.5},
		{at: 'numbers', ...WHOLE, dur: 0.55},
		{at: 'looked', ...ON_WALL, dur: 0.75},
		{at: 'millions', ...WALL_BACK, dur: 0.7},
	]);
	const web = c.p('Every', c.sec(0.9), E.inOut);
	const anchor = song.noisy.find((s) => s.t === ANCHOR.t && s.f === ANCHOR.f)!;
	const tg = targets(song.noisy, anchor);
	const ten = c.p('ten', c.sec(0.5), E.linear);
	const tenN = Math.min(10, Math.floor(ten * 10.99));
	const stream = c.between('numbers', 'database', E.linear);
	const streamP = c.p('numbers', c.sec(0.3)) * (1 - c.p('database', c.sec(0.3)));
	const wall = c.p('database', c.sec(0.8), E.out, -c.sec(0.3));
	const recede = c.p('millions', c.sec(0.8), E.inOut);
	const count = c.count('built', 'millions@end', 0, 1_800_000);
	const countP = c.p('built', c.sec(0.3));
	const ap = sxy(anchor);
	const AF = v.P(ap.x, ap.y);
	const fly = c.p('looked', c.sec(0.7), E.inOut);
	const wallTop = v.P(540, WALL.y - 10);
	return (
		<AbsoluteFill>
			<World v={v}>
				<WSvg>
					<NightSky o={1 - 0.7 * fly} id="db" />
					{/* every star's links: the web */}
					<g opacity={web * (1 - 0.6 * fly)}>
						{song.noisy.map((a, i) => {
							const t2 = targets(song.noisy, a);
							const p = sxy(a);
							const on = clamp01(web * 1.6 - (a.t / T) * 0.6);
							if (on <= 0) return null;
							const isA = a === anchor;
							return t2.map((b, j) => {
								const q = sxy(b);
								const hl = isA && j < tenN;
								return <line key={`${i}-${j}`} x1={p.x} y1={p.y} x2={mix(p.x, q.x, on)} y2={mix(p.y, q.y, on)} stroke={hl ? GOLD : '#9fb0cc'} strokeWidth={hl ? 2.6 : 0.8} opacity={hl ? 1 : 0.3 * (1 - 0.6 * ten * (1 - c.p('numbers', c.sec(0.4))))} />;
							});
						})}
					</g>
					<SkyStars id="db" o={1 - 0.6 * fly} t={c.t} color={(s) => (s === anchor ? 'g' : 'w')} />
				</WSvg>
				{/* the database */}
				{wall > 0 && <CoverWall x={WALL.x} y={WALL.y} w={WALL.w} h={WALL.h} p={wall} t={g} recede={mix(0.35, 1, recede)} rows={9} cols={13} />}
			</World>
			<HashCard x={v.band.cx} y={v.band.y1 - (v.band.land ? 150 : 170)} p={1 - c.p('Every', c.sec(0.35))} f1={ANCHOR.f} f2={PAIR.f} dt={PAIR.t - ANCHOR.t} fill={3} num={1} scale={v.band.square ? 0.86 : 1} />
			{/* the anchor's ten numbers */}
			{ten > 0 && streamP <= 0 && (
				<Readout x={Math.min(v.band.x1 - 170, AF.x + 260)} y={Math.min(v.band.y1 - 120, AF.y + 220)} p={ten * (1 - c.p('numbers', c.sec(0.3)))}>
					<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 58, color: GOLD_HI, textAlign: 'center', fontVariantNumeric: 'tabular-nums'}}>× {tenN}</div>
					<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 18, letterSpacing: '0.16em', color: MUTED, textAlign: 'center'}}>NUMBERS PER STAR</div>
				</Readout>
			)}
			{/* the numbers streaming out */}
			{streamP > 0 && (
				<div style={{position: 'absolute', left: v.band.cx, top: v.band.y0 + 20, transform: 'translateX(-50%)', width: 420, height: v.band.h * 0.78, overflow: 'hidden', opacity: streamP, background: 'rgba(6,8,14,0.82)', borderRadius: 28, maskImage: 'linear-gradient(to bottom, transparent, black 25%, black 75%, transparent)', WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 25%, black 75%, transparent)'}}>
					{Array.from({length: 26}, (_, k) => {
						const idx = Math.floor(stream * hashes.length * 0.5) + k;
						const hh = hashes[idx % hashes.length];
						const y = k * 44 - ((stream * hashes.length * 0.5) % 1) * 44;
						return (
							<div key={k} style={{position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', fontFamily: fonts.mono, fontWeight: 600, fontSize: 30, color: k % 7 === 3 ? GOLD_HI : 'rgba(230,236,245,0.78)', fontVariantNumeric: 'tabular-nums', transform: `translateY(${-fly * 200}px)`}}>
								{fmtInt(hh.h)}
							</div>
						);
					})}
				</div>
			)}
			<Readout x={v.band.cx} y={Math.max(v.band.y0 + 70, wallTop.y - 70)} p={countP}>
				<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 56, color: '#fff', textAlign: 'center', fontVariantNumeric: 'tabular-nums'}}>{fmtInt(count)}</div>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 18, letterSpacing: '0.16em', color: MUTED, textAlign: 'center'}}>TRACKS IN THE 2003 DATABASE</div>
			</Readout>
			<BandNote v={v} p={wall}>
				Covers illustrative · 1.8M tracks: Wang, ISMIR 2003
			</BandNote>
		</AbsoluteFill>
	);
};

export {HZ};
