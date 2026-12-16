#!/usr/bin/env node
// Scaffold reels/<slug>/ with the files every reel keeps.
//   node tools/new-reel.mjs <slug> "Working title"
import fs from 'node:fs';
import path from 'node:path';
import {args, die, ok, reelDir} from './lib/common.mjs';

const {pos} = args();
const slug = pos[0];
const title = pos[1] ?? slug.replace(/-/g, ' ');
const dir = reelDir(slug);
if (fs.existsSync(path.join(dir, 'script.md'))) die(`reels/${slug} already exists`);
fs.mkdirSync(path.join(dir, 'scenes'), {recursive: true});
const files = {
	'research.md': `# Research — ${title}\n\n## The question viewers have felt and never had answered\n\n## Why it travels (crowd size, the belief it overturns, who sends it to whom)\n\n## Sources read (primary first)\n- \n\n## Conflicts kept\n\n## Angle chosen\n`,
	'facts.md': `# Facts — every claim the script may use\n\n| # | Fact (as the script will say it) | Exact supporting quote / how computed | Source URL | Read on |\n|---|---|---|---|---|\n| F1 |  |  |  |  |\n\nRules: no link → not in the script. Numbers keep units and dates. "Inspired by" ≠ "came from". ⚠ = not fully supported: find a source or cut it.\n`,
	'hooks.md': `# Hooks\n\n**Tests (one hypothesis from LEARNINGS.md):** …  Success = …\n\nFive shapes, scored with the six-question check (one breath · viewer in it · two things clash · lived, not imagined · starts with the claim · frame 0 shows it).\n\n| # | Hook | Shape | Score /6 |\n|---|---|---|---|\n| 1 |  | belief stated, then overturned ("Your ___ <belief>. It isn't.") |  |\n| 2 |  | hidden action happening right now |  |\n| 3 |  | claim you can check in your hand |  |\n| 4 |  | common advice knocked down |  |\n| 5 |  | famous name, unexpected act / news peg |  |\n\n**Chosen:** # — because …\n`,
	'script.md': `---\ntitle: ${title}\ncover_at: 1.2\n---\n> say: Word = how to say it\n\nYour [thing] does what you believe. It [isn't].\n\nA picture-first line that raises the stakes (no "Because…" yet).\n\nThe mechanism, one idea per sentence, the word that matters [last].\n\nThe payoff: relief or something to try today.\n\nA or B: which are [you]?\n`,
	'plan.md': `# Plan — what each sentence shows, and on which word it changes\n\n| S | Sentence (word times) | Archetype · theme | Picture changes on |\n|---|---|---|---|\n| 1 |  |  | frame 0: … · word → what arrives |\n`,
	'caption.txt': `${title}\n\n…\n\nA or B: which are you?\n\nSources: …\n\n#specific #tags #max5\n`,
	'reel.tsx': `import {defineReel} from '../../src/engine';\nimport type {Sfx, Timeline} from '../../src/engine';\nimport voice from './voice.mp3';\nimport words from './words.json';\nimport {Scene1} from './scenes/scene1';\n\n// subtle sound under the voice (0.14–0.35), resolved word by word in order: {at: 'word', src: whoosh, volume: 0.18}\nconst sfx: Sfx[] = [];\n\nexport default defineReel({\n\tslug: '${slug}',\n\ttitle: ${JSON.stringify(title)},\n\ttimeline: words as unknown as Timeline,\n\tvoice,\n\tsfx,\n\tscenes: [{from: 0, component: Scene1, theme: 'dark', note: 'frame 0: the hook\\'s two clashing things, already moving'}],\n});\n`,
	'scenes/scene1.tsx': `import React from 'react';\nimport {Camera, Chip, useCue} from '../../../src/engine';\n\n/** Replace me: the hook's two clashing things, on screen at frame 0, moving. */\nexport const Scene1: React.FC = () => {\n\tconst c = useCue();\n\treturn (\n\t\t<Camera>\n\t\t\t<div style={{position: 'absolute', left: 0, right: 0, top: 900, display: 'flex', justifyContent: 'center', ...c.enter(0, 'pop')}}>\n\t\t\t\t<Chip size={48}>replace me</Chip>\n\t\t\t</div>\n\t\t</Camera>\n\t);\n};\n`,
};
for (const [f, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), body);
ok(`reels/${slug}/ created — next: research.md → facts.md → hooks.md → script.md, then npm run script -- ${slug}`);
