import type {ReelDef} from '../engine/Reel';
import {REELS} from '../reels.generated';
import data from './film.data.json';

/**
 * The product film's beats, in seconds. One idea per beat; the hero reel plays live from the middle of "words" to
 * the end of "aspects", and its voice is cut at the end of a sentence (never inside a word).
 */
export type BeatId = 'opening' | 'sources' | 'script' | 'words' | 'code' | 'aspects' | 'review' | 'subjects' | 'end';
export type Plan = {
	fps: number;
	total: number; // frames
	beats: Record<BeatId, [number, number]>; // [from, to] seconds
	/** film second where the hero reel's frame 0 plays */
	reelStart: number;
	/** reel second where its voice stops (end of a sentence) */
	voiceCut: number;
	/** README loop: [from, to] seconds of the film, each starting and ending on a near-empty frame */
	gif: [number, number][];
	/** full-size stills of the best beats */
	stills: {name: string; at: number}[];
};

/** a registered reel, or a finished video file (made elsewhere) that joins the "Any subject" fan: `video` is a
 * path under public/ (tools/film.mjs --clips copies the files there), w × h its frame size */
export type FilmReel = {slug: string; subject?: string; video?: string; w?: number; h?: number};
export type FilmProps = {reels: FilmReel[]; hero?: string; fps?: number; plan?: Plan};

export type Source = {domain: string; title: string; org: string; fact: string; claim: string};
export type ReviewLine = {level: 'pass' | 'warn' | 'fail' | 'info'; check: string; msg: string};
export type ReelData = {
	question: string | null;
	sources: Source[];
	facts: number;
	script: string[];
	review: {file: string; lines: ReviewLine[]; verdict: string} | null;
	code: {files: number; lines: number; scenes: {from: string; component: string; transition: string | null}[]};
};
export type FilmData = {generated: string; skill: {name: string; description: string; install: string | null; repo: string | null}; reels: Record<string, ReelData>};

/** written by tools/film.mjs from the reels' own files */
export const DATA = data as unknown as FilmData;
const EMPTY: ReelData = {question: null, sources: [], facts: 0, script: [], review: null, code: {files: 0, lines: 0, scenes: []}};
export const reelData = (slug: string): ReelData => DATA.reels[slug] ?? EMPTY;
export const reelDef = (slug: string): ReelDef | undefined => REELS.find((r) => r.slug === slug);

/** short labels for the "any subject" pills (pass {subject} in the props to name your own) */
const SUBJECTS: Record<string, string> = {'microwave-inside': 'Microwave ovens', 'face-id': 'Face ID'};
export const subjectOf = (r: FilmReel) =>
	r.subject ?? SUBJECTS[r.slug] ?? r.slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

export const defaultFilmProps = (): FilmProps => {
	const hero = REELS.find((r) => r.slug === 'microwave-inside')?.slug ?? REELS[0]?.slug;
	return {hero, reels: REELS.map((r) => ({slug: r.slug})), fps: 60};
};

export const heroOf = (props: FilmProps): ReelDef | undefined => reelDef(props.hero ?? props.reels[0]?.slug ?? '') ?? REELS[0];

export function makePlan(hero: ReelDef | undefined, fps: number): Plan {
	const beats = {} as Record<BeatId, [number, number]>;
	let t = 0;
	const add = (id: BeatId, dur: number) => {
		beats[id] = [t, t + dur];
		t += dur;
	};
	add('opening', 7.3); // "Start with a subject." → the prompt types
	add('sources', 6.0); // "It reads the sources." → cards from facts.md pile up
	add('script', 6.6); // "It writes the script." → script.md, then the voice's waveform
	const words0 = t;
	const reelStart = words0 + 2.1; // the player has landed
	add('words', 8.0); // "It draws every word." → player + timeline from words.json
	add('code', 5.0); // "Every frame is code." → the reel large, its scene list
	// "Any aspect.": the four frames play on; the voice stops at the sentence end nearest the planned length
	const sentences = hero?.timeline.sentences ?? [];
	const want = t + 5.0 - reelStart;
	const fit = sentences
		.filter((s) => s.t1 >= want - 2.5 && s.t1 <= want + 1.5)
		.sort((a, b) => Math.abs(a.t1 - want) - Math.abs(b.t1 - want))[0];
	const voiceCut = fit ? fit.t1 : Math.min(want, hero?.timeline.duration ?? want);
	add('aspects', Math.max(5.4, reelStart + voiceCut + 0.7 - t));
	add('review', 6.4); // "It checks its own work." → review report + contact sheet
	add('subjects', 4.4); // "Any subject." → finished reels fan out
	add('end', 3.6); // install line + repo
	const B = beats;
	return {
		fps,
		total: Math.ceil(t * fps),
		beats,
		reelStart,
		voiceCut,
		// ~17 s for the README. Its first frame is already full (the README shows it while the GIF loads): the timeline
		// with the reel playing, the reel large beside its code, the four frames, the fan of reels, the install line.
		gif: [
			[B.words[0] + 2.7, B.words[0] + 7.2],
			[B.code[0] + 0.7, B.code[1] - 0.6],
			[B.aspects[0] + 1.4, B.aspects[1] - 0.3],
			[B.subjects[0] + 1.9, B.subjects[1] - 0.1],
			[B.end[0] + 0.9, B.end[1] - 0.02],
		],
		stills: [
			{name: 'words', at: B.words[0] + 7.0},
			{name: 'aspects', at: B.aspects[0] + 3.6},
			{name: 'script', at: B.script[1] - 1.1},
			{name: 'review', at: B.review[1] - 0.9},
		],
	};
}
