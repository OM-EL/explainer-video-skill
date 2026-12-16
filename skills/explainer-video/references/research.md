# Research and facts

Every claim in a script has a source link and the exact sentence that supports it. That rule is what makes a
60-second video worth trusting, and it is what lets the hook be blunt ("It doesn't.") without getting torn apart
in the comments.

## 1. Read sources, primary first
- Order: the maker's own docs or site, the paper, the official report or statistics office, the standard, the
  regulator's fact sheet, the repo README → Wikipedia (only to find its citations, then read those) → reputable
  press. Never cite a social post for a fact it only repeats.
- For each candidate fact, copy the **exact supporting sentence** and the URL, and note the date read.
- **Compute what you can instead of quoting it**: sizes, ratios, wavelengths, counts, totals. Write how
  ("299,792,458 m/s ÷ 2.45 GHz = 12.24 cm"). Computed values go on screen exactly; the voice rounds the way a
  person would.
- When several ideas are in flight, one research agent per idea works well: latest official figure for every
  claim, a table (claim · value · unit · publisher/title/date · URL · quoted locator), the derived math,
  second-hand flags, and a verdict GO / GO with changes / KILL. Spot-check the two key numbers yourself.

## 2. Write the files
`research.md`: the question; the belief and contradiction; why it travels; sources read; conflicts; the angle.
`facts.md`: a table.

```
| # | Fact (as the script will say it) | Exact supporting quote / how computed | Source URL | Read on |
|---|---|---|---|---|
| F1 | Microwaves don't cook food from the inside out. | FDA: "…microwave ovens do not cook food from the inside out…" | https://… | 2026-12-05 |
| F6 | Half a wavelength is about 6 cm. | computed: 299,792,458 ÷ 2.45e9 = 12.24 cm; half 6.12 cm | (F5) | 2026-12-05 |
```

Mark anything not fully supported with ⚠ and either find a source or cut the line. Add, at the bottom, the
lines the script **must not** say (tempting overstatements you checked and rejected).

Worth adding under the table: **derived math** with a back-check · **safe numbers (exact → spoken)** · **newer
data?** (the latest release and the next release date) · a **cross-source check** · **how each source was read**
(statistics sites often refuse scripts: use their API or an archive capture and say so) · **caveats for the
description** · a verdict GO / GO with changes / KILL. Money and time conversions: `money-in-hours.md`.

## 3. Rules for the script
- The script may only say what facts.md supports, **at its strength**: "influenced by" is not "came from";
  "about 30 %" is not "a third"; "announced in 1994" is not "invented in 1994"; "in thick food" is not "always".
- Numbers keep units and dates ("as of Nov 2026"). Counters and the description keep the exact value; a static
  label shown *while the voice says the number* matches the voice's rounding at that moment ("about 270 m" said
  over a label reading 273 m looked like an error). A number used in several videos has the same value and
  precision in all of them: keep a shared-figures table.
- Keep the publisher's qualifiers word for word ("over 230 hours", "3.2 gallons or less"); never mix comparison
  bases; credit modelled figures to their author ("…says") and cross-check them against measured data.
- **Choose conservative inputs**, even when that breaks the line you planned ("two minutes" became "under five").
  A figure you found only second-hand stays off screen and out of the voice: drop it, don't hedge it.
- Use "≈" for approximations, never "=". Calendar arithmetic has no year 0.
- **Conflicts:** keep both in facts.md, use the primary source, and phrase the line so it is true under both
  ("the middle of a big portion", not "the middle").
- **Health, legal, money:** say what the source says and add no advice of your own. Put a quiet disclaimer line
  in the description when the subject touches money or health ("Education and curiosity only.").
- **Illustrations and made-up data are labelled on screen**: "Magnified illustration", "Values illustrative",
  "Simplified cross-section", "Generic packaging". Small and quiet, but always there.
- People and products: a name card, a portrait only if licensed or drawn as an illustration, never a fake photo
  of a real person, never a real brand's packaging presented as theirs.
- Remakes: note the original creator/post in research.md and credit it in caption.txt.

## 4. Sources travel with the video
- `caption.txt` and the YouTube description end with "Sources: …" (publisher, title, year), taken from facts.md.
- One source footnote on screen at a time, small, bottom-left, never under a readout.
- The best hook is often the source's own sentence: when the regulator literally answers "No", the two-word
  overturn is safe to say flatly.
