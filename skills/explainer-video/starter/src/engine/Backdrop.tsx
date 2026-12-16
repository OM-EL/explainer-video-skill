import {noise2D} from '@remotion/noise';
import React from 'react';
import {AbsoluteFill, interpolateColors, useCurrentFrame, useVideoConfig} from 'remotion';
import {useLook} from './look';
import {rand} from './motion';

/**
 * The ground every scene sits on. Dark by default; scenes may switch to light (the
 * Reel cross-fades `lightness`). A faint grid gives scale, slow dust gives life:
 * even a held frame is never perfectly still.
 */
export const Backdrop: React.FC<{lightness?: number; grid?: boolean; dust?: boolean}> = ({lightness = 0, grid = true, dust = true}) => {
	const look = useLook();
	const frame = useCurrentFrame();
	const {width, height, fps} = useVideoConfig();
	const bg = interpolateColors(lightness, [0, 1], [look.dark.bg, look.light.bg]);
	const bg2 = interpolateColors(lightness, [0, 1], [look.dark.bg2, look.light.bg2]);
	const gridC = interpolateColors(lightness, [0, 1], [look.dark.grid, look.light.grid]);
	const cell = Math.round(width / 20);
	const motes = dust ? 46 : 0;
	return (
		<AbsoluteFill style={{background: bg, overflow: 'hidden'}}>
			<AbsoluteFill style={{background: `radial-gradient(120% 70% at 50% 42%, ${bg2} 0%, ${bg} 62%)`}} />
			{grid && (
				<AbsoluteFill
					style={{
						backgroundImage: `linear-gradient(${gridC} 1px, transparent 1px), linear-gradient(90deg, ${gridC} 1px, transparent 1px)`,
						backgroundSize: `${cell}px ${cell}px`,
						backgroundPosition: `${(width % cell) / 2}px ${(height % cell) / 2}px`,
						maskImage: 'radial-gradient(90% 75% at 50% 50%, black 30%, transparent 100%)',
						WebkitMaskImage: 'radial-gradient(90% 75% at 50% 50%, black 30%, transparent 100%)',
					}}
				/>
			)}
			{Array.from({length: motes}).map((_, i) => {
				const t = frame / fps;
				const x0 = rand(i * 3.1) * width;
				const y0 = rand(i * 7.7) * height;
				const dx = noise2D('mx', i, t * 0.05) * 60;
				const dy = noise2D('my', i, t * 0.05) * 60 - t * (6 + rand(i) * 10);
				const yy = ((((y0 + dy) % height) + height) % height);
				const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.6 + rand(i * 2) * 1.4) + i));
				const r = 1 + rand(i * 5.3) * 2.2;
				const a = (0.08 + rand(i * 9.1) * 0.22) * tw * (1 - lightness * 0.85);
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: x0 + dx,
							top: yy,
							width: r * 2,
							height: r * 2,
							borderRadius: '50%',
							background: `rgba(255,255,255,${a})`,
							boxShadow: r > 2.4 ? `0 0 ${r * 4}px rgba(255,255,255,${a * 0.6})` : undefined,
						}}
					/>
				);
			})}
			<AbsoluteFill
				style={{
					background: `radial-gradient(140% 100% at 50% 50%, transparent 55%, ${lightness > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(0,0,0,0.55)'} 100%)`,
				}}
			/>
		</AbsoluteFill>
	);
};
