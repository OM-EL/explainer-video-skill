import React, {useMemo} from 'react';
import {OffthreadVideo, staticFile, useVideoConfig} from 'remotion';
import {getWaveformPortion, useAudioData} from '@remotion/media-utils';
import {E, clamp01, mix, rand} from '../engine/motion';
import type {ReelDef} from '../engine/Reel';
import {totalFrames} from '../engine/timeline';
import {DATA, FilmReel, Plan, reelData, reelDef, subjectOf} from './plan';
import {C, F, Headline, Pill, ReelView, Win, arrive, fmtTime, leave, reelSize, textWidth, useClock} from './ui';

const OUT = 0.38; // every beat blurs out over its last 0.38 s
const TOP = {size: 50, y: 92};
const strip = (s: string) => s.replace(/\[([^\]]+)\]/g, '$1');

/* ================================================================== 1–2 "Start with a subject." → the request types */
export function openingTimes(hero: ReelDef) {
	const d = reelData(hero.slug);
	const question = d.question ?? strip(hero.title);
	const cmd = `/${DATA.skill.name}`;
	// the window rises once the headline has cleared its top edge
	const T = {win: 2.45, type1: 3.25, cps1: 15, tab: 3.9, type2: 4.1, cps2: 42};
	const typed = T.type2 + question.length / T.cps2;
	return {...T, question, cmd, typed, enter: typed + 0.3};
}

export const Opening: React.FC<{hero: ReelDef; dur: number}> = ({hero, dur}) => {
	const {t, p} = useClock();
	const T = openingTimes(hero);
	const out = p(dur - OUT - 0.06, OUT, E.inOut); // eases out to nothing a few frames before the cut
	const pre = T.cmd.slice(0, 5);
	const n1 = Math.max(0, Math.min(pre.length, Math.floor((t - T.type1) * T.cps1)));
	const n2 = Math.max(0, Math.min(T.question.length, Math.floor((t - T.type2) * T.cps2)));
	const afterTab = t >= T.tab;
	const submitted = t >= T.enter;
	const text = submitted ? '' : afterTab ? `${T.cmd} ${T.question.slice(0, n2)}` : pre.slice(0, n1);
	const typing = (t >= T.type1 && t < T.type1 + pre.length / T.cps1 + 0.05) || (t >= T.type2 && t < T.typed);
	const cursorOn = typing || Math.floor(t / 0.5) % 2 === 0;
	const menu = p(T.type1 + 0.2, 0.25) * (1 - p(T.tab + 0.08, 0.2, E.in));
	const win = p(T.win, 0.8, E.out);
	const shift = p(T.enter, 0.45, E.inOut);
	const desc = DATA.skill.description.split(/(?<=\.)\s/)[0];
	const descShort = desc.length > 52 ? `${desc.slice(0, 50).replace(/\s+\S*$/, '')}…` : desc;
	const flash = afterTab ? 1 - p(T.tab, 0.35, E.out) : 0;
	return (
		<div style={{position: 'absolute', inset: 0, ...leave(out)}}>
			<Headline text="Start ~with ~a [spark:subject.]" at={0.2} size={104} to={{at: 1.95, ...TOP}} />
			<div style={{position: 'absolute', inset: 0, perspective: 2400}}>
				<Win
					x={210}
					y={236}
					w={1500}
					title="Claude Code"
					style={{...arrive(win, {dy: 90, rx: 14, blur: 14}), transformOrigin: '50% 0%'}}
					bodyStyle={{padding: '46px 56px 52px', height: 470, boxSizing: 'border-box'}}
				>
					{/* the transcript: the request as sent, then the first step */}
					<div style={{position: 'absolute', left: 56, right: 56, top: 46, opacity: shift, fontFamily: F.mono, fontSize: 30, lineHeight: 1.5, color: C.dim}}>
						<div style={{whiteSpace: 'pre-wrap'}}>{`> ${T.cmd} ${T.question}`}</div>
						<div style={{marginTop: 18, color: C.ink, display: 'flex', alignItems: 'center', gap: 16, opacity: p(T.enter + 0.2, 0.3)}}>
							<span style={{display: 'inline-block', width: 14, height: 14, borderRadius: '50%', background: C.ink, opacity: 0.55 + 0.45 * Math.abs(Math.sin(t * 5))}} />
							Reading the sources
						</div>
					</div>
					<div style={{position: 'absolute', left: 56, right: 56, top: 46 + shift * 196}}>
						<div style={{border: '2px solid rgba(255,255,255,0.22)', borderRadius: 18, padding: '24px 30px', fontFamily: F.mono, fontSize: 40, lineHeight: 1.45, color: C.ink, minHeight: 58, background: `rgba(255,255,255,${0.02 + flash * 0.05})`}}>
							<div style={{whiteSpace: 'pre-wrap', wordBreak: 'break-word'}}>
								<span style={{color: C.faint}}>{'> '}</span>
								{afterTab && !submitted ? (
									<>
										<span style={{color: C.ink, fontWeight: 600}}>{T.cmd}</span>
										{text.slice(T.cmd.length)}
									</>
								) : (
									text
								)}
								<span style={{display: 'inline-block', width: '0.56em', height: '1.08em', verticalAlign: '-0.2em', marginLeft: 2, background: cursorOn ? 'rgba(242,241,238,0.86)' : 'transparent'}} />
							</div>
						</div>
						{menu > 0 && (
							<div style={{marginTop: 16, opacity: menu, transform: `translateY(${(1 - menu) * -10}px)`, display: 'flex', alignItems: 'baseline', gap: 28, padding: '16px 30px', borderRadius: 14, background: 'rgba(255,255,255,0.06)', fontFamily: F.mono, whiteSpace: 'nowrap', overflow: 'hidden'}}>
								<span style={{fontSize: 32, color: C.ink, fontWeight: 600}}>{T.cmd}</span>
								<span style={{fontSize: 27, color: C.dim}}>{descShort}</span>
							</div>
						)}
					</div>
				</Win>
			</div>
		</div>
	);
};

/* ================================================================== 3 "It reads the sources." → cards from facts.md pile up */
export function sourceTimes(n: number) {
	// the headline has settled at the top (1.8 s) before the first card lands
	const step = Math.min(0.1, 1.5 / Math.max(1, n - 3));
	return Array.from({length: n}, (_, i) => (i < 3 ? 2.0 + i * 0.5 : 3.45 + (i - 3) * step));
}

const SourceCard: React.FC<{s: (typeof DATA.reels)[string]['sources'][number]}> = ({s}) => {
	const first = s.claim.split(/(?<=[.!?])\s/)[0];
	return (
		<div style={{width: 430, height: 292, borderRadius: 18, background: C.paper, boxSizing: 'border-box', padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 12, boxShadow: '0 30px 70px rgba(0,0,0,0.5), 0 6px 16px rgba(0,0,0,0.3)', color: C.paperInk, fontFamily: F.ui, overflow: 'hidden'}}>
			<div style={{display: 'flex', alignItems: 'center', gap: 12}}>
				<div style={{width: 34, height: 34, borderRadius: 9, background: '#E3E0DA', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.sans, fontWeight: 700, fontSize: 18, color: '#3A3A40'}}>{(s.domain[0] ?? '?').toUpperCase()}</div>
				<div style={{fontSize: 19, fontWeight: 500, color: C.paperDim, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{s.domain}</div>
				<div style={{fontFamily: F.mono, fontSize: 16, fontWeight: 600, color: '#4A4A52', padding: '4px 10px', borderRadius: 8, background: '#E6E3DD'}}>{s.fact}</div>
			</div>
			<div style={{fontFamily: F.sans, fontWeight: 600, fontSize: 29, lineHeight: 1.12, letterSpacing: '-0.02em', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'}}>{s.title}</div>
			{s.org && <div style={{fontSize: 17, fontWeight: 600, color: '#8A8A92', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{s.org}</div>}
			<div style={{fontSize: 18, lineHeight: 1.38, color: '#4E4E56', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden'}}>{first}</div>
		</div>
	);
};

export const Sources: React.FC<{hero: ReelDef; dur: number}> = ({hero, dur}) => {
	const {t, p} = useClock();
	const d = reelData(hero.slug);
	const S = d.sources;
	const lands = sourceTimes(S.length);
	const out = p(dur - OUT - 0.06, OUT, E.inOut); // eases out to nothing a few frames before the cut
	const push = 1 + 0.045 * p(1.3, dur - 1.3, E.inOut);
	const landed = lands.filter((l) => l <= t).length;
	const last = lands[lands.length - 1] ?? 2;
	return (
		<div style={{position: 'absolute', inset: 0, ...leave(out)}}>
			<Headline text="It ~reads ~the [lens:sources.]" at={0.15} to={{at: 1.05, ...TOP}} />
			<div style={{position: 'absolute', inset: 0, perspective: 1600, transform: `scale(${push})`, transformOrigin: '50% 48%'}}>
				{S.map((s, i) => {
					const q = p(lands[i] - 0.6, 0.66, E.out);
					if (q <= 0) return null;
					const fx = i < 3 ? (i - 1) * 450 : (rand(i * 3.17 + 1) - 0.5) * 1180;
					const fy = i < 3 ? [10, -22, 14][i] : (rand(i * 5.71 + 2) - 0.5) * 300 - 6;
					const rot = i < 3 ? [-5, 1.5, 5.5][i] : (rand(i * 9.31 + 3) - 0.5) * 22;
					return (
						<div
							key={i}
							style={{
								position: 'absolute',
								left: 960 + fx - 215,
								top: 500 + fy - 146,
								opacity: clamp01(q * 2.2),
								transform: `translate3d(${(1 - q) * -fx * 0.5}px, ${(1 - q) * 160}px, ${(1 - q) * -2400}px) rotateX(${(1 - q) * 34}deg) rotateZ(${mix(rot * 2.6, rot, q)}deg)`,
								filter: q < 0.995 ? `blur(${(1 - q) * 10}px)` : undefined,
							}}
						>
							<SourceCard s={s} />
						</div>
					);
				})}
			</div>
			<Counter2 x={760} value={landed} at={lands[0] ?? 1.4} label="sources read" show={p((lands[0] ?? 1.4) - 0.3, 0.4)} />
			<Counter2 x={1160} value={Math.round(d.facts * p(lands[0] ?? 1.4, last - (lands[0] ?? 1.4) + 0.3, E.outSoft))} at={lands[0] ?? 1.4} label="facts checked" show={p((lands[0] ?? 1.4) - 0.3, 0.4)} />
		</div>
	);
};

/** a counter whose value the beat computes (cards landed so far) */
const Counter2: React.FC<{x: number; y?: number; value: number; at: number; label: string; show: number}> = ({x, y = 880, value, label, show}) =>
	show <= 0 ? null : (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, ${(1 - show) * 24}px)`, opacity: show, textAlign: 'center', whiteSpace: 'nowrap'}}>
			<div style={{fontFamily: F.sans, fontWeight: 600, fontSize: 84, letterSpacing: '-0.035em', color: C.ink, fontVariantNumeric: 'tabular-nums', lineHeight: 1}}>{value.toLocaleString('en-US')}</div>
			<div style={{marginTop: 16, fontFamily: F.ui, fontWeight: 500, fontSize: 25, color: C.dim}}>{label}</div>
		</div>
	);

/* ================================================================== 4 "It writes the script." → script.md, then the voice */
type ScriptWord = {text: string; pre: string; key: string; x: number; line: number; k: number; para: number};
function layoutScript(lines: string[], size: number, maxW: number) {
	const words: ScriptWord[] = [];
	let line = 0;
	let k = 0;
	const space = textWidth('a a', size, 500, F.sans, '-0.01em') - textWidth('aa', size, 500, F.sans, '-0.01em');
	lines.forEach((para, pi) => {
		let x = 0;
		if (pi > 0) line++;
		for (const tok of para.split(' ')) {
			const m = tok.match(/^(.*)\[([^\]]+)\](.*)$/);
			const text = m ? m[1] + m[2] + m[3] : tok;
			const w = textWidth(text, size, 500, F.sans, '-0.01em');
			if (x > 0 && x + w > maxW) {
				line++;
				x = 0;
			}
			words.push({text, pre: m ? m[1] : '', key: m ? m[2] : '', x, line, k: k++, para: pi});
			x += w + space;
		}
	});
	return {words, lines: line + 1, paras: lines.length};
}

export function scriptTimes() {
	// the panel rises once the headline has settled at the top (1.8 s)
	return {reveal: [1.85, 3.85] as [number, number], wave: [3.95, 5.35] as [number, number], pace: 5.35};
}

export const Script: React.FC<{hero: ReelDef; dur: number}> = ({hero, dur}) => {
	const {t, p} = useClock();
	const d = reelData(hero.slug);
	const tl = hero.timeline;
	const T = scriptTimes();
	const out = p(dur - OUT - 0.06, OUT, E.inOut); // eases out to nothing a few frames before the cut
	const size = 34;
	const lh = 50;
	const pg = 14;
	const W = 1320;
	const padX = 60;
	const L = useMemo(() => layoutScript(d.script.length ? d.script : tl.sentences.map((s) => s.text), size, W - padX * 2), [d.script, tl]);
	const K = L.words.length;
	const at = (k: number) => mix(T.reveal[0], T.reveal[1], k / Math.max(1, K - 1));
	const yOf = (w: ScriptWord) => w.line * lh + w.para * pg;
	const bodyH = 420;
	// keep the line being written in view: each new line eases the text up (continuous, so it never steps)
	let follow = 0;
	let prevY = 0;
	L.words.forEach((w, i) => {
		if (i > 0 && w.line === L.words[i - 1].line) return;
		const y = yOf(w);
		follow += (y - prevY) * E.inOut(clamp01((t - at(w.k) + 0.05) / 0.4));
		prevY = y;
	});
	const scroll = Math.max(0, follow + lh - (bodyH - 70));
	const panel = p(1.5, 0.7, E.out);
	// the real waveform of voice.mp3
	const audio = useAudioData(hero.voice ?? '');
	const N = 220;
	const bars = useMemo(() => {
		if (!audio) return [] as number[];
		const b = getWaveformPortion({audioData: audio, startTimeInSeconds: 0, durationInSeconds: Math.min(audio.durationInSeconds, tl.duration), numberOfSamples: N}).map((x) => x.amplitude);
		const mx = Math.max(...b, 1e-6);
		return b.map((x) => x / mx);
	}, [audio, tl.duration]);
	const wave = p(T.wave[0], T.wave[1] - T.wave[0], E.linear);
	const revealed = clamp01((t - T.reveal[0]) / (T.reveal[1] - T.reveal[0]));
	const wpm = Math.round((tl.words.length / tl.duration) * 60);
	return (
		<div style={{position: 'absolute', inset: 0, ...leave(out)}}>
			<Headline text="It ~writes ~the [doc:script.]" at={0.15} to={{at: 1.05, ...TOP}} />
			<div style={{position: 'absolute', inset: 0, perspective: 2400}}>
				<Win x={300} y={168} w={W} title="script.md" style={{...arrive(panel, {dy: 70, rx: 10}), transformOrigin: '50% 0%'}} bodyStyle={{height: bodyH, overflow: 'hidden', maskImage: 'linear-gradient(to bottom, transparent 0, transparent 8px, black 64px, black 340px, transparent 412px)', WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, transparent 8px, black 64px, black 340px, transparent 412px)'}}>
					<div style={{position: 'absolute', left: padX, top: 34 - scroll}}>
						{L.words.map((w) => {
							const q = p(at(w.k), 0.26, E.out);
							if (q <= 0) return null;
							const kq = w.key ? p(at(w.k) + 0.12, 0.3, E.out) : 0;
							const preW = w.pre ? textWidth(w.pre, size, 500, F.sans, '-0.01em') : 0;
							const keyW = w.key ? textWidth(w.key, size, 500, F.sans, '-0.01em') : 0;
							return (
								<div key={w.k} style={{position: 'absolute', left: w.x, top: yOf(w), height: lh, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', fontFamily: F.sans, fontWeight: 500, fontSize: size, letterSpacing: '-0.01em', color: C.ink, opacity: clamp01(q * 1.5) * mix(0.55, 1, q), filter: q < 0.99 ? `blur(${(1 - q) * 6}px)` : undefined}}>
									{kq > 0 && (
										<div style={{position: 'absolute', left: preW - 3, top: lh / 2 - size * 0.62, width: keyW + 6, height: size * 1.24, border: `2px solid ${C.key}`, background: C.keyFill, opacity: kq, borderRadius: 3}}>
											<div style={{position: 'absolute', left: -6, top: -6, width: 9, height: 9, borderRadius: '50%', background: '#fff', border: `2px solid ${C.key}`}} />
											<div style={{position: 'absolute', right: -6, bottom: -6, width: 9, height: 9, borderRadius: '50%', background: '#fff', border: `2px solid ${C.key}`}} />
										</div>
									)}
									<span style={{position: 'relative'}}>{w.text}</span>
								</div>
							);
						})}
					</div>
				</Win>
			</div>
			{/* the waveform draws left to right */}
			<div style={{position: 'absolute', left: 300, top: 716, width: W, height: 128, opacity: p(T.wave[0] - 0.2, 0.3)}}>
				{bars.map((a, i) => {
					const x = (i / N) * W;
					const shown = clamp01((wave * N - i) / 6);
					if (shown <= 0) return null;
					const h = Math.max(3, a * 118 * shown);
					return <div key={i} style={{position: 'absolute', left: x, top: 64 - h / 2, width: 3.2, height: h, borderRadius: 2, background: C.ink, opacity: 0.86}} />;
				})}
				{wave > 0 && wave < 1 && <div style={{position: 'absolute', left: wave * W, top: 0, width: 2, height: 128, background: C.ink}} />}
			</div>
			<Stat x={560} at={T.reveal[0]} text={String(Math.round(tl.words.length * revealed))} label="words" />
			<Stat x={960} at={T.wave[0]} text={fmtTime(tl.duration * wave)} label="of voice" />
			<Stat x={1360} at={T.pace} text={String(Math.round(wpm * p(T.pace, 0.7, E.outSoft)))} label="words a minute" />
		</div>
	);
};

const Stat: React.FC<{x: number; at: number; text: string; label: string; y?: number}> = ({x, at, text, label, y = 892}) => {
	const {p} = useClock();
	const a = p(at - 0.2, 0.4, E.out);
	if (a <= 0) return null;
	return (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, ${(1 - a) * 22}px)`, opacity: a, textAlign: 'center', whiteSpace: 'nowrap'}}>
			<div style={{fontFamily: F.sans, fontWeight: 600, fontSize: 84, letterSpacing: '-0.035em', color: C.ink, fontVariantNumeric: 'tabular-nums', lineHeight: 1}}>{text}</div>
			<div style={{marginTop: 16, fontFamily: F.ui, fontWeight: 500, fontSize: 25, color: C.dim}}>{label}</div>
		</div>
	);
};

/* ================================================================== 8 "It checks its own work." → review report + contact sheet */
export function reviewTimes(n: number) {
	const line0 = 2.0;
	const step = Math.min(0.15, 1.7 / Math.max(1, n));
	const verdict = line0 + n * step + 0.15;
	const tiles = verdict + 0.3;
	return {line0, step, verdict, tiles, tileStep: 0.05};
}

export const Review: React.FC<{hero: ReelDef; dur: number}> = ({hero, dur}) => {
	const {p, fps} = useClock();
	const d = reelData(hero.slug);
	const lines = (d.review?.lines ?? []).filter((l) => l.level !== 'info');
	const T = reviewTimes(lines.length);
	const out = p(dur - OUT - 0.06, OUT, E.inOut); // eases out to nothing a few frames before the cut
	const tl = hero.timeline;
	// the frames review.mjs puts on its first sheet: one per caption line, 0.22 s in
	const step = Math.max(1, Math.round(tl.pages.length / 36));
	const picks = tl.pages.filter((_, i) => i % step === 0).slice(0, 18).map((pg) => pg.t0 + 0.22);
	const icon = {pass: '✔', warn: '!', fail: '✖', info: '•'} as const;
	const col = {pass: C.ok, warn: C.warn, fail: C.fail, info: C.dim} as const;
	const verdict = d.review?.verdict ?? '';
	const word = verdict.split(/\s/)[0] || 'NO REVIEW';
	const rest = verdict.slice(word.length).replace(/^\s*[—-]?\s*/, '');
	const win = p(1.6, 0.7, E.out);
	const sheet = p(T.tiles - 0.45, 0.6, E.out);
	const cols = 6;
	const tw = 93;
	const th = (tw * 16) / 9;
	const gap = 8;
	return (
		<div style={{position: 'absolute', inset: 0, ...leave(out)}}>
			<Headline text="It ~checks ~its ~own [check:work.]" at={0.15} to={{at: 1.05, ...TOP}} />
			<div style={{position: 'absolute', inset: 0, perspective: 2400}}>
				<Win x={100} y={206} w={1040} h={218 + lines.length * 40} title={`npm run review -- ${hero.slug}`} style={{...arrive(win, {dx: -60, dy: 30, ry: 10})}} bodyStyle={{padding: '30px 38px'}}>
					{lines.map((l, i) => {
						const q = p(T.line0 + i * T.step, 0.3, E.out);
						if (q <= 0) return null;
						const msg = l.msg.replace(/\s*\([^)]*\)/g, '').replace(/\s+—.*$/, '');
						return (
							<div key={i} style={{display: 'flex', gap: 18, alignItems: 'baseline', height: 40, fontFamily: F.mono, fontSize: 21, whiteSpace: 'nowrap', overflow: 'hidden', opacity: q, transform: `translateX(${(1 - q) * -18}px)`}}>
								<span style={{color: col[l.level], fontWeight: 700, width: 22}}>{icon[l.level]}</span>
								<span style={{color: C.ink, width: 140, flex: 'none'}}>{l.check}</span>
								<span style={{color: C.dim, overflow: 'hidden', textOverflow: 'ellipsis'}}>{msg}</span>
							</div>
						);
					})}
					{p(T.verdict, 0.4) > 0 && (
						<div style={{position: 'absolute', left: 38, bottom: 34, display: 'flex', alignItems: 'center', gap: 20, ...arrive(p(T.verdict, 0.45, E.out), {dy: 16, s: 0.9, blur: 6})}}>
							<div style={{padding: '10px 26px', borderRadius: 999, background: word === 'FAIL' ? C.fail : C.pill, color: C.pillInk, fontFamily: F.sans, fontWeight: 700, fontSize: 40, letterSpacing: '-0.01em'}}>{word}</div>
							{rest && <div style={{fontFamily: F.ui, fontSize: 24, color: C.dim}}>{rest}</div>}
						</div>
					)}
				</Win>
				<Win x={1180} y={206} w={640} title="review/sheet-1.png" style={{...arrive(sheet, {dx: 60, dy: 30, ry: -10})}} bodyStyle={{padding: 20}}>
					<div style={{position: 'relative', width: cols * tw + (cols - 1) * gap, height: Math.ceil(picks.length / cols) * (th + gap) - gap}}>
						{picks.map((at, i) => {
							const q = p(T.tiles + i * T.tileStep, 0.42, E.out);
							if (q <= 0) return null;
							return (
								<div key={i} style={{position: 'absolute', left: (i % cols) * (tw + gap), top: Math.floor(i / cols) * (th + gap), borderRadius: 6, overflow: 'hidden', opacity: clamp01(q * 2), transform: `scale(${mix(1.3, 1, q)})`, filter: q < 0.99 ? `blur(${(1 - q) * 8}px)` : undefined, boxShadow: '0 8px 20px rgba(0,0,0,0.4)'}}>
									<ReelView slug={hero.slug} frame={Math.round(at * fps)} width={tw} />
								</div>
							);
						})}
					</div>
				</Win>
			</div>
		</div>
	);
};

/* ================================================================== 9 "Any subject." → finished reels fan out; the end card */
export const Subjects: React.FC<{reels: FilmReel[]; endAt: number}> = ({reels, endAt}) => {
	const {t, p, fps} = useClock();
	const real = reels.filter((r) => r.video || reelDef(r.slug));
	// every real reel (or finished clip), plus one open slot for the next one (never a wall of empty cards)
	const n = Math.min(9, Math.max(3, real.length + 1));
	// real reels from the centre outwards, open slots at the edges
	const order = Array.from({length: n}, (_, i) => i).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2) || a - b);
	const slots: (FilmReel | null)[] = Array(n).fill(null);
	order.forEach((pos, k) => (slots[pos] = real[k] ?? null));
	const nextSlot = order[real.length] ?? -1;
	const recede = p(endAt, 0.7, E.inOut);
	const W = n <= 3 ? 400 : n <= 5 ? 320 : 300;
	const step = n <= 3 ? 17 : 12.5;
	const R = 1500;
	const skill = DATA.skill;
	return (
		<div style={{position: 'absolute', inset: 0}}>
			<Headline text="Any [spark:subject.]" at={0.15} to={{at: 0.95, ...TOP}} out={endAt - 0.1} />
			<div style={{position: 'absolute', inset: 0, opacity: 1 - recede, filter: recede > 0 ? `blur(${recede * 22}px)` : undefined, transform: `scale(${mix(1, 0.88, recede)})`, transformOrigin: '50% 55%'}}>
				{slots.map((r, i) => {
					const c = i - (n - 1) / 2;
					const th = (c * step * Math.PI) / 180;
					const x = 960 + R * Math.sin(th);
					const y = 585 + R * (1 - Math.cos(th));
					const q = p(1.5 + Math.abs(c) * 0.14, 0.8, E.out); // once the headline has risen
					if (q <= 0) return null;
					const def = r && !r.video ? reelDef(r.slug) : undefined;
					const h = def ? (W * reelSize(def).h) / reelSize(def).w : r?.video ? (W * (r.h ?? 16)) / (r.w ?? 9) : (W * 16) / 9;
					const loop = def ? totalFrames(def.timeline, fps) : 1;
					const frame = def ? (Math.round(1.2 * fps) + Math.max(0, Math.round((t - 1.5) * fps))) % loop : 0;
					return (
						<div
							key={i}
							style={{
								position: 'absolute',
								left: mix(960, x, q) - W / 2,
								top: mix(1150, y, q) - h / 2,
								transform: `rotate(${mix(0, c * step, q)}deg) scale(${mix(0.8, 1, q)})`,
								opacity: clamp01(q * 1.8),
							}}
						>
							{def ? (
								<div style={{borderRadius: 22, overflow: 'hidden', boxShadow: '0 40px 90px rgba(0,0,0,0.6)', border: `1px solid ${C.edge}`}}>
									<ReelView slug={def.slug} frame={frame} width={W} />
								</div>
							) : r?.video ? (
								<div style={{width: W, height: h, borderRadius: 22, overflow: 'hidden', boxShadow: '0 40px 90px rgba(0,0,0,0.6)', border: `1px solid ${C.edge}`, background: C.bg}}>
									<OffthreadVideo src={staticFile(r.video)} muted startFrom={Math.round(1.2 * fps)} style={{width: W, height: h, objectFit: 'cover'}} />
								</div>
							) : (
								<div style={{width: W, height: h, borderRadius: 22, border: '2px dashed rgba(242,241,238,0.16)', background: 'rgba(255,255,255,0.025)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box'}}>
									<div style={{fontFamily: F.sans, fontWeight: 300, fontSize: 90, color: 'rgba(242,241,238,0.16)'}}>+</div>
								</div>
							)}
							<div style={{position: 'absolute', left: 0, right: 0, top: -74, display: 'flex', justifyContent: 'center', opacity: p(1.9 + Math.abs(c) * 0.14, 0.4)}}>
								{r ? <Pill text={subjectOf(r)} glyph="spark" size={30} /> : i === nextSlot ? <Pill text="yours next" glyph="spark" size={26} style={{opacity: 0.55}} /> : null}
							</div>
						</div>
					);
				})}
			</div>
			{/* end card: the repo and the one line that installs it */}
			{t >= endAt && (
				<div style={{position: 'absolute', inset: 0}}>
					<div style={{position: 'absolute', left: 0, right: 0, top: 380, textAlign: 'center', fontFamily: F.sans, fontWeight: 600, fontSize: 112, letterSpacing: '-0.045em', color: C.ink, ...arrive(p(endAt + 0.3, 0.7, E.out), {dy: 40, blur: 14})}}>
						{skill.repo ?? skill.name}
					</div>
					{skill.install && (
						<div style={{position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', justifyContent: 'center', ...arrive(p(endAt + 0.75, 0.6, E.out), {dy: 30, blur: 10})}}>
							<div style={{padding: '24px 40px', borderRadius: 20, background: C.panel, border: '1px solid rgba(255,255,255,0.14)', boxShadow: SHADOW_SOFT, fontFamily: F.mono, fontSize: 40, color: C.ink, whiteSpace: 'nowrap'}}>
								<span style={{color: C.faint}}>{'> '}</span>
								{skill.install}
							</div>
						</div>
					)}
					<div style={{position: 'absolute', left: 0, right: 0, top: 712, textAlign: 'center', fontFamily: F.ui, fontWeight: 500, fontSize: 32, color: C.dim, ...arrive(p(endAt + 1.15, 0.6, E.out), {dy: 20, blur: 8})}}>
						A skill for Claude Code, and a Remotion starter
					</div>
				</div>
			)}
		</div>
	);
};
const SHADOW_SOFT = '0 30px 80px rgba(0,0,0,0.5)';
