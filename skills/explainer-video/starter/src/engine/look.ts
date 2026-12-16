import React, {createContext, useContext} from 'react';
import defaultLook from '../../looks/default.json';

/**
 * A "look" is everything a viewer recognises as your channel: caption style,
 * backgrounds, palette, fonts, voice. It is saved once (looks/*.json) and used by
 * every reel, so a fresh session never falls back to Claude's defaults.
 */
export type Palette = {
	bg: string;
	bg2: string;
	grid: string;
	ink: string;
	muted: string;
	faint: string;
	panel: string;
	panelEdge: string;
	accent: string;
	accentSoft: string;
	warm: string;
	hot: string;
	ok: string;
	danger: string;
	glow: string;
};

export type Look = {
	name: string;
	width: number;
	height: number;
	fps: number;
	theme: 'dark' | 'light';
	fonts: {caption: string; ui: string; mono: string; hand: string; serif: string};
	caption: {
		size: number;
		y: number;
		/** centre of the caption lines, fraction of the width (default 0.5) */
		x?: number;
		/** where the caption band is: scene content is faded out of it (default 'top') */
		zone?: 'top' | 'bottom' | 'left' | 'right';
		lineHeight: number;
		maxLineChars: number;
		weight: number;
		pastWeight: number;
		current: string;
		past: string;
		pastLight: string;
		currentLight: string;
		keyStroke: string;
		keyFill: string;
		keyFillLight: string;
		handles: boolean;
		emoji: boolean;
		blur: number;
		uppercase: boolean;
	};
	layout: {
		margin: number;
		stageTop: number;
		stageBottom: number;
		stageBottomWithCharacter: number;
		characterHeight: number;
		/** left / right edge of the stage in px (default: the full width); a side caption column sits outside it */
		stageLeft?: number;
		stageRight?: number;
	};
	dark: Palette;
	light: Palette;
	voice: {provider: string; voice: string; speed: number; model?: string};
	character: string | null;
	motion: {lead: number; enter: number; exit: number; drift: number};
	/** per-aspect fine-tuning on top of the presets in aspects.json, e.g. {"16:9": {caption: {y: 0.8}}} */
	aspects?: Record<string, Partial<Look>>;
};

export const DEFAULT_LOOK = defaultLook as Look;

const LookContext = createContext<Look>(DEFAULT_LOOK);

export const LookProvider: React.FC<{look?: Partial<Look>; children: React.ReactNode}> = ({look, children}) => {
	const merged = mergeLook(DEFAULT_LOOK, look ?? {});
	return React.createElement(LookContext.Provider, {value: merged}, children);
};

export const useLook = () => useContext(LookContext);

export function mergeLook(base: Look, over: Partial<Look>): Look {
	const out: any = {...base};
	for (const [k, v] of Object.entries(over)) {
		if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = {...(base as any)[k], ...v};
		else if (v !== undefined) out[k] = v;
	}
	return out as Look;
}

/** Theme context: scenes can be light or dark; components read the active palette. */
const ThemeContext = createContext<'dark' | 'light'>('dark');
export const ThemeProvider: React.FC<{theme: 'dark' | 'light'; children: React.ReactNode}> = ({theme, children}) =>
	React.createElement(ThemeContext.Provider, {value: theme}, children);
export const useTheme = () => useContext(ThemeContext);
export const usePalette = (): Palette & {mode: 'dark' | 'light'} => {
	const look = useLook();
	const mode = useTheme();
	return {...(mode === 'dark' ? look.dark : look.light), mode};
};
