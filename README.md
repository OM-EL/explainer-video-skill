# explainer-video: a Claude Code skill for short explainer videos

A packaged method for making short narrated explainer videos (YouTube Shorts, Instagram Reels, TikTok) that hold
attention: how to pick a subject, research it, write the hook and the script, voice it, animate every idea on
the word that names it, check it, publish it, and learn from the numbers. It ships with a working starter
project (Remotion + React) so the same structure can be rebuilt in any new workspace.

![Contact sheet of the example video](docs/example-sheet.jpg)
*The bundled example (`microwave-inside`, 27.6 s): a belief overturned in the hook, a picture-first beat at 3–6 s,
the mechanism as pictures, a practical payoff, and a one-word A-or-B question that loops back to frame 0.
Automated review: PASS, one visual event every 1.0 s.*

## What's inside
```
.claude-plugin/              plugin + marketplace manifests
skills/explainer-video/
  SKILL.md                   the pipeline, its gates, and the 12 rules that matter most
  references/                subjects · research · hooks · script · voice · visual-system · animation-engine
                             review · publishing · feedback-loop · formats · evidence
  templates/LEARNINGS.md     the learning ledger for a new channel
  starter/                   the engine (word-cue timing, caption, camera, transitions), 30+ kit components,
                             tools (script, voice, heard, align, still, render, review, cover, watch, cut…),
                             metrics tools, and one complete example video with its voice and word timings
```

## Install
**As a plugin** (Claude Code):
```
/plugin marketplace add OM-EL/explainer-video-skill
/plugin install explainer-video@explainer-video-skill
```
**Or copy the skill** into a project (`.claude/skills/explainer-video/`) or your personal skills folder
(`~/.claude/skills/explainer-video/`).

## Start a new video workspace
1. Copy `skills/explainer-video/starter/` to a new folder and open it in Claude Code (or Codex / Cursor).
2. Say: *"Set up this video studio: read SETUP.md and do the whole setup for me."* It runs `npm install` and
   `npm run doctor -- --fix` (ffmpeg, whisper.cpp, a local draft voice, the render browser), asks who the channel
   is for, and renders the example as a smoke test.
3. Then: *"Make a short about why your phone dies in the cold."*

By hand:
```
npm install && npm run doctor -- --fix
npm run render -- microwave-inside --draft && npm run review -- microwave-inside --video draft.mp4
npm run new -- my-topic "Working title"      # then research → hooks → script → voice → align → scenes → review
npm run studio                               # scrub any video in Remotion Studio
```

## Requirements and licences
Node 18+, ffmpeg, whisper.cpp (word timing), Chrome headless (installed by Remotion). An acted voice needs an
ElevenLabs (or OpenAI / Fish) key in the project's `.env`; the bundled local voice (Kokoro) is for drafts.
Remotion is free for individuals and companies of up to 3 people (a company licence above that). Kokoro-82M:
Apache-2.0. whisper.cpp: MIT. Google Fonts: OFL. ElevenLabs' free plan is not for commercial use.

The evidence behind the rules (platform statements, research on sharing, and our own measurements) is cited
with links in `references/evidence.md` and `references/feedback-loop.md`. The measurements come from two small
channels over a few weeks: treat them as strong starting priors, and let your own numbers overrule them.
