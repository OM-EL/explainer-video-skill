// Frame-difference motion analysis shared by review and watch.
import {spawnSync} from 'node:child_process';

/** Mean absolute frame difference (0–255) between consecutive frames, sampled at `fps`,
 *  measured inside the stage: rows [top, bottom] (fractions of the height) and columns [left, right] (of the width). The frame is sampled at about
 *  14,400 pixels in its own aspect (90×160 for 9:16, 160×90 for 16:9), so numbers compare across aspects. */
export function motionSeries(video, {fps = 6, top = 0.245, bottom = 0.776, left = 0, right = 1, aspect = 9 / 16} = {}) {
	const SW = Math.max(16, Math.round(Math.sqrt(14400 * aspect) / 2) * 2);
	const SH = Math.max(16, Math.round(14400 / SW / 2) * 2);
	const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', video, '-vf', `fps=${fps},scale=${SW}:${SH},format=gray`, '-f', 'rawvideo', '-'], {maxBuffer: 1 << 30});
	const buf = raw.stdout;
	const fsz = SW * SH;
	const nf = Math.floor(buf.length / fsz);
	const y0 = Math.floor(top * SH);
	const y1 = Math.floor(bottom * SH);
	const x0 = Math.floor(left * SW);
	const x1 = Math.max(x0 + 1, Math.floor(right * SW));
	const diff = [];
	for (let i = 1; i < nf; i++) {
		let s = 0;
		const a = (i - 1) * fsz;
		const b = i * fsz;
		for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += Math.abs(buf[b + y * SW + x] - buf[a + y * SW + x]);
		diff.push(s / ((y1 - y0) * (x1 - x0)));
	}
	// contrast of the stage band per frame (an empty stage is just the ground: low contrast)
	const contrast = [];
	for (let i = 0; i < nf; i++) {
		let sum = 0;
		let sq = 0;
		const n = (y1 - y0) * (x1 - x0);
		for (let y = y0; y < y1; y++)
			for (let x = x0; x < x1; x++) {
				const v = buf[i * fsz + y * SW + x];
				sum += v;
				sq += v * v;
			}
		const m = sum / n;
		contrast.push(Math.sqrt(Math.max(0, sq / n - m * m)));
	}
	return {fps, diff, contrast, first: buf.subarray(0, fsz), size: [SW, SH]};
}

/** Visual events = onsets: the frame change rises above `on` after a quieter sample.
 *  (Counting peaks misses sustained moves; onsets count each arrival, zoom or swap once.) */
export function countEvents(diff, on = 4) {
	let n = 0;
	for (let i = 0; i < diff.length; i++) if (diff[i] >= on && (i === 0 || diff[i - 1] < on || diff[i] > diff[i - 1] * 2.2)) n++;
	return n;
}

/** Distribution of change: median and 90th percentile (how BIG the changes are). */
export function changeStats(diff) {
	const s = [...diff].sort((a, b) => a - b);
	return {median: s[Math.floor(s.length / 2)] ?? 0, p90: s[Math.floor(s.length * 0.9)] ?? 0};
}

/** Stretches where the picture barely changes (seconds). */
export function heldStretches(diff, fps, {threshold = 0.35, min = 1.2} = {}) {
	const out = [];
	let start = -1;
	for (let i = 0; i <= diff.length; i++) {
		const still = i < diff.length && diff[i] < threshold;
		if (still && start < 0) start = i;
		if (!still && start >= 0) {
			const t0 = (start + 1) / fps;
			const t1 = (i + 1) / fps;
			if (t1 - t0 >= min) out.push([t0, t1]);
			start = -1;
		}
	}
	return out;
}

/** Stretches where the stage is (nearly) empty — only the background showing. */
export function emptyStretches(contrast, fps, {threshold = 9, min = 0.25} = {}) {
	const out = [];
	let start = -1;
	for (let i = 0; i <= contrast.length; i++) {
		const empty = i < contrast.length && contrast[i] < threshold;
		if (empty && start < 0) start = i;
		if (!empty && start >= 0) {
			const t0 = start / fps;
			const t1 = i / fps;
			if (t1 - t0 >= min) out.push([t0, t1]);
			start = -1;
		}
	}
	return out;
}
