/**
 * The voice is the clock. words.json (written by tools/align.mjs) holds the time of
 * every spoken word; everything on screen is placed on those times.
 */
export type Word = {
	i: number;
	text: string; // exactly as written in script.md (punctuation kept)
	norm: string; // lowercase, no punctuation — what refs match against
	t0: number; // seconds, word start
	t1: number; // seconds, word end
	s: number; // sentence index
	p: number; // caption page index
	key?: boolean; // boxed key word on its caption page
	emoji?: string; // emoji drawn before the word in the caption
	br?: boolean; // forced line break before this word (inside a page)
};

export type Sentence = {i: number; w0: number; w1: number; t0: number; t1: number; text: string};
export type Page = {i: number; w0: number; w1: number; lines: [number, number][]; t0: number; t1: number};

export type Timeline = {
	version: number;
	duration: number; // seconds of voice (the reel ends when the voice ends, plus tail)
	tail: number; // seconds held after the last word
	words: Word[];
	sentences: Sentence[];
	pages: Page[];
	source?: string;
};

export const normWord = (s: string) =>
	s
		.toLowerCase()
		.replace(/[‘’‛]/g, "'")
		.replace(/[“”"«»]/g, '')
		.replace(/^[^a-z0-9$€£%#@]+|[^a-z0-9%]+$/g, '')
		.replace(/[^a-z0-9'$€£%.,-]/g, '');

/**
 * A word reference, as scenes write it:
 *   "grid"          first occurrence of "grid" at or after the search start
 *   "grid#2"        second occurrence at or after the search start
 *   "pinch to zoom" first occurrence of that sequence
 *   "grid@end"      the END time of the word instead of its start
 *   12              global word index
 */
export type WordRef = string | number;

export type Resolved = {w: number; t: number; word: Word};

export function resolveRef(tl: Timeline, ref: WordRef, fromWord = 0, toWord = tl.words.length - 1): Resolved {
	if (typeof ref === 'number') {
		const word = tl.words[Math.max(0, Math.min(tl.words.length - 1, ref))];
		return {w: word.i, t: word.t0, word};
	}
	let s = ref.trim();
	let useEnd = false;
	if (s.endsWith('@end')) {
		useEnd = true;
		s = s.slice(0, -4).trim();
	}
	let nth = 1;
	const m = s.match(/^(.*)#(\d+)$/);
	if (m) {
		s = m[1].trim();
		nth = parseInt(m[2], 10);
	}
	const parts = s.split(/\s+/).map(normWord).filter(Boolean);
	if (parts.length === 0) throw new Error(`Empty word ref "${ref}"`);
	let seen = 0;
	for (let i = fromWord; i <= toWord - parts.length + 1; i++) {
		let ok = true;
		for (let k = 0; k < parts.length; k++) {
			const wn = tl.words[i + k]?.norm ?? '';
			if (wn !== parts[k] && wn.replace(/[.,]/g, '') !== parts[k].replace(/[.,]/g, '')) {
				ok = false;
				break;
			}
		}
		if (ok) {
			seen++;
			if (seen === nth) {
				const last = tl.words[i + parts.length - 1];
				const word = tl.words[i];
				return {w: i, t: useEnd ? last.t1 : word.t0, word};
			}
		}
	}
	const around = tl.words
		.slice(fromWord, Math.min(toWord + 1, fromWord + 40))
		.map((w) => w.norm)
		.join(' ');
	throw new Error(`Word ref "${ref}" not found after word ${fromWord}. Nearby: "${around}…"`);
}

export const secToFrame = (t: number, fps: number) => Math.round(t * fps);

export function totalFrames(tl: Timeline, fps: number) {
	return Math.max(1, Math.ceil((tl.duration + (tl.tail ?? 0.6)) * fps));
}

/** Sentence index → words, handy for plan checks. */
export function sentenceText(tl: Timeline, s: number) {
	return tl.sentences[s]?.text ?? '';
}
