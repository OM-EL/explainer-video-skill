# explainer-video: a Claude Code skill for short explainer videos

**One sentence in, a finished explainer out.** Your agent researches the subject with a source for every fact,
writes the script to be said, voices it, then draws every scene as code on the word that names it. It checks its
own frames, and renders for Shorts, Reels and TikTok (9:16) or for feeds, YouTube and the web (4:5, 1:1, 16:9).
Nothing is filmed. It ships with a working Remotion starter, so the whole studio can be rebuilt in any workspace.

[![The product film: a subject becomes a researched, voiced, word-timed reel at four aspect ratios](docs/film.gif)](docs/film.mp4)

**▶ [Watch the 53-second film with sound](docs/film.mp4).** It is a composition in the starter, built at render
time from the example's own sources, script, voice, word timings, scenes and review (`npm run film`).

## Two finished examples
Both ship in the starter as complete projects: research, sources, script, voice, word timings and every scene as
code. Render them, change a word, and render again.

| [![Your microwave doesn't cook from the inside out](docs/example-microwave.gif)](docs/microwave-inside.mp4) | [![How Face ID knows it's you in the dark](docs/example-face-id.gif)](docs/face-id.mp4) |
|:---:|:---:|
| **Your microwave doesn't cook from the inside out** | **How Face ID knows it's you in the dark** |
| 27.6 s · 33 new pictures, one every 0.8 s | 87.7 s · 106 new pictures, one every 0.8 s |
| 22 facts from 21 sources · review PASS | 13 facts from 8 sources · review PASS |
| ▶ [watch with sound](docs/microwave-inside.mp4) | ▶ [watch with sound](docs/face-id.mp4) |

What they show is drawn in code, never pulled from stock: a microwave cavity lit from inside, a thermal camera on
the cut bowl, water molecules twisting 2,450,000,000 times a second, a 3D point-cloud face, the TrueDepth parts and
their infrared dots. Illustrative values are labelled on screen.

## A new picture on every word
![One sentence, six words, six pictures](docs/word-strip.jpg)
*One sentence, "Cut your leftovers open: hot edges, cold middle.", at the moment each word is said. The knife goes
in on "Cut", the front falls away on "open", the thermal camera wipes on with "hot", the edge reads 83 °C on
"edges", the middle reads −1.8 °C on "cold", and the cold core is outlined on "middle". Every cue is a word, never a
frame number, so a new voice take moves the pictures with it.*

## Every aspect from the same code
![The same moment at 9:16, 4:5, 1:1 and 16:9](docs/aspects.gif)
```
npm run render -- microwave-inside --aspect 16:9     # or 4:5, 1:1, a list (9:16,16:9) or all
npm run still  -- microwave-inside --aspect all --every 3 --sheet
```
| 9:16 | 4:5 | 1:1 | 16:9 |
|---|---|---|---|
| Shorts, Reels, TikTok | feed posts | LinkedIn, X, feeds | YouTube long-form, web |

A video is designed at one aspect (9:16 by default) and renders at all four. Scenes drawn for one frame are
fitted into another automatically, with a blurred fill behind full-bleed scenes. In 16:9 the picture sits on the
left and the words in a column on the right. A scene can name the region to keep (`box`), or switch to its own
layout for one aspect (`variants`, `useAspect()`).

![The example at 16:9](docs/example-16x9.jpg)

## How it is made
1. **Subject.** A question people have already felt. Hooks that name two clashing things the viewer has lived.
2. **Research.** `facts.md`: every claim with its exact quote and link. The script may only use what is there.
3. **Script.** Written to be said: five hooks scored, one idea per sentence, the key word last. One word per line
   is marked for the caption's box.
4. **Voice.** An acted voice (ElevenLabs, OpenAI or Fish, or a free local voice for drafts), checked word for word
   against the script and timed to the millisecond in `words.json`.
5. **Scenes as code.** React components in Remotion. Each picture enters on the word that names it, and the camera
   moves into one picture instead of cutting.
6. **Review.** `npm run review` measures the render: held pictures, empty stage, cadence, frame-0 brightness,
   black frames, voice splices, loudness, caption length. It writes contact sheets to look at before anything is
   called done.
7. **Publish and learn.** The cover, the post caption, and a metrics loop that turns each video into an experiment.

It was measured on two channels. One is an everyday-mechanisms channel. The other is a data channel that priced
everyday things in hours of work, made and published by a daily scheduled job: learn from yesterday's numbers,
make three, publish. The second one's craft is in `money-in-hours.md` (picking the wage, the arithmetic, the
number audit, pictures for money and time) and `channel-operations.md` (the daily loop and what breaks when nobody
is watching).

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
                             tools (script, voice, heard, align, still, render, review, cover, film, watch, cut…),
                             metrics tools, the product film, and two complete example videos with their voices and word timings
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
npm run film -- --reels microwave-inside,face-id    # the product film, from your own reels
```

## Requirements and licences
Node 18+, ffmpeg, whisper.cpp (word timing), Chrome headless (installed by Remotion). An acted voice needs an
ElevenLabs (or OpenAI / Fish) key in the project's `.env`; the bundled local voice (Kokoro) is for drafts.
Remotion is free for individuals and companies of up to three people; larger teams need its company licence.
