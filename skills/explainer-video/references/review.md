# Review: checks before "done"

The agent can't watch the video play. It can read numbers about it and look at its frames, so both are
mandatory before calling anything finished.

## The loop
1. **Stills first** (seconds, no render): `npm run still -- <slug> --pages 3 --sheet` → open
   `reels/<slug>/review/sheet.png`. Specific moments: `--words "grid,rows,crosses"` (0.2 s after each word lands)
   or `--at 0,2.4,5.5`. Full size for detail: `--scale 1`.
2. **Draft render**: `npm run render -- <slug> --draft` (540×960, 30 fps).
3. **Automated review**: `npm run review -- <slug> --video draft.mp4` → `review/report.md`:

| Check | Pass bar | Fix when it fails |
|---|---|---|
| `held` | the stage never barely-changes > 1.2 s while the voice talks | add a change on a word in that span: a label, a camera key, a counter, the next object |
| `empty` | the stage never shows only the ground > 0.25 s | key the scene's main object to its FIRST word |
| `cadence` | one visual event every ≤ 1.8 s (posted reels 0.9–2.2 s; the biggest 0.9–1.1) | camera drops onto the thing named are the fastest fix |
| `size` | 90th-percentile frame change in the posted range (7.6–27.6) | make arrivals big: objects at size, swaps, fills; not thin outlines |
| `frame 0` | full, contrasty, the hook's objects already on screen | start the hook scene on word 0 with its hero already drawn |
| `brightness` | frame 0 mean luma ≥ 60 (target ≥ 75) | light the hero, or open on a light chapter |
| `dark` (info) | lists stretches under luma 30 for ≥ 2 s | fine if it's a chosen night scene; in a bright house style it's usually an unlit set |
| `hook` (info) | `review/hook-strip.png`: the first 3 s at 4 fps | is the hero big, bright and moving from frame 0? no number before ~3.5 s? |
| `black` | no black frames | — |
| `splices` | every voice cut lies in silence | `npm run voice -- <slug> --recut` with other gap settings |
| `loudness` | −14 LUFS ±1.5, true peak under −1 dBTP | re-run voice (it normalises) |
| `length` | ends with the voice (+ ~0.5–1.3 s tail) | — |
| `captions` | no line > 3 s, none too long, never two boxed words on a line | adjust `[key]` / `|` in script.md |

4. **Look at every contact sheet** (`review/sheet-*.png`, index in `review/sheets.md`) with the anti-generic
   checklist in visual-system.md: picture on its word · one idea · nothing in the caption zone or under platform
   buttons · text readable · nothing cut off or overlapping · simplifications labelled.
5. Fix → stills → draft → review again. Then the final render and a review of the final file.

## Extra checks worth automating
- **Loop seam:** PSNR between the last and the first frame; a seamless loop scores about the same as a normal
  frame-to-frame step (≈ 28–30 dB).
- **Silences** ≥ 1.2 s (`silencedetect`), except at the end.
- **The voice says the script:** `npm run heard -- <slug>` after every voice run.
- **File size** under the upload page's limit (~50 MB).

## Defects that kept coming back in fix rounds
Check the sheets for these by name. Across three weeks of daily builds, they were most of the second-round fixes:
- **Materials that read wrong:** water that looked like honey or juice, a coin that read as a white disc, money
  pallets as white boxes, pointe shoes as "pink fins", soil as clay. Ask of every hero: would a stranger name it?
- **A frame-0 hero too small:** a 50-px coin, a tiny envelope on an empty counter. Fill the middle third.
- **Dark frames in the middle of the video** in a bright house style (a night section at luma 39).
- **Orphan readouts** (a number with nothing it points to), labels touching the caption plate, and counters that
  flash wrong values for a frame while they spin up ("1954", "0.0").
- A word ref that hit the wrong word: "present" also matches "presents" (use `'present#2'` or a phrase).

## A quality gate before publishing
First, one question about the locked script, asked as a stranger: **will this hold me to the end?** A list of
information without a question to chase fails it, however good the facts are.

Score each video 1–10 on: hook (the six-question check), brief applied (the rules in LEARNINGS.md), look,
motion, text, sound, facts, format. Publish only at 8+, with at most 2 fix rounds; otherwise don't publish it.
When several videos are built in parallel, have a separate reviewer (a fresh agent that didn't build it) look at
the sheets and the report.

## Feedback memory
- When the user rejects a change or a style ("no jump cuts", "less text", "don't zoom so much"), add a line to
  `context/rejected.md`: date · what was proposed · what they said. Read it before every video and never
  propose those again.
- When they like something ("this caption style", "more camera drops"), add it to `context/preferences.md`.

## Reporting
Say what was checked, the review verdict with any remaining warnings and why they're acceptable, the file paths
(MP4, cover, caption), the frame-0 luma, and anything flagged ⚠ in facts.md.
