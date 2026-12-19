# Baby Monkey (Going Backwards on a Pig)

**A native Windows, iPhone and Android reconstruction of the 2011 iOS endless runner — rebuilt from scratch in C# on Godot 4.7 — plus a standalone HTML5 browser edition.**

No emulator, no original engine binary, no external runtime dependencies. On Windows, one executable, one folder, no installation. On iPhone and Android the same C# game ships as a normal 64-bit app. The browser edition runs from a static website with no install.

---

## Objective

Keep a mobile game from 2011 playable on hardware that exists today.

The original shipped for iOS 4.3 on 32-bit ARM. That platform is gone: the store listing is gone, the binary will not run on a modern device, and the engine it was built on was never released outside the studio. This project re-implements the game natively for Windows x64, 64-bit ARM64 iPhone and 64-bit ARM64 Android, and separately for the browser, reproducing the gameplay, the content and the feel without emulation.

Concretely: **61 C# files, ~18,000 lines**, driving 690 original art and data assets, rendering at 1080p and above from a 480 × 320 source.

### Platform status at a glance

| Platform | Target | Package / entry point | Build guide |
|---|---|---|---|
| Windows | 10/11 x64, OpenGL 3.3+ | `build/win64/BabyMonkey.exe` | This README |
| iPhone / iPad | 64-bit ARM64, iOS 14+ | Xcode app → device or unsigned IPA | [`docs/IOS_BUILD.md`](docs/IOS_BUILD.md), [`docs/IOS_SIDELOAD.md`](docs/IOS_SIDELOAD.md) |
| Android | 64-bit ARM64, Android 7.0+ (API 24+), Vulkan | `build/android/BabyMonkey.apk` / `.aab` | [`docs/ANDROID_BUILD.md`](docs/ANDROID_BUILD.md) |
| Browser | Desktop Chrome/Firefox/Safari, iPhone Safari, iPad Safari, Android Chrome | Static site in `web/dist/` | [`web/README.md`](web/README.md) |

The Windows, iOS, Android and browser versions share the same source, original Kihon art/audio and `Areas.kfab` level layouts. They are separate build targets; changing one does not replace another.

---

## Mission

Preservation, not remastering.

1. **Faithful behaviour.** Physics, timing, scoring, combo tiers, missions and seasonal themes follow the original rules — including the fixed simulation tick the original depended on.
2. **Original content untouched.** The art, audio and level data are the shipped originals, not recreations. Nothing is redrawn or re-recorded.
3. **Honest documentation.** Where the reconstruction had to guess, the repository says so — see [`docs/AUDIT_REPORT.md`](docs/AUDIT_REPORT.md).
4. **Runs forever.** A single portable executable with the runtime and assets embedded, so the game does not depend on a store, a service or a specific machine being online.

---

## Difficulties

What made this project hard, and what it cost.

| # | Problem | Why it was hard |
|---|---|---|
| 1 | **No source code** | The original engine (Kata, in-house) was never released. Only compiled 32-bit ARM binaries existed, so every system — physics, spawning, scoring, audio, UI — had to be re-implemented in C# by observing behaviour and measuring results. |
| 2 | **Undocumented asset formats** | The game stores its world in `.kfab`, `.kscene`, `.kss`, `.kata` and `.kparticle` files: hybrid binary/plist containers with no specification. Each one needed its own parser. Startup parses **472 prefab files, 37 sprite atlases, 18 fonts and 76 audio streams**. |
| 3 | **Sprite atlas reconstruction** | Frames are trimmed and sometimes rotated, with per-frame source offsets and colour rects. Every frame has to be rebuilt out of the atlas at load time, correct to the pixel, or the art tears. |
| 4 | **Frame-exact physics** | The original ran on a fixed tick. Jump feel depends on that: variable-rate physics makes the same input produce different arcs. Reproduced with a deterministic 60 Hz clock, sub-step interpolation, coyote time, input buffering and a 120-frame rollback buffer. |
| 5 | **Resolution independence** | 480 × 320 source art on 1080p, 1440p and ultrawide displays without stretching or cropping the playfield — solved with `canvas_items` stretch plus a runtime Catmull-Rom upscale shader, and a logical playfield that stays 480 × 320 regardless of window size. |
| 6 | **Packed-build asset loading** | Godot cannot enumerate a packed archive through `System.IO`, and imported resources exist inside it only as `.import` sidecars. Asset discovery had to move onto `DirAccess`/`FileAccess`, and atlas images onto `ResourceLoader`. This was the difference between a working build and one that booted with no fonts, no audio and no sprites. |
| 7 | **Silent export failures** | Godot's .NET exporter ships an engine-only executable if the project has no `.sln`, with no error at export time. The result launches and immediately dies with an access violation. Two separate crash classes had to be traced before the build was trustworthy. |

---

## Playing

**Windows requirements** — Windows 10/11 x64 · OpenGL 3.3 or newer · ~200 MB of disk.

Download the release archive, extract it anywhere, run `BabyMonkey.exe`. Nothing is installed, nothing is written to the registry, no administrator rights are needed, and the .NET runtime travels inside the executable. The folder can live on a USB stick.

On Windows, progress is stored in `%APPDATA%\BabyMonkey\` — outside the game folder, so updating the executable never touches your save.

| Action | Keyboard | Gamepad |
|---|---|---|
| Smart jump | `Space` / `W` / `↑` | `A` (Xbox) · `✕` (PS) · `B` (Switch) |
| Monkey jump | `A` / `←` | `X` (Xbox) · `□` (PS) · `Y` (Switch) |
| Pig jump | `D` / `→` / `↓` | `B` (Xbox) · `◯` (PS) · `A` (Switch) |
| Pause / back | `P` / `Esc` | `Start` / `Back` |
| Store · Settings · Fullscreen | `S` · `O` · `F11` | `LB` · `Y` |
| Menu navigation | arrows / `WASD` | D-pad · left stick |

Gamepads are auto-detected (Xbox, PlayStation, Nintendo Switch, and any SDL-compatible
controller). Godot normalizes every pad to the Xbox button layout, so only the on-screen
glyph labels differ per family — the Nintendo A/B and X/Y labels are swapped to match the
physical buttons.

Every control is rebindable in *Settings → Controls*. Use `Q` / `E` (or the shoulder
buttons) to switch between the **Keyboard** and **Gamepad** tabs, select a row and press
confirm to rebind, and `R` to reset the active tab to defaults. The Gamepad tab also exposes
a **Gamepad Profile** selector (Auto / Xbox / PlayStation / Switch, controlling only the
displayed glyphs) and a **Stick Deadzone** slider. Rebinding a button that is already in use
swaps the two bindings so no two actions share one physical button.

On iPhone and Android, the original two-button touch scheme is restored: tap the left
on-screen button (or the left half of the screen) for a monkey jump, and the right button
(or right half) for a pig jump. Both buttons accept multi-touch holds, and the layout is
kept inside the display safe area. On Android the system Back gesture opens the pause
menu, closes the current submenu, or leaves the game only from the root menu.

The seasonal theme follows the system clock (October = Halloween, December = Christmas);
`F2` cycles it on demand on desktop. Progress, settings, costumes and high scores persist
in the platform's app-data directory and the game works offline.

### iPhone / iPad

The iOS target is a native 64-bit ARM64 Godot app for iOS 14 or newer. It keeps the
original characters, physics, 60 Hz fixed simulation, animations, procedural areas,
score/combo rules, seasonal costumes, menus, store, credits and all 36 WAV effects plus
both music tracks. It uses Godot's Mobile/Metal renderer, sensor-landscape orientation,
safe-area-aware HUD/menu layout and suspend-time saving. The Windows export preset and
executable path are unchanged.

**What is needed to build it**

- a Mac with Xcode, the .NET 8 SDK and **Godot 4.7.2 .NET** plus its export templates;
- an Apple ID team (a free personal team runs on your own device for 7 days; a paid team
  is needed for Ad Hoc, TestFlight or the App Store);
- an ARM64 iPhone or iPad and a USB cable.

The repository already contains the `iOS` preset and `docs/IOS_BUILD.md` walks through
every step. The short version is:

1. Build and import the project on the Mac:

   ```bash
   dotnet build BabyMonkey.sln -c Release
   mkdir -p build/ios
   /Applications/Godot_mono.app/Contents/MacOS/Godot --headless --path . --import
   /Applications/Godot_mono.app/Contents/MacOS/Godot --headless --path . \
     --export-release "iOS" build/ios/BabyMonkey.xcodeproj
   ```

2. In Godot's **Project → Export → iOS** set the **App Store Team ID** (the preset ships
   with `YOURTEAMID`) and, if needed, a unique **Bundle Identifier**. The preset exports
   an Xcode project rather than calling Xcode itself.
3. Open `build/ios/BabyMonkey.xcodeproj` in Xcode, choose your Team under
   **Signing & Capabilities**, select the connected iPhone and press **Run** (⌘R).
4. On iOS 16+, enable **Settings → Privacy & Security → Developer Mode** once, then trust
   the developer app under **Settings → General → VPN & Device Management** if prompted.

Full detail — preset options, manual signing, Ad Hoc/TestFlight/App Store archives,
device checks, troubleshooting and the NativeAOT caveats — is in
[`docs/IOS_BUILD.md`](docs/IOS_BUILD.md). The portability audit and exact source changes
are in [`docs/IOS_PORT.md`](docs/IOS_PORT.md).

**Unsigned IPA for sideloading**

A prebuilt `.ipa` is deliberately not committed to this repository. The game contains
original Kihon assets, `build/` and `*.ipa` are gitignored, and an IPA signed with someone
else's certificate will not install on your phone. Instead, the manual
**Build unsigned iOS IPA** GitHub Actions workflow builds an unsigned arm64
`BananaHop-unsigned.ipa` artifact on a macOS runner:

1. Open the repository's **Actions** tab, select **Build unsigned iOS IPA**, click
   **Run workflow**, and wait for the macOS job.
2. Download the `BananaHop-unsigned-ipa` artifact and unzip it.
3. Install it with Sideloadly or AltStore using **your own Apple ID**. The tool re-signs
   the app with your certificate; a free Apple ID expires after 7 days.

The workflow and local-Mac commands, signing options and troubleshooting are in
[`docs/IOS_SIDELOAD.md`](docs/IOS_SIDELOAD.md). The unsigned IPA is for personal device
installation only — do not redistribute it, because the original art and audio are not
MIT-licensed.

**Device-only checks still required:** NativeAOT JSON saves, Theora intro playback, Metal
rendering, silent-switch audio and real touch ergonomics cannot be verified on Linux.
The repository icon is 512 × 512; supply a native 1024 × 1024 icon before an App Store
submission.

### Android

The Android target is a native 64-bit **arm64-v8a** Godot app, not a web wrapper and not an
emulator. It reuses the same C# gameplay, original art/audio and level data as the Windows
and iOS builds. The `Android APK` and `Android AAB` presets are in `export_presets.cfg`.

There was no Android release of the 2011 game to wrap: Kihon shipped it on iOS only, for
32-bit ARM. This port is built from the existing C# reconstruction, not from an Android
APK, and no original engine binary is used.

| Setting | Value |
|---|---|
| ABI | `arm64-v8a` only (no 32-bit libraries) |
| Minimum Android | API 24 (Android 7.0) |
| Target Android | API 36 |
| Package ID | `com.thatnoisy.bananahop` |
| Version | `1.0.0` (version code `1`) |
| Renderer | Godot Mobile renderer (Vulkan), 2D canvas |
| Orientation | Sensor landscape, both directions |
| Display | Edge-to-edge, immersive, safe-area-aware |
| Permissions | None — no internet, storage, location or account permission |
| Outputs | `build/android/BabyMonkey.apk`, `build/android/BabyMonkey.aab` |

**What is preserved:** the monkey-on-pig setup, separate monkey and pig jumps, the
smart jump, coyote time and input buffering, the fixed 60 Hz simulation, procedural
`Areas.kfab` sections, bananas/ripe bananas/coins/gems, power-ups and pepper boost, combo
and multiplier scoring, missions, shop, seasonal Halloween/Christmas themes, all 36 sound
effects, both music tracks, high-score persistence, pause/game-over/restart and the
original credits. Android adds multi-touch, safe-area layout, immersive full screen,
Back-button navigation and suspend-time saves.

**Install a built APK**

Build it locally with the commands below, or download the arm64 artifact produced by the
manual **Build Android APK/AAB** GitHub Actions workflow. Then either sideload the APK or
use Android Studio's Run button:

```bash
adb install -r build/android/BabyMonkey.apk
adb shell monkey -p com.thatnoisy.bananahop -c android.intent.category.LAUNCHER 1
```

On the phone, enable **Install unknown apps** for your file manager/browser if you copy the
APK across, or install directly over USB with `adb`. The game is offline after install and
stores progress inside the app sandbox; clearing app data or uninstalling removes the save.

**Build from source**

Requirements: .NET 8 SDK, **Godot 4.7.2 .NET** with export templates, JDK 17, Android SDK
platform 36 + build-tools 36.0.0, and the .NET Android workload. The short version:

```bash
# first export: install the Gradle template and build a debug APK
godot --headless --path . \
  --install-android-build-template \
  --export-debug "Android APK" build/android/BabyMonkey-debug.apk

# later builds / release APK / Play-ready AAB (release key needed)
godot --headless --path . --export-debug "Android APK" build/android/BabyMonkey-debug.apk
godot --headless --path . --export-release "Android APK" build/android/BabyMonkey.apk
godot --headless --path . --export-release "Android AAB" build/android/BabyMonkey.aab
```

The export uses Godot's Gradle build template, so `android/build/` becomes a complete
Gradle project that Android Studio can open. You do not edit generated Java/Kotlin to
change gameplay; change the C# project, re-export, and let Gradle package it. Release
signing can be supplied through the standard `GODOT_ANDROID_KEYSTORE_RELEASE_*`
environment variables so no keystore or password is committed.

Full step-by-step instructions — SDK setup, editor and command-line export, debug vs
release signing, Play Console AAB upload, Android Studio, device checks and
troubleshooting — are in [`docs/ANDROID_BUILD.md`](docs/ANDROID_BUILD.md). The research,
feature audit, what could not be reproduced and verification limits are in
[`docs/ANDROID_PORT.md`](docs/ANDROID_PORT.md).

**Android limitations:** the APK/AAB build is verified, but visual gameplay could not be
QA'd in this environment. The sandbox has no KVM, and the software Android emulator's
SwiftShader Vulkan device failed at present time; a GL Compatibility fallback hit Godot's
GLES uniform limit. A physical ARM64 phone must confirm rendering, touch ergonomics,
performance, heat/battery and suspend/resume. The preset uses the Mobile/Vulkan renderer,
so the phone needs a working Vulkan driver (standard on modern ARM64 devices). Without a
release secret the CI builds a debug APK; with one it builds a release APK and AAB. A Play
upload still needs your own release key. Like the other targets, the Kihon assets remain
non-MIT, so a public APK/AAB distribution needs the rights holders' permission.

---

## Browser edition

A separate, standalone HTML5 version lives in [`web/`](web/README.md). It is **not** a
Godot web export and it does not change the Windows, iOS or Android targets. The browser
client reuses the same reconstructed rules, original sprites/audio and `Areas.kfab` level
data, drawn with Canvas 2D and played through the Web Audio API. It is a complete game,
not a landing page or a demo.

**What is in it**

- the baby monkey riding backwards on the pig, with separate monkey and pig jumps and a
  smart jump;
- the fixed-tick two-rider physics, jump arcs, coyote time and input buffering;
- bananas, ripe bananas, coins, gems, pepper boost, combo/multiplier scoring and missions;
- streaming procedural areas, all seasonal costumes and the original parallax art;
- particles, screen shake, the menu/run music tracks and all 36 sound effects;
- menus, instructions, settings, pause, game over, replay and wings revive;
- high scores and totals saved in `localStorage`, with mute and volume controls;
- responsive safe-area canvas, keyboard/gamepad/multi-touch input, fullscreen, and
  automatic pause when the tab is hidden.

**Run it locally**

```bash
cd web
npm install
npm run dev
```

Open the URL printed by Vite. The production build is a static folder:

```bash
npm run build   # writes web/dist/
npm run preview # serve the production build locally
```

**Controls:** `A` / `←` = monkey jump, `D` / `→` = pig jump, `Space` / `W` / `↑` = smart
jump, `P` / `Esc` = pause. On iPhone and Android the same jumps are two large multi-touch
buttons that respect the display safe area and never require a keyboard.

**Deploy it anywhere static.** The build is plain HTML/CSS/JS plus the game assets;
there is no server, database, login or API, so Replit, Vercel and AWS all work. The only
two settings that matter are the build directory (`web/`) and the base path
(`VITE_BASE`):

| Host | What to do | Base path |
|---|---|---|
| **GitHub Pages** | The checked-in [`.github/workflows/pages.yml`](.github/workflows/pages.yml) builds and deploys on pushes that touch `web/` or `assets/`. | `/BananaHop/` (the workflow sets it) |
| **Vercel** | Import the repo, set **Root Directory** to `web`, Framework Preset **Vite**, Build Command `npm run build`, Output Directory `dist`. Or run `cd web && npx vercel --prod`. | `/` |
| **Replit** | Import the repo, open a Shell, run `cd web && npm install && npm run dev -- --host 0.0.0.0`, then open the Webview. For a published static app use `npm run build` and serve `web/dist`. | `/` (or the Replit preview URL path) |
| **AWS S3 + CloudFront** | `cd web && VITE_BASE=/ npm run build`, then `aws s3 sync dist/ s3://YOUR_BUCKET/ --delete`. Put CloudFront in front for HTTPS/caching, with `index.html` as the default root object. | `/` |
| **Netlify / Cloudflare Pages / nginx** | Build with `npm run build` in `web/`, publish `web/dist/`. | `/` |

Use `VITE_BASE=/` for a root domain (Vercel, Replit, S3, custom domain). Use
`VITE_BASE=/BananaHop/` only when the site is served from a repository subpath, as GitHub
Pages does. If the base path is wrong, the page loads but the JS/CSS assets 404.

Replit, Vercel and AWS can run the same build at once; they are independent copies of a
static site. There is no shared backend or account to configure. The only caveat is the asset
licence: the original Kihon art/audio are not MIT, so a **public** deployment needs the
rights holders' permission regardless of whether it is Replit, Vercel or AWS.

**Browser limitations:** the intro movie, account service and store screens are
intentionally not part of the web build. The original Kihon content remains subject to
the licensing restrictions in [`NOTICE`](NOTICE); the MIT grant covers the browser source
code only. Audio starts only after a user gesture, as required by browser autoplay rules.

---

## QA recordings

### Browser edition

A 13-second capture of the browser build (desktop Chromium, 1280 × 720): menu → **Play** →
independent monkey, pig and smart jumps while collecting bananas → pause → resume. The score and combo counter in the
recording are live game state, not a mock-up.

<video src="docs/media/web-qa.webm" controls preload="metadata" width="100%"></video>

[Download/open the browser QA clip](docs/media/web-qa.webm) (WebM, 1280 × 720, ~0.9 MB).

**What this clip exercises:** menu, run start, keyboard input for both riders, banana
pickup/scoring, combo increase, pause overlay and resume. Audio is present in the game but
the capture is video-only; the sandbox has no speakers.

### Android

There is **no Android gameplay clip** in this repository. The ARM64 APK/AAB builds,
signature, SDK levels, ABI and 16 KB alignment were verified, and a temporary x86_64 QA build installed and
started its C# assembly on an Android 15 emulator, but the software emulator could not
render the game reliably (no KVM; SwiftShader Vulkan present failure). Do not read the
browser clip above as Android evidence. Use a physical ARM64 phone and the checklist in
[`docs/ANDROID_BUILD.md`](docs/ANDROID_BUILD.md) to record one.

### iPhone / iPad

There is **no iOS gameplay clip** in this repository. A genuine clip needs a Mac with
Xcode/a signed build and a physical iPhone, and neither is available in the Linux CI
environment. The browser clip is not an iOS substitute. The native iOS build and signing
steps are in [`docs/IOS_BUILD.md`](docs/IOS_BUILD.md); the unsigned-IPA route is in
[`docs/IOS_SIDELOAD.md`](docs/IOS_SIDELOAD.md).

---

## Building

Requires the .NET 8 SDK and **Godot 4.7.2 Mono** (with its export templates installed).

```powershell
dotnet build BabyMonkey.sln -c Release
godot --headless --path . --import
godot --headless --path . --export-release "Windows Desktop" build/win64/BabyMonkey.exe
```

The export preset is versioned in `export_presets.cfg`. Keep `BabyMonkey.sln` — without it the managed payload is silently omitted from the executable.

For iOS, run the same build and import with the .NET editor on macOS, then export the
Xcode project (the `build/ios` folder must exist first):

```bash
mkdir -p build/ios
/Applications/Godot_mono.app/Contents/MacOS/Godot --headless --path . --import
/Applications/Godot_mono.app/Contents/MacOS/Godot --headless --path . \
  --export-release "iOS" build/ios/BabyMonkey.xcodeproj
```

Then set your team ID and signing in Xcode and run on the device. Step-by-step,
including free provisioning and Ad Hoc/TestFlight/App Store: [`docs/IOS_BUILD.md`](docs/IOS_BUILD.md).
For an unsigned IPA (GitHub Actions or a local Mac) and sideloading instructions,
see [`docs/IOS_SIDELOAD.md`](docs/IOS_SIDELOAD.md).

### Android build

Install the .NET Android workload once, then build/import and export. The Gradle build
template is installed into `android/build/` the first time; the output folders must exist
before Godot is called.

```bash
dotnet workload install android
dotnet build BabyMonkey.sln -c Release
mkdir -p build/android
godot --headless --path . --import

# first export only: installs the Gradle template and builds a debug APK
godot --headless --path . \
  --install-android-build-template \
  --export-debug "Android APK" build/android/BabyMonkey-debug.apk

# later / release builds
godot --headless --path . --export-release "Android APK" build/android/BabyMonkey.apk
godot --headless --path . --export-release "Android AAB" build/android/BabyMonkey.aab
```

`Android APK` and `Android AAB` both target `arm64-v8a` only. Debug signing uses the
Godot debug keystore; release signing reads the standard
`GODOT_ANDROID_KEYSTORE_RELEASE_PATH`, `_USER` and `_PASSWORD` environment variables. The
manual **Build Android APK/AAB** workflow runs the same commands and uploads artifacts.
Full setup, signing, Play Console and Android Studio instructions:
[`docs/ANDROID_BUILD.md`](docs/ANDROID_BUILD.md).

---

## Credits

This port exists because of the people who made the original. Everything here is a reconstruction wrapped around their work.

| Role | Credit |
|---|---|
| Original game design, art, animation, audio, level design | **Kihon** |
| Original engine | **Kata** — Kihon's in-house engine (`KataCC*` behaviour classes) |
| Original release | *Baby Monkey (Going Backwards on a Pig)*, iPhone / iOS, 2011 · bundle identifier `com.kihon.babymonkey` |

**On the original team.** The individual credits for the people who built the iPhone game are preserved inside the game itself: the original credits screen ships untouched in this repository as `assets/menus/Credits.kfab` and is rendered in-game under **Settings → Credits**. Any credit for the original work belongs to those people and to Kihon. This repository only re-implements the runtime around their content.

| Component | Credit / licence |
|---|---|
| Native port (C# re-implementation) | This repository |
| Browser port (TypeScript/Canvas 2D) | This repository |
| Engine and runtime | [Godot Engine](https://godotengine.org) 4.7.2 — MIT |
| Managed runtime | .NET 8 — MIT |
| Browser tooling | Vite, TypeScript, Vitest — MIT |

---

## Legal status

- No original engine binary, store backend or third-party SDK is redistributed or linked here.
- All original artwork, audio, text, level layouts and game design remain the property of their respective rights holders. This project claims no ownership over them.
- Original content is included solely for archival preservation and interoperability research.
- Provided as-is, without warranty. No commercial use is granted by this repository.
- The iOS, Android and browser targets do not change the licensing of the original content; a signed iOS build, an Android APK/AAB, or a hosted/deployed browser build may not be redistributed without the rights holders' permission.
- Rights holders may request removal of specific content from the repository owner.

The port's source code is released under the **MIT license** — see [`LICENSE`](LICENSE). That grant covers the code only; the original game content in `assets/` is excluded from it, as detailed in [`NOTICE`](NOTICE).
