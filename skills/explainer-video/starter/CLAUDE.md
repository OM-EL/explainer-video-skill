# Standing rules for this video studio (read before every video)

This folder turns a coding agent into a short-form video studio. The headline format is the
**full-screen explainer**: no face, a voice, a word-by-word caption, and real things redrawn in code,
moving on the word that names them. Everything is code you keep: change a word and render again.

The full method lives in the `explainer-video` skill (SKILL.md + references/). This file is the short version.

## The five rules that separate a posted video from an "AI video"

1. **The voice is the clock.** Lock the script, make the voice, align it, *then* build pictures on its
   word times. Never time pictures first and squeeze a voice in.
2. **The picture changes on the word that names the thing**: not a beat before, not a beat after.
   Every cue is a word reference (`c.enter('grid')`), never a hard frame.
3. **Nothing sits still.** While the voice talks, something on screen is arriving or changing (aim:
   one visual event every 0.9–1.8 s; `npm run review` measures it). Frame 0 is already full and
   moving: no title card, no logo, no empty background.
4. **One idea per picture.** Each sentence gets one thing to look at. Never three labels and two arrows at once.
5. **Real things, redrawn, not shapes.** When the voice says "texting", show a messages thread, not
   a speech-bubble icon. Show the source as it is named (the paper, the label, the chart). Numbers are
   computed values that land on their spoken word.

## Non-negotiables

- **Facts:** every claim in a script has a source link and an exact quote in `facts.md`. No source →
  rewrite the line to what the source does say, or cut it. Mark illustrations and made-up data on
  screen ("Magnified illustration", "Values illustrative").
- **Script before scenes.** Once scenes exist, every script change is paid twice.
- **Stills before renders.** `npm run still -- <slug> --pages 3 --sheet`, look at the sheet, fix,
  then `npm run render -- <slug> --draft`, then `npm run review -- <slug> --video draft.mp4`.
- **Never say "done" without opening the review sheets** (`reels/<slug>/review/`). The agent cannot
  hear the video: the report checks length, loudness, held frames, splices and captions; you check
  that every picture lands on its word and nothing overlaps or is cut off.
- **Keep the caption zone clean** (top ~25 % of the frame). Scenes draw in the stage below it
  (`useStage()`); `bleed: true` on a scene opts out for full-bleed pictures.
- **Read memory first:** `context/audience.md`, `context/preferences.md`, `context/rejected.md`
  (fixes the user already turned down: never pitch them again), `LEARNINGS.md` (what the numbers
  say), and the active look in `looks/`. Write new preferences and rejections there.
- **Ask before money and before publishing** unless the user has said otherwise: paid voices and
  image/video generation cost money; posting publishes under the user's name.
- **Credit remakes:** an idea taken from another creator is credited in `caption.txt`. Never reuse
  another creator's footage, audio, artwork or script, and never clone a voice from their videos.

## Layout of a video folder (`reels/<slug>/`)

```
research.md   the question, why it travels, sources read, the angle chosen
facts.md      every fact with its exact quote and link (the script may only use these)
hooks.md      the hypothesis this video tests + five hooks scored with the six-question check
script.md     the words, as spoken, with [key] {emoji} | > say: markup   ← you edit this
plan.md       what each sentence shows, and on which word the picture changes
voice.mp3     the voice (npm run voice)
words.json    when every word is said, sentences, caption lines (npm run align)
scenes/*.tsx  every scene, as code, keyed to words; reel-specific drawings in scenes/props.tsx
reel.tsx      the scene list, sound cues, the look, cover options
caption.txt   the post caption (hook, 2–3 lines, the ending question, sources, ≤ 5 specific hashtags)
cover.jpg     the cover (npm run cover)
<slug>.mp4    the finished video (npm run render)
review/       stills, contact sheets, report.md
```

## Commands

```
npm run doctor                 check / fix the machine (--fix installs ffmpeg, whisper.cpp + model, local voice)
npm run new -- <slug> "Title"  scaffold a video folder
npm run script -- <slug>       script.md → script.txt, tts.txt, markup.json (word count, hook warning)
npm run voice -- <slug>        make the voice (looks/default.json; --provider kokoro|elevenlabs|openai|fish|say|file)
npm run heard -- <slug>        transcribe the take and list every word that differs from the script
npm run align -- <slug>        word times + caption lines → words.json
npm run still -- <slug> --pages 3 --sheet     stills of the video as it stands
npm run render -- <slug> --draft              30 fps half-size check
npm run review -- <slug> --video draft.mp4    the automated check + contact sheets (--draft --aspect 16:9 for that cut)
npm run render -- <slug>       final: 1080×1920, 60 fps, H.264 (--platform youtube for the YouTube cut)
npm run render -- <slug> --aspect 16:9        other frames: 4:5, 1:1, 16:9, a list or all → <slug>.16x9.mp4
npm run still -- <slug> --aspect all --every 3 --sheet   check how the scenes fit each aspect first
npm run cover -- <slug>        cover.jpg (--aspect 16:9 → cover.16x9.jpg, a YouTube thumbnail)
npm run make -- <slug>         script → voice → align → render → review in one go
npm run hours -- 98 --hourly 16.075 --wage-label "…"   a price in work time + the derived-math block for facts.md
python3 -I perf/tools/pubstats.py perf/snapshots/public/<date>.json --channel @handle   public numbers when Studio is signed out
npm run film -- --out ../../../docs/film.mp4 --gif --stills   the repo's product film (16:9, 60 fps) + README GIF + stills
npm run studio                 Remotion Studio (scrub the timeline, toggle safe zones)
npm run typecheck              must pass before any render
```

Examples to copy from:
- `reels/microwave-inside/` (27.6 s, one new picture every 0.8 s, review PASS at 9:16 and 16:9): belief-then-overturn
  hook, a lit oven seen through its door, a thermal camera on the cut bowl, lit 3D water molecules, hot spots seen from
  above, and a one-word A-or-B question that loops into frame 0.
- `reels/face-id/` (87.7 s, one every 0.8 s): the long form. Clash hook, "Imagine…" scene, mechanism with real parts
  (a 3D point-cloud face, the TrueDepth module, infrared dots), the numbers, a callback that flips the hook.

The product film (`src/film/`, composition `film`) shows the pipeline with one reel's real files:
facts.md, script.md, words.json, voice.mp3, reel.tsx and review/report.md, with the reel itself playing
live inside it. Nothing in it is typed in: `npm run film` re-reads those files into
`src/film/film.data.json` (and redoes the draft + review when they are older than the reel), so run it
again after a reel changes. `--hero <slug>` picks the reel it follows, `--reels a,b` the reels on the
"any subject" fan, `--fresh` forces the draft + review.
