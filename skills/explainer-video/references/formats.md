# Other formats on the same engine

All of them keep the core rules: the voice (or the beat) is the clock, pictures land on words, values are
computed, nothing sits still, frame 0 is full.

## Rotating Short formats (each day's videos from different formats)
| Format | What it is | What it did |
|---|---|---|
| **Myth overturned / hidden mechanism** | "Your <thing> <belief>. It isn't." then the picture-first truth | the breakout grammar |
| **Hidden bill (told as a gift)** | an open cost paid *for* the viewer every day; relief at the payoff | 3 of 3 above 69 % stayed, median ~9.9k views, all in the teen/school world with a named belief; outside it 56.7–60 %, and without a named belief 1.1–1.9k. The well runs dry after 3–4 in one world |
| **Live test on the viewer** | the viewer does something while it plays (find your blind spot) | the most saves + sends per 1k (8.6) |
| **Price / claim check** | a live two-camp claim checked with official numbers, a point for each side | 3.79 shares per 1k against ≤ 0.31 for every other family, from n = 2; a third got 1 comment on 2.6k |
| **Ranked countdown** | 5 → 1 | the only video past 100 % viewed (290 %), but that was one 45-s pilot with 103 views and 20.8 % stayed: untested |
| **What's inside** | the hidden value inside something the viewer owns, told as a chain | best completion (~90 %) |
| **Your own time** | the viewer's time made concrete + a self-disclosure question | the best subscriber rate (0.47 per 1k, on about 3 subscribers); its one fair test was an own-habit bill and got 865 views |
| **News explainer** | a famous name + a new result, within 24 h | best stayed %, search and saves |
| **Series part N** | stands alone, badge on the cover, the next part named in the caption | no evidence either way; keep each part self-contained |
| **Money in hours** | a price turned into work time, as the payoff | as the hook it was the worst family (median 48.1 %, 393 views); as the reveal 55–59 %. See `money-in-hours.md` |

Rotation: each day's videos from different formats, and at most one from the same audience world (school, a
hobby, a job), so they don't compete for the same test pool.

## Deep explainer (45–120 s)
The 8-beat structure in script.md. Best for news with search demand and for subjects a Short already proved.
Answer at 75–85 %, bonus facts before it as new questions, a story middle.

## Long-form (6–12 min, 16:9)
- On YouTube, only long-form watch time counts toward the hours route of monetisation; Shorts views count only as
  engaged views without loops. A weekly deep dive on a topic a Short already proved, linked from the Shorts
  ("Related video", needs a verified channel), turns the Shorts into trailers.
- **It's the subscriber lever.** Every dataset that splits formats finds long-form converts more subscribers per
  view than Shorts (1.3× to ~10×), and Shorts-feed watch time never counts toward the hours route (from 1 Feb 2027,
  8,000 hours in 365 days or 20 M Shorts views in 90 days, plus 1,000 subscribers). Shorts that hold back part of
  the answer and link to the long video moved 6–9 % of its views; Shorts that resolved everything, under 1 %
  (evidence.md Part 3).
- Same engine at 16:9: `aspect: '16:9'` in reel.tsx (scenes drawn for 1920×1080, picture left, words in a
  right-hand column), chapters instead of a single question, and a thumbnail matters again
  (`npm run cover -- <slug> --aspect 16:9`: the picture on the left, the title on the right).
- Cutting Shorts from it: render the same reel with `--aspect 9:16`. Its scenes are fitted into the vertical
  stage, or use per-aspect `variants`. A Short still needs its own hook in the first 2 s, so cut a section that
  opens on a question, not the middle of a chapter.
- Going the other way (a Short that worked → a feed post or a landscape version): `--aspect 4:5` or `1:1` for
  feed posts (LinkedIn, X, Facebook), `--aspect 16:9` for a website or a deck. Look at the stills first
  (`npm run still -- <slug> --aspect 16:9 --every 3 --sheet`) and give scenes a `box` where the picture is small.

## Lit-3D Shorts
Physical scale stories (coins, stacks, fields, buildings) as true-scale lit 3D: see the variant in
animation-engine.md. Navy/gold or daylight scenes, a constant camera creep, scene cuts in voice gaps, readouts
pinned to 3D points, one signature moment at the payoff.

## Product demo film (16:9 or 9:16, 20–45 s)
1. **One claim** the film must prove; access (URL, repo, app, design, recording); where it plays.
2. **Capture the brand:** `node tools/capture.mjs <url> <slug> --paths /,/pricing` → screenshots +
   `brand.suggest.json` (colours, fonts, logo candidates) → `brand.json`.
3. **Story: "X becomes Y, then Z"**, three beats, each with a two-tone headline ("Start watching → Get the alert →
   See the match"). Open on the product's own surface already moving; end on an end card (logo, claim, one CTA, URL).
4. **Timing:** with a voiceover, a 70–110-word script (calm, 100–150 wpm) through script/voice/align; without,
   `beats.md` (`2.4 | Finance roles. Found for you.`) and `node tools/beats.mjs <slug> --look film`.
5. **Build the UI as code** (never pasted screenshots): `format: 'film'`, the brand mapped to a look, single
   pieces of the app pulled out large (a search field typing, a toggle switching, a row highlighting). Kit:
   `Headline`, `SearchField`, `Toggle`, `DataTable`, `EndCard` + devices. Body text ≥ 28 px; made-up data labelled
   "Illustrative data". Calmer pace: an event every 1.5–3 s.

## Talking head (the creator's own take)
1. `npm run new -- <slug>`, put the take at `reels/<slug>/take.mp4`, `node tools/cut.mjs <slug>`: removes fillers,
   abandoned retakes and silences over the gap while keeping every word whole. Show `edit.md` (before → after,
   every kept segment) and **wait for approval** before anything else.
2. `format: 'talking-head'`, `voice: null`, the take as the `base` track (`TakeTrack` with `cuts` and layouts
   `split` / `full` / `visual` switched on words), `looks/talking-head.json` captions (bold uppercase, 1–2 words,
   lower third, current word yellow).
3. A real visual on every idea, about one every 3 s, as cards above the head or a split screen; never cover the face.

## Studying a reference video
`node tools/watch.mjs <url-or-file> --name <short>` (needs yt-dlp for links) → `context/refs/<name>/`: a hook strip
(first 10 s at 2 fps), contact sheets, word-timed transcript, cut list, and `study.md` (duration, wpm,
picture-change rate). Study in this order: frame 0 and the first 3 s; then each sheet with the transcript,
measuring (pixels, seconds), not describing; then compare its pace and change rate with yours. Turn a caption or
colour style into a new `looks/<name>.json`; turn a structure into `context/formats/<name>.md`; turn an idea into
a fresh, researched, credited remake. **Never reuse the reference's footage, audio, artwork or script.**

## The look (one per channel)
`looks/default.json`: caption (size 64, y 0.19, line ≤ 19 chars, weights, colours, key box, blur, uppercase,
emoji), fonts, dark/light palettes, layout (stage top/bottom, margins), voice defaults, motion (lead 0.05 s,
enter 0.22 s, exit 0.12 s, drift). Change values → stills of a few pages → compare → save. Keep caption contrast
≥ 7:1 and the key box visible on both themes. Write the user's choices into `context/preferences.md`.
