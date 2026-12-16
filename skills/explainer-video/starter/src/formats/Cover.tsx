import React from 'react';
import {AbsoluteFill, Freeze, useVideoConfig} from 'remotion';
import {useFonts} from '../engine/fonts';
import {DEFAULT_LOOK, mergeLook} from '../engine/look';
import {Reel, ReelDef} from '../engine/Reel';

/**
 * The cover: a frame of the reel itself (the hook moment, caption hidden) under the
 * reel's question as a title. Kept inside the 3:4 centre so the profile grid crop
 * never cuts it. Mark the key word with [brackets] in the title.
 */
export const Cover: React.FC<{reel: ReelDef; title: string; at: number}> = ({reel, title, at}) => {
	const {fps, width, height} = useVideoConfig();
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
	return (
		<AbsoluteFill>
			<Freeze frame={Math.round(at * fps)}>
				<Reel reel={noCaption} />
			</Freeze>
			<AbsoluteFill style={{background: `linear-gradient(180deg, rgba(0,0,0,0.0) ${g0}%, rgba(0,0,0,0.55) ${g1}%, rgba(0,0,0,0.55) ${g2}%, rgba(0,0,0,0) ${g3}%)`}} />
			{reel.cover?.badge && (
				<div style={{position: 'absolute', left: 0, right: 0, top: height * (ty - 0.045), display: 'flex', justifyContent: 'center'}}>
					<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: width * 0.05, letterSpacing: '0.08em', color: '#0b0c0f', background: reel.cover.badgeColor ?? '#FFB020', borderRadius: 999, padding: '0.2em 0.75em', boxShadow: '0 8px 30px rgba(0,0,0,0.45)'}}>
						{reel.cover.badge}
					</div>
				</div>
			)}
			<div
				style={{
					position: 'absolute',
					left: 70,
					right: 70,
					top: height * ty,
					height: height * th,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					textAlign: 'center',
				}}
			>
				<div
					style={{
						fontFamily: fonts.caption,
						fontWeight: 800,
						fontSize: width * 0.098,
						lineHeight: 1.08,
						letterSpacing: -0.02 * width * 0.098,
						color: '#fff',
						textShadow: '0 6px 40px rgba(0,0,0,0.6)',
					}}
				>
					{parts.map((p, i) =>
						p.startsWith('[') ? (
							<span
								key={i}
								style={{
									display: 'inline-block',
									padding: '0 0.12em',
									margin: '0 0.04em',
									border: `0.05em solid ${look.caption.keyStroke}`,
									background: look.caption.keyFill,
									borderRadius: '0.08em',
								}}
							>
								{p.slice(1, -1)}
							</span>
						) : (
							<span key={i}>{p}</span>
						),
					)}
				</div>
			</div>
		</AbsoluteFill>
	);
};
