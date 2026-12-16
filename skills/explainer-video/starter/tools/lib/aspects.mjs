// Aspect ratios for the tools: the same presets the engine uses (src/engine/aspects.json).
//   --aspect 16:9 | 16x9 | 1:1 | 4:5 | 9:16 | all | 16:9,1:1
import path from 'node:path';
import {ROOT, die, readJSON} from './common.mjs';

const P = readJSON(path.join(ROOT, 'src', 'engine', 'aspects.json'));
export const ASPECT_IDS = ['9:16', '4:5', '1:1', '16:9'];
export const preset = (id) => P[id];
export const tagOf = (id) => id.replace(':', 'x');

/** --aspect flag → list of aspect ids; [null] when absent (= the reel's design aspect, untagged file names). */
export function parseAspects(flag) {
	if (flag === undefined || flag === true) return [null];
	const s = String(flag).trim();
	if (s === 'all') return [...ASPECT_IDS];
	return s.split(',').map((x) => {
		const id = x.trim().replace('x', ':');
		if (!ASPECT_IDS.includes(id)) die(`unknown aspect "${x}" — use one of ${ASPECT_IDS.join(', ')} or all`);
		return id;
	});
}

/** file-name suffix for an aspect: '' when none was asked for (the design aspect), '.9x16' / '.16x9'… when one was */
export const suffix = (id) => (id ? `.${tagOf(id)}` : '');

/** The preset closest to a width × height. */
export function aspectOfSize(w, h) {
	const r = w / h;
	let best = '9:16';
	let d = Infinity;
	for (const id of ASPECT_IDS) {
		const e = Math.abs(Math.log(r / (P[id].width / P[id].height)));
		if (e < d) [d, best] = [e, id];
	}
	return best;
}

/** Layout (stage band in px) and frame size for a look rendered at an aspect: mirrors lookForAspect(). */
export function layoutFor(look, id) {
	const native = aspectOfSize(look.width, look.height);
	let layout = id === native ? look.layout : {...look.layout, ...P[id].layout};
	let width = id === native ? look.width : P[id].width;
	let height = id === native ? look.height : P[id].height;
	const tune = look.aspects?.[id];
	if (tune?.layout) layout = {...layout, ...tune.layout};
	if (tune?.width) width = tune.width;
	if (tune?.height) height = tune.height;
	return {layout, width, height};
}
