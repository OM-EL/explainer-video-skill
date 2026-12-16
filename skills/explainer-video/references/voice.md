# Voice and timing

**The voice is the clock.** Make it before any scene, and re-make it whenever a word changes. Every picture,
caption line and sound cue is placed on the word times the voice produces.

## Pick a voice once, then keep it
- **An acted voice, not a flat one.** A calm or local TTS voice on a finished video was called "boring, not
  engaging, and just bad". Use local TTS (Kokoro) for silent drafts only.
- **One channel voice for every video.** Six rotating narrators left nothing recognisable (subscribers ≈ 0.3 per
  1,000 views in every content family). A fixed voice plus a signature visual moment is the identity.
- What worked: ElevenLabs `eleven_v4` (or v3) through the **text-to-dialogue with-timestamps** endpoint, with a
  bracketed stage direction that describes a *delivery*, e.g. `[Fast-paced, confident, curious explainer]`,
  stability 0.5, a fixed seed. Directions that ask for an *emotion* ("energetic, punchy") plus CAPITALS made the
  voice drift away from itself; avoid both.
- These models have no speed knob: pace comes from the direction (plain ≈ 182 wpm, "Fast-paced" ≈ 203 wpm) and
  from tightening pauses. Older models (`eleven_multilingual_v2`) take a speed (1.10–1.18) and stability 0.45 /
  similarity 0.8 / style 0.18 / speaker boost.
- **Send the whole script as one input** (or one per paragraph, each starting with the same direction); timing
  drifts at joins between separate requests.
- **Matching a reference voice by measurement, not by ear:** take 30 s of the reference, have each candidate
  stock voice read the same 170-character line (cheap model), score speaker-embedding cosine similarity
  (e.g. WeSpeaker ResNet34 via sherpa-onnx), confirm the top three on the real model. A stock voice at 0.93 was a
  good match where the reference scored 0.97–0.98 against itself. **Never clone another creator's voice from their
  videos.** The user's own voice: they make the clone in their own account and pass its id, or record it
  (`--provider file`).
- Paid voices bill per character (a 30-s Short ≈ 500–900 characters; the dialogue endpoint billed about half the
  script's characters once, 694 for 1,415, so measure your own). Fix the script first, then voice; one retake for a
  misread word is fine, five retakes for taste are not. Check the remaining quota before a batch and write it in
  the run report.
- **Choosing the one voice:** pick the narrator of your best videos, not the one you like best in a test. One
  channel kept the voice that had narrated 4 of its 5 biggest videos. Narrator and topic were confounded (one
  voice ranged 47–69 % stayed across topics), so don't read a voice's quality from one video.
- The direction "Energetic, friendly, curious explainer talking to a friend" with a fixed seed was used on every
  video of one channel for ten days with no drift reported. Nobody listened for drift, though, so the warning
  above stands: check a new direction by ear on two takes before locking it.

## Pace and silence
- Target **195–220 words per minute** for explainers (posted reference reels: 187–225). Slower narration (≈ 170–190)
  held slightly better on two reels, confounded with topic: test it on purpose before changing.
- Sentences joined tight: no pause over ~0.35 s; paragraph joins ~0.2 s. A pause the story needs is a paragraph
  break in the script.
- **Cut pauses only inside measured silence, never at the provider's timings.** Find silences in the sound itself
  (10 ms frames under −45 dB, or ffmpeg `silencedetect` at −40 dB); at paragraph joins the provider's timing was
  off by 50–380 ms, and cuts placed from it chopped the start of words ("Imagine", "Next") and once removed a
  whole word. Keep ~0.05–0.1 s of the pause's own silence on both sides of every cut, add a 4–6 ms fade, then
  remap every word time through the cut list. `voice.cuts.json` lists every splice; review fails if one lands on speech.
- Keep the untouched take (`voice.source.mp3` + `.json`) so the cutting can be redone for free (`--recut`).
- Cap pauses by punctuation rather than one global value if the delivery feels rushed: keep up to ~0.42 s after
  `. ? !` and ~0.24 s after `, ; :`, and never touch a pause inside a phrase. A small speed-up (≤ 1.06×) can
  fit a hard maximum length.
- The same seed with the same text returns the identical take, so a lost source can be re-requested.
- Add a ~0.15–0.2 s lead before the first word so frame 0 is already moving.
- **Loudness:** gentle compression, then −14 LUFS integrated, true peak ≤ −1.5 dBTP (review checks it). No
  silence over 1.2 s except at the end.

## Pronunciation and verification
- Fix names, acronyms, times and numbers with `> say:` lines (voice only; the caption keeps the real spelling):
  `> say: QR = Q R`, `> say: 4:28 = four twenty-eight`, `> say: 1, 1, 3, 1, 1 = one, one, three, one, one`.
- After every voice run, **transcribe the take and compare it word for word with the script** (`npm run heard`:
  whisper.cpp small.en in 25-s windows). A real misread → another seed; a misheard proper name → leave it.
  **A misheard common word → reword the line**: if the recogniser hears "teams" for "teens", "team pay" for "teen
  pay" or "Call that gear" for "Even with all that gear", listeners will mishear it too ("teens" became "teenagers").
- Check every number in words.json against the script.

## Alignment (words.json)
- Best → good: provider character timestamps (exact) → per-sentence local transcription (avoids whole-file
  drift) → transcription of the whole file.
- The script's words are kept; recognition only supplies times. Fewer than 85 % of words matched means the voice
  skipped or garbled words: re-voice.
- words.json holds, per word: text (as written), norm (for refs), t0/t1 (s), sentence, caption page, key, emoji,
  forced break; plus sentences, pages and duration. Scenes never read times directly; they resolve word refs.

## Sound under the voice
- **No background music.** It made narration hard to follow, and over 1 minute any claimed music blocks a YouTube
  Short worldwide.
- Subtle sound effects at **0.10–0.35 volume** under the voice, cued on words: whoosh on camera moves and scene
  changes, tick on landings and counters, pop on chips and stamps, shimmer/swell on reveals, a soft impact on the
  payoff. `node tools/sfx.mjs` synthesises a quiet set (whoosh, tick, pop, shimmer, unlock, switch, swell).
