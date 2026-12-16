# explainer-video: a Claude Code skill for short explainer videos

A packaged method for making short narrated explainer videos (YouTube Shorts, Instagram Reels, TikTok, and the
same videos at 4:5, 1:1 or 16:9 for feeds, YouTube long-form and the web) that hold attention: how to pick a subject, research it, write the hook and the script, voice it, animate every idea on
the word that names it, check it, publish it, and learn from the numbers. It ships with a working starter
project (Remotion + React) so the same structure can be rebuilt in any new workspace.

It was measured on two channels: an everyday-mechanisms channel, and a data channel that priced everyday things
in hours of work and ran as a daily scheduled job (learn from yesterday's numbers → make three → publish). The
second one's craft is in `money-in-hours.md` (picking the wage, the arithmetic, the number audit, pictures for
money and time) and `channel-operations.md` (the daily loop and what breaks when nobody is watching).

![Contact sheet of the example video](docs/example-sheet.jpg)
*The bundled example (`microwave-inside`, 27.6 s): a belief overturned in the hook, a picture-first beat at 3–6 s,
the mechanism as pictures, a practical payoff, and a one-word A-or-B question that loops back to frame 0.
Automated review: PASS, one visual event every 1.0 s.*

## What's inside
```
.claude-plugin/              plugin + marketplace manifests
skills/explainer-video/
  SKILL.md                   the pipeline, its gates, and the 13 rules that matter most
  references/                subjects · research · hooks · script · voice · visual-system · animation-engine
                             review · publishing · feedback-loop · formats · evidence
                             money-in-hours (data Shorts priced in work time) · channel-operations (daily runs)
  templates/                 LEARNINGS.md (the learning ledger) · IDEAS.md (the idea backlog)
  starter/                   the engine (word-cue timing, caption, camera, transitions, aspect ratios), 30+ kit components,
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

## Aspect ratios
Videos are designed at one aspect (9:16 by default) and render at any of four:
```
npm run render -- microwave-inside --aspect 16:9     # or 4:5, 1:1, a list (9:16,16:9) or all
npm run still  -- microwave-inside --aspect all --every 3 --sheet
```
| 9:16 | 4:5 | 1:1 | 16:9 |
|---|---|---|---|
| Shorts, Reels, TikTok | feed posts | LinkedIn, X, feeds | YouTube long-form, web |

Scenes drawn for one frame are fitted into another automatically (a blurred fill behind full-bleed scenes). In
16:9 the picture sits on the left and the words in a column on the right. A scene can name the region to keep
(`box`), or switch to its own layout for one aspect (`variants`, `useAspect()`).

![The same frame at 9:16, 4:5, 1:1 and 16:9](docs/aspects.jpg)
*One frame of the example at 9:16, 4:5, 1:1 and 16:9, from the same scene code.*

![The example at 16:9](docs/example-16x9.jpg)

## Requirements and licences
Node 18+, ffmpeg, whisper.cpp (word timing), Chrome headless (installed by Remotion). An acted voice needs an
ElevenLabs (or OpenAI / Fish) key in the project's `.env`; the bundled local voice (Kokoro) is for drafts.
