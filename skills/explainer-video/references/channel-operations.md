# Running a channel day after day (and unattended)

SKILL.md describes one video. This file is about the daily loop: a scheduled run that learns from yesterday,
makes a few videos and publishes them, often with nobody watching. It comes from a channel run this way for three
weeks (3 Shorts a day). The failures cost more than any creative mistake, so they get their own section.

## 1. The loop: learn → make → publish once
Never start making before the learning step has produced today's brief. Every video names the lesson it applies
and the hypothesis it tests.

| Step | What happens | Output |
|---|---|---|
| 0. Preflight | run state, disk, power, voice budget, platform sign-in and the right channel (§2) | go / stop with a reason |
| 1. Learn | snapshot every video's numbers, read the comments and curves, explain each result in concrete terms (never "the algorithm") | `ANALYSIS.md`: 3–6 directives + one experiment per video; LEARNINGS updated |
| 2. Pick | today's videos from the backlog, by constraint (subjects.md → the backlog) | 3 ideas, 3 different formats |
| 3. Facts | one research agent per idea, in parallel; the lead spot-checks the two key numbers | facts.md with a verdict |
| 4. Script | the lead writes it (not a subagent) and codes the hook before anything is published | script.md + the hook's code |
| 5. Voice | voice, then a word-by-word heard check | voice + words.json |
| 6. Build | parallel builders, one per video, each with its own folder and port (§3) | renders + stills |
| 7. Review | a fresh reviewer scores 1–10; publish at 8 or above, at most 2 fix rounds | pass / kill |
| 8. Export | under the upload page's size limit (≤ 48 MB: CRF 20, then 22) | final files |
| 9. Publish | the queue first, then today's, strongest first, in one session (§5) | public links |
| 10. Wrap-up | published log with every attribute, backlog updated, a run report | three lines: what the numbers taught, what changed, links or what blocked |

## 2. Preflight: stop early, spend nothing
- **Run state.** The run report starts with a status: `DONE`, `RUNNING`, `PARTIAL`, `NEEDS SIGN-IN` or
  `PARTIAL (ASLEEP)`. If it's `DONE`, stop. If it's `RUNNING` and under 5 h old, stop: another run is live.
  Anything else, including a stale `RUNNING`, means resume from it, and never publish a slug twice. Three runs in
  one week left a stale `RUNNING` and were picked up correctly this way.
- **Disk:** continue only if ≥ 1.5 GB stays free. Each Remotion project's webpack cache took about 250–300 MB
  (one disk reached 0.6 GB free). Move old renders to an external drive, clone the template copy-on-write
  (`cp -c` on APFS), or render with `--bundle-cache=false`.
- **Power:** a laptop on battery with the lid closed sleeps, waking for about 40 s every 17 min. Voice calls hung
  for 18 minutes and burned about 1,000 paid characters for no audio. Check `pmset -g batt` and the clamshell state
  (`ioreg -r -k AppleClamshellState`). If it's asleep, mark the run `PARTIAL (ASLEEP)` and spend no credits.
  Never change power settings or use sudo.
- **Voice budget:** about 700–1,000 characters a video. Check what's left before step 5, and write it in the report.
- **Sign-in and channel:** confirm the platform session is alive and the right channel is active *before* making
  anything (publishing.md has the switcher notes). Then decide what to do if it isn't (§4).

## 3. The builder brief (one per video, when building in parallel)
Give each builder: the folder and port; the voice files ("anchor every beat to word times"); facts.md ("use these
values exactly and nothing else"); one paragraph on the idea (frame 0, the true-scale hero, 3–6 beats, the twist,
the loop back); today's brief with this video's experiment; the references to study; the look constants (caption
position, SFX at 0.12–0.35, no music); the deliverables (composition, stills, render, QA numbers, a README with
title, description, hashtags, the lesson applied and the hypothesis tested). Also say what's forbidden: paid
generation, network calls, secrets, `rm -rf` on variables, other folders. Ask for a report back: the mp4, the QA
numbers, frames worth checking, and every compromise.

Two traps builders fell into: kit helpers defaulted to 60 fps in a 30-fps project, and a word ref matched the
wrong word ("present" also matches "presents"). Index repeated words.

## 4. Failure table
| Problem | What happened | What worked |
|---|---|---|
| **Signed out of the platform** (4 runs in 9 days) | every run made and approved videos but couldn't publish; 9 approved videos queued; no upload for 9.5 days, and views fell to about 1 an hour | once a queue holds a day of videos, a blocked run does **learn + ideas only**, spends no voice credits, and escalates the blocker once, with its cost ("9 videos queued, 0 uploads in 9 days, views −99 %") |
| Scheduled run never started | no thread, no folder | the owner ran it by hand; compare its videos at equal age by reading the 22-h point off the cumulative-views curve |
| Analytics table lagged 2+ days | rows frozen or missing (a winner showed 3,013 views against 8.4k on its own page) | read each video's own overview and engagement pages; % viewed = average view duration ÷ length |
| Partial public snapshot | 9 videos came back with 0 views | validate every snapshot; fall back to the previous one as the base |
| Rolling upload cap (~6 per 24 h on an unverified account) | the 7th upload was blocked | wait until the oldest upload is 24 h old; reopen the saved draft (publishing.md) |
| **A key printed into a transcript** | a process listing showed a curl command line carrying the API key | rotate the key; never put secrets in argv (use a header file or stdin); never run a bare `ps aux` while a paid call runs, use `pgrep -f … \| wc -l` |
| Primary source refuses scripts | statistics sites answered 403 | read the API or an archive capture; flag it for a browser check |
| The owner rejected one narration mid-run | its flaw (abstract, unit-switching sentences) was in all three scripts | fix all three, build the missing tool (an expressive voice + heard check), and save the lesson |

Recurring fix-round defects belong in the review checklist (review.md): materials that read wrong (water as
honey, a coin as a white disc, money pallets as white boxes), a tiny frame-0 hero, dark mid-video frames, orphan
readouts, labels touching the caption plate, counters flashing wrong values ("1954", "0.0").

## 5. The publishing queue
- Publish the queue before today's videos, ordered by **deadline**: a holiday video before its date, a
  centennial within its year, then the strongest first.
- At most 3 per session, sessions ≥ 6 h apart, about 6 a day at most on an unverified account (the cap may count
  every channel on the same account). Three uploads within 2 minutes did not split the first test; six in 1 h 40 min
  all stopped low (confounded).
- **A publishing gap costs more than the missing days:** views an hour fell 327 → 8.2 → 3.0 → 1.8 → 1.0 over
  9 days of silence, and what remained was search on titles with a noun people type.

## 6. Working with the owner
- **Owner-only actions.** Signing in, phone or ID verification (custom thumbnails, a higher upload cap,
  related-video links), hearting and replying to comments in the first hour (+22–27 % comments in a 2M-comment
  study), and the long-form decision. List them once, with what each unlocks.
- **Questions in a report go unanswered.** That owner never answered a "your call" question in a run report:
  publish time (asked on 6 days), 3 or 5 a day, deleting caches, whether to keep producing while signed out. Pick
  the reversible default, write it in `context/preferences.md` as "assumed, not confirmed", and stop asking in
  every report. Escalate only blockers, once, with their cost.
- **Their standing instructions win.** Write them into `context/preferences.md` the first time they're said:
  publish without asking, the audience setting ("not made for kids"), the AI-disclosure choice, no background music.
  The owner had to repeat "share it, don't wait for my approval" three times. Each repeat is a failure to record it.
- **Their taste changes from looks to reasoning.** Early feedback was about visuals ("AI slop", "MUCH MUCH
  better", the first seconds). Later it was about sameness and depth ("take the time to reflect on the numbers
  before making simple videos that look like each other") and the goal (subscribers, then monetisation). When the
  craft complaints stop, show the analysis behind each choice.

## 7. Reading numbers when the dashboard is unavailable
`python3 -I perf/tools/pubstats.py perf/snapshots/public/<date>.json --channel @yourhandle` reads public views,
likes, comments and the subscriber text without signing in. You lose stayed %, % viewed, shares, curves, traffic
sources and per-video subscribers. Rank by views and comments only, mark the reading "public data", and never mix
it with full snapshots.
