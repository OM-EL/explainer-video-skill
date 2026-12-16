# The feedback loop: measure, learn, change one thing

Every video is an experiment. It applies the Rules, tests ONE Hypothesis (named at the top of its hooks.md with a
numeric success bar), and its numbers move findings between three lists in `LEARNINGS.md`:
- **Hypothesis:** one data point or a plausible pattern. Test it on purpose, one at a time.
- **Rule:** held on at least 3 videos with at least 300 views each. Apply it by default.
- **Not supported / retired:** the data stopped supporting it. Say why, in one line.

Template: `templates/LEARNINGS.md`. Tools and file shapes: `starter/perf/README.md`.

## The metrics that matter
- **Stayed % (YouTube "stayed to watch")**: viewers in the Shorts feed who didn't swipe away. It is frame 0 +
  the first line's click-through rate. Weighted most.
- **% viewed (average percentage viewed)**: completion; over 100 % means replays. Compare only between videos
  of similar length (duration alone explains > 58 % of the variance in watch percentage).
- **S×V = stayed % × % viewed / 100: the breakout line.** Across two channels (≈ 30 Shorts with 150+ views),
  every video at S×V ≥ 50 broke out of the first test pool (5.7k–13.7k views); 44–48 → 1.4–3.1k; below 44 →
  0.2–2.1k. Stayed alone or viewed alone did not separate them (one video had 72.9 % stayed and stopped at 1.4k;
  another 82 % viewed and stopped too). Working bar: ≈ 64–72 % stayed with ≈ 78–90 % viewed. The product predicts
  *whether* a video breaks out, not *how big*. (Across all videos stayed % alone still ranks reach well: Spearman
  0.87 with views on one channel, against 0.84 for the product. The product is what separates the breakout set.)
- **Stayed % rises as a winner widens** (66.7 → 77.4 → 78.9 % on one video as its audience grew), so an early
  reading understates a winner by about 5 points.
- **Instagram (web insights have no watch time):** judge reach, likes per 1k, saves per 1k, sends per 1k
  (the count next to the Share icon on the reel page), follows. Saves + sends ≥ 8 per 1k was a strong result.
- **Comments + shares per 1,000 views**: ≥ 5 means a conversation started (news, debates). Likes run at 10–15
  per 1,000 almost everywhere and don't separate winners; they do drop on heavy subjects (5.5 per 1k), on debates
  (0.35 %) and on a template seen too often (0.57 %).
- **Code the comments, don't just count them:** which camp each one takes. On the one debate video, 10 of 13
  top-level comments took a side: distrust the messenger 4, dispute the science 3, blame a third party 2, defend 1.
- **Search share at 48 h** (> 3 % is good; news videos reached 8–12 %): the only long tail.
- **Subscribers per 1,000 views at 48 h**: benchmarks are 1.6–2.8 (a 76-channel median of 1.9); a faceless
  channel with rotating narrators sat at ~0.23 in every content family, with 98.8 % new viewers and 0 % regulars:
  a structural cause (no recognisable voice or signature, and every video closes its own loop). At 0.23 per 1k,
  1,000 subscribers takes about 4 M views; at 1.5 per 1k, about 670k. What moves it is in evidence.md Part 3.

## When to read
| Age | Read | Why |
|---|---|---|
| ~5 h | YouTube views | the first test burst is over; record views at 5 h |
| ~22–24 h | YouTube: views, stayed %, % viewed, avg view, likes, shares, subs, search % | the main comparison point |
| ~30 h | Instagram: views, viewers, likes, saves, sends, follows | Instagram re-tests late; don't judge it at 19 h |
| 34–36 h | YouTube again | close to final for non-breakouts (+0.4–8.7 % afterwards) |
| 48–72 h | retention curve, traffic sources, regions, subs per 1k, S×V | curves appear ~2 days after posting |
Breakouts grow in waves for ~2 days (second waves arrived at 13–17 h), then stop; later growth is search.
Always compare videos at the same age, and against the channel's medians (videos ≥ 100 views).

## Reading a retention curve
1. Extract it (`perf/tools/retention.js` on the Studio engagement page) → `[[second, %], …]`.
2. Index it to its 1-s value. Find the steepest 2-s drops: `python3 -I perf/tools/drops.py <slug> <curve.json>`
   prints them with **the words being spoken at that moment** (from words.json).
3. Name the cause in concrete terms ("the second sentence brings in a third party and a mechanism", "the CTA
   outro"), never "the algorithm".

What curves taught us (10+ curves, two channels):
- **A curve only covers the viewers who stayed.** A video with 7.8 % stayed still showed 96 % at 4 s. Read the
  swipe from stayed %, the story from the curve.
- **After 10 s, retention didn't separate winners from the rest** (a breakout sat mid-pack at 68 % against 75 %
  for a video that got 1.3k). The swipe decides reach; completion multiplies it.
- The typical Short loses 25–35 % of its 1-s audience by 10 s; the best keep 74–91 %. The leak is the beat after
  the hook: an explanation, a list, a third party or a statistic's frame (−9 to −51 points).
- After 10 s it's a steady decline, not cliffs. Its speed depends on the middle: a story (a stopwatch, a test)
  lost 19 points from 10 to 50 s; a textbook lesson lost 47.
- A CTA outro costs 21–24 points in its last 4–5 s. The answer line itself is not an exit cliff.
- Replays push short videos over 100 %: curves that start at 136–148 % at 0 s are people replaying the start.

## How to decide
- Under 300 views or under ~17–24 h is a weak signal: say "too early" rather than invent a story.
- **Expect a lottery on top of the craft.** In a 9.9 M-Shorts sample the top 1 % took 63 % of all views (Violot et al.
  2024); in vidIQ's new-channel data (survivor-biased) about 1 Short in 5 reached 10k in 30 days. One breakout in 20 videos is the normal shape, so don't
  rebuild the channel around one winner or one flop. Look for patterns across 3+ videos.
- Write two-sided bars and a confound list for each test ("≥ 65 % stayed → the asset works; ≤ 58 → it needs cost
  tension"; confounds: slot, narrator, topic, momentum).
- No access to the dashboard: read public numbers (channel-operations.md §7) and mark the reading as partial.
- Change one thing per video. Every video names its hypothesis and a numeric bar before it's posted ("S×V ≥ 50
  and ≥ 3k views at 48 h"; "the last 3 s lose ≤ 8 points"; "saves + sends ≥ 8 per 1k").
- Code each video before publishing so the reading is a real test: hook type (overturn / wonder / complaint),
  promise (gift / neutral / bill), news peg yes/no, camps (none / two sides), frame-0 luma, first-number time,
  answer-line time, length, ending type, voice.
- Each check of an open hypothesis: supports / contradicts / says nothing. Promote at 3 videos × 300 views;
  retire with a written reason; weaken or refine when confounded.
- Decision order: stayed % → % viewed (together as S×V) → comments and shares → subscribers per 1k. Likes last.
- Output of every reading: a dated log row in LEARNINGS.md, the lists updated, and **a brief for the next videos**
  of 3–6 concrete directives (e.g. "hook = 'Your <thing> <belief>. <Two-word overturn>.'; nothing about scientists
  or mechanisms before 6 s; 25–32 s; relief at 60–75 %; end on a one-word A-or-B question; bright frame 0").
- Keep an ideas backlog: claim ideas, mark them done/failed with a reason, add ≥ 3 fresh ideas each reading,
  slanted to what's winning; never repeat a topic or a central number.

## Priors to start a new channel with
These held on our channels (Nov–Dec 2026, ≈ 60 Shorts, small samples). Treat them as Rules until your own data
says otherwise, and log where your channel disagrees.

| # | Prior | Evidence (short) |
|---|---|---|
| P1 | Reach follows S×V; ≥ 50 breaks out | every video ≥ 50 got 5.7–13.7k; ≤ 48 stopped at 0.2–3.1k |
| P2 | The hook overturns a named belief in two words | overturn median 61 % stayed vs wonder 49 %, complaint 34 %; named belief → 2.1–13.7k vs 0.9–2.6k |
| P3 | The viewer is the subject in the first 4 words | "you"-first 56.6–63.5 %; "you" at word 9 → 7.9 % (confounded: that video also had a wall of text and the answer at 1 s; the other channel found strong non-"you" hooks too) |
| P4 | Frame 0: one bright, centred, moving hero; luma ≥ 60 | ≥ 60 → median 67.4 % stayed; < 60 → 52, none above 57.4 |
| P5 | Frame 0 is strange, not just familiar | familiar objects 59.5–61.1 %; a familiar thing made strange 66.8–71.7 % |
| P6 | No number before ~3.5 s | first number ≥ 3.6 s → 58.7–71.7 %; ≤ 1.5 s → 7.9–59.5 % |
| P7 | 3–8 s is a visual reveal, never "Because…", a mechanism or a third party | −9 to −51 points in that window on 6 curves |
| P8 | The middle is a story or an action, never a lesson | story −19 points (10→50 s), lesson −47 |
| P9 | Open stake, relief/payoff at 60–75 %; never a bill for the viewer's habits | gift median 64 % / 1.9k vs bill 45 % / 366 views |
| P10 | Leave the size of the answer open in the hook | "pocket change", "not even close", "somebody else pays" → 7.8–56.7 % |
| P11 | End on a one-word own-status A-or-B question; no CTA outro | own-status questions got answers, others 0; CTA outros −21–24 points (one channel; a fixed 1.3-s end card on the other is untested) |
| P12 | 25–35 s for a growing channel | 81–174-s videos watched 51–70 %; every breakout 28–35 s |
| P13 | Sends come from content (awe, practical value, a fact that sounds wrong), not from asking | "send this to the friend who…" → 0.8 sends per 1k; a fact that sounds wrong → 10.8 |
| P14 | News within 24 h brings search, saves, shares, subs; fewer likes | best stayed (71.7 %), 11.8 % search, 17 saves per 1k |
| P15 | A two-camp, non-partisan debate is the share engine | 48 shares on one video, 95 % viewed. **n = 1:** the next two debates got 0 shares (failed hook) and 1 comment on 2.6k. A hypothesis, not a rule |
| P16 | Publish daily; gaps collapse distribution | views per hour 327 → 8.2 → 3.0 → 1.8 → 1.0 over 9 days of silence (whether a gap also shrinks the *next* video's test is untested) |
| P17 | One fixed voice + one signature moment for identity | a diagnosis, not a result: six rotating narrators, ~0.3 subs per 1k in every family. The fix (one voice, a price-tag stamp, an end card) was never read: 3 of its 9 videos went out before uploads stopped |
| P19 | The channel's signature unit is the payoff, never the hook | work-time hooks 7.8–50.6 % stayed (family median 48.1 %, 393 views); the same hours as the payoff 55–59 % |
| P20 | Vary the words, keep the mechanism | the third identical hook on the same audience: 60 % of the reach at 22 h; stock lines recurred in 4–6 of 9 scripts. A rewording test didn't rescue it (1.6k), so this is weak: treat it as a craft rule, not a measured one |
| P18 | Titles carry a searched noun in the first five words | clever-phrase titles 0 views after day 3; searched nouns kept earning |

Not supported (don't build on them): posting hour as a lever; "length alone"; frame 0 caught mid-motion; a
real place from the viewer's day as frame 0; worldwide vs one-country scope; hashtags for reach; a seamless loop
creating rewatches by itself; copying a winning grammar onto a known claim.
