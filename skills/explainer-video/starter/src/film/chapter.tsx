import React, {useMemo} from 'react';
import {getWaveformPortion, useAudioData} from '@remotion/media-utils';
import {ASPECTS, AspectId} from '../engine/aspect';
import {DEFAULT_LOOK, mergeLook} from '../engine/look';
import {E, clamp01, mix} from '../engine/motion';
import {placeScenes, ReelDef} from '../engine/Reel';
import {totalFrames} from '../engine/timeline';
import {Plan, reelData} from './plan';
import {C, F, Headline, Pill, Player, ReelView, Win, arrive, fmtTime, leave, reelSize, textWidth, useClock} from './ui';

/**
 * Beats 5–7 are one shot: the hero reel starts playing in its player and never stops.
 *   words   the player + a timeline built from words.json (scenes, caption lines, words, the voice)
 *   code    the player grows; the scene list from reel.tsx, the line on screen lit
 *   aspects the player shrinks into the 9:16 slot and the same reel plays at 4:5, 1:1 and 16:9 beside it
 */
const ROW: AspectId[] = ['9:16', '4:5', '1:1', '16:9'];

export function rowLayout(hero: ReelDef) {
	const H = 392;
	const gap = 40;
	const ws = ROW.map((a) => {
		const {w, h} = reelSize(hero, a);
		return (H * w) / h;
	});
	const total = ws.reduce((s, w) => s + w, 0) + gap * (ROW.length - 1);
	let x = (1920 - total) / 2;
	const xs = ws.map((w) => {
		const x0 = x;
		x += w + gap;
		return x0;
	});
	return {H, ws, xs, y: 278};
}

export const ReelChapter: React.FC<{hero: ReelDef; plan: Plan}> = ({hero, plan}) => {
	const {t, p, fps} = useClock();
	const B = plan.beats;
	const T0 = B.words[0];
	const start = plan.reelStart - T0;
	const codeAt = B.code[0] - T0;
	const aspAt = B.aspects[0] - T0;
	const end = B.aspects[1] - T0;
	const total = totalFrames(hero.timeline, fps);
	const rf = Math.min(total - 1, Math.max(0, (t - start) * fps));
	const d = reelData(hero.slug);
	const row = rowLayout(hero);

	// the player: A (beside the timeline) → B (large) → C (the 9:16 slot of the row)
	const land = p(1.5, 0.75, E.out); // after the headline has risen clear of the player's column
	const m1 = p(codeAt + 0.15, 0.95, E.inOut);
	const m2 = p(aspAt + 0.05, 0.9, E.inOut);
	const G = {
		x: mix(mix(150, 250, m1), row.xs[0], m2),
		y: mix(mix(150, 38, m1), row.y, m2),
		vw: mix(mix(430, 503, m1), row.ws[0], m2),
		chrome: 1 - p(aspAt + 0.05, 0.45, E.inOut),
	};
	const out = p(end - 0.44, 0.38, E.inOut);

	return (
		<div style={{position: 'absolute', inset: 0, ...leave(out)}}>
			{/* words */}
			<Headline text="It ~draws ~every [pen:word.]" at={0.15} to={{at: 1.0, size: 50, y: 92}} out={codeAt - 0.05} />
			<div style={{position: 'absolute', inset: 0, perspective: 2400}}>
				{t < codeAt + 0.7 && (
					<div style={{position: 'absolute', left: 660, top: 212, ...arrive(p(2.4, 0.8, E.out), {dx: 160, ry: -12, dy: 0}), ...leave(p(codeAt, 0.55, E.inOut), {dx: 120})}}>
						<Timeline hero={hero} rt={rf / fps} />
					</div>
				)}
				{/* code */}
				{t >= codeAt && t < aspAt + 0.6 && (
					<div style={{position: 'absolute', inset: 0, ...leave(p(aspAt - 0.05, 0.4, E.inOut))}}>
						<Headline text="Every ~frame ~is [code:code.]" at={codeAt + 0.9} size={84} align="left" x={900} y={250} stagger={0.12} />
						<div style={{position: 'absolute', left: 904, top: 318, fontFamily: F.ui, fontWeight: 500, fontSize: 30, color: C.dim, ...arrive(p(codeAt + 1.55, 0.5), {dy: 16, blur: 6})}}>
							{hero.scenes.length} scenes · {d.code.lines.toLocaleString('en-US')} lines of React · nothing filmed
						</div>
						<div style={{position: 'absolute', left: 900, top: 400, ...arrive(p(codeAt + 2.0, 0.7, E.out), {dy: 70, rx: 12})}}>
							<CodePanel hero={hero} rf={rf} />
						</div>
					</div>
				)}
				{/* aspects: the other three frames, one at a time */}
				{t >= aspAt &&
					ROW.slice(1).map((a, k) => {
						const q = p(aspAt + 0.75 + k * 0.3, 0.6, E.out);
						if (q <= 0) return null;
						return (
							<div key={a} style={{position: 'absolute', left: row.xs[k + 1], top: row.y, ...arrive(q, {dy: 50, s: 0.92, blur: 12})}}>
								<div style={{borderRadius: 18, overflow: 'hidden', boxShadow: '0 40px 90px rgba(0,0,0,0.55)', border: `1px solid ${C.edge}`}}>
									<ReelView slug={hero.slug} frame={rf} width={row.ws[k + 1]} aspect={a} />
								</div>
							</div>
						);
					})}
				{t >= aspAt &&
					ROW.map((a, k) => {
						const q = p(aspAt + (k === 0 ? 0.7 : 0.85 + (k - 1) * 0.3), 0.5, E.out);
						if (q <= 0) return null;
						const kind = ASPECTS[a].label.split(':')[0];
						return (
							<div key={a} style={{position: 'absolute', left: row.xs[k], width: row.ws[k], top: row.y + row.H + 30, textAlign: 'center', ...arrive(q, {dy: 16, blur: 6})}}>
								<div style={{fontFamily: F.sans, fontWeight: 600, fontSize: 36, color: C.ink, letterSpacing: '-0.02em'}}>{a}</div>
								<div style={{fontFamily: F.ui, fontWeight: 500, fontSize: 22, color: C.dim, marginTop: 6, whiteSpace: 'nowrap'}}>{kind}</div>
							</div>
						);
					})}
				{t >= aspAt && (
					<>
						<Headline text="Any [frame:aspect.]" at={aspAt + 0.3} size={50} y={92} />
						<div style={{position: 'absolute', left: 0, right: 0, top: 860, display: 'flex', justifyContent: 'center', ...arrive(p(aspAt + 1.9, 0.6), {dy: 20, blur: 8})}}>
							<div style={{padding: '16px 32px', borderRadius: 16, background: C.panel, border: '1px solid rgba(255,255,255,0.12)', fontFamily: F.mono, fontSize: 28, color: C.ink, whiteSpace: 'nowrap'}}>
								<span style={{color: C.faint}}>$ </span>npm run render -- {hero.slug} <span style={{color: C.string}}>--aspect all</span>
							</div>
						</div>
					</>
				)}
				{/* the one player, moving through the three layouts */}
				<div style={{position: 'absolute', left: G.x, top: G.y - (1 - G.chrome) * 0, ...arrive(land, {dx: -120, ry: 14, dy: 0})}}>
					<Player slug={hero.slug} frame={rf} videoW={G.vw} chrome={G.chrome} radius={mix(26, 18, m2)} />
				</div>
			</div>
		</div>
	);
};

/* ------------------------------------------------------------------ the timeline: everything on it comes from words.json */
const TW = 1110;
const TH = 740;
const LX = 150; // lane left (track names sit in the column before it)
const LW = TW - LX - 40; // lane width
const SPAN = 6; // seconds shown in the lane
const PPS = LW / SPAN;
const CX = LX + LW / 2; // the playhead

const Track: React.FC<{y: number; h: number; label: string; children: React.ReactNode}> = ({y, h, label, children}) => (
	<>
		<div style={{position: 'absolute', left: 40, top: y, height: h, width: LX - 52, display: 'flex', alignItems: 'center', fontFamily: F.ui, fontWeight: 600, fontSize: 15, letterSpacing: '0.12em', color: C.dim}}>{label}</div>
		<div style={{position: 'absolute', left: LX, top: y, width: LW, height: h, overflow: 'hidden', borderRadius: 10, background: 'rgba(255,255,255,0.025)'}}>
			<div style={{position: 'absolute', left: -LX, top: 0, width: TW, height: h}}>{children}</div>
		</div>
	</>
);

const Timeline: React.FC<{hero: ReelDef; rt: number}> = ({hero, rt}) => {
	const {fps} = useClock();
	const tl = hero.timeline;
	const look = useMemo(() => mergeLook(DEFAULT_LOOK, hero.look ?? {}), [hero]);
	const total = totalFrames(tl, fps);
	const dur = total / fps;
	const placed = useMemo(() => placeScenes(tl, hero.scenes, fps, total, look), [tl, hero, fps, total, look]);
	const audio = useAudioData(hero.voice ?? '');
	const DT = 0.045;
	const amps = useMemo(() => {
		if (!audio) return [] as number[];
		const n = Math.ceil(tl.duration / DT);
		const a = getWaveformPortion({audioData: audio, startTimeInSeconds: 0, durationInSeconds: n * DT, numberOfSamples: n}).map((b) => b.amplitude);
		const mx = Math.max(...a, 1e-6);
		return a.map((x) => x / mx);
	}, [audio, tl.duration]);
	const xOf = (s: number) => CX + (s - rt) * PPS;
	const inView = (a: number, b: number) => b >= rt - SPAN / 2 - 0.5 && a <= rt + SPAN / 2 + 0.5;
	const page = [...tl.pages].reverse().find((pg) => pg.t0 - 0.05 <= rt) ?? tl.pages[0];
	const cur = [...tl.words].reverse().find((w) => w.t0 - 0.05 <= rt);
	const keyed = tl.pages.filter((pg) => tl.words.slice(pg.w0, pg.w1 + 1).some((w) => w.key)).length;

	// SCENES: a filmstrip of real frames on a fixed time grid (each still mounts once)
	const tileW = 72;
	const tileDT = tileW / PPS;
	const tiles: number[] = [];
	for (let k = Math.max(0, Math.floor((rt - SPAN / 2) / tileDT) - 1); k * tileDT < Math.min(dur, rt + SPAN / 2 + tileDT); k++) tiles.push(k);
	const sceneStarts = placed.map((s) => Math.max(0, s.start / fps));

	return (
		<Win w={TW} h={TH} bg={C.panel}>
			{/* header: the counts, live time */}
			<div style={{position: 'absolute', left: 40, top: 30, display: 'flex', alignItems: 'baseline', gap: 34, fontFamily: F.ui, fontWeight: 500, fontSize: 25, color: C.dim, whiteSpace: 'nowrap'}}>
				{[
					[tl.words.length, 'words'],
					[tl.pages.length, 'caption lines'],
					[keyed, 'boxed words'],
					[hero.scenes.length, 'scenes'],
				].map(([n, l]) => (
					<span key={String(l)}>
						<span style={{fontFamily: F.sans, fontWeight: 600, fontSize: 42, color: C.ink, letterSpacing: '-0.03em', marginRight: 10}}>{n}</span>
						{l}
					</span>
				))}
			</div>
			<div style={{position: 'absolute', right: 40, top: 40, fontFamily: F.mono, fontSize: 24, color: C.dim, fontVariantNumeric: 'tabular-nums'}}>
				<span style={{color: C.ink}}>{fmtTime(rt)}</span> / {fmtTime(tl.duration)}
			</div>
			{/* the caption line being said, the key word boxed as in the reel */}
			<CaptionLine hero={hero} pageIdx={page.i} rt={rt} y={146} />
			{/* the lane: 6 s around the playhead */}
			<Track y={226} h={128} label="SCENES">
				{tiles.map((k) => (
					<div key={k} style={{position: 'absolute', left: xOf(k * tileDT), top: 0, width: tileW - 2, height: 128, overflow: 'hidden', opacity: 0.92}}>
						<ReelView slug={hero.slug} frame={Math.round((k * tileDT + tileDT * 0.5) * fps)} width={tileW} />
					</div>
				))}
				{sceneStarts.map((s, i) =>
					inView(s, s) ? (
						<div key={i} style={{position: 'absolute', left: xOf(s) - 2, top: 0, width: 4, height: 128, background: C.ink}}>
							<div style={{position: 'absolute', left: 4, bottom: 6, padding: '3px 9px', borderRadius: 6, background: C.ink, color: C.pillInk, fontFamily: F.mono, fontWeight: 600, fontSize: 15, whiteSpace: 'nowrap'}}>{sceneLabel(hero, i)}</div>
						</div>
					) : null,
				)}
			</Track>
			<Track y={366} h={58} label="CAPTIONS">
				{tl.pages.map((pg, i) => {
					const t1 = tl.pages[i + 1]?.t0 ?? pg.t1;
					if (!inView(pg.t0, t1)) return null;
					const on = pg.i === page.i;
					const cw = (t1 - pg.t0) * PPS - 5;
					const ws = tl.words.slice(pg.w0, pg.w1 + 1);
					const need = 20 + ws.reduce((n, w) => n + textWidth(w.text, 19, 600, F.ui, '0em') + (w.key ? 6 : 0) + 7, -7);
					// a clip too short for its line fades at its end instead of cutting a letter
					const fade = need > cw ? {maskImage: 'linear-gradient(to right, black calc(100% - 34px), transparent calc(100% - 6px))', WebkitMaskImage: 'linear-gradient(to right, black calc(100% - 34px), transparent calc(100% - 6px))'} : {};
					return (
						<div key={i} style={{...fade, position: 'absolute', left: xOf(pg.t0) + 2, top: 8, width: cw, height: 42, borderRadius: 9, background: on ? '#3A3A41' : C.panel3, border: `2px solid ${on ? 'rgba(242,241,238,0.85)' : 'transparent'}`, boxSizing: 'border-box', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 7, padding: '0 10px', fontFamily: F.ui, fontWeight: 600, fontSize: 19, color: on ? C.ink : 'rgba(242,241,238,0.66)', whiteSpace: 'nowrap'}}>
							{ws.map((w) => (
								<span key={w.i} style={w.key ? {outline: `2px solid ${C.key}`, background: C.keyFill, borderRadius: 2, padding: '0 3px'} : undefined}>
									{w.text}
								</span>
							))}
						</div>
					);
				})}
			</Track>
			<Track y={436} h={46} label="WORDS">
				{tl.words.map((w, i) => {
					const t1 = Math.max(w.t1, w.t0 + 0.06);
					if (!inView(w.t0, t1)) return null;
					const on = cur?.i === w.i;
					const bw = Math.max(5, (t1 - w.t0) * PPS - 3);
					// a block names its word only when the word fits in it
					const fits = textWidth(w.text, 16, on ? 700 : 500, F.ui, '0em') + 10 <= bw;
					return (
						<div key={i} style={{position: 'absolute', left: xOf(w.t0), top: 7, width: bw, height: 32, borderRadius: 6, background: on ? C.ink : '#2E2E34', border: w.key ? `2px solid ${C.key}` : undefined, boxSizing: 'border-box', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.ui, fontWeight: on ? 700 : 500, fontSize: 16, color: on ? C.pillInk : 'rgba(242,241,238,0.72)', whiteSpace: 'nowrap'}}>
							{fits ? w.text : null}
						</div>
					);
				})}
			</Track>
			<Track y={494} h={96} label="VOICE">
				{amps.map((a, k) => {
					const s = k * DT;
					if (!inView(s, s + DT)) return null;
					const h = Math.max(2, a * 84);
					return <div key={k} style={{position: 'absolute', left: xOf(s), top: 48 - h / 2, width: DT * PPS - 2.5, height: h, borderRadius: 2, background: s <= rt ? C.ink : 'rgba(242,241,238,0.35)'}} />;
				})}
			</Track>
			{/* the playhead */}
			<div style={{position: 'absolute', left: CX - 1.5, top: 214, width: 3, height: 388, background: C.ink, boxShadow: '0 0 0 1px rgba(0,0,0,0.35)'}}>
				<div style={{position: 'absolute', left: -7, top: -6, width: 17, height: 17, borderRadius: 4, background: C.ink}} />
			</div>
			{/* the whole reel: scenes, caption lines, the 6-s window */}
			<Overview hero={hero} rt={rt} dur={dur} sceneStarts={sceneStarts} />
		</Win>
	);
};

const sceneLabel = (hero: ReelDef, i: number) => {
	const f = hero.scenes[i]?.from;
	if (typeof f === 'number') return hero.timeline.words[f]?.text.replace(/[.,:;!?]+$/, '') ?? String(f);
	return String(f ?? '').replace(/[#@].*$/, '');
};

const Overview: React.FC<{hero: ReelDef; rt: number; dur: number; sceneStarts: number[]}> = ({hero, rt, dur, sceneStarts}) => {
	const tl = hero.timeline;
	const y = 626;
	const ox = (s: number) => LX + (s / dur) * LW;
	return (
		<div style={{position: 'absolute', left: 0, top: y, width: TW, height: 90}}>
			{sceneStarts.map((s, i) => {
				const e = sceneStarts[i + 1] ?? dur;
				const on = rt >= s && rt < e;
				return <div key={i} style={{position: 'absolute', left: ox(s) + 1.5, top: 10, width: Math.max(2, ox(e) - ox(s) - 3), height: 24, borderRadius: 5, background: on ? 'rgba(242,241,238,0.78)' : i % 2 ? '#34343A' : '#2B2B30'}} />;
			})}
			{tl.pages.map((pg, i) => (
				<div key={i} style={{position: 'absolute', left: ox(pg.t0) + 1, top: 40, width: Math.max(2, ox(tl.pages[i + 1]?.t0 ?? pg.t1) - ox(pg.t0) - 2), height: 12, borderRadius: 3, background: tl.words.slice(pg.w0, pg.w1 + 1).some((w) => w.key) ? 'rgba(59,130,246,0.75)' : '#3A3A41'}} />
			))}
			<div style={{position: 'absolute', left: ox(Math.max(0, rt - SPAN / 2)), top: 2, width: ox(Math.min(dur, rt + SPAN / 2)) - ox(Math.max(0, rt - SPAN / 2)), height: 58, borderRadius: 8, border: '2px solid rgba(242,241,238,0.7)', boxSizing: 'border-box'}} />
			<div style={{position: 'absolute', left: ox(rt) - 1, top: 0, width: 2, height: 62, background: C.ink}} />
			<div style={{position: 'absolute', left: LX, top: 68, fontFamily: F.mono, fontSize: 17, color: C.faint}}>0:00</div>
			<div style={{position: 'absolute', right: TW - LX - LW, top: 68, fontFamily: F.mono, fontSize: 17, color: C.faint}}>{fmtTime(dur)}</div>
		</div>
	);
};

/** The caption page being said: spoken words ink, the next ones faint, the key word in the selection box. */
const CaptionLine: React.FC<{hero: ReelDef; pageIdx: number; rt: number; y: number}> = ({hero, pageIdx, rt, y}) => {
	const tl = hero.timeline;
	const pg = tl.pages[pageIdx];
	if (!pg) return null;
	const words = tl.words.slice(pg.w0, pg.w1 + 1);
	let size = 50;
	const fam = F.caption;
	const widthAt = (s: number) => words.reduce((n, w, i) => n + textWidth(w.text, s, 800, fam, '-0.01em') + (i ? s * 0.26 : 0), 0);
	while (widthAt(size) > TW - 120 && size > 30) size -= 2;
	let x = TW / 2 - widthAt(size) / 2;
	return (
		<div style={{position: 'absolute', left: 0, top: y - size * 0.6, width: TW, height: size * 1.2}}>
			{words.map((w, i) => {
				const ww = textWidth(w.text, size, 800, fam, '-0.01em');
				const left = x;
				x += ww + size * 0.26;
				const said = w.t0 - 0.05 <= rt;
				const kq = w.key && said ? clamp01((rt - w.t0 + 0.05) / 0.14) : 0;
				return (
					<div key={w.i} style={{position: 'absolute', left, top: 0, height: size * 1.2, display: 'flex', alignItems: 'center', fontFamily: fam, fontWeight: 800, fontSize: size, letterSpacing: '-0.01em', color: said ? C.ink : 'rgba(242,241,238,0.2)', whiteSpace: 'nowrap'}}>
						{kq > 0 && (
							<div style={{position: 'absolute', left: -8, right: -8, top: size * 0.06, bottom: size * 0.02, border: `3px solid ${C.key}`, background: C.keyFill, opacity: kq, transform: `scale(${mix(1.15, 1, kq)})`}}>
								<div style={{position: 'absolute', left: -7, top: -7, width: 11, height: 11, borderRadius: '50%', background: '#fff', border: `2.5px solid ${C.key}`}} />
								<div style={{position: 'absolute', right: -7, bottom: -7, width: 11, height: 11, borderRadius: '50%', background: '#fff', border: `2.5px solid ${C.key}`}} />
							</div>
						)}
						<span style={{position: 'relative'}}>{w.text}</span>
					</div>
				);
			})}
		</div>
	);
};

/* ------------------------------------------------------------------ the scene list as written in reel.tsx, the one on screen lit */
const CodePanel: React.FC<{hero: ReelDef; rf: number}> = ({hero, rf}) => {
	const {fps} = useClock();
	const d = reelData(hero.slug);
	const tl = hero.timeline;
	const look = useMemo(() => mergeLook(DEFAULT_LOOK, hero.look ?? {}), [hero]);
	const total = totalFrames(tl, fps);
	const placed = useMemo(() => placeScenes(tl, hero.scenes, fps, total, look), [tl, hero, fps, total, look]);
	const curIdx = Math.max(0, placed.findIndex((s, i) => rf >= s.start && rf < (placed[i + 1]?.start ?? Infinity)));
	const rows = d.code.scenes.length === hero.scenes.length ? d.code.scenes : hero.scenes.map((s) => ({from: typeof s.from === 'number' ? String(s.from) : `'${s.from}'`, component: 'Scene', transition: s.transition ?? null}));
	const pad = Math.max(...rows.map((r) => r.from.length));
	const lh = 40;
	const visible = 10;
	const scroll = Math.max(0, Math.min(rows.length + 2 - visible, curIdx + 1 - Math.floor(visible / 2))) * lh;
	const fs = 24;
	return (
		<Win w={880} h={540} title={`reels/${hero.slug}/reel.tsx`}>
			<div style={{position: 'absolute', left: 0, right: 0, top: 22 - scroll, fontFamily: F.mono, fontSize: fs, whiteSpace: 'pre'}}>
				<div style={{height: lh, display: 'flex', alignItems: 'center', paddingLeft: 36, color: C.dim}}>
					scenes: <span style={{color: C.faint}}>[</span>
				</div>
				{rows.map((r, i) => {
					const on = i === curIdx;
					return (
						<div key={i} style={{height: lh, display: 'flex', alignItems: 'center', paddingLeft: 36, background: on ? 'rgba(255,255,255,0.07)' : undefined, borderLeft: `4px solid ${on ? C.ink : 'transparent'}`, opacity: on ? 1 : 0.62}}>
							<span style={{color: C.faint}}>{'  {'}</span>
							<span style={{color: C.dim}}>from: </span>
							<span style={{color: C.string}}>{r.from}</span>
							<span style={{color: C.faint}}>{','.padEnd(pad - r.from.length + 2)}</span>
							<span style={{color: C.dim}}>component: </span>
							<span style={{color: C.ink, fontWeight: on ? 600 : 400}}>{r.component}</span>
							<span style={{color: C.faint}}>{', …},'}</span>
						</div>
					);
				})}
				<div style={{height: lh, display: 'flex', alignItems: 'center', paddingLeft: 36, color: C.faint}}>],</div>
			</div>
			<div style={{position: 'absolute', right: 26, bottom: 20}}>
				<Pill text={`scene ${curIdx + 1} of ${rows.length}`} size={20} />
			</div>
		</Win>
	);
};
