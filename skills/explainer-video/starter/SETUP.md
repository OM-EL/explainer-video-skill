# Setup (the agent does every step)

Open this folder in Claude Code (or Codex / Cursor) and say:

> Set up this video studio: read SETUP.md and do the whole setup for me. Do every step yourself and only
> ask me for what you can't do.

## Steps for the agent
1. `npm install`, then `npm run doctor -- --fix`. It installs ffmpeg and whisper.cpp (Homebrew on macOS,
   winget on Windows), the whisper model (466 MB, `tools/whisper/`), the free local voice (Kokoro, ~340 MB,
   `tools/tts/`) and the render browser. Needs ~3 GB and an internet connection. Allow OS prompts.
2. Ask ONE question: "Who is this channel for, in one sentence?" → write `context/audience.md`.
3. Voice. The local voice works with no account, but it is for drafts: finished videos need an acted
   voice. For ElevenLabs (recommended), OpenAI or Fish, the user pastes their key into `.env` in this
   folder themselves (`ELEVENLABS_API_KEY=…`, optional `ELEVENLABS_VOICE_ID=…`); never ask for it in chat,
   never print it. If the key already lives in another project's env file, `.env` can hold
   `ONWORD_ENV_FILE=/path/to/that/.env` instead.
4. Smoke test: `npm run typecheck`, `npm run render -- microwave-inside --draft`, then
   `npm run review -- microwave-inside --video draft.mp4`. Report size, frame rate and the verdict
   (it should PASS: the example ships with its voice and word timings).
5. Fill in `src/account.ts` (handle, name, avatar) if the videos will use a profile or channel end card.
6. Tell the user: "You're ready. What is your first video about?"

If anything breaks: `npm run doctor`. Renders need Chrome headless (`npx remotion browser ensure`) and an
internet connection the first time (Google Fonts).

## Licences to know
Remotion is free for individuals and companies of up to 3 people (a company licence above that).
Kokoro-82M: Apache-2.0. whisper.cpp: MIT. Google Fonts: OFL. ElevenLabs' free plan is not for commercial
use. Studying a reference video with `tools/watch.mjs` is for analysis only.
