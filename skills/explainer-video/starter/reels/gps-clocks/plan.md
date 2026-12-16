# Plan: what each sentence shows, and on which word it changes (gps-clocks, 93.1 s)

Brief: a paradox you can repeat ("the clocks on GPS satellites are set wrong, on purpose") paid off with space,
physics and big exact numbers. Three continuing pictures, joined by hidden cuts more often than by transitions:
**the planet in space** (a code-drawn night-side Earth with city lights, the constellation, a gold-foil satellite), **a
field at night** (the phone on the grass, the satellite high above), and **the planet again** for the spheres and the
clocks. The planet and the satellites turn on one global clock, so cuts inside a picture don't jump; the last scene runs
that clock down to 0, so the last frame is frame 0 and a replay loops. No CTA, no music; soft sfx well
under the voice. Facts from facts.md only (Ashby 1997/2002/2003/2006, Pogge, GPS.gov, NRL); every number on screen is
in facts.md or computed there.

Ground: near-black with the look's faint grid and dust. Glow only on the invisible things: the time signal, the light
pulse, the circle where spheres meet, the atom stream, gravity, the digits being set. Labels are small letter-spaced
caps on thin leaders, drawn in frame space at projected points; honesty notes are 22 px grey ("Not to scale",
"simplified", "clock rates exaggerated", "Illustration", "Factory frequency offset", "Values from Ashby 1997"). The one
light chapter is a document: the 1997 source, redrawn on paper.

Every scene draws in a world that `useCam()` fits to the stage of the aspect being rendered (`variants: native`), so 4:5,
1:1 and 16:9 (picture left, captions in the right column) get their own compositions.

Between the changes listed below, the camera also pushes in on the sentence's key words (`kicks` in `useCam`: in over
0.2 s, eased back over 1.3 s), so the picture moves on a word about once a second and never holds. Big zooms (the dive
into Paris and back) pan in screen space (`zoomPath`), so the city stays in frame while the planet grows or shrinks
around it.

| S | Sentence (word times) | Scene | Picture changes on |
|---|---|---|---|
| 1 | "The clocks on GPS satellites are set wrong, on purpose." (0.2–3.0) | Hook · the planet | frame 0: the planet big and low, Europe lit at night, a gold-foil GPS satellite crossing in front, orbits faint · clocks → its ON-BOARD CLOCK readout (every digit live) · GPS → pull back to the whole constellation, six planes · satellites → the 24 satellites appear one by one · wrong → a red ring on every one, the readout turns SET SLOW, the picture shakes · purpose → "on purpose · before launch" |
| 2 | "If they weren't, your blue dot would be 11 kilometers off by tomorrow." (3.2–7.6) | Drift · same shot | weren't → the camera heads for Paris · blue → a blue dot · dot → one continuous dive from orbit into the city at night (highways, rings, river, districts) while the planet holds still · 11 → the dot drifts along a highway, a counter runs to 11.0 km · off → YOU in green where you really are, dashed line · tomorrow → "after one day uncorrected" |
| 3 | "So why would anyone set a clock wrong?" (7.8–9.9) | Why · same shot | why → the dive runs back up to frame-0 framing · clock → in close on the satellite, its readout grows · wrong → its last digits race and turn red: SET WRONG, a shake |
| 4 | "Because your phone doesn't find you with a map. It finds you with a stopwatch." (10.2–13.9) | PhoneScene | Because → a phone rises in (dark maps app, the same city) · find → a locating ring · map → the map greys, MAP struck through in red · stopwatch → a stopwatch app slides up over it and runs, STOPWATCH in gold |
| 5 | "Imagine you're standing in a field. A satellite 20,000 kilometers up keeps shouting the exact time." (14.1–19.6) | FieldScene · a field at night | Imagine → close on the phone lying in the grass · field → pull back: perspective ground, horizon glow, stars · satellite → the satellite high above, GPS SATELLITE · 20,000 → a ruler grows up from the phone and counts to 20,200 km · up → "GPS.gov · rounded to 20,000" · shouting → gold wavefronts roll down from it · time → time stamps ride the fronts |
| 6 | "Your phone hears it about 0.07 seconds late, because the signal had to travel. Radio moves at the speed of light, so that delay is a distance." (19.8–28.1) | Delay · same field | phone → in on the phone · hears → SENT AT 12:00:00.0000 / HEARD AT 12:00:00.0674 · 0.07 → a steel stopwatch sweeps to 0.0674 s · late → it turns red, HEARD · 0.0674 s LATE · signal → pull back; one pulse travels the path · light → 299,792 km/s · delay → the stopwatch moves beside the path · distance → the path becomes a ruler: 20,200 km = 0.0674 s × 299,792 km/s |
| 7 | "That puts you somewhere on a giant sphere around the satellite. A second satellite adds a second sphere, and they cross in a circle." (28.3–35.0) | Spheres · the planet again (seen from a little south: Paris on the top limb) | That → the satellite, a dashed DISTANCE line to the phone · sphere → a glass sphere grows round it while the camera pulls back; its radius is the distance to the phone, computed every frame · second → a second satellite · sphere → its sphere · cross → their circle of intersection draws out of the phone in gold · circle → CIRCLE |
| 8 | "A third cuts that down to two points, and one of them is out in space." (35.1–38.8) | Points · same shot | third → a third satellite · cuts → its sphere · points → two gold points on the circle, everything else dims · one → the camera moves onto them, YOU · on the ground · space → the other point (the phone mirrored through the three satellites' plane) gets a red ✕, OUT IN SPACE |
| 9 | "A fourth fixes your phone's own clock, which is cheap, and slightly wrong." (39.1–42.8) | Fourth · same shot | fourth → pull back, a fourth satellite and its sphere · fixes → all four lock on the phone (a gold pulse), FOUR SIGNALS SOLVE FOR x · y · z · time · clock → a dive toward the phone: YOUR PHONE'S CLOCK against GPS time · cheap → a quartz crystal can, QUARTZ CRYSTAL · wrong → the phone's digits turn red |
| 10 | "That's why every satellite carries an atomic clock." (43.2–45.6) | Atomic · same shot | every → the camera flies to one satellite · carries → a cutaway opens under it · atomic → a cesium beam tube, the atom stream lights gold, ATOMIC CLOCK (simplified) |
| 11 | "Be off by one millionth of a second," (46.1–47.9) | Micro · same shot | off → OFF BY 0.000000 s, dim · one → the zeros land · millionth → the 1 lands, in gold · second → "one microsecond · 1 µs" |
| 12 | "and your dot lands 300 meters away." (48.1–50.4) | Lands · the phone again | and → the phone, its map at street level (blocks, parks, the river) · dot → YOUR DOT · lands → it slides away, YOU stays in green · 300 → a dashed circle and THE DOT LANDS counting to 300 m away · away → 1 µs × 299,792 km/s = 299.8 m |
| 13 | "But up there, time doesn't run like it does down here. The satellites move fast, which slows their clocks down." (50.5–56.3) | Relativity · a side view | But → the planet low, one satellite on a schematic orbit · up → a clock UP THERE · here → a clock DOWN HERE on Paris · satellites → in toward the satellite · fast → a speed arrow and streaks, ≈ 14,000 km/h · slows → its clock tints blue and slows (exaggerated) · down → −7 µs / day |
| 14 | "Gravity is weaker, which speeds them up." (56.4–58.2) | Gravity · same shot | Gravity → pull back; Earth's gravity as a soft glow, pull arrows that shrink with height, GRAVITY · strongest near the ground · weaker → the orbit ring lights gold, WEAKER GRAVITY · speeds → the clock turns gold and runs fast · up → +45 µs / day |
| 15 | "Together, they gain 38 millionths of a second every day." (58.9–61.8) | Together · same shot, dimmed | Together → a ledger: SPEED −7 µs, GRAVITY +45 µs · 38 → the rule draws, NET counts to +38 µs · day → "/ day" |
| 16 | "Light covers 11 kilometers in that time." (62.3–64.6) | LightCovers · the city again | Light → the city at night, a light pulse leaves YOU · 11 → the blue dot 11 km away; a gold ruler with km ticks; LIGHT IN 38 µs counts to 11.4 km · time → 38 µs × 299,792 km/s |
| 17 | "So the clocks were set to tick slow, on purpose: 10.22999999543 megahertz, instead of 10.23." (64.7–73.6) | Frequency · the side view again | clocks → in on the satellite, ON-BOARD CLOCK · slow → SET TO TICK SLOW in red, a shake · purpose → a readout, THE SATELLITE CLOCK IS SET TO: every digit of 10.22999999543 lands as it is spoken (14 measured times) · megahertz → MHz · instead → INSTEAD OF · 10.23 → 10.23 MHz, then "0.00457 Hz slower" |
| 18 | "In 1977, when one of the first GPS test satellites went up, some people still doubted Einstein." (73.6–79.4) | Launch | 1977 → the year lands whole · test → NTS-2 rises off the limb, "GPS test satellite · June 1977" · went → it climbs to orbit along a dotted path · some → the source, redrawn on paper (Ashby, Matters of Gravity no. 9, 1997) · doubted → "doubted that relativistic effects were real." is highlighted as it is said |
| 19 | "So the correction came with an off switch." (79.7–81.6) | Switch | correction → a guarded toggle, big, RELATIVITY CORRECTION · switch → thrown to OFF, a click |
| 20 | "For 20 days, they left it off. The clock ran fast, almost exactly as he predicted." (81.8–86.8) | Chart | For → the switch docks at the top, a chart comes in · 20 → DAY counts to 20 while the gold line climbs, CLOCK AHEAD to +765 µs (computed from +442.5 × 10⁻¹²) · fast → "measured +442.5 × 10⁻¹²" · almost → the dashed prediction draws · predicted → "predicted +446.5 × 10⁻¹²" |
| 21 | "Then they switched it on." (87.0–88.4) | On | switched → the lever flips · on → ON lights green, the line goes flat and green |
| 22 | "So the clocks above you are set wrong, so the dot on your map can be right." (88.5–92.6) | Callback → loop | So → the constellation from the hook · above → pull back · wrong → red rings again, a shake · dot → in on Paris, the blue dot · right → a green ring, RIGHT HERE (within ≈ 4.9 m · open sky) · the camera settles on frame 0's framing while the clock runs to 0: the last frame is frame 0 |

Voice: the source reel's voice with its closing call to action cut off: the cut is at 92.570 s, inside a measured
silence after "right." (5 ms RMS: "right." has decayed to −65 dB by 92.50; −85 to −100 dB from 92.52 to 92.605;
"Follow" starts at ≈ 92.61), with a 60 ms fade-out ending at the cut. words.json was rebuilt from the trimmed
alignment with `tools/align.mjs` (no paid call); `heard` matches all 287 words.

Cover: `cover_at: 2.95` (the constellation with every satellite ringed red, SET SLOW).
