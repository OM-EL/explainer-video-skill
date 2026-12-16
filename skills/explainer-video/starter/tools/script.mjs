#!/usr/bin/env node
// script.md  →  script.txt (the words, as spoken and captioned)
//              tts.txt    (what the voice is sent: pronunciations applied)
//              markup.json (key words, emoji, page breaks — merged into words.json by align)
//
// Markup inside script.md (write the script to be SAID):
//   [word]        the boxed key word of its caption line (one per line, the word the sentence hangs on)
//   {📱}          emoji drawn in the caption before the next word
//   |             force a new caption line here
//   > say: Kocienda = Koh-CHEN-dah      pronunciation, applied to tts.txt only
//   front matter: --- title: … ---
import fs from 'node:fs';
import path from 'node:path';
import {args, die, ok, reelDir, writeJSON} from './lib/common.mjs';

export function parseScript(src) {
	let body = src.replace(/\r\n/g, '\n');
	const meta = {};
	const fm = body.match(/^---\n([\s\S]*?)\n---\n?/);
	if (fm) {
		for (const line of fm[1].split('\n')) {
			const m = line.match(/^\s*([a-zA-Z_]+)\s*:\s*(.*)$/);
			if (m) meta[m[1]] = m[2].trim();
		}
		body = body.slice(fm[0].length);
	}
	const say = [];
	const lines = [];
	for (const line of body.split('\n')) {
		const m = line.match(/^\s*>\s*say:\s*(.+?)\s*=\s*(.+?)\s*$/i);
		if (m) say.push([m[1], m[2]]);
		else if (/^\s*(#|<!--)/.test(line)) continue; // headings / comments are notes, not spoken
		else lines.push(line);
	}
	const text = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

	// tokenise, keeping markup attached to words
	const tokens = [];
	let pendingEmoji = null;
	let pendingBreak = false;
	const re = /\{([^}]+)\}|\||\[([^\]]+)\]|(\S+)/g;
	let m;
	let paraBreaks = new Set();
	// mark paragraph starts so the pager can break there
	let idx = 0;
	for (const para of text.split(/\n\s*\n/)) {
		const local = [];
		while ((m = re.exec(para))) {
			if (m[1]) pendingEmoji = m[1].trim();
			else if (m[0] === '|') pendingBreak = true;
			else {
				const raw = m[2] ?? m[3];
				const isKey = m[2] !== undefined;
				// a bracket may hold punctuation after it: "[keyboard]," → handled by the next \S+ chunk
				for (const [k, piece] of raw.split(/\s+/).entries()) {
					if (!piece) continue;
					local.push({text: piece, key: isKey && k === raw.split(/\s+/).length - 1, emoji: k === 0 ? pendingEmoji : null, br: k === 0 ? pendingBreak : false});
					pendingEmoji = null;
					pendingBreak = false;
				}
			}
		}
		re.lastIndex = 0;
		if (local.length) {
			local[0].para = true;
			tokens.push(...local);
			idx += local.length;
		}
	}
	// glue punctuation that followed a bracket: "[keyboard]" + "," → "keyboard,"
	const merged = [];
	for (const t of tokens) {
		if (/^[,.;:!?)"'”’]+$/.test(t.text) && merged.length) merged[merged.length - 1].text += t.text;
		else merged.push(t);
	}
	const spoken = merged.map((t) => t.text).join(' ');
	let tts = text
		.replace(/\{[^}]+\}/g, '')
		.replace(/\s\|\s?/g, ' ')
		.replace(/\[([^\]]+)\]/g, '$1')
		.replace(/[ \t]+/g, ' ');
	for (const [from, to] of say) tts = tts.replace(new RegExp(`(?<![\\w-])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, 'g'), to);
	return {meta, tokens: merged.map((t) => ({...t, para: !!t.para})), spoken, tts: tts.trim(), say};
}

if (import.meta.url === `file://${process.argv[1]}`) {
	const {pos} = args();
	const dir = reelDir(pos[0]);
	const file = path.join(dir, 'script.md');
	if (!fs.existsSync(file)) die(`No script.md in ${dir}`);
	const r = parseScript(fs.readFileSync(file, 'utf8'));
	fs.writeFileSync(path.join(dir, 'script.txt'), r.spoken + '\n');
	fs.writeFileSync(path.join(dir, 'tts.txt'), r.tts + '\n');
	writeJSON(path.join(dir, 'markup.json'), {meta: r.meta, tokens: r.tokens, say: r.say});
	const words = r.tokens.length;
	const keys = r.tokens.filter((t) => t.key).length;
	const chars = r.tts.length;
	ok(`script: ${words} words, ${keys} key words, ${chars} characters (≈ ${(words / 3.5).toFixed(0)} s at a reel pace)`);
	const hookEnd = r.spoken.search(/[?.!](\s|$)/);
	const hook = r.spoken.slice(0, hookEnd + 1);
	const hookWords = hook.split(/\s+/).length;
	if (hookWords > 30) console.log(`! first sentence is ${hookWords} words — hooks that worked were 10–27 words, said in one breath`);
}
