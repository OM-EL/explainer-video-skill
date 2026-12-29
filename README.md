<p align="center"><a href="https://om-el.github.io/explainer-video-skill/"><img src="docs/banner.jpg" width="100%" alt="explainer-video: one sentence in, a finished explainer out. A Claude Code skill, with frames from three example reels"></a></p>

# explainer-video: a Claude Code skill for short explainer videos

**One sentence in, a finished explainer out.** Your agent researches the subject with a source for every fact,
writes the script to be said, voices it, then draws every scene as code on the word that names it. It checks its
own frames, and renders for Shorts, Reels and TikTok (9:16) or for feeds, YouTube and the web (4:5, 1:1, 16:9).
Nothing is filmed. It ships with a working Remotion starter, so the whole studio can be rebuilt in any workspace.

**[See it on the project page](https://om-el.github.io/explainer-video-skill/)**: a one-minute film of how a video
is made, the views of the 3D Shorts below, one reel playing beside its timed script, the building blocks and the
install line.

[![How Face ID knows it's you in the dark: a point-cloud face, infrared dots, a depth map](docs/example-face-id.gif)](https://om-el.github.io/explainer-video-skill/)

**How Face ID knows it's you in the dark**: 85 s, 99 new pictures (one every 0.9 s), 13 facts from 8 sources,
review PASS. ▶ [Watch it with sound](site/media/face-id.9x16.mp4). Everything in it is drawn in code: a 3D point-cloud
face, the TrueDepth parts on leader lines, infrared dots bending around a nose, a depth map that turns, the Secure
Enclave, one-in-a-million odds drawn as a crowd. Illustrative values are labelled on screen.

Two more ship beside it. **How Shazam finds your song in a noisy bar** (90 s, 17 facts from the 2003 paper and
Apple, review PASS): the bar's sound becomes a spectrogram, the spectrogram a star map, pairs of stars become numbers,
and the right song's matches line up on one diagonal. ▶ [Watch it](site/media/shazam.9x16.mp4). **Why GPS clocks are
set wrong on purpose** (93 s, 14 facts from 8 sources, review PASS): a signal heard 0.07 s late becomes a distance,
spheres around the satellites cross down to two points, speed slows the clocks and weaker gravity speeds them up,
and the 1977 test satellite ran with its correction switched off for 20 days. ▶ [Watch it](site/media/gps-clocks.9x16.mp4).

Each example ships in the starter as a complete project: research, sources, script, voice, word timings and every
scene as code. Render one, change a word, and render again.

## Three example reels, frame by frame

<table>
<tr>
<td align="center" width="33%"><a href="site/media/face-id.9x16.mp4"><img src="docs/example-face-id.gif" width="260" alt="Face ID: a point-cloud face and the phone in the dark"></a><br><b>Face ID</b><br>invisible dots become a depth map</td>
<td align="center" width="33%"><a href="site/media/shazam.9x16.mp4"><img src="docs/example-shazam.gif" width="260" alt="Shazam: scattered stars resolving into one diagonal line"></a><br><b>Shazam</b><br>stars in the song and the clip line up on one diagonal</td>
<td align="center" width="33%"><a href="site/media/gps-clocks.9x16.mp4"><img src="docs/example-gps-clocks.gif" width="260" alt="GPS clocks: spheres around satellites crossing at two points"></a><br><b>GPS clocks</b><br>spheres around satellites cross at two points</td>
</tr>
</table>

Under each frame is the sentence being said at that moment, read from the reel's `words.json`. The caption's highlighted
word and the picture that lands with it come from the same timing. Click a strip to watch the reel with sound.

[![Face ID, six frames with the spoken line under each](docs/strip-face-id.jpg)](site/media/face-id.9x16.mp4)
[![Shazam, six frames with the spoken line under each](docs/strip-shazam.jpg)](site/media/shazam.9x16.mp4)
[![GPS clocks, six frames with the spoken line under each](docs/strip-gps-clocks.jpg)](site/media/gps-clocks.9x16.mp4)

## The same method in 3D
[![Eight 3D data Shorts: a phone's circuit board, thirteen years of desks, cables on a globe, 500,000 school buses, a shower of gold light, ranked podiums, a snowy town, the Earth wrapped in water mains](site/media/wall.jpg)](https://om-el.github.io/explainer-video-skill/#shorts)

A daily data-Shorts channel made its videos with the skill's lit-3D variant: the same script, voice and word
timings, with every scene a lit 3D set (React Three Fiber through `@remotion/three`; the settings that held are in
`references/animation-engine.md`). The four most watched had 9,153 to 13,700 views within a week of posting, and
viewers watched 82–95 % of each on average. ▶ [Watch them with sound](https://om-el.github.io/explainer-video-skill/#shorts).

## Every aspect from the same code
[![One reel rendered at 9:16, 4:5, 1:1 and 16:9](docs/aspects.jpg)](site/media/face-id.16x9.mp4)

```
npm run render -- face-id --aspect 16:9     # or 4:5, 1:1, a list (9:16,16:9) or all
npm run still  -- face-id --aspect all --every 3 --sheet
```
| 9:16 | 4:5 | 1:1 | 16:9 |
|---|---|---|---|
| Shorts, Reels, TikTok | feed posts | LinkedIn, X, feeds | YouTube long-form, web |

A video is designed at one aspect (9:16 by default) and renders at all four. Scenes drawn for one frame are
fitted into another automatically, with a blurred fill behind full-bleed scenes. In 16:9 the picture sits on the
left and the words in a column on the right. A scene can name the region to keep (`box`), or switch to its own
layout for one aspect (`variants`, `useAspect()`).

## How it is made
[![How a video is made: the subject, the sources read, the script, every word timed, the scenes as code, every frame shape, the review, any subject](docs/how-it-is-made.gif)](https://om-el.github.io/explainer-video-skill/#film)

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
npm run render -- face-id --draft && npm run review -- face-id --video draft.mp4
npm run new -- my-topic "Working title"      # then research → hooks → script → voice → align → scenes → review
npm run studio                               # scrub any video in Remotion Studio
npm run film -- --reels face-id              # the product film, from your own reels
npm run site -- --reels face-id --out ../site # a web page of your reels (GitHub Pages)
```

## Requirements and licences
Node 18+, ffmpeg, whisper.cpp (word timing), Chrome headless (installed by Remotion). An acted voice needs an
ElevenLabs (or OpenAI / Fish) key in the project's `.env`; the bundled local voice (Kokoro) is for drafts.
Remotion is free for individuals and companies of up to three people; larger teams need its company licence.

The skill, the starter and the examples in this repository are released under the [MIT licence](LICENSE). Remotion, ElevenLabs and the other
services the starter calls have their own terms.

---

<div align="center">

<img src="docs/logo.png" width="72" alt="explainer-video logo"><br>

Made by **[Omar El Hachimi](https://omarelhachimi.com/)**, freelance software and AI engineer in Paris.<br>
[More of my work](https://omarelhachimi.com/projects/) · [Claude Code consulting](https://omarelhachimi.com/claude-code-consultant/) · Also by me: [mckinsey-style-interactive-slides](https://github.com/OM-EL/mckinsey-style-interactive-slides), a skill that turns an idea into an interactive deck.

</div>
