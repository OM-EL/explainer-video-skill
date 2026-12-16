# Research — How Shazam finds your song in a noisy bar

## The question people have felt and never had answered
Everyone has held a phone up in a loud bar and watched it name the song in seconds. It feels
like the phone "listened" better than you did. It didn't: it threw almost everything away.

## Angle
The paradox in the hook: **to find your song, Shazam throws away almost everything it hears.**
Then earn it with the inventor's own words: the sound becomes a picture (spectrogram), the
picture becomes a few bright points that "resemble a star field" (his term: constellation
maps), pairs of stars become numbers, the numbers are looked up, and the right song is the
one whose matches line up in time. Two payoffs from the same paper: it still works when only
1–2 % of the numbers survive the noise (tested with noise recorded in a real pub), and it is
so strict that it caught artists apparently lip-syncing at concerts. Origin as a quick bonus:
2002, dial 2580, song back by text (Apple's own history page).

## Why it travels
- An app nearly everyone has used, a place everyone has been (a loud bar).
- A visual nobody has seen: sound → picture → stars → a line on a chart.
- A gossip-grade bonus (lip-syncing) that people send to friends.

## What was read
- Avery Li-Chun Wang, "An Industrial-Strength Audio Search Algorithm", ISMIR 2003 (Shazam)
  https://www.ee.columbia.edu/~dpwe/papers/Wang03-shazam.pdf — the whole mechanism, the pub
  noise test, the 1–2 % survival, F = 10 fan-out, 32-bit hashes, scatterplot diagonal,
  "not expected to generalize to live recordings", the lip-sync anecdote, 1.8 M tracks.
- Apple Newsroom, "Shazam turns 20" (Aug 19, 2022)
  https://www.apple.com/newsroom/2022/08/shazam-turns-20/ — August 2002 UK launch, dial
  "2580", hold the phone up, SMS with title and artist; first song "Jeepster" by T. Rex
  (April 19, 2002).
