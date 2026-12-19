# Browser (HTML5) Port

This page records what the browser edition reuses, how it is put together, what is
missing and what has and has not been verified. Run, test and deploy steps are in
[`../web/README.md`](../web/README.md) and in the root
[README deployment section](../README.md#deploy-the-browser-build).

The browser edition lives entirely in `web/`. It is a separate target: it does not
replace or change the Windows, iOS or Android builds, and those builds do not
depend on it.

> **Status:** complete and playable, covered by 25 unit tests and a browser QA
> run. Built and served from both `/` and `/BananaHop/`. Not yet played on a
> physical iPhone, iPad or Android phone; see
> [Verification](#5-verification).

---

## 1. Why it is not a Godot web export

Godot 4 does not support exporting C#/.NET projects to the web — the .NET runtime
is supported on desktop, Android and iOS only — and the C# game is written against
Godot's rendering, scene and input APIs, which do not exist in a browser tab. An
export was therefore not an option.

The browser edition keeps the parts that define the game and replaces the parts
that cannot run:

| Kept | Replaced |
|---|---|
| Original Kihon art, fonts, audio and `Areas.kfab` level data | Godot renderer → Canvas 2D |
| The measured gameplay rules (fixed 60 Hz step, two riders, separate jumps, coyote time, input buffering, combo tiers, season selection) | Godot audio → Web Audio API and HTMLAudio |
| The original pacing and difficulty tables | Godot input → keyboard, gamepad and pointer events |
| The original menu/pause/game-over artwork | Godot UI → DOM overlays and a safe-area-aware canvas |

This is a rewrite of the runtime, not of the game. It is not a generic monkey
platformer, a landing page or a mock-up: the area layouts, obstacle bounds,
pickup placement and seasonal costumes come from the source assets.

---

## 2. What is reused from the repository

| Source | Use in the browser build |
|---|---|
| `assets/**/*.png`, `*.fnt`, `*.wav`, `*.mp3` | Copied into `web/public/assets/` by `web/tools/prepare-assets.mjs` at dev/build time: 57 PNG atlases/textures, 9 bitmap fonts, 36 WAV effects and both MP3 tracks (104 files, ~13 MiB). The generated folder is gitignored, so the Kihon content still exists in exactly one place. |
| `assets/areas/*.kfab`, sprite-sheet `.kss` files | Parsed offline by `web/tools/extract_content.py` into `web/src/content.json`: 82 area layouts, 23 sprite sheets with trims and source offsets, ground height, base speed and the 28-step difficulty table. |
| `Scripts/` C# gameplay | Re-implemented in TypeScript: the 480 × 320 logical playfield, 250 px/s base scroll speed, 25 px per distance point, per-rider gravity ramps, jump buffering and coyote time. |
| `Scripts/SeasonalResolver` behaviour | The same rule: October renders the Halloween set, December the Christmas set, otherwise the default set. |
| Save fields | High score, total coins, total bananas, record streak, audio settings and reduced motion, in `localStorage` under `bananahop.browser.v1`. |

`content.json` is committed and regenerated with `npm run extract-content` after
an asset change; the Python script only reads the plists and writes the compact
manifest, it never edits the Godot assets.

---

## 3. Architecture

| File | Responsibility |
|---|---|
| `web/index.html` | Page shell, menus, settings, pause and game-over overlays, loading screen |
| `web/src/main.ts` | Boot, loading, DOM events, settings wiring, persistence |
| `web/src/game.ts` | Screen state machine and the fixed 60 Hz tick with interpolation |
| `web/src/hero.ts` | Monkey and pig physics, animation, collision boxes, particles |
| `web/src/level.ts` | Area streaming, terrain, colliders, destructible debris |
| `web/src/pickups.ts` | Banana, ripe banana, coin, gem and pepper pickups |
| `web/src/session.ts` | Score, coin bank, combo window, multiplier tiers |
| `web/src/render.ts` | Canvas 2D world, characters, parallax, HUD, screen shake |
| `web/src/assets.ts` | Atlas frame lookup, bitmap fonts, preloading |
| `web/src/input.ts` | Keyboard, gamepad, multi-touch buttons and canvas halves |
| `web/src/audio.ts` | Web Audio effects, HTMLAudio music, unlock, mute and volumes |
| `web/src/save.ts` | `localStorage` load/save with defensive parsing |

The simulation always advances in `1/60` s steps and draws with an interpolation
factor, so jump arcs and scoring behave the same on a 60, 90 or 120 Hz display.

---

## 4. Feature parity

| Area | State |
|---|---|
| Baby monkey riding backwards on the pig | Reproduced |
| Separate monkey and pig jumps, plus a smart jump | Reproduced |
| Coyote time, input buffering, short-hop release | Reproduced |
| Bananas, ripe bananas, coins, gems | Reproduced |
| Pepper boost that destroys obstacles | Reproduced |
| Obstacles, pits, destructible debris | Reproduced |
| Distance scoring, pickup bonus, 2.5 s combo window, up to 5× multiplier | Reproduced |
| Streaming procedural areas, safe start, difficulty tiers, bonus-gem sections | Reproduced |
| Halloween and Christmas areas and costumes | Reproduced (from the system month) |
| Parallax, shadows, dust/flame particles, camera shake, hit-stop | Reproduced |
| Menu, instructions, settings, pause, game over, replay | Reproduced |
| Angel-wings revive for 50 banked coins | Reproduced |
| All 36 sound effects and both music tracks, mute and volumes | Reproduced |
| High score, coin/banana totals, streak and settings persistence | Reproduced |
| Keyboard, gamepad, multi-touch, fullscreen, safe areas, tab-hidden pause | Adapted for the browser |
| Intro movie | Not included (Theora is not a browser format) |
| Account/Facebook leaderboards, store, coin packs, missions and achievements screens | Not included (no backend and no storefront in a static build) |
| Costume selection UI | Not included; the seasonal costume is chosen automatically |

Everything not included is a screen or service around the game, not a gameplay
system; the run itself is complete.

---

## 5. Verification

Automated (`cd web && npm test`, 25 tests in 5 files):

- scoring, coin spending, persistence round-trip and combo tiers;
- jump physics constants, collision boxes and continuous collision;
- the generated content manifest: every referenced sprite exists, source trims
  and sizes match the atlases, areas and difficulty tiers are present;
- the audio set: all 36 WAV effects and both MP3s exist, are non-empty and the
  tracks carry valid ID3 headers.

Build: `npm run build` runs `tsc --noEmit`, the asset preparation step and Vite.
Both base paths have been built: `/` (root hosts) and `/BananaHop/` (GitHub
Pages).

Browser QA: menu → play, independent monkey/pig/smart jumps, banana and coin
collection, combo increase, pause/resume, crash → game over → replay, settings,
mute and volume persistence, fullscreen, portrait/landscape resize and tab-hidden
pause. The repository's clip is [`media/web-qa.webm`](media/web-qa.webm); a
root-path build was also driven in the browser after the deployment work to
confirm the assets resolve without a base path. The game-over screen's angel-wings
revive spends 50 banked coins and stays disabled until the bank holds them.

Not verified here:

- real iPhone Safari, iPad Safari and Android Chrome, and their touch ergonomics;
- audio balance and whether any effect is audibly wrong (the QA environment has
  no speakers, and the recording is video-only);
- long sessions on low-end phones, memory growth and battery impact;
- iOS hardware silent-switch behaviour, which the browser cannot override.

---

## 6. Deployment

The build is static: no server, database, login or API. Four hosts have a
checked-in configuration or workflow:

| Host | File | Base path |
|---|---|---|
| GitHub Pages | `.github/workflows/pages.yml` | `/BananaHop/` |
| Render | `render.yaml` (static site, `rootDir: web`) | `/` |
| Netlify | `web/netlify.toml` (base directory `web`) | `/` |
| Vercel | no config needed; Root Directory `web`, Vite preset | `/` |

Cloudflare Pages has no one-click button for this repository (Cloudflare's deploy
button targets Workers and clones a single subdirectory, while the build reads
`assets/` next to `web/`); create a Pages project in the dashboard with root
directory `web`, build `npm run build` and output `dist`. Exact links, buttons and
per-host steps are in the [root README](../README.md#deploy-the-browser-build).

Every host except GitHub Pages serves from the domain root, which is the Vite
default. A wrong base path is the usual cause of a page that loads but shows no
game.

---

## 7. Licensing

The MIT license in the repository root covers the browser source code. It does
not cover the original Kihon art, audio, fonts or level data in `assets/`, which
are included for preservation and interoperability research only — see
[`../NOTICE`](../NOTICE). Hosting a public build therefore needs the rights
holders' permission, no matter which host serves it.
