import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Sequence, useVideoConfig} from 'remotion';
import pop from '../../assets/sfx/pop.wav';
import shimmer from '../../assets/sfx/shimmer.wav';
import switchSfx from '../../assets/sfx/switch.wav';
import tick from '../../assets/sfx/tick.wav';
import unlock from '../../assets/sfx/unlock.wav';
import whoosh from '../../assets/sfx/whoosh.wav';
import {useFontReady} from '../engine/Caption';
import {clamp01} from '../engine/motion';
import type {ReelDef} from '../engine/Reel';
import {resolveRef, secToFrame} from '../engine/timeline';
import {Opening, Review, Script, Sources, Subjects, openingTimes, reviewTimes, sourceTimes} from './beats';
import {ReelChapter} from './chapter';
import {BeatId, FilmProps, Plan, heroOf, makePlan, reelData} from './plan';
import {C, F} from './ui';

/**
 * The product film (composition "film", 1920x1080): the pipeline told with one reel's real artifacts.
 * Render it with `npm run film` (tools/film.mjs), which refreshes src/film/film.data.json from the reels first.
 */
export const Film: React.FC<FilmProps> = (props) => {
	const {fps} = useVideoConfig();
	const hero = heroOf(props);
	const plan = useMemo(() => (props.plan && props.plan.fps === fps ? props.plan : makePlan(hero, fps)), [props.plan, hero, fps]);
	const ready = useFontReady(F.sans, [500, 600, 700], 100);
	if (!hero) return <AbsoluteFill style={{background: C.bg}} />;
	const B = plan.beats;
	const seq = (a: BeatId, b: BeatId = a) => ({from: Math.round(B[a][0] * fps), durationInFrames: Math.round((B[b][1] - B[a][0]) * fps)});
	return (
		<AbsoluteFill style={{background: `radial-gradient(ellipse 80% 70% at 50% 42%, #18181B 0%, ${C.bg} 62%, #0D0D0F 100%)`, overflow: 'hidden'}}>
			{ready && (
				<>
					<Sequence {...seq('opening')} name="1–2 subject → prompt">
						<Opening hero={hero} dur={B.opening[1] - B.opening[0]} />
					</Sequence>
					<Sequence {...seq('sources')} name="3 sources">
						<Sources hero={hero} dur={B.sources[1] - B.sources[0]} />
					</Sequence>
					<Sequence {...seq('script')} name="4 script + voice">
						<Script hero={hero} dur={B.script[1] - B.script[0]} />
					</Sequence>
					<Sequence {...seq('words', 'aspects')} name="5–7 words · code · aspects">
						<ReelChapter hero={hero} plan={plan} />
					</Sequence>
					<Sequence {...seq('review')} name="8 review">
						<Review hero={hero} dur={B.review[1] - B.review[0]} />
					</Sequence>
					<Sequence {...seq('subjects', 'end')} name="9 any subject + end">
						<Subjects reels={props.reels} endAt={B.end[0] - B.subjects[0]} />
					</Sequence>
				</>
			)}
			<FilmSound hero={hero} plan={plan} />
		</AbsoluteFill>
	);
};

/** No music. Soft UI ticks under the type; the reel's own voice (and its sound cues) while it plays large. */
const FilmSound: React.FC<{hero: ReelDef; plan: Plan}> = ({hero, plan}) => {
	const {fps} = useVideoConfig();
	const B = plan.beats;
	const cues = useMemo(() => {
		const c: {at: number; src: string; v: number}[] = [];
		const head = (beat: number, pillIndex: number) => c.push({at: beat + 0.15 + pillIndex * 0.13 + 0.3, src: pop, v: 0.09});
		// opening
		const O = openingTimes(hero);
		head(B.opening[0] + 0.05, 3);
		for (let i = 1; i <= 5; i++) c.push({at: B.opening[0] + O.type1 + i / O.cps1, src: tick, v: 0.035});
		c.push({at: B.opening[0] + O.tab, src: tick, v: 0.07});
		for (let i = 2; i <= O.question.length; i += 2) c.push({at: B.opening[0] + O.type2 + i / O.cps2, src: tick, v: 0.022 + ((i * 7) % 5) * 0.003});
		c.push({at: B.opening[0] + O.enter, src: switchSfx, v: 0.12});
		// sources
		head(B.sources[0], 3);
		sourceTimes(reelData(hero.slug).sources.length).forEach((t, i) => c.push(i < 3 ? {at: B.sources[0] + t - 0.42, src: whoosh, v: 0.07} : {at: B.sources[0] + t, src: tick, v: 0.03}));
		// script, words
		head(B.script[0], 3);
		head(B.words[0], 3);
		// review
		head(B.review[0], 4);
		const lines = (reelData(hero.slug).review?.lines ?? []).filter((l) => l.level !== 'info');
		const R = reviewTimes(lines.length);
		lines.forEach((_, i) => c.push({at: B.review[0] + R.line0 + i * R.step, src: tick, v: 0.04}));
		c.push({at: B.review[0] + R.verdict, src: unlock, v: 0.1});
		// subjects, end
		head(B.subjects[0], 1);
		c.push({at: B.subjects[0] + 1.45, src: whoosh, v: 0.08});
		c.push({at: B.end[0] + 0.3, src: shimmer, v: 0.05});
		return c;
	}, [hero, B]);
	// the reel's voice from its first word to the end of the sentence the "aspects" beat closes on
	const v0 = Math.round(plan.reelStart * fps);
	const vDur = Math.round((plan.voiceCut + 0.1) * fps);
	const sfx = useMemo(() => {
		let from = 0;
		return (hero.sfx ?? [])
			.map((s) => {
				const r = resolveRef(hero.timeline, s.at, from);
				from = r.w;
				return {s, t: r.t + (s.offset ?? -0.03)};
			})
			.filter((x) => x.t >= 0 && x.t < plan.voiceCut);
	}, [hero, plan.voiceCut]);
	return (
		<>
			{cues.map((q, i) => (
				<Sequence key={i} from={Math.max(0, Math.round(q.at * fps))} durationInFrames={Math.round(1.2 * fps)} layout="none">
					<Audio src={q.src} volume={q.v} />
				</Sequence>
			))}
			{hero.voice && (
				<Sequence from={v0} durationInFrames={vDur} layout="none" name="the reel's voice">
					<Audio src={hero.voice} volume={(f) => clamp01(f / (0.1 * fps)) * clamp01((vDur - f) / (0.08 * fps))} />
				</Sequence>
			)}
			{sfx.map(({s, t}, i) => (
				<Sequence key={`r${i}`} from={v0 + secToFrame(t, fps)} durationInFrames={Math.round(1.2 * fps)} layout="none">
					<Audio src={s.src} volume={(s.volume ?? 0.5) * 0.85} />
				</Sequence>
			))}
		</>
	);
};
