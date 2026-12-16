# Facts: every claim the script and the screen may use (shazam)

Read on 2026-11-28, quotes re-checked on 2026-12-16 against the original files. Quotes are verbatim; the Wang paper
was read with pdftotext (line breaks joined). Rules: no source, no claim. Every number on screen comes from this table
or is computed from it, and anything made up (the song, the database rows, the noise) is labelled on screen.

Sources:
- **W**: Avery Li-Chun Wang, "An Industrial-Strength Audio Search Algorithm", ISMIR 2003 (Shazam Entertainment):
  https://www.ee.columbia.edu/~dpwe/papers/Wang03-shazam.pdf
- **A**: Apple Newsroom, "Shazam turns 20", 19 Aug 2022: https://www.apple.com/newsroom/2022/08/shazam-turns-20/

| # | Fact (as the script or screen may say it) | Exact supporting quote (verbatim) / how computed | Source | Read on |
|---|---|---|---|---|
| F1 | It names a song from a few seconds of sound, in a noisy bar. Script: "five seconds". | "capable of quickly identifying a short segment of music captured through a cellphone microphone in the presence of foreground voices and other dominant noise" (abstract) · "A noise sample was recorded in a noisy pub to simulate 'real-life' conditions" · "Audio excerpts of 15, 10, and 5 seconds" (§3.1) | W | 2026-12-16 |
| F2 | It throws away almost everything: the spectrogram becomes a few peaks, and loudness is dropped. | "a complicated spectrogram … may be reduced to a sparse set of coordinates … Notice that at this point the amplitude component has been eliminated." (§2.1) | W | 2026-11-28 |
| F3 | It compares star maps. | "We term the sparse coordinate lists "constellation maps" since the coordinate scatter plots often resemble a star field." (§2.1) | W | 2026-12-16 |
| F4 | The sound becomes a picture: time across, pitch up, loud = bright. | The spectrogram of W §2.1, Fig. 1A (time × frequency, intensity). "Pitch" stands for frequency (a simplification; the axis on screen says FREQUENCY). | W | 2026-11-28 |
| F5 | In each small patch it keeps the brightest point. | "A time-frequency point is a candidate peak if it has a higher energy content than all its neighbors in a region centered around the point … The peaks in each time-frequency locality are also chosen according amplitude" (§2.1). On screen: "Simplified". | W | 2026-11-28 |
| F6 | Noise adds a few extra stars; most of the song's strongest stay where they were. | "The number of matching points will be significant in the presence of spurious peaks injected due to noise, as peak positions are relatively independent" · "the highest amplitude peaks are most likely to survive the distortions" (§2.1) | W | 2026-12-16 |
| F7 | Each star is linked to a few stars right after it; each pair becomes one number: two frequencies and the time between them. | "Anchor points are chosen, each anchor point having a target zone associated with it. Each anchor point is sequentially paired with points within its target zone, each pair yielding two frequency components plus the time difference between the points … each hash can be packed into a 32-bit unsigned integer." (§2.2) | W | 2026-11-28 |
| F8 | The number on screen is built from three 10-bit fields (f1, f2, Δt) packed into one 32-bit integer. | "if each frequency component is 10 bits, and the ∆t component is also 10 bits, then matching a pair of points yields 30 bits of information" (§2.2). Computed on screen: hash = f1·2²⁰ + f2·2¹⁰ + Δt, shown in decimal and hex. Values illustrative. | W | 2026-12-16 |
| F9 | About ten numbers per star. | "if the target zone has a fan-out of size F=10, then the number of hashes is approximately equal to F=10 times the number of constellation points extracted from the file" (§2.2) | W | 2026-12-16 |
| F10 | Each number is looked up in a database built from millions of songs. | "out of a database of over a million tracks" (abstract) · "with over 1.8M tracks in the database" (§1). Both are 2003 figures; the screen says "1.8M TRACKS · 2003". | W | 2026-12-16 |
| F11 | Random hits scatter; for the right song the matches line up in time on one diagonal line. | "Figure 2A illustrates a scatterplot … for a track that does not match … a few chance associations, but no linear correspondence appears … a significant number of matching time pairs appear on a diagonal line." (§2.3) | W | 2026-11-28 |
| F12 | It still works when only 1–2 % of the numbers survive. | "from a heavily corrupted 15 second sample, a statistically significant match can be determined with only about 1-2% of the generated hash tokens actually surviving" (§3.1) | W | 2026-12-16 |
| F13 | 2002: you dialled 2580, held the phone up, and got the song back by text. | "August 2002: Shazam launches as a text message service based in the UK. At the time, users could identify songs by dialing "2580" on their phone and holding it up as a song played. They were then sent an SMS message telling them the song title and the name of the artist." | A | 2026-12-16 |
| F14 | The text on screen names the first song ever identified. | "First-ever Shazamed song: "Jeepster" by T. Rex (April 19, 2002)" | A | 2026-12-16 |
| F15 | It only matches the exact recording. | "It is not expected to generalize to live recordings." · "The algorithm is conversely very sensitive to which particular version of a track has been sampled." (§3.3) | W | 2026-12-16 |
| F16 | Its inventor wrote that it recognised some artists live in concert: millisecond timing, or more likely lip-syncing. | "That said, we have anecdotally discovered several artists in concert who apparently either have extremely accurate and reproducible timing (with millisecond precision), or are more plausibly lip synching." (§3.3) | W | 2026-12-16 |
| F17 | The paper's own picture: slide the sample's star map over the song's until the points coincide. | "If you put the constellation map of a database song on a strip chart, and the constellation map of a short matching audio sample of a few seconds length on a transparent piece of plastic, then slide the latter over the former, at some point a significant number of points will coincide when the proper time offset is located" (§2.1) | W | 2026-12-16 |

Marked on screen: "Simplified" (patches, peaks), "Song and values illustrative" (the song, its spectrogram, the
database rows, the scatter counts are synthesised in code; the method is Wang's), "Wang, ISMIR 2003".
