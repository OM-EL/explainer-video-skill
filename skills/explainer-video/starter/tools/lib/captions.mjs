// Shared caption logic: normalising words and paging them into short lines by meaning.
export const norm = (s) =>
	s
		.toLowerCase()
		.replace(/[‘’‛]/g, "'")
		.replace(/[“”"«»]/g, '')
		.replace(/^[^a-z0-9$€£%#@]+|[^a-z0-9%]+$/g, '')
		.replace(/[^a-z0-9'$€£%.,-]/g, '');
export const bare = (s) => norm(s).replace(/[^a-z0-9%$€£]/g, '');

export const WEAK = new Set(['a', 'an', 'the', 'of', 'to', 'and', 'or', 'in', 'on', 'at', 'for', 'with', 'by', 'is', 'it', 'its', "it's", 'your', 'my', 'that', 'this', 'but', 'so', 'as', 'from']);

export const isNum = (t) => /^[$€£]?\d[\d,.]*%?[,.;:]?$/.test(t);

/**
 * Caption pages chosen per sentence by cost, not greedily: each line should be a
 * phrase you can read in one glance — about 20 characters, breaking after commas,
 * never ending on "the"/"a", never splitting a list of numbers, one boxed word at most.
 */
export function paginate(words, L) {
	const maxLine = L.caption.maxLineChars ?? 17;
	const maxPage = maxLine * 2;
	const len = (ws) => ws.reduce((s, w, i) => s + w.text.length + (w.emoji ? 2 : 0) + (i ? 1 : 0), 0);
	const sentences = [];
	for (const w of words) {
		if (!sentences.length || sentences[sentences.length - 1][0].s !== w.s || w.br) sentences.push([]);
		sentences[sentences.length - 1].push(w);
	}
	const pageCost = (ws, sentenceEnd) => {
		const n = ws.length;
		const l = len(ws);
		if (n > 7) return Infinity;
		if (n > 1 && l > maxPage) return Infinity;
		if (ws.filter((w) => w.key).length > 1) return Infinity;
		if (ws.slice(1).some((w) => w.br)) return Infinity;
		const last = ws[n - 1];
		let c = ((l - 20) * (l - 20)) / 45;
		const dur = last.t1 - ws[0].t0;
		if (n > 1 && dur > 2.6) c += 4 + (dur - 2.6) * 4;
		if (n === 1) c += last.key || sentenceEnd ? 1.5 : 4;
		if (!sentenceEnd && WEAK.has(bare(last.text))) c += 3.5;
		if (/[,;:—]$/.test(last.text)) c -= 3;
		return c;
	};
	const pages = [];
	for (const sw of sentences) {
		const n = sw.length;
		const best = new Array(n + 1).fill(Infinity);
		const from = new Array(n + 1).fill(-1);
		best[0] = 0;
		for (let j = 1; j <= n; j++)
			for (let i = Math.max(0, j - 7); i < j; i++) {
				if (best[i] === Infinity) continue;
				let c = pageCost(sw.slice(i, j), j === n);
				// never break inside a run of numbers ("1, 1, 3, 1, 1")
				if (j < n && isNum(sw[j - 1].text) && isNum(sw[j].text)) c += 9;
				if (best[i] + c < best[j]) {
					best[j] = best[i] + c;
					from[j] = i;
				}
			}
		const cuts = [];
		for (let j = n; j > 0; j = from[j]) cuts.unshift([from[j], j]);
		for (const [a, b] of cuts) pages.push(sw.slice(a, b));
	}
	// lines: one if it fits, otherwise the most balanced split by meaning
	return pages.map((ws) => {
		if (len(ws) <= maxLine || ws.length === 1) return {ws, lines: [[0, ws.length - 1]]};
		let best = 1;
		let bestCost = Infinity;
		for (let k = 1; k < ws.length; k++) {
			const a = len(ws.slice(0, k));
			const b = len(ws.slice(k));
			let cost = Math.abs(a - b);
			if (WEAK.has(bare(ws[k - 1].text))) cost += 5;
			if (/[,;:]$/.test(ws[k - 1].text)) cost -= 6;
			if (isNum(ws[k - 1].text) && isNum(ws[k].text)) cost += 12;
			if (a > maxLine + 3) cost += 30;
			if (b > maxLine + 3) cost += 30;
			if (ws.length - k === 1 && b < 5) cost += 6;
			if (cost < bestCost) {
				bestCost = cost;
				best = k;
			}
		}
		return {ws, lines: [[0, best - 1], [best, ws.length - 1]]};
	});
}


/** words [{text,t0,t1,key?,emoji?,br?}] → the full words.json structure (sentences + pages). */
export function buildTimeline(tokens, duration, L, source) {
	let s = 0;
	const words = tokens.map((tok, i) => {
		const w = {i, text: tok.text, norm: norm(tok.text), t0: +tok.t0.toFixed(3), t1: +tok.t1.toFixed(3), s, p: 0};
		if (tok.key) w.key = true;
		if (tok.emoji) w.emoji = tok.emoji;
		if (tok.br) w.br = true;
		if (/[.?!]["'\u201d\u2019)]*$/.test(tok.text) && !/^(mr|mrs|dr|vs|e\.g|i\.e|st)\.$/i.test(tok.text) && !/^\d+\.\d+$/.test(tok.text)) s++; // "13." ends a sentence; "3.5" does not
		return w;
	});
	const sentences = [];
	for (const w of words) {
		const cur = sentences[w.s];
		if (!cur) sentences[w.s] = {i: w.s, w0: w.i, w1: w.i, t0: w.t0, t1: w.t1, text: w.text};
		else {
			cur.w1 = w.i;
			cur.t1 = w.t1;
			cur.text += ' ' + w.text;
		}
	}
	const paged = paginate(words, L);
	const pages = [];
	paged.forEach((pg, k) => {
		const w0 = pg.ws[0].i;
		const w1 = pg.ws[pg.ws.length - 1].i;
		pg.ws.forEach((w) => (w.p = k));
		let seenKey = false;
		for (const w of pg.ws) {
			if (w.key && seenKey) delete w.key;
			if (w.key) seenKey = true;
		}
		pages.push({i: k, w0, w1, lines: pg.lines.map(([a, b]) => [w0 + a, w0 + b]), t0: words[w0].t0, t1: 0});
	});
	pages.forEach((p, k) => (p.t1 = k + 1 < pages.length ? pages[k + 1].t0 : words[words.length - 1].t1 + 0.4));
	return {version: 1, duration: +duration.toFixed(3), tail: 0.5, source, words, sentences, pages};
}

export function toSrt(tl) {
	const ts = (t) => {
		const ms = Math.round(t * 1000);
		const h = String(Math.floor(ms / 3600000)).padStart(2, '0');
		const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0');
		const s2 = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
		return `${h}:${m}:${s2},${String(ms % 1000).padStart(3, '0')}`;
	};
	return tl.pages.map((p, k) => `${k + 1}\n${ts(p.t0)} --> ${ts(p.t1)}\n${tl.words.slice(p.w0, p.w1 + 1).map((w) => w.text).join(' ')}\n`).join('\n');
}
