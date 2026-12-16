# Publishing: captions, titles, covers, platform rules, uploading

Posting publishes under the user's name. Confirm the user's standing instruction (post automatically, or ask
first) and follow it. Decisions that belong to the user, not the agent: AI disclosure labels, the audience setting
("made for kids": an explainer for a general audience is normally "No", which keeps comments and recommendations
on), replying to or pinning comments, phone/identity verification, anything that needs a password or an SMS code.
Record each answer in `context/preferences.md` the first time it's given, and apply it on every upload.

## The post caption (caption.txt)
```
Your microwave cooks food from the inside out. It doesn't 🍲          ← line 1: the hook (as said, or as a question)

The FDA's answer is no: "…" The waves only get about 1 to 1½ inches (2.5–3.8 cm) into food (USDA). …
                                                                       ← 2–3 short lines of payoff, numbers exact
Stir it or wait: which are you?                                        ← the video's ending question

Sources: US FDA, "Microwave Oven Radiation" · USDA FSIS, "Microwave Ovens and Food Safety" · …
                                                                       ← from facts.md; credit any remade idea here
#microwave #cooking #foodscience #science #kitchen                     ← at most 5, specific
```
- **At most 5 hashtags, all specific.** Instagram caps posts at 5 and says generic tags (#reels, #viral, #fyp)
  "could, in fact, hurt". Hashtags don't add reach.
- Money or health subjects: add a short disclaimer line ("Education and curiosity only.").
- **Check the caption actually saved.** On one platform a caption typed into the wrong element was silently
  dropped at Share, and a reel posted with no caption got 157 views at 22 h. After posting, read the post's
  `og:description` (or open the post) and fix it via Edit if it's missing.

## Titles (YouTube)
- Title = the hook line in most cases, ≤ 100 characters, ending " #shorts".
- **Put the noun a viewer would type into search in the first five words** ("Earliest sunset of the year isn't
  on the shortest day"; "tetrachromats" in the title of a colour video). Search is the only long tail: titles
  with a searched noun plus a news or season pulse kept earning during a publishing gap; clever-phrase titles got
  0 views after day 3.
- **The title can be the searched question while the hook stays the spoken line:** title "How many people share
  your birthday?", hook "Your birthday isn't yours." (3.1 % of its views from search). Other shapes: "Does washing
  dishes by hand save water? It's backwards", "Teen jobs ranked by pay".
- Don't reuse title wording within 7 days.
- Description: the hook line; blank line; the numbers; blank line; "Sources: …"; an optional disclaimer; 3–5
  topical hashtags + #shorts.

## Which aspect for which place
| Where | Aspect | Render | Notes |
|---|---|---|---|
| YouTube Shorts, Instagram Reels, TikTok, Stories | 9:16 | `npm run render -- <slug>` | a Short must be vertical or square and ≤ 3 min |
| Facebook and LinkedIn feed posts, feed ads | 4:5 | `--aspect 4:5` | fills more of a phone than 1:1; on Instagram every video is a reel, so post 9:16 there |
| LinkedIn, X, Facebook feeds, carousels | 1:1 | `--aspect 1:1` | safe everywhere, smallest on a phone |
| YouTube long-form, websites, slides, X / LinkedIn landscape | 16:9 | `--aspect 16:9` | needs a 16:9 thumbnail: `npm run cover -- <slug> --aspect 16:9` |

- Upload each aspect as its own file (`<slug>.4x5.mp4` …) and set the composer's crop to **Original** so the
  platform doesn't crop it again.
- A 16:9 video uploaded to YouTube is a regular video, not a Short, whatever its length.

## Covers
- In the feeds, frame 0 is the thumbnail (see hooks.md). Covers matter where people choose: YouTube search, the
  channel's Shorts tab and home shelf, and the Instagram profile grid (a 3:4 crop) for visitors deciding to follow.
- Recipe: the hook's clash visible; 3–6 words with one boxed key word; a series or topic badge ("PART 2",
  "MYTH", "THIS WEEK") inside the 3:4 crop. `npm run cover -- <slug>` renders it from `cover_at` in script.md and
  `cover: {badge, badgeColor, titleY, titleH}` in reel.tsx. `--aspect 16:9` (or `4:5`, `1:1`) writes
  `cover.16x9.jpg`: in 16:9 the title goes in the right-hand column beside the picture (a YouTube thumbnail, 1920×1080).
- Custom YouTube Shorts thumbnails (and related-video links to long-form) need a verified channel: an owner-only
  action. On Instagram, upload the cover in the composer.

## Platform rules that cost reach or money if broken
- **Instagram recommends a reel to non-followers only if it qualifies:** original, no other app's watermark or
  wordmark, 3 minutes or less, with audio, from an account in good standing. Each reel is tested on a small
  non-follower group first; the best are shown to wider groups.
- **Instagram ranks on watch time, likes per reach and sends per reach** (sends "slightly more important" for
  non-followers). "Comment WORD" prompts are demoted; open questions are fine.
- **YouTube:** never delete and re-upload a flop ("might consider that as spam"); since Oct 2026 re-uploads and
  "template-based changes" lose reach. Over 1 minute, any copyright claim blocks a Short worldwide.
- **YouTube monetisation ("inauthentic content", 15 Jul 2025):** no money for "AI-generated content made with
  generic or unoriginal templates giving the impression of mass production" or "narrated stories with only
  superficial differences between them". Using AI is fine; a shared intro/outro is fine; the bulk of every video
  must differ (its own research, story and pictures). Vary formats; consider the creator's own voice on some videos.
- **AI disclosure is the user's decision.** YouTube says a label "alone will not impact" reach or monetisation
  and exempts cloning one's own voice; it requires disclosure for realistic content that makes a real person
  appear to say or do something. Instagram asks for a label on "a reel narrated with a realistic AI-generated
  voiceover" and warns of penalties. Record the user's choice in `context/preferences.md`, apply it on every upload
  (e.g. YouTube "Altered or synthetic content: No/Yes", Instagram "AI label" off/on), and verify it before
  publishing.
- Neither platform names a best hour. Our own data: slot didn't cap a strong hook; post daily instead.

## Cadence
- **Publish every day.** A publishing gap shrinks distribution fast: channel views per hour fell from ≈ 327 in the
  first 37 h after the last upload to ≈ 8 on days 2–4 and ≈ 1 by day 9.5.
- **One to three uploads per session, spaced.** Six uploads in 1 h 40 min all stopped at 0.9–2.6k (confounded);
  the 4th upload in 13 h once got no YouTube test at all. When a queue builds, publish it, then space new ones
  ≥ 6 h or to the next day.
- **An unverified YouTube account hit a rolling 24-h cap of ~6 uploads, shared across all channels on the same
  Google account.** A slot frees 24 h after an old upload. Close the limit dialog (the video stays a draft) and
  reopen the draft later rather than re-uploading. (It loosened on a later day: 7–10 uploads went through.)
- Publish the strongest video first; confirm every one reads "Public" afterwards.

## Channel art (avatar and banner)
- Flat, typographic and specific to the format: the channel's signature device as the avatar (a price tag reading
  "1h" for a work-time channel), the palette kept. An hourglass of glowing coins and a starfield banner were
  called "sooo much like AI made": no glow, stars, planets, clip-art or stray charts.
- Check the avatar at 48 px, and keep the banner's text inside the 1546 × 423 safe area of a 2560 × 1440 image
  (the part every device shows). Render both from the same code as the videos, so the tokens match.

## Uploading through the web UIs (browser automation notes)
Why a browser and not the YouTube Data API: uploads from an unverified API project are locked to private until
the project passes a compliance audit, and an upload costs 1,600 of the default 10,000 daily quota units (about
6 a day).

Selectors change; verify each against the live page. Locale matters: Studio may be in another language, but
radio-button `name` attributes are locale-independent.

**YouTube Studio**
1. Make sure the right channel is active (Studio only shows one). With several channels on one account, open
   `youtube.com/channel_switcher?next=<studio deep link for the channel>` and click the channel's handle (a JS
   `.click()` on the row didn't switch; a real click did), then reload Studio and confirm the channel ID in the URL.
2. `studio.youtube.com/channel/<ID>/videos/upload?d=ud` → set the file on `ytcp-uploads-file-picker input[type=file]`.
3. Wait for `#title-textarea #textbox`. Type the **description first** (`#description-textarea #textbox`, with the
   caret placed at the end), **then the title**: typing "#shorts" in the title opens a hashtag menu whose scrim
   blocks the description box.
4. Audience: `tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"]`. Open the advanced section
   (`ytcp-uploads-dialog #toggle-button`), then set altered content (`VIDEO_HAS_ALTERED_CONTENT_NO` or `_YES`, per
   the user's decision) and paid promotion (`VIDEO_PAID_PRODUCT_PLACEMENT_NO`). Read back `checked` before going on.
5. `#next-button` ×3 → visibility `PUBLIC` → check there is no daily-limit message → `#done-button`. Close the
   share dialog (`ytcp-video-share-dialog`).
6. **Never press Escape** in the upload dialog (it closes it and saves a draft). If the checks step reports a
   copyright issue, leave it as a draft and report. Never fill identity-verification prompts.
7. Verify publicly: `https://www.youtube.com/oembed?url=https://youtube.com/shorts/<ID>&format=json` returns the
   title and channel once it's public. The channel page can lag a few minutes behind.

**Instagram (web)**
1. New post (`svg[aria-label="New post"]` → "Post"), set the file on the dialog's `input[type=file]`.
2. Crop: "Select crop" → **Original** (keeps 9:16) → Next. Cover: upload `cover.jpg` into the image file input → Next.
3. Caption: click the caption field, then type with the field focused (keyboard input into the focused element;
   typing through a locator lost the caption on Share in one run).
4. Check the "AI label" switch matches the user's decision and "Schedule" is off → Share → wait for "Your reel
   has been shared".
5. Verify: fetch the reel page and read `og:description`; if the caption is missing, More options → Edit →
   type → Done. (On the reel page "Edit" sits next to "Delete": never click Delete.)

## After posting
Ask the owner to heart and reply to the first comments within the first hour: a creator heart in the first hour
went with +22 % comments at 12 h and +27 % at 24 h in a 2M-comment study (evidence.md Part 3). Only they can do it.

Add the video to `perf/reels.json` (hook, hook type, frame 0, ending, answer line, tests, platform IDs, post
times), write `PUBLISHED.md` in its folder (links and times), and schedule the readings in feedback-loop.md.
