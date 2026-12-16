import {loadFont as caveat} from '@remotion/google-fonts/Caveat';
import {loadFont as dmSans} from '@remotion/google-fonts/DMSans';
import {loadFont as geist} from '@remotion/google-fonts/Geist';
import {loadFont as geistMono} from '@remotion/google-fonts/GeistMono';
import {loadFont as instrumentSerif} from '@remotion/google-fonts/InstrumentSerif';
import {loadFont as inter} from '@remotion/google-fonts/Inter';
import {loadFont as jetbrains} from '@remotion/google-fonts/JetBrainsMono';
import {loadFont as manrope} from '@remotion/google-fonts/Manrope';
import {loadFont as jakarta} from '@remotion/google-fonts/PlusJakartaSans';

/**
 * Fonts are loaded once, by name, from the look. Only the weights the system uses
 * are fetched. Unknown names fall back to a CSS family (a font installed locally).
 */
type Loaded = {fontFamily: string; waitUntilDone?: () => Promise<unknown>};
type Loader = () => Loaded;
const opts = (weights: string[]) => ({weights, subsets: ['latin']} as any);

const LOADERS: Record<string, Loader> = {
	'Plus Jakarta Sans': () => jakarta('normal', opts(['400', '500', '600', '700', '800'])),
	Inter: () => inter('normal', opts(['400', '500', '600', '700', '800'])),
	'DM Sans': () => dmSans('normal', opts(['400', '500', '700', '800'])),
	Manrope: () => manrope('normal', opts(['400', '500', '600', '700', '800'])),
	Geist: () => geist('normal', opts(['400', '500', '600', '700', '800'])),
	'Geist Mono': () => geistMono('normal', opts(['400', '500', '600', '700'])),
	'JetBrains Mono': () => jetbrains('normal', opts(['400', '500', '700', '800'])),
	Caveat: () => caveat('normal', opts(['500', '700'])),
	'Instrument Serif': () => {
		const it = instrumentSerif('italic', opts(['400']));
		const n = instrumentSerif('normal', opts(['400']));
		return {fontFamily: n.fontFamily, waitUntilDone: () => Promise.all([it.waitUntilDone(), n.waitUntilDone()])};
	},
};

const loaded = new Map<string, string>();
const pending = new Map<string, Promise<unknown>>();

export function fontFamily(name: string, fallback = 'system-ui, -apple-system, sans-serif') {
	if (!loaded.has(name)) {
		const loader = LOADERS[name];
		if (loader) {
			const r = loader();
			loaded.set(name, `"${r.fontFamily}", ${fallback}`);
			if (r.waitUntilDone) pending.set(name, r.waitUntilDone().catch(() => undefined));
		} else loaded.set(name, `"${name}", ${fallback}`);
	}
	return loaded.get(name)!;
}

/** Resolves when every font the look uses has finished loading (not just been requested). */
export function fontsLoaded() {
	return Promise.all(Array.from(pending.values()));
}

export const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

export function useFonts(look: {fonts: {caption: string; ui: string; mono: string; hand: string; serif: string}}) {
	return {
		caption: fontFamily(look.fonts.caption),
		ui: fontFamily(look.fonts.ui),
		mono: fontFamily(look.fonts.mono, 'ui-monospace, SFMono-Regular, Menlo, monospace'),
		hand: fontFamily(look.fonts.hand, 'cursive'),
		serif: fontFamily(look.fonts.serif, 'Georgia, serif'),
	};
}
