# perf/: the feedback loop

Measure every posted video → write a snapshot → regenerate the table → update `../LEARNINGS.md` → the next
video applies its Rules and tests one Hypothesis (named at the top of its `hooks.md`).
The method is in the skill's `references/feedback-loop.md`.

| File | What it is |
|---|---|
| `reels.json` | Static attributes of each posted video: hook, hook type (overturn / wonder / complaint), frame 0, ending, answer line (s), the hypotheses it tests, platform IDs and post times. Add an entry when a video goes live. |
| `snapshots/<date>T<hhmm>.json` | Raw numbers from one reading, platform by platform. Never edit old snapshots. |
| `snapshots/retention/<slug>_<date>.json` | A YouTube retention curve: `[[second, % still watching], …]`. |
| `PERFORMANCE.md` | Generated: `python3 -I perf/tools/report.py > perf/PERFORMANCE.md` (run from the project root). |
| `tools/studio_hub.js` | YouTube Studio extractor (paste into the browser console / a preview_evaluate call on a video's analytics page): key metrics plus each line chart sampled at fixed ages. Written for the French Studio UI ("Métriques clés", month names): adjust the two label tables for another language. |
| `tools/retention.js` | Reads the retention curve off `hub_engagement` in screen coordinates (matches Studio's own "still watching at 0:30" within ~2 points). |
| `tools/pubstats.py` | Public numbers when Studio is unavailable (signed out): views, likes, publish date, top comments, the channel's subscriber text. `python3 -I perf/tools/pubstats.py perf/snapshots/public/<date>.json --channel @yourhandle` (ids default to `reels.json`). No stayed %, % viewed, shares or curves: mark such a reading partial, and keep it in `snapshots/public/`. |
| `tools/drops.py` | Retention curve → the steepest 2-s drops, with the words being spoken at each one: `python3 -I perf/tools/drops.py <slug> <retention.json>`. |

## When to read the numbers
- **~5 h after posting:** the YouTube test burst is over. Record views at 5 h.
- **~24 h:** the YouTube verdict (views, stayed %, average view, % viewed, likes, shares, subscribers, search share).
- **~30 h:** the Instagram verdict. Instagram re-tests late: don't judge it at 19 h.
- **48–72 h:** the YouTube retention curve appears. Run `drops.py`.
Compare videos at the same age (keep a `views_at_h` series per video).

## Snapshot shape (copy the previous one)
```json
{
  "fetched_at": "2026-12-05T19:00:00+01:00",
  "how": "which pages were read, in what order",
  "yt": {
    "<slug>": {"age_h": 24.0, "views": 1622, "engaged_views": 969, "stayed_pct": 65.6, "avg_view_s": 30,
               "duration_s": 45, "viewed_pct": 67, "likes": 36, "shares": 0, "comments": 3, "subs": 1,
               "search_pct": 5.6, "retention": "retention/<slug>_<date>.json",
               "retention_at": {"5": 95.8, "10": 81.6, "30": 61.1}, "note": "where it dropped, in words"}
  },
  "ig": {
    "<slug>": {"age_h": 30.0, "views": 1742, "viewers": 1402, "likes": 13, "comments": 0, "saves": 5,
               "sends": 10, "follows": 0, "follower_view_pct": 0.2, "note": ""}
  }
}
```

## Where the numbers are
**YouTube Studio** (only the active channel is shown; switch channel first if the account has several):
`/video/<ID>/analytics/hub_overview` (views, views by age), `hub_engagement` (engaged views, average view
duration, likes, shares, stayed %, the retention curve once processed), `hub_reach` (traffic sources, search terms).

**Instagram (web):** insights at `instagram.com/insights/media/<media_id>/`. The media ID is the shortcode
decoded from base 64 over the alphabet `A–Z a–z 0–9 - _` (`id = id*64 + index(char)` for each character).
Insights give views, viewers, likes, saves, follows and the follower share. Sends and reposts are the counts
next to the Share / Repost icons on the reel page. The web has no watch time or skip rate (phone app only).
