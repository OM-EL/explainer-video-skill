# Money in hours: data Shorts that price things in work time

Everything here comes from a Shorts channel that turned prices into hours of work (Nov–Dec 2026, about 40
Shorts, 3 a day). Read it with `research.md` (sources and facts.md) and `feedback-loop.md` (how to read the
numbers). The general rules still hold: the voice is the clock, one idea per picture, and every number is computed
from a source.

## 1. Hours are the payoff, not the hook
- **"X costs N days of work" as the opening was the channel's worst family.** Seven work-time or "generational
  bill" Shorts had a median of 48.1 % stayed and 393 views, with 0 subscribers. A car receipt opened at 7.8 %
  stayed and a game console at about 24 %. The nine-country series stalled at a few hundred views.
- **The same conversion works as the reveal.** "13 days of work" stamped at the payoff of a gold video held
  59.0 % stayed, and "220 years of work" in a value-of-a-life video held 55.2 %. The hours turn an abstract total
  into something the viewer can feel, once a belief has already been broken.
- **Why:** a price opener is a bill for the viewer's own choices. People swipe away from bad news about
  themselves (gift-framed hooks: median 64 % stayed against 45 % for bill-framed ones). So open on a belief about
  something done *for* the viewer, then land the hours at 60–75 % of the runtime.
- The channel's name promised "hours of your life" while most videos delivered "who pays, in dollars". Viewers
  got no promise they could follow. Make the signature unit appear in every video, at the payoff.

## 2. Pick the wage that matches the audience
The wage is the hidden assumption of every hours number. Choose it on purpose, write it down, and say it on screen.

**One country, your own audience.** Use the pay of the people actually watching.
- That channel's audience was 26 % aged 13–17. Early videos converted with the adult median weekly pay, and
  viewers left right at the adult-paycheck twist (22 s into a school-cost video). From then on it used a
  **full-time teen wage**: US BLS Current Population Survey series `LEU0252886500` (median usual weekly earnings,
  full-time wage and salary workers aged 16–19), 2025 annual average $643 a week ÷ 40 h = **$16.075 an hour**.
  Re-check the figure before you use it. The 2025 average covers 11 months, because October was not collected.
- Alternatives, each with its own label: the adult median full-time weekly pay (CPS, quarterly); the minimum
  wage ($7.25/h federal in the US); "typical pay in that job" (OEWS occupation medians, which cover all ages).
- Words that keep it honest: "a full-time teen job", not "a typical teen", because most working teens are part-time.
  Add "before taxes". "÷ 40 h" assumes a 40-hour week; BLS counts 35 h or more as full time. "× 52" assumes pay every week.

**Many countries, one item** (the "N days of work in 9 countries" series).
- One fixed country list for the whole series, and the same wage table in every video, so the videos compare
  directly. That channel used CH, US, DE, JP, CN, MX, BR, IN, TR, a spread from rich to emerging economies.
- **Price:** the official brand store per country, tax included, exact model and configuration, regular price (not
  a deal), with its check date. If the brand sells none there, use main retailers, each with its own date. A
  discontinued model keeps its last official price, labelled as such.
- **Wage:** median or average **net** monthly pay from a national statistics office, the OECD or the ILO, from the
  same year as the price. The shipped videos used a third-party aggregator's **gross** averages from 2022–2025
  against 2026 prices. That is acceptable only if the screen says "average gross pay, latest year" and the
  description lists the years.
- **No exchange rate needed:** `days = local price ÷ (local monthly wage ÷ 21.7 workdays)`. Converting the price at
  today's rate and the wage at an older one mixes two dates and inflates the days for a high-inflation currency.
  Use FX only to *display* a dollar figure.

## 3. The arithmetic (compute it, then say it like a person)
```
hours           = price ÷ hourly wage                    hourly = weekly ÷ 40, or monthly ÷ 21.7 ÷ 8
workdays        = hours ÷ 8          full-time weeks = hours ÷ 40          working years = hours ÷ 2,080
days (country)  = local price ÷ (local monthly wage ÷ 21.7)
ratio           = days in the slowest country ÷ days in the fastest           ("22 times the work")
buy date        = start Monday 09:00, count Mon–Fri 9–17 work hours           ("you'd own it Wed 6 Jan, 12:50 PM")
per second      = hourly ÷ 3,600                                               ($7.25/h → one cent every 4.97 s)
your life       = 79.0 years × 52.1775 = 4,122 weeks; a share = hours a day ÷ 24 × 4,122
```
`npm run hours -- 98 --hourly 16.075 --wage-label "full-time teen job, BLS CPS 2025"` prints the derived-math block
for facts.md: exact value, a back-check, the display rate check, and a spoken form. `--table countries.json` does the
country version and flags mixed net/gross wages and stale years.
- Compute with the exact rate (16.075) and display the rounded one ($16.08); check that both give the same result
  to the digits you show.
- Spoken forms: "about six hours", "an hour and forty-one minutes", "almost four hours", "half an hour of a teen
  job". At most three spoken numbers besides a count; one everyday unit for the whole comparison chain.
- Put assertions in the scene's data file: the parts must sum to the total (4,122 weeks; receipt lines to 52.20
  days; 261 workdays against a 260-day year). A wrong sum throws instead of rendering.

## 4. facts.md for a money video (on top of research.md)
- The usual table: claim · exact value · unit · publisher, title, date · URL · quoted line or table locator.
- **Derived math** with a back-check (7,395 h ÷ 2,080 = 3.555 years, matching the paycheck figure).
- **Safe numbers (exact → spoken)**, and **director's decisions:** what is spoken and what only goes on screen.
- **Newer data?** The latest release and the date of the next one.
- **Cross-source check:** two publishers within a fraction of a per cent (Census $17,619 against NCES $17,644).
- **How each source was read** (page, API, archive). Statistics sites often refuse scripts: BLS answered
  `curl` with 403, so read it through its API (`api.bls.gov/publicAPI/v2/timeseries/data/<series>?annualaverage=true`)
  or an archive capture, and say so.
- **Caveats for the description**, then a verdict: GO / GO with changes / KILL.

## 5. The number audit (before the voice, and again on the stills)
- **Shared figures:** a number used in several videos has the same value and precision in all of them. Keep one
  table of shared figures for the channel.
- **Counters vs labels:** counters and the description carry the exact value. A label shown while the voice says
  the number matches the spoken rounding at that moment. The voice said "two hundred and seventy" while a label
  read 273 m, and viewers noticed.
- "≈" where it's approximate ($104 × 8.2 B ≈ $850 B), never "=". Calendar maths has no year 0.
- Keep the publisher's qualifiers word for word ("over 230 hours", "3.2 gallons or less", "about $220"). Never
  mix comparison bases (a certified machine, a standard one and hand-washing are three different numbers).
- Credit modelled figures to their author ("…says"), and cross-check them against measured data. One modelled
  figure was 230 hours, while the time-use survey measured 55.
- **Conservative inputs, even when they break the planned line:** the largest battery, 60 % wall-to-battery
  efficiency. "Two minutes" became "under five". A figure found only second-hand stays off screen and out of the voice.
- **Drop it, don't hedge it:** a second-hand price, "27 gallons a load", "September is the busiest birth month"
  (CDC data says August/July). All were cut rather than softened.

## 6. Honesty labels that were used
"national average, not your school" · "13 years at today's spending, current dollars" · "$1,239/wk × 52, before tax"
· "a typical 180-day year" (not "every state requires 180") · "farms get" (never "farmers keep") · never stack
shares into one dollar · "these five", never "the most expensive" when only five were ranked · no "record" for
nominal money · a belief is "a framing, not a claim" (don't cite a survey of beliefs you didn't find) ·
politics stays out (lawsuits were left out on purpose).

Description format: the hook line · the numbers with their derivations · caveats · `Sources:` · "Education and
curiosity only." · the closing question · 3–5 topic tags + #shorts.

## 7. Pictures for money and time
| Device | What it does | Notes |
|---|---|---|
| **Price-tag stamp** (`PriceTag` in the kit) | a flat tag swings in on its string and stamps the key number ("13 h / OF A TEEN JOB") | **once per video, at the payoff**, same design every time, a thunk SFX at the settle (≈ 10 frames after `from` at 60 fps); builders place it, never restyle it |
| **Sign-off pill** (`SignOff`) | the channel promise for the last ~1.3 s ("new one every day") | small and low, never over the hero; its cost in % viewed is untested |
| **Unit objects** | 1 object = 1 unit of time, at true counts: an hour bar or tile, a day = a strip of 24, a week tile | 4,122 week tiles for a lifetime; a ring every 40 bars marks a work week; counts land on their words |
| **Buy-date calendar** | the days of work become the date and time you'd own it | 9–17 Mon–Fri, no holidays; the fraction becomes a clock time |
| **Workday ruler** | 24 h with quarter-hour ticks, 09:00–17:00 lit as "one workday" | good for "how much of your day" |
| **True-scale money** | bill stacks at real size (156 × 66 mm, 0.109 mm a bill), coins filling jars at true rates | next to a 1.75 m person or a 1 m floor grid for scale |
| **Country tour** | lit windows = workdays, 5 = a week; a board with one tile per workday; a whip between stops; pull back to all of them | strong for a series' payoff, weak as an opener |
| **Pinned readout → chip** | a plate on a leader line to the object, big number with a small pop; it shrinks into a chip so a ranking keeps score | one readout at a time |
| **Footnote that steps aside** | the wage formula in small mono at the bottom ("÷ $16.08/h, BLS CPS 2025, full-time 16–19") | fades out during close-ups and the payoff |
| Receipt printer | a thermal receipt printing line items | its video failed as a hook (7.8 % stayed): a wall of small text on frame 0 |

Rejected as "AI-looking" by the channel owner: generic UI cards with emoji icons, starfields and glow, an hourglass
of gold coins, clip-art. What replaced them: flat vector shapes, one palette (navy `#14213D`, gold `#F5B700`, ink
`#F4F6FB`), true-scale lit objects in bright real places, and type that reads at 48 px.

## 8. Formats on a money channel (results, Nov–Dec 2026, videos with 150+ views)
| Family | n | Median stayed / viewed | Median views | Shares / 1k | Subs / 1k |
|---|---|---|---|---|---|
| Hidden bill in the teen/school world ("Your school feels free. It isn't.") | 3 | 73.9 / 84.3 % | 9,865 | 0.07 | 0.28 |
| Two-camp price check (a contested number checked) | 2 | 54.6 / 81.2 % | 6,334 | **3.79** | 0.24 |
| What's inside (the value hidden in something you own) | 3 | 57.1 / 77.7 % | 2,939 | 0.15 | 0.38 |
| Your life in time (your own hours made concrete) | 3 | 56.7 / 80.5 % | 1,698 | 0.31 | **0.47** |
| Hidden bill outside the school world | 3 | 57.3 / 65.3 % | 1,608 | 0 | 0.38 |
| Work-time price as the hook | 7 | 48.1 / 67.3 % | 393 | 0 | 0 |

- The school hidden bill was the only repeatable breakout, and only with a named belief. Three more school
  hidden bills without one got 1.1–1.9k. Treat that well as nearly used up after three or four videos in one world.
- At most one video a day from the same audience world, so they don't compete for one test pool.
- "Same template, different item" is not a new video: the owner rejected "how many workdays for a Samsung, for a
  Xiaomi" outright and asked for numbers that give an *aha*. Each video needs its own metaphor and set.
- Subscriber rates were 0.2–0.5 per 1,000 views in every family, so no format fixed conversion on its own (see
  `feedback-loop.md` on identity and long-form).
