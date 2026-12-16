// The real artifacts of a reel, read from its folder (nothing is typed in): used by the film and the site.
import fs from 'node:fs';
import path from 'node:path';
import {REELS, ROOT, readJSON} from './common.mjs';

export function listFiles(dir) {
	return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(tsx?|jsx?)$/.test(f)).map((f) => path.join(dir, f)) : [];
}

export function read(p) {
	return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
}

/** SKILL.md + the plugin manifests (present in the skill repo; a copied workspace falls back to the skill name). */
export function skillMeta() {
	const skillMd = read(path.join(ROOT, '..', 'SKILL.md'));
	const fm = skillMd.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
	const name = fm.match(/^name:\s*(.+)$/m)?.[1].trim() ?? 'explainer-video';
	const description = fm.match(/^description:\s*(.+)$/m)?.[1].trim() ?? '';
	const manifest = path.join(ROOT, '..', '..', '..', '.claude-plugin');
	const plugin = readJSON(path.join(manifest, 'plugin.json'), null);
	const market = readJSON(path.join(manifest, 'marketplace.json'), null);
	return {
		name,
		description,
		install: plugin && market ? `/plugin install ${plugin.name}@${market.name}` : null,
		repo: market?.name ?? null,
	};
}

export function reelData(slug) {
	const dir = path.join(REELS, slug);
	return {
		question: question(read(path.join(dir, 'research.md'))),
		...facts(read(path.join(dir, 'facts.md'))),
		script: script(read(path.join(dir, 'script.md'))),
		review: review(read(path.join(dir, 'review', 'report.md'))),
		code: code(dir),
	};
}

/** research.md → the viewer's question (the first quoted sentence under "## The question"). */
export function question(md) {
	const sec = md.split(/^## /m).find((s) => /^the question/i.test(s));
	const m = sec?.match(/[“"]([^”"]{12,200})[”"]/);
	return m ? m[1].trim() : null;
}

/**
 * facts.md → every source linked from the fact table (title, publisher, domain) and the number of facts.
 * The Source cell holds the link itself, or a key into a list above the table
 * ("- **W**: Author, "Title", venue: https://…"), and the cell then reads "W" or "W, A".
 */
export function facts(md) {
	const rows = md.split("\n").filter((l) => /^\|\s*F?\d+\s*\|/.test(l)); // "| F1 |" or "| 1 |"
	const keyed = {};
	for (const item of md.replace(/\n[ \t]+(?=\S)/g, ' ').split('\n')) {
		const m = item.match(/^\s*[-*]\s+\*\*([A-Za-z]\w{0,3})\*\*\s*:\s*(.+)$/);
		if (m && /https?:\/\//.test(m[2])) keyed[m[1]] = m[2].trim();
	}
	const sources = [];
	const seen = new Set();
	const clean = (s) => s.replace(/\*\*|⚠️?|`/g, '').replace(/\s+/g, ' ').trim();
	for (const row of rows) {
		const cells = row.split(/(?<!\\)\|/).map((c) => c.trim());
		const [, id, claim, , cell] = cells;
		const src = /https?:\/\//.test(cell ?? '') ? cell : (cell ?? '').split(/[\s,;&+·/]+/).map((k) => keyed[k.replace(/\W/g, '')]).filter(Boolean).join(' · ');
		for (const seg of (src ?? '').split(' · ')) {
			const url = seg.match(/https?:\/\/[^\s)]+/)?.[0]?.replace(/[.,;]+$/, '');
			if (!url || seen.has(url)) continue;
			seen.add(url);
			const before = seg.slice(0, seg.indexOf(url));
			const t = before.match(/[“"]([^”"]+)[”"]|\*([^*]+)\*/);
			let title = t ? (t[1] ?? t[2]).trim() : '';
			let org = before.split(/,|:\s*$/)[0].replace(/\(.*$/, '').trim();
			if (!title) [title, org] = [org, ''];
			if (org === title || org.includes('"')) org = '';
			let domain = '';
			try {
				domain = new URL(url).hostname.replace(/^www\./, '');
			} catch {}
			sources.push({domain, title: title.replace(/[.,:;]+$/, ''), org, fact: id, claim: clean(claim)});
		}
	}
	return {sources, facts: rows.length};
}

/** script.md → its spoken lines, the [key] word markers kept (they become the boxed caption words). */
export function script(md) {
	const body = md.replace(/^---\n[\s\S]*?\n---\n/, '');
	return body
		.split('\n')
		.filter((l) => l.trim() && !l.trim().startsWith('>') && !l.trim().startsWith('#'))
		.map((l) => l.replace(/\{[^}]*\}/g, '').replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim())
		.filter(Boolean);
}

/** review/report.md → its check lines (✔ ! ✖ •) and the verdict. */
export function review(md) {
	if (!md) return null;
	const block = md.match(/```\n([\s\S]*?)\n```/)?.[1] ?? '';
	const level = {'✔': 'pass', '!': 'warn', '✖': 'fail', '•': 'info'};
	const lines = block
		.split('\n')
		.map((l) => {
			const m = l.match(/^([✔!✖•])\s+(frame 0|\S+)\s+(.*)$/);
			return m ? {level: level[m[1]], check: m[2], msg: m[3].trim()} : null;
		})
		.filter(Boolean);
	const verdict = md.match(/^\*\*(.+)\*\*\s*$/m)?.[1] ?? '';
	const file = md.match(/^`([^`]+)`/m)?.[1] ?? '';
	return {file, lines, verdict};
}

/** reel.tsx + scenes/ → lines of code and the scene list as written ({from: 'word', component: Scene, …}). */
export function code(dir) {
	const files = [path.join(dir, 'reel.tsx'), ...listFiles(path.join(dir, 'scenes'))].filter((f) => fs.existsSync(f));
	const lines = files.reduce((n, f) => n + read(f).split('\n').length, 0);
	const src = read(path.join(dir, 'reel.tsx'));
	const list = src.slice(Math.max(0, src.search(/\bscenes:\s*\[/)));
	const scenes = [];
	for (const l of list.split('\n').slice(1)) {
		if (/^\s*\]/.test(l)) break;
		const from = l.match(/\bfrom:\s*('(?:[^'\\]|\\.)*'|"[^"]*"|\d+)/)?.[1];
		const component = l.match(/\bcomponent:\s*(\w+)/)?.[1];
		if (from && component) scenes.push({from, component, transition: l.match(/\btransition:\s*'(\w+)'/)?.[1] ?? null});
	}
	return {files: files.length, lines, scenes};
}
