import React from 'react';
import {AbsoluteFill, Freeze, useVideoConfig} from 'remotion';
import {useFonts} from '../engine/fonts';
import {DEFAULT_LOOK, mergeLook} from '../engine/look';
import {AspectId, aspectOfSize, lookForAspect} from '../engine/aspect';
import {Reel, ReelDef} from '../engine/Reel';

/**
 * The cover: a frame of the reel itself (the hook moment, caption hidden) under the
 * reel's question as a title. Kept inside the 3:4 centre so the profile grid crop
 * never cuts it. Mark the key word with [brackets] in the title.
 * In a layout with a side caption column (16:9: picture left, words right) the title
 * goes in that column, the classic thumbnail split.
 */
export const Cover: React.FC<{reel: ReelDef; title: string; at: number; aspect?: AspectId}> = ({reel, title, at, aspect}) => {
	const {fps, width, height} = useVideoConfig();
	const m = Math.min(width, height); // type sizes follow the short side, so they hold at every aspect
	const look = mergeLook(DEFAULT_LOOK, reel.look ?? {});
	const fonts = useFonts(look);
	const parts = title.split(/(\[[^\]]+\])/g).filter(Boolean);
	const noCaption: ReelDef = {...reel, scenes: reel.scenes.map((s) => ({...s, caption: {hidden: true}}))};
	const ty = reel.cover?.titleY ?? 0.3;
	const th = reel.cover?.titleH ?? 0.4;
	const g0 = Math.max(0, ty - 0.12) * 100;
	const g1 = ty * 100;
	const g2 = (ty + th * 0.8) * 100;
	const g3 = Math.min(1, ty + th + 0.15) * 100;
	const L = lookForAspect(look, aspect ?? aspectOfSize(width, height)).layout;
	const col = width > height && L.stageRight && L.stageRight < width ? L.stageRight : 0;
	const badge = reel.cover?.badge && (
		<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: m * 0.05, letterSpacing: '0.08em', color: '#0b0c0f', background: reel.cover.badgeColor ?? '#FFB020', borderRadius: 999, padding: '0.2em 0.75em', boxShadow: '0 8px 30px rgba(0,0,0,0.45)'}}>
			{reel.cover.badge}
		</div>
	);
	const words = (size: number) => (
		<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: size, lineHeight: 1.08, letterSpacing: -0.02 * size, color: '#fff', textShadow: '0 6px 40px rgba(0,0,0,0.6)'}}>
			{parts.map((p, i) =>
				p.startsWith('[') ? (
					<span key={i} style={{display: 'inline-block', padding: '0 0.12em', margin: '0 0.04em', border: `0.05em solid ${look.caption.keyStroke}`, background: look.caption.keyFill, borderRadius: '0.08em'}}>
						{p.slice(1, -1)}
					</span>
				) : (
					<span key={i}>{p}</span>
				),
			)}
		</div>
	);
	if (col)
		return (
			<AbsoluteFill>
				<Freeze frame={Math.round(at * fps)}>
					<Reel reel={noCaption} aspect={aspect} />
				</Freeze>
				<AbsoluteFill style={{background: `linear-gradient(90deg, rgba(0,0,0,0) ${((col - m * 0.25) / width) * 100}%, rgba(0,0,0,0.6) ${(col / width) * 100}%)`}} />
				<div style={{position: 'absolute', left: col, right: m * 0.05, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: m * 0.035, textAlign: 'center'}}>
					{badge}
					{words(m * 0.088)}
				</div>
			</AbsoluteFill>
		);
	return (
		<AbsoluteFill>
			<Freeze frame={Math.round(at * fps)}>
				<Reel reel={noCaption} aspect={aspect} />
			</Freeze>
			<AbsoluteFill style={{background: `linear-gradient(180deg, rgba(0,0,0,0.0) ${g0}%, rgba(0,0,0,0.55) ${g1}%, rgba(0,0,0,0.55) ${g2}%, rgba(0,0,0,0) ${g3}%)`}} />
			{badge && <div style={{position: 'absolute', left: 0, right: 0, top: height * (ty - 0.045), display: 'flex', justifyContent: 'center'}}>{badge}</div>}
			<div
				style={{
					position: 'absolute',
					left: m * 0.065,
					right: m * 0.065,
					top: height * ty,
					height: height * th,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					textAlign: 'center',
				}}
			>
				{words(m * 0.098)}
			</div>
		</AbsoluteFill>
	);
};
