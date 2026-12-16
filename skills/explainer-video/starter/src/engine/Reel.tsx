import React, {createContext, useContext, useMemo} from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Backdrop} from './Backdrop';
import {useFonts} from './fonts';
import {Caption} from './Caption';
import {SceneInfo, SceneProvider, TimelineProvider} from './cues';
import {Look, LookProvider, ThemeProvider, mergeLook, DEFAULT_LOOK} from './look';
import {E, clamp01, mix, prog} from './motion';
import {resolveRef, secToFrame, Timeline, WordRef} from './timeline';

export type Transition = 'blur' | 'cut' | 'zoom' | 'rise' | 'fade' | 'hold';

export type SceneDef = {
	/** the word this scene starts on — the picture changes exactly here */
	from: WordRef;
	component: React.FC<any>;
	props?: Record<string, unknown>;
	theme?: 'dark' | 'light';
	transition?: Transition;
	caption?: {y?: number; hidden?: boolean};
	/** let the scene draw behind the caption (default: content fades out above the stage) */
	bleed?: boolean;
	/** a short note on what the scene shows — mirrors plan.md, shown in review */
	note?: string;
};

export type Sfx = {at: WordRef; src: string; volume?: number; offset?: number};

export type ReelDef = {
	slug: string;
	title: string;
	timeline: Timeline;
	/** the voice track; null when the sound comes from a base video (talking head) or a film has no voiceover */
	voice: string | null;
	/** explainer (default) · film (product demo: no caption, full stage) · talking-head */
	format?: 'explainer' | 'film' | 'talking-head';
	/** false hides the word-by-word caption (films usually carry headlines instead) */
	caption?: boolean;
	/** drawn under every scene for the whole reel — e.g. the talking-head take */
	base?: React.FC;
	look?: Partial<Look>;
	scenes: SceneDef[];
	/** reserve the bottom band (look.layout.stageBottomWithCharacter) for a presenter or overlay you add yourself */
	reserveBottom?: boolean;
	music?: {src: string; volume?: number};
	sfx?: Sfx[];
	/** cover.jpg extras: a series badge ("PART 2") drawn inside the 3:4 grid crop, above the title */
	cover?: {badge?: string; badgeColor?: string; /** top of the title block, fraction of height (default 0.3); the badge sits just above it */ titleY?: number; titleH?: number};
};

export const defineReel = (r: ReelDef) => r;

/* ---------------------------------------------------------------- stage geometry */
export type Stage = {top: number; bottom: number; left: number; right: number; cx: number; cy: number; w: number; h: number; hasCharacter: boolean};
const StageContext = createContext<Stage | null>(null);
export const useStage = (): Stage => {
	const s = useContext(StageContext);
	if (!s) throw new Error('useStage() outside a reel');
	return s;
};

/* ---------------------------------------------------------------- scene placement */
export type Placed = SceneInfo & {def: SceneDef; enterF: number; exitF: number; transition: Transition};

export function placeScenes(tl: Timeline, scenes: SceneDef[], fps: number, total: number, look: Look): Placed[] {
	const lead = Math.round(0.1 * fps);
	let searchFrom = 0;
	const starts = scenes.map((s, i) => {
		const r = resolveRef(tl, s.from, searchFrom);
		searchFrom = r.w;
		return {w: r.w, f: i === 0 ? 0 : secToFrame(r.t, fps) - Math.round(look.motion.lead * fps)};
	});
	return scenes.map((def, i) => {
		const transition: Transition = i === 0 ? 'cut' : def.transition ?? 'blur';
		const start = starts[i].f;
		const end = i + 1 < scenes.length ? starts[i + 1].f : total;
		const enterF = transition === 'cut' ? 0 : Math.round((transition === 'zoom' ? 0.22 : 0.17) * fps);
		const nextT: Transition = i + 1 < scenes.length ? scenes[i + 1].transition ?? 'blur' : 'cut';
		const exitF = i + 1 >= scenes.length ? 0 : nextT === 'cut' ? 0 : nextT === 'hold' ? Math.round(0.2 * fps) : Math.round(0.15 * fps);
		const seqStart = Math.max(0, start - (transition === 'cut' ? 0 : lead));
		return {
			index: i,
			start,
			end,
			seqStart,
			w0: starts[i].w,
			w1: i + 1 < scenes.length ? starts[i + 1].w - 1 : tl.words.length - 1,
			theme: def.theme ?? look.theme,
			def,
			enterF,
			exitF,
			transition,
		};
	});
}

function transitionStyle(p: Placed, frame: number, nextT: Transition | null): React.CSSProperties {
	const local = frame; // frame relative to the scene sequence
	const startLocal = p.start - p.seqStart;
	const endLocal = p.end - p.seqStart;
	let enter = 1;
	if (p.enterF > 0) enter = prog(local, startLocal - Math.round(p.enterF * 0.55), p.enterF, E.out);
	let exit = 0;
	if (p.exitF > 0 && nextT && nextT !== 'hold') exit = prog(local, endLocal - Math.round(p.exitF * 0.45), p.exitF, E.in);
	const st: React.CSSProperties = {};
	const tf: string[] = [];
	const fl: string[] = [];
	let op = 1;
	switch (p.transition) {
		case 'zoom':
			op *= clamp01(enter * 1.3);
			tf.push(`scale(${mix(0.82, 1, enter)})`);
			if (enter < 1) fl.push(`blur(${(1 - enter) * 16}px)`);
			break;
		case 'rise':
			op *= clamp01(enter * 1.4);
			tf.push(`translateY(${(1 - enter) * 140}px)`);
			break;
		case 'fade':
			op *= enter;
			break;
		case 'blur':
			op *= clamp01(enter * 1.25);
			tf.push(`scale(${mix(1.045, 1, enter)})`);
			if (enter < 1) fl.push(`blur(${(1 - enter) * 18}px)`);
			break;
		default:
			break;
	}
	if (exit > 0) {
		switch (nextT) {
			case 'zoom':
				op *= 1 - exit;
				tf.push(`scale(${mix(1, 1.5, exit)})`);
				fl.push(`blur(${exit * 14}px)`);
				break;
			case 'rise':
				op *= 1 - exit;
				tf.push(`translateY(${-exit * 140}px)`);
				break;
			case 'fade':
				op *= 1 - exit;
				break;
			default:
				op *= 1 - exit;
				tf.push(`scale(${mix(1, 0.965, exit)})`);
				fl.push(`blur(${exit * 16}px)`);
		}
	}
	st.opacity = op;
	if (tf.length) st.transform = tf.join(' ');
	if (fl.length) st.filter = fl.join(' ');
	return st;
}

const SceneShell: React.FC<{p: Placed; nextT: Transition | null; stageTop: number}> = ({p, nextT, stageTop}) => {
	const frame = useCurrentFrame();
	const C = p.def.component;
	// keep the caption zone clean: scene content fades out above the stage
	const mask = p.def.bleed || stageTop <= 0 ? undefined : `linear-gradient(to bottom, transparent 0px, transparent ${stageTop - 95}px, black ${stageTop - 15}px)`;
	return (
		<SceneProvider scene={p}>
			<ThemeProvider theme={p.theme}>
				<AbsoluteFill style={{...transitionStyle(p, frame, nextT), transformOrigin: '50% 45%', maskImage: mask, WebkitMaskImage: mask}}>
					<C {...(p.def.props ?? {})} />
				</AbsoluteFill>
			</ThemeProvider>
		</SceneProvider>
	);
};

/* ---------------------------------------------------------------- the reel */
export const Reel: React.FC<{reel: ReelDef; showSafe?: boolean}> = ({reel, showSafe}) => {
	const look = mergeLook(DEFAULT_LOOK, reel.look ?? {});
	return (
		<LookProvider look={look}>
			<TimelineProvider timeline={reel.timeline}>
				<ReelInner reel={reel} look={look} showSafe={showSafe} />
			</TimelineProvider>
		</LookProvider>
	);
};

const ReelInner: React.FC<{reel: ReelDef; look: Look; showSafe?: boolean}> = ({reel, look, showSafe}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames, width, height} = useVideoConfig();
	const tl = reel.timeline;
	const placed = useMemo(() => placeScenes(tl, reel.scenes, fps, durationInFrames, look), [tl, reel.scenes, fps, durationInFrames, look]);

	// theme ramp (0 = dark, 1 = light), cross-faded around each scene change
	const ramp = Math.round(0.16 * fps);
	let lightness = placed[0]?.theme === 'light' ? 1 : 0;
	for (let i = 1; i < placed.length; i++) {
		const target = placed[i].theme === 'light' ? 1 : 0;
		const prev = placed[i - 1].theme === 'light' ? 1 : 0;
		if (frame >= placed[i].start - ramp) {
			lightness = interpolate(frame, [placed[i].start - ramp, placed[i].start + Math.round(ramp * 0.3)], [prev, target], {
				extrapolateLeft: 'clamp',
				extrapolateRight: 'clamp',
			});
		}
	}

	const active = [...placed].reverse().find((p) => frame >= p.start) ?? placed[0];
	const isFilm = reel.format === 'film';
	const hasCharacter = !!reel.reserveBottom && !isFilm;
	const showCaption = reel.caption ?? !isFilm;
	const L = look.layout;
	const stage: Stage = isFilm
		? {top: L.margin, bottom: height - L.margin, left: L.margin, right: width - L.margin, cx: width / 2, cy: height / 2, w: width - L.margin * 2, h: height - L.margin * 2, hasCharacter: false}
		: {
		top: L.stageTop,
		bottom: hasCharacter ? L.stageBottomWithCharacter : L.stageBottom,
		left: L.margin,
		right: width - L.margin,
		cx: width / 2,
		cy: (L.stageTop + (hasCharacter ? L.stageBottomWithCharacter : L.stageBottom)) / 2,
		w: width - L.margin * 2,
		h: (hasCharacter ? L.stageBottomWithCharacter : L.stageBottom) - L.stageTop,
		hasCharacter,
	};
	const Base = reel.base;
	// sound cues resolve in order (like acts), so "camera" after "projector" is the next "camera"
	const sfxFrames = useMemo(() => {
		let from = 0;
		return (reel.sfx ?? []).map((s) => {
			const r = resolveRef(tl, s.at, from);
			from = r.w;
			return {s, at: Math.max(0, secToFrame(r.t, fps) + Math.round((s.offset ?? -0.03) * fps))};
		});
	}, [reel.sfx, tl, fps]);
	const fonts = useFonts(look);

	return (
		<StageContext.Provider value={stage}>
			<AbsoluteFill style={{background: look.dark.bg, fontFamily: fonts.ui}}>
				<Backdrop lightness={lightness} />
				{Base && <Base />}
				{placed.map((p, i) => {
					const nextT = i + 1 < placed.length ? placed[i + 1].transition : null;
					const dur = Math.max(1, p.end + p.exitF + 2 - p.seqStart);
					return (
						<Sequence key={i} from={p.seqStart} durationInFrames={dur} layout="none" name={`scene ${i}: ${p.def.note ?? ''}`}>
							<SceneShell p={p} nextT={nextT} stageTop={isFilm || reel.format === 'talking-head' ? 0 : look.layout.stageTop} />
						</Sequence>
					);
				})}
				{showCaption && <Caption lightness={lightness} y={active?.def.caption?.y} hidden={active?.def.caption?.hidden} />}
				{reel.voice && <Audio src={reel.voice} />}
				{reel.music && <Audio src={reel.music.src} volume={reel.music.volume ?? 0.12} />}
				{sfxFrames.map(({s, at}, i) => {
					return (
						<Sequence key={`sfx${i}`} from={at} layout="none">
							<Audio src={s.src} volume={s.volume ?? 0.5} />
						</Sequence>
					);
				})}
				{showSafe && <SafeZones width={width} height={height} />}
			</AbsoluteFill>
		</StageContext.Provider>
	);
};

/** Instagram/TikTok UI overlays: keep text out of these bands. Toggle in Studio. */
export const SafeZones: React.FC<{width: number; height: number}> = ({width, height}) => (
	<AbsoluteFill style={{pointerEvents: 'none'}}>
		<div style={{position: 'absolute', left: 0, top: 0, width, height: height * 0.11, background: 'rgba(255,0,80,0.18)'}} />
		<div style={{position: 'absolute', left: 0, bottom: 0, width, height: height * 0.2, background: 'rgba(255,0,80,0.18)'}} />
		<div style={{position: 'absolute', right: 0, top: height * 0.45, width: width * 0.14, height: height * 0.35, background: 'rgba(255,0,80,0.18)'}} />
	</AbsoluteFill>
);
