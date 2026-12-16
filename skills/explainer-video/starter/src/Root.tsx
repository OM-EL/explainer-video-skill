import React from 'react';
import {Composition} from 'remotion';
import {DEFAULT_LOOK, mergeLook} from './engine/look';
import {Reel} from './engine/Reel';
import {totalFrames} from './engine/timeline';
import {Cover} from './formats/Cover';
import {KitGallery, KIT_FRAMES} from './kit/Gallery';
import {REELS} from './reels.generated';

type ReelProps = {slug: string; fps: number; safe: boolean};

const ReelComp: React.FC<ReelProps> = ({slug, safe}) => {
	const reel = REELS.find((r) => r.slug === slug);
	if (!reel) return null;
	return <Reel reel={reel} showSafe={safe} />;
};

type CoverProps = {slug: string; title: string; at: number};
const CoverComp: React.FC<CoverProps> = ({slug, title, at}) => {
	const reel = REELS.find((r) => r.slug === slug);
	if (!reel) return null;
	return <Cover reel={reel} title={title} at={at} />;
};

export const RemotionRoot: React.FC = () => (
	<>
		{REELS.map((r) => {
			const look = mergeLook(DEFAULT_LOOK, r.look ?? {});
			return (
				<React.Fragment key={r.slug}>
					<Composition
						id={r.slug}
						component={ReelComp}
						width={look.width}
						height={look.height}
						fps={look.fps}
						durationInFrames={totalFrames(r.timeline, look.fps)}
						defaultProps={{slug: r.slug, fps: look.fps, safe: false} as ReelProps}
						calculateMetadata={({props}) => ({fps: props.fps, durationInFrames: totalFrames(r.timeline, props.fps)})}
					/>
					<Composition
						id={`${r.slug}-cover`}
						component={CoverComp}
						width={look.width}
						height={look.height}
						fps={look.fps}
						durationInFrames={totalFrames(r.timeline, look.fps)}
						defaultProps={{slug: r.slug, title: r.title, at: 1.2} as CoverProps}
					/>
				</React.Fragment>
			);
		})}
		<Composition id="kit" component={KitGallery} width={1080} height={1920} fps={60} durationInFrames={KIT_FRAMES} />
	</>
);
