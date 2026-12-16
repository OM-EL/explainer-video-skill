# Hooks and the first eight seconds

In the Shorts and Reels feeds there is no thumbnail: **frame 0 is the thumbnail**, and "stayed %" (viewers who
didn't swipe away) is its click-through rate. Most skips happen in the first 5 s. Everything in this file is
about not losing people there.

## The grammar that broke out
Across two channels (≈ 60 Shorts), the breakouts shared one shape:

> **"Your <everyday thing> <does what you believe>. <Two-word overturn>."**
> "Your school feels free. It isn't." (78.9 % stayed, 13.7k views) · "Your microwave cooks food from the inside
> out. It doesn't." · "Your phone has real gold inside it. Here's how much." (60.1 %)

What makes it work, piece by piece:
- **The viewer is the subject in the first 4 words** ("Your…"). Not a third party, a conditional, an
  instruction, or a frame ("You'd think…", "Your grandparents' ___" don't count). On one channel "you" at word 9
  gave 7.9 % stayed; "you"-first hooks 56.6–63.5 %. (On a science channel a strong contradiction without "you"
  still held 69.7 %: treat it as a strong default, not a law.)
- **The belief is named, then broken in two words** ("It isn't." / "It doesn't."). Named belief + two-word
  contradiction → 2.1k–13.7k views; belief not named (bare claim, "You've heard…") → 0.9–2.6k.
- **6–12 words, one breath, the contradiction lands by ~2 s.**
- **The size of the answer stays open.** Never "pocket change", "tiny", "a fortune", "not even close", "more than
  you think", "somebody else pays", "can't". Every winner left the size open ("Here's how much.", "It isn't.").
  Settled-in-the-hook versions held 7.8–56.7 %.
- **An open stake, relief later.** Open a cost or a myth done *to/for* the viewer; the good news (it's paid for
  you, here's the fix, here's what "let it stand" is for) is the payoff at 60–75 %. An open cost held more than
  an open asset (69–79 % vs 54–60 %).
- **A hidden action happening right now** beats a hypothetical or an absence: "It fires thousands of invisible
  dots at your face" / "are set wrong, on purpose" (66.8–69.7 %) vs "You can tear almost a third off…" (an
  imagined act, 59.5 %) or "doesn't have a single yellow dot" (an absence, 61.1 %).

The grammar is never the active ingredient by itself: copied onto a dull hero or a known claim it fell to
31–49 %. The belief overturned and the hero carry it.

## Five hooks per video → hooks.md
Write five, each a different shape, then score them:
1. **Belief stated, then overturned**: "Your ___ feels free. It isn't."
2. **Hidden action happening now**: "Your phone is <doing something you can't see>."
3. **A contradiction you've felt**: "Your screen reacts to the lightest brush of your finger and ignores a pen
   pressed as hard as you can."
4. **A claim you can check in your hand**: "Every key on your phone keyboard is smaller than your thumb…"
5. **Common advice knocked down**: "Stop keeping your laptop on the charger all day. That's outdated."
6. **Famous name, unexpected act / news peg**: "How did <name> make an AI that never says no?"
7. **The widest gap**: "How does a pile of sand become an AI chip?"

**The six-question check** (yes = 1):
1. One breath? (6–27 words; the short grammar wants 6–12)
2. Is the viewer in it? ("you/your", or a name they have an opinion on)
3. Two things that clash? (if you can only name one, it's a fact, not a hook)
4. Has the viewer *lived* the strange part (seen it, not imagined it)?
5. Starts with the claim, not a title ("Let's…", "Today we…", "Did you know…")?
6. Can frame 0 show it, sound off?

At the top of hooks.md, name **the one hypothesis this video tests** (from LEARNINGS.md) and its success bar.

## Frame 0
- **Full, bright and already moving** before the first word: one simple, centred hero shape, readable in half a
  second. No title card, no logo, no small text except the caption, nothing blurred or objectless.
- **Brightness floor:** mean luma (ffmpeg `signalstats` YAVG) ≥ 60 of 255, target ≥ 75. On 12 videos, frame 0 ≥ 60 →
  median 67.4 % stayed; < 60 → median 52, none above 57.4. Measure it:
  `ffmpeg -i v.mp4 -vf "select=eq(n\,0),signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -f null -`
- **Strange, not just bright:** a familiar thing in a form nobody has seen (a face made of dots, an atomic clock
  over a dotted Earth, a phone full of glowing lattice dots) held 66.8–71.7 %; a flat QR code or a lemon on a
  phone held 59.5–61.1 %.
- **Both halves of the hook's clash are visible by 1 s.** The first caption phrase is on screen from frame 0, so
  the very first frame already reads.
- What failed: a wall of small text (7.9 %), a headline over an empty background (23.9 %), a frame 80 % black
  (40.1 %), an object caught mid-toss or mid-swing (49.5–53.4 %), the answer stamped on screen at frame 0 (7.8 %).
- **The hero moves toward the lens and fills the middle third.** A school bus pulling up to the camera (9.9k views)
  and a lunch tray sliding in (6.8k) beat a small glass under an empty wall (1.1k) and a static radiator (1.6k).
  No topic words painted on props; the caption carries the words.
- The frame-0 object doesn't have to *ask* the question by itself: an empty battery and a patch of soil both
  held 49.2 %. Brightness and the belief in the first line did the work.

## No number before ~3.5 s
Open the gap first. First number at 3.6–4.7 s → 58.7–63.5 % stayed; a number at 1.8 s → lowest of its batch;
numbers at ≤ 1.5 s → 7.9–40.1 %. On the science channel: "a third" at 1.5 s → the lowest stayed (59.5 %); first
number at 5.6 s and 9.4 s → 69.7 % and 71.7 %.

## The beat after the hook (≈ 3–8 s) is a picture, not an explanation
This is where most viewers leave. Measured on 10+ retention curves:
- **Never open line 2 with "Because…", a mechanism, a statistic's frame or a third party.** "Because they're
  infrared, a light your eyes can't see" lost 14 points in 2 s. "To switch it on, scientists had to fire a
  laser…" and "…and a scientist just gave two of them a name" cost 9–11 points at 3–6 s. "This year, the
  average…" / "The government calls it…" lost 7–14 in their steepest second. A how-it-works line lost 51 points
  in 4 s, the steepest loss measured.
- **Do:** one visual reveal that changes the hero and raises the stakes (the camera dives in, the bowl is cut
  open: hot edges, cold middle; coins rain onto the first one), with at most one simply spoken number. Start
  line 2 on the viewer or the object ("Cut your leftovers open: hot edges, cold middle."). A line 2 that started
  on the viewer lost 6.
- Visual counts held best (74–76 % at 10 s); a list or data dump made the biggest cliff (24 % at 10 s).
- Start explaining after ~8–10 s, and even then as a story or an action, never a lesson (see script.md).

## Hook anti-patterns (each cost us a video)
- **A bare claim nobody disputes**, even in the winning grammar: "Your house has a heating bill" (1.6k), "…has a
  price" (1.1k), against 6.8–13.7k for hooks that named a belief first. A contradiction without its belief is
  weaker too: "Your snow day isn't free" got 1.9k, the best of its batch but no breakout.
- **The channel's own unit as the opener.** A price in hours of work as the hook held 7.8–50.6 % stayed; the
  same conversion as the payoff held 55–59 % (money-in-hours.md).
- **The same grammar three times on the same audience.** The third "Your school ___ feels free. It isn't." in
  five days held 73.9 % stayed but reached 60 % of the earlier one's audience at 22 h, with half its like rate.
  Keep the mechanism (named belief + overturn), change the words.
"Did you know…", "In this video…", "Let's…", "Imagine…" as the opener, "shocking", "mind-blowing", "Here's the
thing", a question with no claim ("Why is the middle always cold?" scored 4/6), a hook that's false as worded,
overpromising (clickbait buys clicks, not shares, and costs trust), outrage, sadness.
