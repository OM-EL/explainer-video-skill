import React, {createContext, useContext, useMemo} from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ASPECTS, AspectId, AspectInfo, AspectProvider, Box, CanvasProvider, Orientation, aspectOfSize, lookForAspect, stageBand} from './aspect';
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
	/**
	 * Rendering at an aspect other than the reel's design aspect: how this scene's design canvas goes into the new
	 * stage. 'contain' (default) scales `box` to fit inside the stage band; 'cover' fills the band (crops); 'none' draws
	 * the component in frame space as is (it lays itself out with useStage()/useAspect()).
	 */
	fit?: 'contain' | 'cover' | 'none';
	/** the part of the design canvas that must stay visible when fitted (design px); default: the design stage band */
	box?: Box;
	/** what fills the frame around a fitted canvas: 'backdrop' (the ground, edges feathered) or 'blur' (a blurred,
	 *  dimmed copy of the scene: default for bleed scenes) */
	fill?: 'backdrop' | 'blur';
	/** overrides per target aspect or orientation (used only away from the design aspect):
	 *  {'16:9': {component: HookWide, fit: 'none'}, square: {box: {...}}} */
	variants?: Partial<Record<AspectId | Orientation, Partial<Omit<SceneDef, 'from' | 'variants'>>>>;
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
	/** the aspect the scenes are drawn for (default: the look's size, i.e. 9:16). Render others with --aspect. */
	aspect?: AspectId;
	/** default fit box for every scene (design px), see SceneDef.box */
	box?: Box;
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

type FitSpec = {canvas: {w: number; h: number}; box: Box; band: Box; mode: 'contain' | 'cover'; fill: 'backdrop' | 'blur'; stage: Stage};

/** Places a scene drawn on its design canvas into another aspect's stage band (see SceneDef.fit). */
const Fitted: React.FC<{spec: FitSpec; children: React.ReactNode}> = ({spec, children}) => {
	const {width, height} = useVideoConfig();
	const {canvas: cv, box, band, mode, fill} = spec;
	const sx = band.w / box.w;
	const sy = band.h / box.h;
	const s = mode === 'cover' ? Math.max(sx, sy) : Math.min(sx, sy);
	const tx = band.x + band.w / 2 - (box.x + box.w / 2) * s;
	const ty = band.y + band.h / 2 - (box.y + box.h / 2) * s;
	// feather the canvas edges that end inside the frame, so it melts into the ground instead of a hard pillarbox
	const F = 110;
	const fl = tx > 0.5;
	const fr = tx + cv.w * s < width - 0.5;
	const ft = ty > 0.5;
	const fb = ty + cv.h * s < height - 0.5;
	const grads: string[] = [];
	if (fl || fr) grads.push(`linear-gradient(to right, ${fl ? 'transparent 0px, ' : ''}black ${fl ? F : 0}px, black ${fr ? cv.w - F : cv.w}px${fr ? `, transparent ${cv.w}px` : ''})`);
	if (ft || fb) grads.push(`linear-gradient(to bottom, ${ft ? 'transparent 0px, ' : ''}black ${ft ? F : 0}px, black ${fb ? cv.h - F : cv.h}px${fb ? `, transparent ${cv.h}px` : ''})`);
	const mask: React.CSSProperties = grads.length
		? {maskImage: grads.join(', '), WebkitMaskImage: grads.join(', '), maskComposite: 'intersect', WebkitMaskComposite: 'source-in'}
		: {};
	const layer = (t: string, extra?: React.CSSProperties) => (
		<div style={{position: 'absolute', left: 0, top: 0, width: cv.w, height: cv.h, transformOrigin: '0 0', transform: t, ...extra}}>
			<CanvasProvider w={cv.w} h={cv.h}>
				<StageContext.Provider value={spec.stage}>{children}</StageContext.Provider>
			</CanvasProvider>
		</div>
	);
	const pillar = grads.length > 0;
	// blur fill: the same scene scaled to cover the frame, blurred and dimmed, behind the sharp copy
	const s2 = Math.max(width / cv.w, height / cv.h);
	const bx = width / 2 - (box.x + box.w / 2) * s2;
	const by = height / 2 - (box.y + box.h / 2) * s2;
	return (
		<AbsoluteFill style={{overflow: 'hidden'}}>
			{pillar && fill === 'blur' && layer(`translate(${bx}px, ${by}px) scale(${s2})`, {filter: 'blur(26px) brightness(0.62) saturate(1.15)'})}
			{layer(`translate(${tx}px, ${ty}px) scale(${s})`, mask)}
		</AbsoluteFill>
	);
};

type Zone = 'top' | 'bottom' | 'left' | 'right';
const SceneShell: React.FC<{p: Placed; nextT: Transition | null; band: Box; zone: Zone; width: number; height: number; fit: FitSpec | null}> = ({p, nextT, band, zone, width, height, fit}) => {
	const frame = useCurrentFrame();
	const C = p.def.component;
	// keep the caption zone clean: scene content fades out of the caption band
	const edge = {top: band.y, bottom: height - (band.y + band.h), left: band.x, right: width - (band.x + band.w)}[zone];
	const dir = {top: 'to bottom', bottom: 'to top', left: 'to right', right: 'to left'}[zone];
	const mask = p.def.bleed || edge <= 0 ? undefined : `linear-gradient(${dir}, transparent 0px, transparent ${edge - 95}px, black ${edge - 15}px)`;
	const body = <C {...(p.def.props ?? {})} />;
	return (
		<SceneProvider scene={p}>
			<ThemeProvider theme={p.theme}>
				<AbsoluteFill style={{...transitionStyle(p, frame, nextT), transformOrigin: '50% 45%', maskImage: mask, WebkitMaskImage: mask}}>
					{fit ? <Fitted spec={fit}>{body}</Fitted> : body}
				</AbsoluteFill>
			</ThemeProvider>
		</SceneProvider>
	);
};

/* ---------------------------------------------------------------- the reel */
export const Reel: React.FC<{reel: ReelDef; showSafe?: boolean; aspect?: AspectId}> = ({reel, showSafe, aspect}) => {
	const base = mergeLook(DEFAULT_LOOK, reel.look ?? {});
	const design = reel.aspect ?? aspectOfSize(base.width, base.height);
	const target = aspect ?? design;
	const look = lookForAspect(base, target);
	const designLook = lookForAspect(base, design);
	const info: AspectInfo = {id: target, design, orientation: ASPECTS[target].orientation, preset: ASPECTS[target], width: look.width, height: look.height, native: target === design};
	return (
		<LookProvider look={look}>
			<AspectProvider value={info}>
				<TimelineProvider timeline={reel.timeline}>
					<ReelInner reel={reel} look={look} designLook={designLook} info={info} showSafe={showSafe} />
				</TimelineProvider>
			</AspectProvider>
		</LookProvider>
	);
};

/** A scene as it applies at this aspect: variants merged in, portrait-only caption positions dropped. */
function sceneFor(s: SceneDef, info: AspectInfo): SceneDef {
	if (info.native) return s;
	const v = s.variants?.[info.id] ?? s.variants?.[info.orientation];
	const out: SceneDef = {...s, caption: s.caption ? {hidden: s.caption.hidden} : undefined};
	return v ? {...out, ...v} : out;
}

function stageOf(look: Look, isFilm: boolean, hasCharacter: boolean): Stage {
	const L = look.layout;
	const {width, height} = look;
	if (isFilm) return {top: L.margin, bottom: height - L.margin, left: L.margin, right: width - L.margin, cx: width / 2, cy: height / 2, w: width - L.margin * 2, h: height - L.margin * 2, hasCharacter: false};
	const bottom = hasCharacter ? L.stageBottomWithCharacter : L.stageBottom;
	const left = (L.stageLeft ?? 0) + L.margin;
	const right = (L.stageRight ?? width) - L.margin;
	return {top: L.stageTop, bottom, left, right, cx: (left + right) / 2, cy: (L.stageTop + bottom) / 2, w: right - left, h: bottom - L.stageTop, hasCharacter};
}

const ReelInner: React.FC<{reel: ReelDef; look: Look; designLook: Look; info: AspectInfo; showSafe?: boolean}> = ({reel, look, designLook, info, showSafe}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames, width, height} = useVideoConfig();
	const tl = reel.timeline;
	const scenes = useMemo(() => reel.scenes.map((s) => sceneFor(s, info)), [reel.scenes, info]);
	const placed = useMemo(() => placeScenes(tl, scenes, fps, durationInFrames, look), [tl, scenes, fps, durationInFrames, look]);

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
	const stage = stageOf(look, isFilm, hasCharacter);
	const designStage = stageOf(designLook, isFilm, hasCharacter);
	const band: Box = isFilm || reel.format === 'talking-head' ? {x: 0, y: 0, w: width, h: height} : stageBand(look, hasCharacter);
	const designBand: Box = isFilm || reel.format === 'talking-head' ? {x: 0, y: 0, w: designLook.width, h: designLook.height} : stageBand(designLook, hasCharacter);
	const fitFor = (def: SceneDef): FitSpec | null =>
		info.native || def.fit === 'none'
			? null
			: {canvas: {w: designLook.width, h: designLook.height}, box: def.box ?? reel.box ?? designBand, band, mode: def.fit === 'cover' ? 'cover' : 'contain', fill: def.fill ?? (def.bleed ? 'blur' : 'backdrop'), stage: designStage};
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
							<SceneShell p={p} nextT={nextT} band={isFilm || reel.format === 'talking-head' ? {x: 0, y: 0, w: width, h: height} : band} zone={look.caption.zone ?? 'top'} width={width} height={height} fit={fitFor(p.def)} />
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
				{showSafe && <SafeZones width={width} height={height} zones={info.preset.safe} />}
			</AbsoluteFill>
		</StageContext.Provider>
	);
};

/** Platform UI overlays for the aspect being rendered: keep readable text out of these. Toggle in Studio (safe). */
export const SafeZones: React.FC<{width: number; height: number; zones?: [number, number, number, number][]}> = ({width, height, zones = ASPECTS['9:16'].safe}) => (
	<AbsoluteFill style={{pointerEvents: 'none'}}>
		{zones.map(([x, y, w, h], i) => (
			<div key={i} style={{position: 'absolute', left: x * width, top: y * height, width: w * width, height: h * height, background: 'rgba(255,0,80,0.18)'}} />
		))}
	</AbsoluteFill>
);
