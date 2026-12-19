# Baby Monkey — Browser Edition

A standalone HTML5 port of **Baby Monkey (Going Backwards on a Pig)**, built from
the same reconstruction and the same Kihon art, audio and level data as the Godot
Windows/iOS project in this repository.

This folder is deliberately separate from the Godot project. It does not export
Godot to the web, does not replace the iOS target, and does not require Godot to
run. The gameplay, scoring, combo, areas, character animation, collision boxes and
speed curve are ported from the C# implementation; the incompatible Godot drawing
and input layers are replaced with Canvas 2D, the Web Audio API and DOM input.

The browser build is not a generic monkey platformer and is not a mock-up. The
area files, obstacle bounds, banana/pepper/coin placement and seasonal costumes
come from the source assets.

## Play locally

Requirements: **Node.js 20+** and npm.

```bash
cd web
npm install
npm run dev
```

Open the URL Vite prints (usually <http://localhost:5173>). The `predev` step
copies the PNG, WAV, MP3 and bitmap-font files the page needs from the repository's
`assets/` folder into `web/public/assets/`. That generated folder is ignored by
git, so there is only one copy of the original content in the repository.

Production build:

```bash
npm run build
npm run preview
```

`npm run build` runs TypeScript checking, the asset preparation step and Vite.
The static output is in `web/dist/`; serve that folder with any static host.

## Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Monkey jump | `A` / `←` | `X` | left button or left half of the game |
| Pig jump | `D` / `→` / `↓` | `B` | right button or right half of the game |
| Smart jump | `Space` / `W` / `↑` | `A` | — (keyboard/gamepad only) |
| Pause | `P` / `Esc` | Start | pause button |
| Mute | `M` | — | header/settings |
| Fullscreen | `F` / `F11` | — | header/settings |

Touch buttons use pointer events and multi-touch; each finger owns its own jump.
The layout respects `safe-area-inset-*` for notched iPhones and keeps the jump
buttons clear of the ground where the characters run.

## What is reproduced

- Two riders, two independent jump velocities, jump buffering, short-hop release,
  coyote time and the source gravity curve.
- Banana, ripe banana, coin, gem and chili-pepper pickups.
- Obstacles, collision widths, destructible debris and the pepper boost that
  destroys obstacles for combo points.
- Score = distance (25 px per point) + pickup bonus, combo multiplier up to 5×,
  high-score persistence and the 1.8-second crash-to-game-over sequence.
- Area streaming from `Areas.kfab`: safe start, difficulty tiers, bonus-gem
  sections, seasonal Halloween/Christmas areas and the same pacing rules.
- Menu, instructions, settings, pause, game-over and restart screens, plus the
  original pause/replay/main-menu artwork.
- Parallax background, character shadows, dust and flame particles, camera shake
  and hit-stop.
- Seasonal costumes selected from the system month (October/December), matching
  `SeasonalResolver`.
- Both original soundtrack tracks (`BabyMonkeySynth.mp3` for menus,
  `BabyMonkeyLoopable.mp3` during a run) plus the original WAV effects, with
  separate music/effect volume and mute controls, unlocked only after a user
  gesture.

Not included: the original intro movie (Theora is not a browser format), the
account/leaderboard service, and the store/coin-pack screens. The angel-wings
revive from the game-over screen is included and costs 50 banked coins.

## Project layout

```text
web/
  index.html              page shell and all overlays
  src/main.ts             boot, DOM events, loading, persistence wiring
  src/game.ts             state machine and fixed 60 Hz tick
  src/hero.ts             monkey/pig physics, particles and collision boxes
  src/level.ts            area streaming, colliders, debris
  src/session.ts          score, coins, streak and combo tiers
  src/render.ts           Canvas 2D world, characters, parallax and HUD
  src/assets.ts           atlas frame lookup, bitmap fonts, preloading
  src/input.ts            keyboard, gamepad, touch and canvas-half input
  src/audio.ts            Web Audio effects and HTMLAudio music
  src/save.ts             localStorage progress/settings
  src/content.json        generated from the original .kfab/.kss files
  tools/extract_content.py  regenerates content.json from ../assets
  tools/prepare-assets.mjs  copies browser-safe assets into public/assets
  tests/                  Vitest checks for scoring, combo, physics and content
```

Regenerate the flattened content after changing the source assets:

```bash
cd web
npm run extract-content
```

The Python script reads the plists directly and writes a compact frame/area
manifest. It does not modify the Godot assets.

## Testing

```bash
cd web
npm test
npm run build
```

`npm test` covers scoring and persistence math, combo tiers, the source jump
physics, collision boxes, obstacle debris and the generated content manifest.
For a manual smoke test, start the dev server and verify: Play → both jump
buttons → banana collection → pause/resume → tab hide → game over → replay.

## Deployment

The checked-in workflow `.github/workflows/pages.yml` builds the app and deploys
it to GitHub Pages when `main` is updated (or manually via **Actions → Deploy
browser edition → Run workflow**). In the repository's **Settings → Pages**, set
the source to **GitHub Actions** once.

The project is a GitHub Pages *project site*, so the workflow builds with:

```bash
VITE_BASE=/BananaHop/ npm run build
```

If you fork under another repository name, change `VITE_BASE` to `/<repo-name>/`.
For a custom domain or a root site, use `VITE_BASE=/`.

Any static host works: run `npm run build` and upload `web/dist/` (for example
Netlify, Cloudflare Pages or an S3 bucket). There is no server-side code, no
account and no network API.

## Browser support

Tested with Chromium via the repository's browser QA flow, and the layout is
responsive down to a 393 × 852 phone viewport. The code uses Canvas 2D, pointer
events, Web Audio, `dvh`, CSS `cqh` container units and `env(safe-area-inset-*)`.
Current Safari (iOS 16.4+) and Firefox support those features. The game is a
landscape experience; portrait remains playable with letterboxing.

HTMLAudio is used for the two long music tracks so decoding stays off the main
thread, and effects are decoded lazily through Web Audio. Both tracks are
preloaded in hidden media elements while the sprites and fonts load, then cached
for the rest of the session. Playback starts inside the first click or keypress
that unlocks audio, so it also works on iPhone Safari; the music volume slider
still applies. The page pauses the audio context, the simulation and the music
when the tab is hidden. Every WAV in `assets/audio` is copied into the build;
gameplay and menu events load their effects on demand, including the intro
jingle, menu vocal, pepper bloop and witch explosion.

If an iPhone has the hardware silent switch on, Safari mutes HTML audio (the
same rule applies to Web Audio); the game cannot override that switch. Use the
phone's volume buttons or turn silent mode off for music in the browser build.

## Licensing

The MIT license in the repository root covers **this browser source code**. It
does **not** cover the original Kihon artwork, audio, fonts or level data in
`assets/`. Those files are included in this repository for preservation and
interoperability research only; see `NOTICE` and the “Legal status” section of
the root README. No commercial use, App Store distribution or redistribution of
a built game containing those assets is granted by this project. If you fork the
code, replace the original content with assets you have the right to use.
