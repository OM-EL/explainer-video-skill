# Plan: what each sentence shows, and on which word it changes (shazam, 89.7 s)

Brief: a mechanism explainer with one picture that keeps changing on the word. A phone listens in a loud bar. The sound
becomes a picture, the picture becomes a star map, pairs of stars become numbers, and the numbers find the song on a
diagonal line. The fact is the payoff: the same stars, in the same order. There's no CTA card. The
voice ends on "…in the same order." and the last frames hand back to frame 0 for the loop. The two light chapters are
the documents, 2002 SMS and the 2003 paper. Every claim on screen comes from facts.md (F1–F17, Wang 2003 and Apple 2022).

The song ("Neon Harbor", The Late Arrivals) is made up and computed in `scenes/props.tsx`:
- `makeSong(11)` builds a 5 s spectrogram with 200 columns × 96 rows, plus bar talk and two glass clinks.
- Its peaks are the brightest cell per patch, and the noise adds extra stars.
- The anchor → target pairs use a fan-out of 10 in a 60-column × ±32-row zone.
- Hashes follow Wang's three 10-bit fields.

Every number on screen is counted from that model and is marked "values illustrative": 99.3 % thrown away, +38 stars,
99 of 121, 1,229 Hz / 2,271 Hz / 0.500 s, 30,464,020, 19 of 1,235. The 1.8M track count is Wang's 2003 figure (F10).
The 1–2 % survival is F12.

Ground and objects:
- Near-black ground with the look's faint grid and dust. Hero objects are lit and drawn in code: the bar (back wall,
  shelves of bottles, speaker, people, pints), a rim-lit phone, the gold-heat spectrogram, the star field, a cover wall,
  a 2002 candybar phone and the paper.
- Glow is kept for the invisible thing: sound rings, the stars, the diagonal.
- Labels are small letter-spaced caps on thin leaders, drawn in frame space at projected world points. Honesty notes
  are small and grey.

Camera and aspects:
- One camera (`useCam`) per world. Scenes that share a world cut on a frame the two scenes have in common, and the
  breathing/float runs on whole cycles of the reel, so those cuts are hidden.
- Every scene is `variants: native`: 4:5, 1:1 and 16:9 lay themselves out in their own stage band (16:9 puts the picture
  on the left and the captions in the right column).

| S | Sentence (word times) | Scene | Picture changes on |
|---|---|---|---|
| 1 | "Shazam can name a song in a loud bar from five seconds of sound. And to do it, it throws away almost everything it hears. So what does it keep?" (0.2–8.4) | Hook · the phone in the bar | frame 0: a phone held up in a dark bar, listening, its live spectrogram filling, the clock at 0:03.1, rings from the speaker · name → the MATCH card slides up (Neon Harbor) · bar → pull back into the room, talk and clinks · five → the card drops away, a gold bracket "5 SECONDS" · sound → the camera fills the frame with the live picture and its clock · do → a scan line sweeps it · throws → a ragged sweep wipes almost all of it, the pixels blow away, "THROWN AWAY" counts to 99.3 % (19,200 values → 136 kept) · So → the survivors light as gold stars · keep → the camera drops onto one of them as it flares |
| 2 | "Because Shazam doesn't compare sounds. It compares star maps." (8.6–12.2) | StarMaps | Because → two strips: YOUR CLIP · IN THE BAR (a messy wave) over THE SONG · IN THE DATABASE (a clean one) · compare → the clip slides down onto the song · sounds → ✕ "SOUNDS don't line up", the clip shakes · compares → both become star maps, the clip on clear plastic · star → the stars brighten · maps → the plastic slides over the song and locks, the matching stars ring green, "STAR MAPS · n stars coincide" |
| 3 | "Imagine you're in a loud bar. People are talking, glasses are clinking, and your phone records five seconds of that mess." (12.4–18.6) | BarScene | Imagine → the bar, wider, no phone · bar → the speaker's rings · talking → the camera moves onto the people, "TALKING", rings from their mouths · glasses → onto the pints · clinking → they clink, a spark, "CLINK" · phone → the phone rises into frame (frame 0's framing) · records → the screen records, "REC · 5 s, sped up" · mess → pull back, the sound rings converge on the phone, "SONG + TALKING + CLINKS" |
| 4 | "First, it turns the sound into a picture: time going right, pitch going up, and loud sounds glowing bright." (18.8–24.9) | PictureScene | First → the recording as a wave on a dark plate · sound → a sweep line turns it into the spectrogram · picture → it flashes up · time → the time axis draws, "TIME →", 0–5 s · right → a playhead runs right · pitch → the pitch axis rises, "PITCH ↑ · frequency, Hz" · loud → the camera moves into the loud low end · bright → it glows hot, "LOUD = BRIGHT" |
| 5 | "Then, in every small patch, it keeps only the brightest point, and throws the rest away. What's left looks like stars in a night sky." (25.3–32.5) | Peaks · same picture | every → a grid of patches · patch → the camera dives into one, pixels visible, "ONE PATCH" · keeps → a scan runs through its cells · brightest → one cell is ringed · point → it flares · throws → the patch's other cells drop · away → the rest goes everywhere, a ragged sweep · stars → only points are left, lit as stars · sky → the plate dissolves into a night sky |
| 6 | "Talking and clinking add a few extra stars, but most of the song's brightest ones stay right where they were." (32.9–38.2) | NoiseStars · same sky | Talking → cool extra stars appear in the talk band, "TALKING" · clinking → a vertical column of them, "CLINK" · extra → "+38 extra stars" · song's → the song's stars turn gold · stay → ghosts of the clean map land on them · were → "99 of 121 still in place" |
| 7 | "Next, it links each star to a few stars right after it. Each pair becomes one number: two pitches, and the time between them." (38.3–45.0) | Pairs · same sky | Next → the sky dims, one star is picked, "ANCHOR" · links → the camera closes on it · stars → its targets ring up · after → the dashed target zone, ten gold links · pair → one link brightens · number → a hash card slides up · two → PITCH 1 (1,229 Hz) · pitches → PITCH 2 (2,271 Hz) · between → a bracket on the time gap "0.500 s", the card's third field, and the packed number 30,464,020 (0x01D0D814) |
| 8 | "Every star makes about ten of these numbers, and each one is looked up in a database built from millions of songs." (45.3–51.0) | Database | Every → links fan out over the whole sky · ten → "× 10 numbers per star" counts up · numbers → a ticker of real hashes from the model runs on a dark plate · database → it pours down into a wall of muted cover tiles · built → the wall recedes in perspective, the counter climbs · millions → "1,800,000 tracks in the 2003 database" (F10) |
| 9 | "Some numbers hit random songs, scattered all over. But for the right song, the matches line up in time, in one straight diagonal line. Even if only one or two percent of the numbers survive the noise, that line still shows up." (51.2–63.8) | Scatter | hit → a few tiles light blue (chance hits) · random → "A RANDOM SONG": time in the song vs time in your clip · scattered → dots everywhere, "NO LINE" · right → one tile goes gold, the random chart leaves, "THE RIGHT SONG" · matches → its dots come in · line → they slide into line · straight → the diagonal draws · line → it glows, "SAME TIME OFFSET" · Even → most of the line's dots fade · percent → "19 of 1,235 survive · 1.5 %" · noise → more noise dots pour in · still → the survivors flare · up → "✓ MATCH" |
| 10 | "It's been doing this since 2002, before smartphones: you dialed 2580, held your phone up to the music, and got the song back by text." (63.9–71.9) | Y2002 · light chapter (an interface) | It's → a 2002 candybar phone, standby · since → a big year counter runs 2026 → 2002, the LCD date with it · before → "NO APPS · a text service" · dialed → "Dial:" · 2580 → the keys 2 5 8 0 press on the words, the digits type · held → it tilts up to a speaker, "Calling 2580", a call timer · music → the speaker's rings · back → it buzzes and the camera drops onto the LCD, "1 message received"; the honesty note rides just above the phone · text → "From: 2580 · Jeepster · T. Rex" (F13, F14; screen redrawn) |
| 11 | "And it's so strict, it only matches the exact recording." (72.0–75.4) | Strict | And → THE STUDIO RECORDING · DATABASE strip · strict → your clip on plastic springs in · matches → it slides up and locks, "MATCH" · exact → the clip turns into a live take, every star a little early or late · recording → it slides up again, misses, shakes, "✕ NO MATCH · not the same recording" (F15) |
| 12 | "Its inventor wrote that it still recognized some artists live in concert. So either they have millisecond-perfect timing, or, more likely, they were lip-syncing." (75.6–83.8) | Paper · light chapter (a document) | Its → Wang's 2003 paper tilts in (redrawn: title, author, abstract, §3.3) · inventor → the camera on the author line, marked · wrote → down to §3.3 · recognized … concert → "anecdotally discovered several artists in concert" is marked as it is said · millisecond-perfect … timing → "extremely accurate and reproducible timing (with millisecond precision)" is marked, "± 0.001 s" · more → the camera closes on the last line · lip-syncing → "or are more plausibly lip synching" is marked (F16) |
| 13 | "So Shazam never needed to hear your song clearly. It just found the same stars, in the same order." (83.9–89.7) | Ending → loop | So → back in the bar, wide · never → in · hear → frame 0's framing, the phone listening · clearly → its picture blurs, "NEVER CLEAR" · found → the camera fills with the screen: THE SONG's stars, your clip on plastic below · same → the plastic slides up onto the song · stars … order → the matching stars light up in time order, "IN ORDER n / n" counts · order → the MATCH card slides up (as in the first second), then the camera pulls back to frame 0 and the screen cross-fades to the listening screen at frame 0's clock |

Cuts:
- Chained cuts are hidden: Peaks → NoiseStars → Pairs → Database → Scatter share one sky.
- Hook → StarMaps → BarScene → PictureScene use the engine's zoom. The light chapters cut on their first word.

Sound:
- Seven soft sfx from `assets/sfx/` sit at 0.10–0.18 under the voice, on the words in `reel.tsx` (the 2580 key presses
  tick on the digits). No music.
- Voice: the source take with the closing CTA cut inside the silence after "order." (see voice.cuts.json, the last cut).
