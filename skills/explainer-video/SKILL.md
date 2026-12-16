---
name: explainer-video
description: Make short narrated explainer videos (YouTube Shorts, Instagram Reels, TikTok; 25–120 s, 9:16, also rendered at 4:5, 1:1 or 16:9 for feeds, YouTube long-form and the web) that hold attention, from subject to posted video to performance analysis. Covers choosing a subject and angle, fact-checked research, hooks and the first 8 seconds, scripts written to be said, an acted voice with word timings, a motion-design system where every picture lands on the word that names it, animating scenes as code (Remotion + React, starter project included), automated review, publishing rules, and the metrics loop that turns each video into an experiment. Use for "make a reel/short/TikTok about X", "explain X in a video", "write hooks/a script for a short", "animate this explanation", "why did this short flop / how is it performing", or to set up a faceless explainer channel.
---

# Explainer videos: subject in, finished short out, numbers back in

The format: a full-screen vertical explainer. No face (optional), an acted voice, a word-by-word caption, and
real things redrawn in code, moving **on the word that names them**. The same reel renders at 4:5, 1:1 and 16:9
(`--aspect`); see "Other aspect ratios" in `references/animation-engine.md`. One surprising question about something
the viewer already owns or believes, answered on screen. Everything is code you keep: change a word, render again.

This skill packages a method that was built and measured on real channels (≈ 60 Shorts across two channels,
Nov–Dec 2026: an everyday-mechanisms channel and a data channel that priced things in hours of work), plus a
starter project. The numbers behind every rule are in `references/`, with how strong each one is.

## Files in this skill
| Path | What it holds |
|---|---|
| `references/subjects.md` | choosing the subject and angle; timing pegs; what fails |
| `references/research.md` | primary sources, facts.md with exact quotes, computed values, honesty labels |
| `references/hooks.md` | the hook grammar that broke out, five shapes + the six-question check, frame 0, the first 8 s |
| `references/script.md` | Short vs deep formats, beat structures, endings, the shareability checklist, writing for the ear, markup |
| `references/voice.md` | choosing and directing a voice, pace, cutting pauses only in measured silence, alignment, sound |
| `references/visual-system.md` | frame layout, caption spec, palette, motion grammar, cadence, camera, scene archetypes, anti-generic checklist |
| `references/animation-engine.md` | how scenes are built as code: words.json, `useCue`, `Camera`, the kit, rendering, a 3D variant |
| `references/review.md` | stills → draft → automated review → contact sheets; the quality gate; feedback memory |
| `references/publishing.md` | captions, titles, covers, platform rules, cadence and upload limits, upload automation notes |
| `references/feedback-loop.md` | the metrics (stayed %, % viewed, S×V), when to read them, retention curves, the hypothesis ledger, priors P1–P20 and how strong each is |
| `references/formats.md` | rotating Short formats, deep explainer, long-form, lit 3D, product film, talking head, studying a reference |
| `references/evidence.md` | platform statements, research on sharing, and what turns Shorts viewers into subscribers, with links |
| `references/money-in-hours.md` | data Shorts that price things in work time: picking the wage, the arithmetic, the number audit, pictures for money and time, format results |
| `references/channel-operations.md` | running a channel day after day: the daily loop, preflight, parallel builders, the failure table, the queue, working with the owner |
| `templates/LEARNINGS.md` | the learning ledger for a new channel |
| `templates/IDEAS.md` | the idea backlog: columns, statuses, conditions, picking by constraint |
| `starter/` | a working Remotion project: engine, 30+ kit components, tools (voice, align, stills, render, review, cover, film), two example videos (27.6 s and 87.7 s) and a product film |

## Set up a new workspace (once)
1. Copy `starter/` into the new project folder (everything in it; skip `node_modules` if present).
2. In that folder: `npm install`, then `npm run doctor -- --fix` (ffmpeg, whisper.cpp + model, local draft voice,
   render browser). Follow `starter/SETUP.md`: one question about the audience, the voice key in `.env` (the user
   pastes it; never ask for it in chat or print it), a smoke test (`npm run render -- microwave-inside --draft` then
   `npm run review -- microwave-inside --video draft.mp4` should PASS).
3. Copy `templates/LEARNINGS.md` and `templates/IDEAS.md` to the project root; fill `context/audience.md`.
   Running a channel every day (or on a schedule)? Read `references/channel-operations.md` first.
`starter/CLAUDE.md` holds the standing rules and commands for every later session in that folder.

## The pipeline (each step has a gate)
0. **Start.** Read `context/` (audience, preferences, rejected), `LEARNINGS.md` and the active look. Pick the ONE
   hypothesis this video tests. `npm run new -- <slug> "<working title>"`. If the user supplied their own words,
   they are the script as written.
1. **Subject → research.md, facts.md** (subjects.md, research.md). One question the viewer has felt; the belief
   and its contradiction written down; every fact with its exact quote and URL. *Gate: no link, not in the script.*
2. **Hooks → hooks.md** (hooks.md). Five shapes, six-question check, the hypothesis and its success bar on top.
3. **Script → script.md** (script.md). Short by default: 25–35 s, 70–110 words, hook → picture-first turn →
   chain → payoff at 60–75 % → one twist → one-word A-or-B question that loops to frame 0. `npm run script`.
   *Gate: lock the script before any scene exists.*
4. **Voice → voice.mp3, words.json** (voice.md). `npm run voice`, `npm run heard` (the take says the script),
   `npm run align` (≥ 85 % words matched). 195–220 wpm, −14 LUFS.
5. **Plan → plan.md.** One row per sentence: the archetype, the theme chapter, and the **exact words** where the
   picture changes (2–6 changes per sentence).
6. **Scenes → scenes/*.tsx, reel.tsx** (visual-system.md, animation-engine.md). Cues are word refs, never frames.
   `npm run typecheck`.
7. **Review** (review.md). Stills sheet → fix → draft → `npm run review` → open every sheet. *Gate: PASS (or
   justified warnings), frame-0 luma ≥ 60, quality score ≥ 8/10.*
8. **Final.** `npm run render -- <slug>` (+ `--platform youtube`; `--aspect 4:5|1:1|16:9|all` for other places,
   publishing.md has which aspect goes where), `npm run cover`, `caption.txt`, then publish per
   the user's standing instruction (publishing.md) and log it in `perf/reels.json`.
9. **Read the numbers** at ~5 h, 24 h, 30 h (Instagram), 48 h (curves) and update LEARNINGS.md with a brief for
   the next videos (feedback-loop.md). On a daily schedule this step comes *first* in each run
   (channel-operations.md).

## The rules that matter most
1. **The voice is the clock.** Script → voice → word times → pictures. Never the other way round.
2. **The picture changes on the word that names the thing.** Every cue is a word reference.
3. **Nothing sits still.** A visual event every ~1–1.8 s, big arrivals, camera drops onto the thing named.
4. **One idea per picture; real things redrawn, not icons; numbers computed and landing on their word.**
5. **Frame 0 is the thumbnail:** full, bright (mean luma ≥ 60/255), one strange-but-familiar hero, already moving.
6. **The hook overturns a belief the viewer holds, in their words:** "Your <thing> <belief>. It isn't." The size
   of the answer stays open.
7. **Protect 3–8 s:** a visual reveal, not "Because…", a mechanism, a statistic's frame or a third party. No
   number before ~3.5 s.
8. **The middle is a story or an action, never a lesson.** Payoff at 60–75 %, then one twist, then stop.
9. **End on a one-word own-status A-or-B question.** No "follow me / send this" outro (it cost 21–24 points).
10. **Every fact has a source; simplifications are labelled on screen.**
11. **Reach follows stayed % × % viewed; ≥ 50 breaks out.** Every video tests one hypothesis with a numeric bar.
12. **Publish daily, never re-upload a flop, never ship two videos that differ only in topic words.**
13. **The channel's own unit is the payoff, not the hook.** Hours of work, a price, a size: land it at 60–75 %
    with the signature device, after a belief has broken (money-in-hours.md).

## Boundaries
- Ask before the first paid voice or image/video generation call in a session, and before publishing, unless the
  user has given a standing instruction (record it in `context/preferences.md` the first time it's said; a user
  who has to repeat "just publish" is a failure to record it).
- A question the user leaves unanswered in a report is not a blocker: take the reversible default, log it as
  assumed, and stop re-asking. Escalate only real blockers (sign-in, verification), once, with their cost.
- AI disclosure labels, comment replies and pins, channel verification and anything needing a password or SMS
  code are the user's to decide or do.
- Never reuse another creator's footage, audio, artwork or script; never clone a voice from someone's videos;
  credit remade ideas in the caption.
- Health, legal and money subjects: say what the source says, add no advice.
