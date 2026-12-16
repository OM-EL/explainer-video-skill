# The animation engine: building scenes as code

The starter (`starter/`) is a Remotion 4 + React project. Its one idea: **every animated value is a function of
"how far past word X are we"**, so pictures land on words and re-time themselves when the voice changes.

## Architecture
```
script.md ──npm run script──▶ tts.txt, markup.json ([key], {emoji}, |, > say:)
tts.txt   ──npm run voice───▶ voice.mp3 (+ provider timestamps, cut list)
voice     ──npm run align───▶ words.json  {words[i]: text, norm, t0, t1, s, p, key, emoji, br}, sentences, pages
reel.tsx  defineReel({timeline: words, voice, scenes: [{from: 'word', component}], sfx, cover})
             │
src/engine/Reel.tsx   places each scene from its first word, runs transitions + theme cross-fades,
             │         draws Backdrop, Caption (from words.json), Audio, sound cues, safe zones
             ▼
scenes/*.tsx  useCue() → c.at('grid'), c.p('grid'), c.enter('grid'), c.between('a','b'), c.count(…)
```
Engine files: `cues.tsx` (useCue), `timeline.ts` (word refs), `motion.ts` (easing, enter/exit presets, css merge,
rand, fmt), `Camera.tsx` (Camera, Dim, Float), `Caption.tsx`, `Backdrop.tsx`, `look.ts` (look + theme + palette,
`useKit()` for fonts/palette), `Reel.tsx` (scene placement, `useStage()`).
Kit: `src/kit/` (ui, devices, ios, cards, charts, qr, globe, face, faceid), `src/fx/` (FieldLines, Glow,
PointCloud, Burst, ScanLine), `src/formats/` (Cover, film kit, TakeTrack for talking heads).

## reel.tsx
```tsx
import {defineReel} from '../../src/engine';
import type {Sfx, Timeline} from '../../src/engine';
import whoosh from '../../assets/sfx/whoosh.wav';
import voice from './voice.mp3';
import words from './words.json';
import {Hook, CutOpen, Choice} from './scenes/a';

const sfx: Sfx[] = [                       // resolved in order: 'middle' after 'cold' is the next 'middle'
  {at: 'Cut', src: whoosh, volume: 0.2},
];

export default defineReel({
  slug: 'microwave-inside',
  title: "Your microwave cooks from the inside out. It [doesn't]",
  timeline: words as unknown as Timeline,
  voice,
  sfx,
  cover: {badge: 'MYTH', badgeColor: '#FF6A3D', titleY: 0.625, titleH: 0.235},
  scenes: [
    {from: 0,      component: Hook,    theme: 'light', bleed: true, note: 'frame 0: lit microwave, bowl turning'},
    {from: 'Cut',  component: CutOpen, theme: 'light', bleed: true, transition: 'zoom', note: 'cross-section'},
    {from: 'Stir', component: Choice,  theme: 'light', bleed: true, transition: 'zoom', note: 'A-or-B → frame 0'},
  ],
});
```
SceneDef: `from` (the word the picture changes on), `component`, `props`, `theme` ('dark'|'light'),
`transition` ('blur'|'zoom'|'rise'|'fade'|'cut'|'hold'), `bleed` (draw behind the caption), `caption`
({y, hidden}), `note` (mirrors plan.md; shown in Studio's timeline). ReelDef also takes `look` (partial override),
`format` ('explainer'|'film'|'talking-head'), `caption: false`, `base` (a component under every scene, e.g. a
talking-head take), `music` (don't), `reserveBottom` (keep the bottom band free for an overlay you add).

## Word refs
`'grid'` first "grid" at/after the scene's first word · `'grid#2'` the 2nd one · `'pinch to zoom'` a phrase ·
`'grid@end'` the END of the word · `12` a global word index. Matching ignores case and punctuation. A ref that
doesn't exist throws with the words nearby, so a script edit that removes a word tells you which scene to fix.

## useCue(): the one hook every scene uses
```ts
const c = useCue();
c.at('grid')               // frame (scene-relative) where "grid" starts
c.end('grid')              // frame where it ends
c.p('grid', dur?, ease?)   // 0→1 as the word is said (starts `lead` = 0.05 s early, lasts 0.22 s by default)
c.enter('grid', 'pop')     // a style object: fade rise drop left right pop grow zoom blur none
c.exit('later')            // blur-out style from that word
c.between('a', 'b')        // 0→1 between two words (ease-in-out)
c.on('charge')             // boolean: switched on at that word
c.sp('grid')               // a spring from that word
c.step(['one','two','three'])  // index of the last of these words already spoken (-1 before)
c.count('in', '1994@end', 2026, 1994)   // a number rolling between two words
c.sec(0.3)                 // seconds → frames
c.frame, c.t, c.fps, c.len, c.scene     // raw clock, scene info
```
Compose progress values with `mix(a, b, t)`, `clamp01()`, `css(...styles)` (merges transforms and filters instead
of overwriting), easing `E.out / E.back / E.inOut / E.in / E.outSoft`, deterministic `rand(seed)`, `fmt(n)` for
numbers ("2,450,000,000").

## A scene, end to end (the example's `CutOpen`, simplified)
The shipped scene (`reels/microwave-inside/scenes/a.tsx`) goes further: a reel-local camera that frames named regions
(`useCam(FRONT, ON_BOWL, [{at: 'leftovers', ...ON_CUT}])`), a knife clipped by the bowl, a thermal-camera wipe on "hot",
spot meters on "edges" and "cold". The skeleton is the same:
```tsx
export const CutOpen: React.FC = () => {
  const c = useCue();
  const knife = c.p('Cut', c.sec(0.32), E.out, c.sec(0.06));   // the knife comes down on "Cut"
  const open  = c.p('open', c.sec(0.45), E.inOut);             // the section turns to face us on "open"
  const hot   = c.p('hot', c.sec(0.32), E.back);               // chips pop on their words
  const cold  = c.p('cold', c.sec(0.32), E.back);
  return (
    <AbsoluteFill>
      <Camera initial={{x: 540, y: 1075, zoom: 1.5}} keys={[{at: 'leftovers', x: 540, y: 1040, zoom: 1.9, dur: 0.5}]}>
        <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', overflow: 'visible'}}>
          <Interior />
          {open > 0 && <BowlSection heat={1} ice={cold} />}          {/* reel-specific drawings: scenes/props.tsx */}
          <g opacity={1 - open}><BowlFront /></g>
        </svg>
      </Camera>
      {/* Pop: a 6-line local helper in the scene file (scale 0.55→1 + fade, centred on x/y) */}
      <Pop p={hot} x={250} y={650}><Chip variant="solid" color={RED}>82 °C</Chip></Pop>
      <Pop p={cold} x={540} y={1330}><Chip variant="solid" color="#2F7FC1">−2 °C</Chip></Pop>
      <Note x={72} y={1432}>Values illustrative</Note>
    </AbsoluteFill>
  );
};
```
Patterns worth copying:
- **Draw in one SVG coordinate space the size of the design canvas** (1080×1920 for 9:16) inside `<Camera>`; put chips, cards and notes in HTML on top, at
  frame coordinates, so they stay crisp and don't zoom with the camera.
- **One progress variable per word**, named after the word. Anything that should happen "on X" reads `c.p('X')`.
- **A global clock** for continuous motion that must survive scene changes (a turntable, steam):
  `g = (c.frame + c.scene.seqStart) / fps`. The last scene can use the same clock to land on frame 0's exact phase
  so the loop is seamless.
- **Everything is a pure function of the frame.** Never accumulate state across frames (Remotion renders frames
  in parallel and out of order); randomness comes from `rand(seed)` or `noise2D`.
- **Computed values on screen**: the counter shows `fmt(Math.round(c.count('about', 'second', 0, 2.45e9)))`.
- **Reel-specific objects live in `scenes/props.tsx`** (a bowl, a meal box, a heat map). Promote a prop into
  `src/kit/` when a second video needs it.
- **Small shake / overshoot on impact words** (a stamp, an ✕): `Math.sin(c.t * 70) * 9 * (1 - hit)` while `hit` < 1.

## Camera, Dim, Float
```tsx
<Camera initial={{x: 540, y: 975, zoom: 1}} drift={0.035} float={6}
        keys={[{at: 'glass', x: 540, y: 900, zoom: 1.8}, {at: 'crosses', x: 610, y: 980, zoom: 4, dur: 0.5},
               {at: 'whole', zoom: 1}]}>
  …scene in 1080×1920 coordinates…
</Camera>
<Dim p={c.between('grid', 'charge')}>…everything that isn't the named thing…</Dim>
<Float seed={3} amp={8}>…an idle object…</Float>
```
Keys can also `rotate`. Without keys the camera holds the whole scene with a slow push-in, so nothing is ever still.

## Kit (import from `../../src/engine`)
Primitives: `Card`, `Label` (dot + leader line), `Chip`, `Counter`, `Note` (honesty label), `Ring`, `Arrow`,
`Steps`, `Typewriter`, `Mark` (highlight quoted words).
Devices: `Phone` (+`phoneSize`), `Browser`, `Terminal`, `Code`, `Cursor`, `Finger`, `TapRipple`.
iOS: `Keyboard` (+`keyboardLayout` for real key rects), `Messages`, `Notification`, `LockScreen`.
Sources & social: `ChatCard`, `ArticleCard`, `PaperCard`, `RepoCard`, `ProfileCard`/`ChannelCard` (from
`src/account.ts`), `ShareSheet`, `Calendar`, `StatCard`.
Charts: `Bars`, `Gauge`, `NumberGrid`, `Meter`. Maps: `Globe`, `GlobeView`, `globeProject`.
Signature: `PriceTag` (a tag that swings in and stamps the payoff number), `SignOff` (the end pill).
FX: `FieldLines`, `Glow`, `PointCloud`, `Burst`, `ScanLine`.
Codes: `QR` (a real encoder: finders/timing/data highlight, tear, repair), `CodewordGrid`, `Codewords`.
Faces: `FaceCloud` (a real 3D face surface on canvas: dots | depth | ir), `faceToScreen`, `DotBeam`, plus the
biometric set in `faceid.tsx`. Film kit: `Headline`, `SearchField`, `Toggle`, `DataTable`, `EndCard`.
Preview every component: `node tools/still.mjs --kit --at 0.5,1.5,2.5 --sheet`.

## Theme and look
- `theme` per scene switches the ground and caption colours (cross-fade 0.16 s); use it per chapter.
- `useKit()` → `{look, pal, fonts}` inside a scene (`pal` = the active theme's palette); `useTheme()` for 'dark'/'light'.
- `looks/default.json` holds caption, layout, palettes, fonts, voice and motion defaults; a reel overrides with
  `look: {...}`. Keep frame 0 bright: a light chapter or a lit interior for the hook.

## Other aspect ratios (9:16 · 4:5 · 1:1 · 16:9)
A reel is **designed** at one aspect (9:16 unless `aspect` in reel.tsx or the look's size says otherwise) and
**renders** at any preset in `src/engine/aspects.json`:

| Aspect | Size | Layout | For |
|---|---|---|---|
| 9:16 | 1080×1920 | caption on top, stage y 470–1720 | Shorts, Reels, TikTok, Stories |
| 4:5 | 1080×1350 | caption on top, stage y 300–1300 | Instagram / Facebook / LinkedIn feed posts |
| 1:1 | 1080×1080 | caption on top, stage y 250–1040 | LinkedIn, X, Facebook feeds |
| 16:9 | 1920×1080 | picture left (x 40–1180), caption column right | YouTube long-form, websites, slides |

```
npm run still  -- <slug> --aspect all --every 3 --sheet   review/sheet.16x9.png … one sheet per aspect
npm run render -- <slug> --aspect 16:9                    <slug>.16x9.mp4  (also 16:9,1:1 or all; --draft → draft.16x9.mp4)
npm run review -- <slug> --draft --aspect 16:9            review/16x9/report.md, motion measured on that aspect's stage
npm run cover  -- <slug> --aspect 16:9                    cover.16x9.jpg: picture left, title right (a thumbnail)
npm run make   -- <slug> --aspect 9:16,16:9               render + review (+ cover) for each
```
How a scene drawn for one aspect lands in another:
- **Fit (automatic).** The scene is drawn on its design canvas, then scaled so its `box` (default: the design
  stage band) fits inside the target's stage band, centred, with feathered edges (`fit: 'contain'`, the default).
  `fit: 'cover'` fills the band instead and crops. `<Camera>` moves keep working: they centre on the design canvas.
- **`box` makes fitted pictures bigger.** Most scenes use only part of the band. Name the part that must stay
  visible, in design px (`box: {x: 140, y: 560, w: 800, h: 820}`), per scene or once for the reel (`reel.box`), and
  the picture grows to fill the new frame. Check it with `npm run still -- <slug> --aspect 16:9 --words <word>`.
- **Bleed scenes** (`bleed: true`) get a blurred, dimmed copy of themselves behind the fitted picture (`fill:
  'blur'`), so a full-bleed interior never shows bars. `fill: 'backdrop'` uses the plain ground.
- **`variants`** change a scene for one aspect or orientation only (never at the design aspect):
  `variants: {'16:9': {component: SceneWide, fit: 'none'}, square: {box: {x: 90, y: 600, w: 900, h: 800}}}`.
  Caption `y` overrides written for the design aspect are dropped in other aspects.
- **Native layout:** `fit: 'none'` draws the component straight onto the target frame. Lay it out with
  `useStage()` (top, bottom, left, right, cx, cy, w, h of that frame's stage) and `useAspect()` (`{id, design,
  orientation, width, height, native}`): side by side in 16:9, stacked in 9:16. `useCanvas()` says which canvas a
  component is drawn on.
- **Long-form first:** set `aspect: '16:9'` in reel.tsx and draw the scenes for a 1920×1080 canvas (the 16:9
  stage from `useStage()`); the vertical cut is then the fitted one.
- **Tune a look per aspect** in `looks/*.json` → `"aspects"`. For example, bottom subtitles instead of the side
  column in 16:9:
  `"aspects": {"16:9": {"layout": {"stageLeft": 0, "stageRight": 1920, "stageTop": 60, "stageBottom": 770,
  "stageBottomWithCharacter": 770}, "caption": {"x": 0.5, "y": 0.79, "zone": "bottom"}}}`.
- The caption pages are the same in every aspect (they come from words.json); the type scales with the short
  side. At the design aspect nothing changes: the 9:16 render is pixel-identical with or without this system.
- `npm run studio` lists every reel at its design aspect. To preview another, set the `aspect` prop in the
  composition's props panel.

## Rendering
- `npm run still -- <slug> --at 0,2.4,5.5 --sheet` (or `--words grid,rows`, `--every 2`, `--pages 3`) renders
  stills in seconds, no full render. Look at the sheet before every render.
- `npm run render -- <slug> --draft`: half size (540×960 for 9:16), 30 fps, about 10–20 s for a 30-s video.
  Final: full size (1080×1920 for 9:16), 60 fps, H.264, CRF 16, `--gl=angle`. Add `--aspect` for other frames (above).
- Parallel builds of several videos: `REEL_ONLY=<slug> node tools/render.mjs <slug>` bundles only that reel, so
  three videos can render at once without fighting over the shared registry.
- Disk: Remotion's webpack cache writes ~250–300 MB per bundle into `node_modules/.cache`; clear it or disable
  caching when space is tight, and move old renders off the main disk.
- Upload limits: browser upload pages cap around 50 MB; re-encode above ~48 MB (`libx264 -crf 20 -preset slow
  -pix_fmt yuv420p -movflags +faststart`, audio copied).

## A lit-3D variant (when the subject is physical scale)
Another channel built every video as a lit 3D scene (React Three Fiber via `@remotion/three`): true-scale props,
warm key light + cool rim + low fill, bloom and depth of field, a constant camera creep, instancing for
thousands of objects, 2D readouts pinned to 3D points with a `project()` helper, and cues looked up by word prefix
(`at(words, 'prefix', nth)`). Same rules: the voice is the clock, values are computed, one readout at a time,
frame 0 bright. WebGL renders need `--gl=angle` and lower concurrency (2–3) when they fail.

Settings that held across one channel's ~30 lit-3D Shorts (three.js 0.187, R3F 9, `@remotion/three` 4):
- Neutral tone mapping, exposure 0.82–0.9, environment 0.28; bloom intensity 0.3, threshold 0.97, smoothing 0.4
  (higher exposure blew everything out). Clamp highlights at about 2.4 before the bloom.
- **Depth of field: aperture ≈ 0.023 ÷ focus distance** at metre scale. The 0.0005 that looks right on paper did
  nothing. Keep glass out of the depth pass (a `noDepth` flag) or it smears.
- Lights: a warm key from the upper left (1.5–2.6), a cool rim from behind right (1.5–3.2), a low fill (0.12–0.25).
- Camera: a constant creep of +0.8–1.8 % a second (macro 2.4–4.3 %, end card 0.4 %) with a little drift on top;
  blend field of view in log space; set near/far clip planes per shot.
- True scale for everything (a 1.75 m person, a 1 m floor grid, bills at 156 × 66 mm) so sizes can be compared.
- Procedural textures only (canvas), no logos; wait for fonts (`delayRender`) before a canvas texture draws text.
- Scene changes in voice gaps: start on the first silent frame, keep the fast part ≤ 15 frames, and end it ≥ 4
  frames before the next word. A new shot every 2–4 s.

## Choosing a renderer (one Short built three ways)
The same 9-country work-time Short was built in Remotion (2D), three.js (a 131k-particle galaxy) and Blender (coin
stacks). Remotion rendered in 51 s with the clearest data. The particle version rendered in 35 s but was the hardest
to read ("areas are hard to compare"). Blender took about 67 minutes, plus about an hour of rework for every look
change. Use Remotion as the backbone and lit 3D inside it for physical scale. Keep Blender for premium shots
without text, and particles as an effect, never as the chart.

## Music on the beat (voiceless films only)
Narrated videos have no music (voice.md). A film without a voice can cut on the beat instead:
- Measure the grid: beat tracking (e.g. librosa HPSS + `beat_track`, tight), then a least-squares fit of beat times
  (a residual sd of ~5 ms is good). Test 0.5×, 1× and 2× tempo candidates.
- Start the track on a bar line, `beatF(n) = round(beat0 + n·T·fps)`, and map the track's loud section onto the climax.
- Place each SFX by its *measured* attack (frames from file start to the transient), not by its file start.
- Check the render: low-band onsets within ±3 frames of each designed landing.

## Without this engine
The method transfers to any renderer (After Effects, Motion Canvas, Manim, a game engine) if you keep three
pieces: (1) word-level timings for the final voice; (2) a lookup from "word ref" to time; (3) every animated
property written as a function of time since its word. Everything else here (cadence, archetypes, camera drops,
checks) is renderer-independent.
