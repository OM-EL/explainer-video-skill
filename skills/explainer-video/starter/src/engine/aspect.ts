import React, {createContext, useContext} from 'react';
import presets from './aspects.json';
import type {Look} from './look';

/**
 * Aspect ratios. A reel is DESIGNED at one aspect (its scenes are drawn on that canvas, 9:16 by default) and can be
 * RENDERED at any of these. Scenes drawn for another aspect are fitted into the target's stage automatically
 * (see Fit in Reel.tsx); a scene can also give a box to frame, or a native variant per aspect or orientation.
 *
 *   npm run render -- <slug> --aspect 16:9        npm run still -- <slug> --aspect 1:1 --sheet
 */
export type AspectId = '9:16' | '4:5' | '1:1' | '16:9';
export type Orientation = 'portrait' | 'landscape' | 'square';
export type AspectPreset = {
	id: AspectId;
	label: string;
	width: number;
	height: number;
	orientation: Orientation;
	/** first caption line anchor, fraction of height */
	captionY: number;
	/** centre of the caption lines, fraction of width (0.5 = centred; a side column in 16:9) */
	captionX: number;
	/** caption size multiplier against the look's size */
	captionScale: number;
	/** where the caption band is: scene content is faded out of it */
	captionZone: 'top' | 'bottom' | 'left' | 'right';
	layout: Look['layout'];
	/** platform UI zones, [x, y, w, h] as fractions of the frame */
	safe: [number, number, number, number][];
	/** the crop a profile grid shows of the cover ([3, 4]), or null */
	coverCrop: [number, number] | null;
};

export const ASPECT_IDS: AspectId[] = ['9:16', '4:5', '1:1', '16:9'];
export const ASPECTS = Object.fromEntries(
	ASPECT_IDS.map((id) => [id, {id, ...(presets as any)[id]} as AspectPreset]),
) as Record<AspectId, AspectPreset>;

/** '16:9' → '16x9' (file names, composition ids) */
export const aspectTag = (a: AspectId) => a.replace(':', 'x');
export const isAspect = (s: unknown): s is AspectId => typeof s === 'string' && (ASPECT_IDS as string[]).includes(s);

/** The preset whose ratio is closest to width × height. */
export function aspectOfSize(width: number, height: number): AspectId {
	const r = width / height;
	let best: AspectId = '9:16';
	let d = Infinity;
	for (const id of ASPECT_IDS) {
		const p = ASPECTS[id];
		const e = Math.abs(Math.log(r / (p.width / p.height)));
		if (e < d) {
			d = e;
			best = id;
		}
	}
	return best;
}

/**
 * The look used when rendering at `target`. At the look's own (native) aspect the look is used as saved; at any other
 * aspect the preset sets the frame size, the stage layout and the caption position/size; then `look.aspects[target]`
 * (if the look defines it) fine-tunes the result.
 */
export function lookForAspect(look: Look, target: AspectId): Look {
	const native = aspectOfSize(look.width, look.height);
	const p = ASPECTS[target];
	let out: Look = look;
	if (target !== native) {
		out = {
			...look,
			width: p.width,
			height: p.height,
			layout: {...look.layout, ...p.layout},
			caption: {...look.caption, y: p.captionY, x: p.captionX, zone: p.captionZone, size: Math.round(look.caption.size * p.captionScale)},
		};
	}
	const tune = (look as any).aspects?.[target] as Partial<Look> | undefined;
	if (tune) {
		const merged: any = {...out};
		for (const [k, v] of Object.entries(tune)) merged[k] = v && typeof v === 'object' && !Array.isArray(v) ? {...(out as any)[k], ...v} : v;
		out = merged;
	}
	return out;
}

/** The stage band of a look (full width unless the layout gives stageLeft / stageRight): what a scene's box is fitted into. */
export const stageBand = (look: Look, reserveBottom = false) => ({
	x: look.layout.stageLeft ?? 0,
	y: look.layout.stageTop,
	w: (look.layout.stageRight ?? look.width) - (look.layout.stageLeft ?? 0),
	h: (reserveBottom ? look.layout.stageBottomWithCharacter : look.layout.stageBottom) - look.layout.stageTop,
});

export type Box = {x: number; y: number; w: number; h: number};

export type AspectInfo = {
	/** the aspect being rendered */
	id: AspectId;
	/** the aspect the reel's scenes were designed at */
	design: AspectId;
	orientation: Orientation;
	preset: AspectPreset;
	width: number;
	height: number;
	/** true when rendering at the design aspect (no fitting happens) */
	native: boolean;
};
const AspectContext = createContext<AspectInfo>({
	id: '9:16',
	design: '9:16',
	orientation: 'portrait',
	preset: ASPECTS['9:16'],
	width: 1080,
	height: 1920,
	native: true,
});
export const AspectProvider: React.FC<{value: AspectInfo; children: React.ReactNode}> = ({value, children}) =>
	React.createElement(AspectContext.Provider, {value}, children);
/** Which aspect is being rendered: use it in a scene to lay out natively (e.g. side by side in 16:9). */
export const useAspect = () => useContext(AspectContext);

/** The drawing space a component lives in: the design canvas inside a fitted scene, the frame otherwise. */
const CanvasContext = createContext<{w: number; h: number} | null>(null);
export const CanvasProvider: React.FC<{w: number; h: number; children: React.ReactNode}> = ({w, h, children}) =>
	React.createElement(CanvasContext.Provider, {value: {w, h}}, children);
export const useCanvas = () => useContext(CanvasContext);
