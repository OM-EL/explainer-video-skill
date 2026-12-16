# Visual system: how it must look and move

A video that holds attention is not a style, it is a **rhythm**: the picture follows the voice word by word.
These numbers were measured frame by frame on posted explainers (78–150 s, 10M+ views) and on our own reviews,
then made into engine defaults. Read this before writing any plan.md or scene.

## 1. The frame (1080 × 1920, 60 fps; other aspects below)
```
y    0 ┌──────────────────────────────┐
       │  platform UI (keep empty)     │  0–210
  365  │  CAPTION line 1 (anchor 19 %) │  caption zone ~280–470: nothing else lives here
  439  │  caption line 2               │
  470  ├──────────────────────────────┤  stage top
       │   STAGE: one idea at a time  │  centre ≈ (540, 975); margins 72 px left/right
       │                              │
 1490  ├──────────────────────────────┤  keep readable text above this line
       │  platform caption / username  │  bottom ~20 % is covered on Instagram
 1920  └──────────────────────────────┘
```
- Instagram covers the bottom ~20 % with the username/caption and the right edge (x > 930, y 860–1540) with
  buttons: never put text a viewer must read there. Key text inside x 60–1020 and above y ~1580.
- The engine masks scene content out of the caption zone; `bleed: true` on a scene opts out (full-bleed photos,
  a lit interior).

**Other aspects** (presets in `starter/src/engine/aspects.json`; how scenes are fitted: animation-engine.md):
| Aspect | Frame | Caption | Stage | UI to keep clear |
|---|---|---|---|---|
| 4:5 | 1080×1350 | top, first line at 12.5 % | y 300–1300 | bottom ~8 % |
| 1:1 | 1080×1080 | top, first line at 11.5 % | y 250–1040 | bottom ~8 % |
| 16:9 | 1920×1080 | right-hand column centred at x 79 %, y 47 % | x 40–1180, y 40–1040 | player bar (bottom 10 %), top-right corner |

- Design for the aspect most viewers will see. 9:16 first for Shorts and Reels; 16:9 first for a long-form video
  (`aspect: '16:9'`), with its Shorts cut fitted, or with scenes that lay out natively per aspect.
- The same rules hold in every frame: one idea on the stage, the picture on its word, text at least 22 px on the
  short side's 1080 px, nothing a viewer must read in a UI zone (`npm run studio` → `safe` toggles them).
- 16:9 puts the words beside the picture, not under it. The stage stays almost full height (1000 px), so a picture
  fitted from 9:16 keeps ~80 % of its size. Bottom subtitles would shrink the stage to ~710 px.

## 2. The caption (built from words.json, never typed by hand)
| Property | Value |
|---|---|
| Font | geometric grotesk, 64 px (Plus Jakarta Sans 800 / 500) |
| Position | first line centred at 19 % of the height; a second line goes below |
| Line | ≤ 19 characters, 1–2 lines per page, 2–5 words, ~1–2 s each, broken by meaning (never "the / …") |
| Word entrance | blur 9 px → 0, opacity 0 → 1, rise 10 px, in 0.11 s, starting 0.05 s before the word |
| Current word | white, weight 800 |
| Past words | fade to 44 % and weight 500 over 0.12 s once the next word starts |
| Key word | ONE per line, inside a selection box: two handles pop (0.07 s, back-ease), the outline draws from both corners (0.13 s), the fill settles (0.12 s) |
| Page change | the line blurs out in 0.08 s just before the next line's first word |
| Re-centring | the line re-centres smoothly as each word arrives |
| Theme | white on dark scenes, near-black on light ones |

A karaoke variant also worked (another channel): phrases of ≤ 4 words, 900 weight, white on a soft blurred dark
plate, the spoken word dark on a bright pill, unsaid words at 42 %, near the top (y ≈ 250). Either way: the
caption is generated from word times, one style per channel, and it never competes with the stage.

## 3. Palette and type
- Dark ground `#0b0c0f` with a radial lift, a faint 54-px grid and slow dust (nothing is ever perfectly still).
  Light ground `#f4f4f6`, same grid at lower contrast.
- **Switch light/dark by chapter, not by sentence** (hook bright → mechanism dark → payoff light). The engine
  cross-fades the ground and caption colours in 0.16 s.
- Accents: blue `#3B82F6` (selection, data, "yours"), gold `#F5B53D` (energy, the hero), hot `#FF6A3D`
  (measurement lines), green `#34D399` (fixed, ok), red `#F05252` (lost, wrong). **One accent leads per scene.**
- Fonts: captions/headlines Plus Jakarta Sans; UI Inter; numbers JetBrains Mono with tabular figures;
  handwriting Caveat; papers Instrument Serif.
- Labels on objects: uppercase, 0.14 em tracking, weight 800, with a dot and a leader line.
- Text ≥ 22 px at 1080 width (≥ 30 px if it matters); caption ink vs ground ≥ 7:1 contrast.
- Frame 0 must be bright (mean luma ≥ 60/255, target ≥ 75): pick a lit scene or a light chapter for the hook.

## 4. Motion grammar
| Move | Spec |
|---|---|
| Arrivals | expo-out `bezier(.16,1,.3,1)`, 0.22 s, begin 0.05 s before the word |
| Pops (chips, dots, handles, stamps) | back-ease `bezier(.34,1.56,.64,1)`, 0.18–0.35 s |
| Camera moves | ease-in-out, 0.5–0.9 s, start ~0.1 s before the word; zoom interpolates in log space |
| Counters | land ON the spoken number, on its END when it is long to say ("nineteen ninety-four" lasts 1.1 s) |
| Exits | 0.12 s blur-out, or leave with the next scene's transition |
| Idle | organic float 6–8 px, camera push-in 3–4 % per scene, dust; a constant creep (+0.8–1.8 %/s) never stops |
| Scene change | blur (default, 0.17 s), zoom (zoom-through into the next idea), rise, fade, cut (a hard reveal on the word) |
| Light | overshoots (a part lights on its word, +40 % in 5 frames, settles by ~12); position never overshoots |
| Never | linear easing on objects, bounce on everything, spins for decoration, a move the voice isn't talking about |

**Cadence (measured):** posted explainers land a visual event every 0.9–2.2 s; the two biggest every 0.9 and
1.1 s; 90th-percentile frame change 7.6–27.6. **Aim ≤ 1.8 s per event, ideally ~1 s, and make arrivals BIG**: an
object arriving at size, a camera drop, a swap or a fill registers; a thin ring or dashed outline barely does.
In the 10M-view reels one sentence carries 3–6 picture changes: "Under the **glass** … a **grid** of wires …
**rows** going one way … every **crossing** … a tiny **charge** … and it **checks**": six words, six pictures.

**Camera drops are the cheapest big event.** Dropping onto the part being named (zoom 1.3–2.2 in 0.4–0.5 s) and
pulling back on the next idea moved one reel from an event every 1.8 s to every 0.8 s.

**Scene starts:** a scene's MAIN object arrives on the scene's FIRST word (the transition reveals it); secondary
pieces arrive on later words. Keying the main object to the 2nd or 3rd word leaves 0.3–0.8 s of empty ground
(review flags it as "empty").

**Few hard cuts.** The reference reels had 1–2 cuts per reel: one picture keeps moving and transforms. Scene
changes in a lit-3D variant go in voice gaps: start on the first silent frame, finish ≥ 4 frames before the next
word, never longer than 15 frames.

## 5. Camera grammar
`<Camera keys={[{at: 'grid', x, y, zoom}, …]}>` puts scene point (x, y) at the frame centre on that word.
- **Drop into** the thing named (zoom 1.6–3.2); **pull back** to show the whole once the detail is understood;
  **turn** the object to prove a property ("any angle, even upside down"); **scale reveal** by pull-back
  (one object → its stack → a grid of thousands → an aerial view).
- Never zoom into text that is still typing; never move the camera AND the object on the same word.
- **Focus pull:** wrap everything else in `<Dim p={…}>` so the named thing is the only sharp thing.

## 6. Scene archetypes (pick one per sentence in plan.md)
| Archetype | When the sentence… | Build with |
|---|---|---|
| **Cut-away / magnified illustration** | explains what's inside a thing | the object redrawn + `Label`s + `Note "Magnified illustration"` + `FieldLines`/`Glow` |
| **Real interface, redrawn** | names an app, screen or UI moment | `Phone` + `Messages`/`Keyboard`/`LockScreen`/`Notification`, `Browser`, `Terminal`, `Code` |
| **Source card** | cites a paper, report, article, repo, label | `PaperCard`, `ArticleCard` (+ `Mark` on the quoted words), `RepoCard`, a redrawn package panel |
| **The number becomes an object** | says a number | `Counter` landing on its word, `StatCard`, `Bars`, `Gauge`, `NumberGrid`, or N real objects (coins raining onto a stack, jars filling) |
| **Mechanism step** | "first / then / step two" | `Steps` + one object that transforms on each step word |
| **Before / after** | contrasts two states | the same object, one property changes on the contrast word ("but…") |
| **Scenario** | "Imagine you're…" | the viewer's real context (table, plane, glove) in perspective |
| **Live test on the viewer** | asks the viewer to do something now | full-screen target, a countdown, the result revealed on the word |
| **Data / space** | maps, clouds, standing waves | `PointCloud`, grids, `Globe`, `Arrow`, `Ring`, heat maps |
| **Proof by turning** | "from any angle", "still works" | `Camera` rotate / perspective warp, then snap back |
| **Comparison** | two camps or two quantities | side by side (a balance, two stacks); left/right kept consistent |
| **A-or-B question** | the last line | two big options pop on A and B, then resolve back into the frame-0 shot |

Every scene is one idea. A sentence that needs two is two scenes (or one scene with two camera keys).

## 7. Real things, not shapes
- Redraw the real thing a viewer holds: the phone keyboard with its suggestion bar, the messages thread, the
  camera's QR banner, the actual paper title, the "LET STAND 3 MIN." line on a meal box. People recognise what
  they've seen; that is what stops the thumb. Generic UI cards with emoji icons were rejected as "AI slop".
- Values are computed, never painted: a QR code is a real encoded code, a keyboard layout is the real layout,
  a counter shows the math, a wavelength is computed from the frequency.
- True scale where scale is the point (real coin/bill/desk sizes). Materials must read true: a gold-lit liquid
  read as "orange food colouring"; hazy soil read as mud.
- Mark simplifications on screen, small and quiet: "Magnified illustration", "Values illustrative",
  "Perspective exaggerated", "Simplified", "Generic packaging".

## 8. A signature moment (channel identity)
Pick one recurring visual beat and never restyle it: a stamp, a tag, a frame that lands the key number in the
channel's own unit at the payoff, with the same sound. With one fixed voice it is what makes a channel
recognisable when 99 % of viewers are new.
- The kit's `PriceTag` is one: a flat tag swings in on its string and stamps the number ("13 h / OF A TEEN JOB"),
  with a thunk at the settle. Once per video, at the payoff, from one shared component: builders may place it,
  never restyle it. `SignOff` is the matching end pill for the last ~1.3 s.
- Put the signature in the payoff, not the hook: the channel's own unit made a poor opener (money-in-hours.md).
- Its effect on subscribers is untested (feedback-loop.md P17). Measure subscribers per 1k before and after.

## 9. Anti-generic checklist (run it on every stills sheet)
- [ ] Frame 0 is full, bright and moving; no title card, no logo sting.
- [ ] Each sentence has its own picture; the picture changes ON the boxed word.
- [ ] No picture holds still > 1.2 s while the voice talks.
- [ ] Real interfaces, objects and sources, not rounded rectangles with icons.
- [ ] One accent leads per scene; at most ~3 labels on screen at once; one readout at a time.
- [ ] Nothing in the caption zone; nothing readable under the platform buttons or the bottom 20 %.
- [ ] Every number on screen is computed and lands on its spoken word.
- [ ] Simplifications are labelled. Text ≥ 22 px (≥ 30 px if it matters).
- [ ] Light/dark switches only at chapter boundaries.
- [ ] Glow only on the invisible thing (heat, signal, light); never on text, never as decoration.
- [ ] None of the defaults: teal/purple gradients, neon outlines, lens flares, bounce easing, typewriter text.
- [ ] Freeze-frame test: pause on any frame with the caption hidden. The picture alone still says what the
      sentence says.
- [ ] The camera moves into one picture (push in, pan across, cut open) more often than it cuts to a new one.
- [ ] The last seconds still move, and the last frame hands back to frame 0.
