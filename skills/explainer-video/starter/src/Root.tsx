import React from 'react';
import {Composition} from 'remotion';
import {AspectId, aspectOfSize, lookForAspect} from './engine/aspect';
import {DEFAULT_LOOK, mergeLook} from './engine/look';
import {Reel} from './engine/Reel';
import {totalFrames} from './engine/timeline';
import {Film} from './film/Film';
import {FilmProps, defaultFilmProps, heroOf, makePlan} from './film/plan';
import {Cover} from './formats/Cover';
import {KitGallery, KIT_FRAMES} from './kit/Gallery';
import {REELS} from './reels.generated';

type ReelProps = {slug: string; fps: number; safe: boolean; aspect?: AspectId};

const ReelComp: React.FC<ReelProps> = ({slug, safe, aspect}) => {
	const reel = REELS.find((r) => r.slug === slug);
	if (!reel) return null;
	return <Reel reel={reel} showSafe={safe} aspect={aspect} />;
};

type CoverProps = {slug: string; title: string; at: number; aspect?: AspectId};
const CoverComp: React.FC<CoverProps> = ({slug, title, at, aspect}) => {
	const reel = REELS.find((r) => r.slug === slug);
	if (!reel) return null;
	return <Cover reel={reel} title={title} at={at} aspect={aspect} />;
};

/** Every reel renders at any aspect: pass {aspect: '16:9'} as input props (the tools' --aspect does it). */
export const RemotionRoot: React.FC = () => (
	<>
		{REELS.map((r) => {
			const base = mergeLook(DEFAULT_LOOK, r.look ?? {});
			const design = r.aspect ?? aspectOfSize(base.width, base.height);
			const look = lookForAspect(base, design);
			const size = (a?: AspectId) => {
				const L = lookForAspect(base, a ?? design);
				return {width: L.width, height: L.height};
			};
			return (
				<React.Fragment key={r.slug}>
					<Composition
						id={r.slug}
						component={ReelComp}
						width={look.width}
						height={look.height}
						fps={look.fps}
						durationInFrames={totalFrames(r.timeline, look.fps)}
						defaultProps={{slug: r.slug, fps: look.fps, safe: false, aspect: design} as ReelProps}
						calculateMetadata={({props}) => ({fps: props.fps, durationInFrames: totalFrames(r.timeline, props.fps), ...size(props.aspect)})}
					/>
					<Composition
						id={`${r.slug}-cover`}
						component={CoverComp}
						width={look.width}
						height={look.height}
						fps={look.fps}
						durationInFrames={totalFrames(r.timeline, look.fps)}
						defaultProps={{slug: r.slug, title: r.title, at: 1.2, aspect: design} as CoverProps}
						calculateMetadata={({props}) => size(props.aspect)}
					/>
				</React.Fragment>
			);
		})}
		<Composition id="kit" component={KitGallery} width={1080} height={1920} fps={60} durationInFrames={KIT_FRAMES} />
		{/* the product film: the pipeline told with a reel's real artifacts (npm run film) */}
		{REELS.length > 0 && (
			<Composition
				id="film"
				component={Film}
				width={1920}
				height={1080}
				fps={60}
				durationInFrames={makePlan(heroOf(defaultFilmProps()), 60).total}
				defaultProps={defaultFilmProps()}
				calculateMetadata={({props}: {props: FilmProps}) => {
					const fps = props.fps ?? 60;
					const plan = makePlan(heroOf(props), fps);
					return {fps, durationInFrames: plan.total, props: {...props, plan}};
				}}
			/>
		)}
	</>
);
