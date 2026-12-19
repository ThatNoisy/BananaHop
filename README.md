# Baby Monkey (Going Backwards on a Pig)

**A native Windows, iPhone and Android reconstruction of the 2011 iOS endless runner —
rebuilt from scratch in C# on Godot 4.7 — plus a standalone HTML5 browser edition.**

No emulator, no original engine binary, no external runtime dependencies. On Windows, one
executable, one folder, no installation. On iPhone and Android the same C# game ships as a
normal 64-bit app. The browser edition runs from a static website with no install.

All four targets share the same reconstructed rules, the same original Kihon art/audio and
the same `Areas.kfab` level layouts. They are separate build targets: changing one does
not replace another.

**Guides:** [Windows](#windows-desktop) · [iPhone / iPad](#iphone--ipad)
([Xcode build](docs/IOS_BUILD.md) · [unsigned IPA](docs/IOS_SIDELOAD.md)) ·
[Android](#android) ([build & install](docs/ANDROID_BUILD.md)) ·
[Browser](#browser-edition) ([run locally](web/README.md) ·
[deploy to Vercel, Render, Netlify, GitHub Pages or Cloudflare Pages](#deploy-the-browser-build))

---

## Contents

1. [Platform status at a glance](#platform-status-at-a-glance)
2. [Before you start](#before-you-start)
3. [Windows desktop](#windows-desktop)
4. [iPhone / iPad](#iphone--ipad)
5. [Android](#android)
6. [Browser edition](#browser-edition)
7. [QA recordings](#qa-recordings)
8. [Troubleshooting quick reference](#troubleshooting-quick-reference)
9. [Project background](#project-background)
10. [Credits](#credits)
11. [Legal status](#legal-status)

---

## Platform status at a glance

| Platform | Target | Package / entry point | Build guide |
|---|---|---|---|
| Windows | 10/11 x64, OpenGL 3.3+ | `build/win64/BabyMonkey.exe` | [Windows desktop](#windows-desktop) |
| iPhone | 64-bit ARM64, iOS 14+ | Xcode app → device or unsigned IPA | [`docs/IOS_BUILD.md`](docs/IOS_BUILD.md), [`docs/IOS_SIDELOAD.md`](docs/IOS_SIDELOAD.md) |
| Android | 64-bit ARM64, Android 7.0+ (API 24+), Vulkan | `build/android/BabyMonkey.apk` / `.aab` | [`docs/ANDROID_BUILD.md`](docs/ANDROID_BUILD.md) |
| Browser | Desktop Chrome/Firefox/Safari, iPhone Safari, iPad Safari, Android Chrome | Static site in `web/dist/` | [`web/README.md`](web/README.md), [`docs/WEB_PORT.md`](docs/WEB_PORT.md) |

| | Windows | iPhone | Android | Browser |
|---|---|---|---|---|
| Needs a Mac | no | only for Xcode (the Actions IPA needs none) | no | no |
| Needs a phone to try it | no | yes | yes | no |
| Installable app | portable `.exe` | Xcode / IPA | APK / AAB | web page |
| Works offline | yes | yes | yes | only while the page stays open (no offline cache) |
| Account or login | no | no | no | no |

---

## Before you start

Everything except the browser edition is built with **Godot 4.7.2 .NET** and the **.NET 8
SDK**. Install the export templates that match the engine version; a missing or mismatched
template set is the usual reason an export fails.

| What you want to build | You need |
|---|---|
| Windows | Windows 10/11 · .NET 8 SDK · Godot 4.7.2 **.NET/Mono** + Windows export templates |
| iPhone | macOS with Xcode · .NET 8 SDK + .NET iOS workload · Godot 4.7.2 **.NET/Mono** + iOS export templates · an Apple ID team · an ARM64 iPhone and a cable |
| Android | Linux, macOS or Windows · .NET 8 SDK + `android` workload · JDK 17 · Android SDK platform 36 + build-tools 36.0.0 · Godot 4.7.2 **.NET/Mono** + Android export templates |
| Browser | Node.js 20+ and npm. No Godot, no .NET |

No Mac and want it on an iPhone anyway? The **Build unsigned iOS IPA** GitHub Actions
workflow builds the IPA on a hosted macOS runner; you only need a Windows or macOS PC to
run Sideloadly. See [Unsigned IPA for sideloading](#unsigned-ipa-for-sideloading).

Three rules that apply to every Godot target:

1. **Use the .NET/Mono build of Godot**, not the standard build. The standard editor
   cannot read or export the C# assembly.
2. **Keep `BabyMonkey.sln`.** Without it Godot's .NET exporter ships an engine-only
   executable with no error at export time, and the game dies on launch.
3. **Create the output folder first** (`build/win64`, `build/ios`, `build/android`).
   Godot does not create parent directories for an export path.

Build outputs (`build/`), IPAs, APKs and AABs are gitignored on purpose — see [Legal
status](#legal-status).

---

## Windows desktop

**Requirements** — Windows 10/11 x64 · OpenGL 3.3 or newer · ~200 MB of disk.

**Install** — download the release archive, extract it anywhere, run `BabyMonkey.exe`.
Nothing is installed, nothing is written to the registry, no administrator rights are
needed, and the .NET runtime travels inside the executable. The folder can live on a USB
stick.

**Progress** is stored in `%APPDATA%\BabyMonkey\` — outside the game folder, so replacing
the executable with a newer build never touches your save. Delete that folder to start
over.

### Controls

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
confirm to rebind, and `R` to reset the active tab to defaults. The Gamepad tab also
exposes a **Gamepad Profile** selector (Auto / Xbox / PlayStation / Switch, controlling
only the displayed glyphs) and a **Stick Deadzone** slider. Rebinding a button that is
already in use swaps the two bindings so no two actions share one physical button.

The seasonal theme follows the system clock (October = Halloween, December = Christmas);
`F2` cycles it on demand. Progress, settings, costumes and high scores persist in the
app-data folder and the game works offline.

### Build from source

```powershell
New-Item -ItemType Directory -Force build\win64 | Out-Null
dotnet build BabyMonkey.sln -c Release
godot --headless --path . --import
godot --headless --path . --export-release "Windows Desktop" build/win64/BabyMonkey.exe
```

The export preset is versioned in `export_presets.cfg`. Keep `BabyMonkey.sln` — without it
the managed payload is silently omitted from the executable.

---

## iPhone / iPad

A native 64-bit ARM64 Godot app for **iOS 14 or newer**. It keeps the original characters,
physics, 60 Hz fixed simulation, animations, procedural areas, score/combo rules, seasonal
costumes, menus, store, credits and all 36 WAV effects plus both music tracks. It uses
Godot's Mobile/Metal renderer, sensor-landscape orientation, safe-area-aware HUD/menu
layout and suspend-time saving. The Windows export preset and executable path are
unchanged.

The preset targets **iPhone** (`application/targeted_device_family=0`). An iPad can run
the same build in compatibility mode; to ship a native iPad layout, change *Target Device
Family* to "iPhone & iPad" in Godot before exporting.

**Touch controls** reproduce the original two-button scheme: tap the left on-screen button
(or the left half of the screen) for a monkey jump, and the right button (or right half)
for a pig jump. Both buttons accept multi-touch holds, and the layout is kept inside the
display safe area.

### What you need

- a Mac with Xcode, the .NET 8 SDK (with the iOS workload: `dotnet workload install ios`)
  and **Godot 4.7.2 .NET** plus its iOS export templates;
- an Apple ID team — a free personal team runs on your own device for 7 days; a paid team
  is needed for Ad Hoc, TestFlight or the App Store;
- an ARM64 iPhone (or iPad) and a USB cable.

### Build and install

The short version — full preset options, manual signing, archives, device checks and
troubleshooting are in [`docs/IOS_BUILD.md`](docs/IOS_BUILD.md):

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
3. Open `build/ios/BabyMonkey.xcodeproj` in Xcode, choose your Team under **Signing &
   Capabilities**, select the connected iPhone and press **Run** (⌘R).
4. On iOS 16+, enable **Settings → Privacy & Security → Developer Mode** once, then trust
   the developer app under **Settings → General → VPN & Device Management** if prompted.

A free personal team build expires after 7 days and has to be re-installed from Xcode. The
save lives inside the app sandbox: installing over the top keeps it, deleting the app
removes it.

### Unsigned IPA for sideloading

A prebuilt `.ipa` is deliberately not committed to this repository. The game contains
original Kihon assets, `build/` and `*.ipa` are gitignored, and an IPA signed with someone
else's certificate will not install on your phone. Instead, the manual **Build unsigned
iOS IPA** GitHub Actions workflow builds an unsigned arm64 `BananaHop-unsigned.ipa`
artifact on a macOS runner:

1. Open the repository's **Actions** tab, select **Build unsigned iOS IPA**, click **Run
   workflow**, and wait for the macOS job (the first run downloads ~1.4 GB of Godot and
   templates and compiles with NativeAOT, so allow 30–60 minutes).
2. Download the `BananaHop-unsigned-ipa` artifact and unzip it.
3. Install it with Sideloadly or AltStore using **your own Apple ID**. The tool re-signs
   the app with your certificate; a free Apple ID expires after 7 days.

The same thing on a Mac without CI, once the iOS workload is installed:
`GODOT=/Applications/Godot_mono.app/Contents/MacOS/Godot ci/build-unsigned-ipa.sh`, which
writes `build/ios/BananaHop-unsigned.ipa`. Signing options and troubleshooting are in
[`docs/IOS_SIDELOAD.md`](docs/IOS_SIDELOAD.md). The unsigned IPA is for personal device
installation only — do not redistribute it, because the original art and audio are not
MIT-licensed.

### Still needs a real device

NativeAOT JSON saves, Theora intro playback, Metal rendering, silent-switch audio and real
touch ergonomics cannot be verified on Linux. The repository icon is 512 × 512; supply a
native 1024 × 1024 icon before an App Store submission. The portability audit and exact
source changes are in [`docs/IOS_PORT.md`](docs/IOS_PORT.md).

---

## Android

A native 64-bit **arm64-v8a** Godot app — not a web wrapper and not an emulator. It reuses
the same C# gameplay, original art/audio and level data as the Windows and iOS builds. The
`Android APK` and `Android AAB` presets are in `export_presets.cfg`.

There was no Android release of the 2011 game to wrap: Kihon shipped it on iOS only, for
32-bit ARM. This port is built from the existing C# reconstruction, not from an Android
APK, and no original engine binary is used.

**Full instructions:** [`docs/ANDROID_BUILD.md`](docs/ANDROID_BUILD.md) — SDK setup,
editor and command-line export, debug vs release signing, Play Console upload, Android
Studio and device checks. The research, feature audit and what could not be reproduced are
in [`docs/ANDROID_PORT.md`](docs/ANDROID_PORT.md).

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

**What is preserved:** the monkey-on-pig setup, separate monkey and pig jumps, the smart
jump, coyote time and input buffering, the fixed 60 Hz simulation, procedural `Areas.kfab`
sections, bananas/ripe bananas/coins/gems, power-ups and pepper boost, combo and
multiplier scoring, missions, shop, seasonal Halloween/Christmas themes, all 36 sound
effects, both music tracks, high-score persistence, pause/game-over/restart and the
original credits. Android adds multi-touch, safe-area layout, immersive full screen,
Back-button navigation (Back opens pause, closes a submenu, and only leaves the game from
the root menu) and suspend-time saves.

### Install a built APK

There are two ways to get an APK: run the manual **Build Android APK/AAB** GitHub Actions
workflow (no Android SDK needed on your machine), or build it locally with the commands
further down. Either way you get an APK in `build/android/` — debug-signed unless a
release keystore is configured.

From Actions:

1. Open the repository's **Actions** tab, select **Build Android APK/AAB** and click **Run
   workflow**.
2. Download the `BananaHop-android-apk` artifact when the job finishes. A
   `BananaHop-android-aab` artifact only appears if the release keystore secrets are
   configured.

Install it over USB, or copy the APK to the phone and open it:

```bash
adb install -r build/android/BabyMonkey.apk
adb shell monkey -p com.thatnoisy.bananahop -c android.intent.category.LAUNCHER 1
```

For `adb`, enable **Developer options → USB debugging** on the phone and accept the
authorisation prompt. To sideload from a file instead, enable **Install unknown apps** for
your file manager/browser and open the APK on the phone. A debug export is written as
`BabyMonkey-debug.apk` — use that name in the commands above if you built with
`--export-debug`. `adb install -r` updates in place and keeps the save; clearing app data
or uninstalling removes it. The game is offline after install and stores progress inside
the app sandbox.

### Build from source

Requirements: .NET 8 SDK, **Godot 4.7.2 .NET** with export templates, JDK 17, Android SDK
platform 36 + build-tools 36.0.0, and the .NET Android workload.

```bash
dotnet workload install android
dotnet build BabyMonkey.sln -c Release
mkdir -p build/android
godot --headless --path . --import

# first export only: installs the Gradle template and builds a debug APK
godot --headless --path . \
  --install-android-build-template \
  --export-debug "Android APK" build/android/BabyMonkey-debug.apk

# later builds / release APK / Play-ready AAB (release key needed)
godot --headless --path . --export-debug "Android APK" build/android/BabyMonkey-debug.apk
godot --headless --path . --export-release "Android APK" build/android/BabyMonkey.apk
godot --headless --path . --export-release "Android AAB" build/android/BabyMonkey.aab
```

`ci/build-android.sh` runs the same sequence, picks the debug or release preset from the
keystore environment variables, and fails the build if the APK is not arm64-only or misses
16 KB page alignment.

The export uses Godot's Gradle build template, so `android/build/` becomes a complete
Gradle project that Android Studio can open. You do not edit generated Java/Kotlin to
change gameplay; change the C# project, re-export, and let Gradle package it.

### Signing for Google Play

Release signing reads Godot's standard `GODOT_ANDROID_KEYSTORE_RELEASE_PATH`,
`GODOT_ANDROID_KEYSTORE_RELEASE_USER` and `GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD`
environment variables, so no keystore or password is committed. Without them the workflow
produces a debug-signed APK only; with them it builds a release APK and an upload-ready
AAB. A Play Console upload still needs your own release key and Play account.

### Limitations

The APK/AAB build is verified, but visual gameplay could not be QA'd in this environment.
The sandbox has no KVM, and the software Android emulator's SwiftShader Vulkan device
failed at present time; a GL Compatibility fallback hit Godot's GLES uniform limit. A
physical ARM64 phone must confirm rendering, touch ergonomics, performance, heat/battery
and suspend/resume. The preset uses the Mobile/Vulkan renderer, so the phone needs a
working Vulkan driver (standard on modern ARM64 devices), and an x86_64 emulator build
cannot run the arm64 package. Back-to-pause is wired in C# (`NotificationWMGoBackRequest`
reuses the Escape navigation) but has not been exercised on a device. Like the other
targets, the Kihon assets remain non-MIT, so a public APK/AAB distribution needs the
rights holders' permission.

---

## Browser edition

A separate, standalone HTML5 version lives in `web/`. It is **not** a Godot web export and
it does not change the Windows, iOS or Android targets. The browser client reuses the same
reconstructed rules, original sprites/audio and `Areas.kfab` level data, drawn with Canvas
2D and played through the Web Audio API. It is a complete game, not a landing page or a
demo.

**Full instructions:** [`web/README.md`](web/README.md) — run, test and deploy steps,
project layout and browser support. The port audit — what is reused from the C# project,
the feature-parity table and the verification limits — is in
[`docs/WEB_PORT.md`](docs/WEB_PORT.md). Deployment links are
[below](#deploy-the-browser-build).

**What is in it**

- the baby monkey riding backwards on the pig, with separate monkey and pig jumps and a
  smart jump;
- the fixed-tick two-rider physics, jump arcs, coyote time and input buffering;
- bananas, ripe bananas, coins, gems, pepper boost, combo/multiplier scoring;
- streaming procedural areas, all seasonal costumes and the original parallax art;
- particles, screen shake, the menu/run music tracks and all 36 sound effects;
- menus, instructions, settings, pause, game over, replay and wings revive;
- high scores and totals saved in `localStorage`, with mute and volume controls;
- responsive safe-area canvas, keyboard/gamepad/multi-touch input, fullscreen, and
  automatic pause when the tab is hidden.

### Run it locally

Requires **Node.js 20+** and npm.

```bash
cd web
npm install
npm run dev
```

Open the URL printed by Vite. The production build is a static folder:

```bash
npm run build   # writes web/dist/
npm run preview # serve the production build locally
npm test        # gameplay and asset tests
```

`npm run build` runs TypeScript checking, the asset-preparation step and Vite. The
preparation step copies the PNG, WAV, MP3 and bitmap-font files the page needs from
`assets/` into `web/public/assets/`, which is gitignored so there is only one copy of the
original content in the repository.

### Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Monkey jump | `A` / `←` | `X` | left button or left half |
| Pig jump | `D` / `→` / `↓` | `B` | right button or right half |
| Smart jump | `Space` / `W` / `↑` | `A` | — (keyboard/gamepad only) |
| Pause | `P` / `Esc` | `Start` | pause button |
| Mute | `M` | — | header / settings |
| Fullscreen | `F` / `F11` | — | header / settings |

Touch buttons use pointer events and multi-touch, so each finger owns its own jump, and
they stay clear of the ground where the characters run. Audio unlocks on the first tap,
click or keypress (the browser autoplay rule); the header **SND** button mutes and unmutes,
and the settings panel has separate music and effect sliders.

### Deploy the browser build

`web/dist/` is plain HTML/CSS/JS plus the game assets — no server, database, login or API
— so every static host works, and several can serve the same build at once. The first
three buttons deploy this repository in one click; the last two open the GitHub Pages and
Cloudflare Pages flows, and the table lists the settings to enter there.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FThatNoisy%2FBananaHop&project-name=bananahop&repository-name=bananahop&root-directory=web)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/ThatNoisy/BananaHop)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/ThatNoisy/BananaHop&base=web)
[![Run the Pages workflow](https://img.shields.io/badge/GitHub%20Pages-run%20workflow-181717?logo=github&logoColor=white)](https://github.com/ThatNoisy/BananaHop/actions/workflows/pages.yml)
[![Create a Cloudflare Pages project](https://img.shields.io/badge/Cloudflare%20Pages-create%20project-F38020?logo=cloudflare&logoColor=white)](https://dash.cloudflare.com/?to=/:account/workers-and-pages/create/pages)

| Host | How | Base / root dir | Build command | Output dir | Base path |
|---|---|---|---|---|---|
| **Vercel** | button above, or `cd web && npx vercel --prod` | `web` | `npm run build` | `dist` | `/` |
| **Render** | button above (reads [`render.yaml`](render.yaml)) | `web` | `npm ci && npm run build` | `dist` | `/` |
| **Netlify** | button above (reads [`web/netlify.toml`](web/netlify.toml)) | `web` | `npm run build` | `dist` | `/` |
| **GitHub Pages** | link above → **Run workflow** | repo root | the workflow | `web/dist` | `/BananaHop/` |
| **Cloudflare Pages** | link above → **Import an existing Git repository** | `web` | `npm run build` | `dist` | `/` |
| **Replit** | import the repo, then `cd web && npm install && npm run dev -- --host 0.0.0.0` | `web` | `npm run build` | `dist` | `/` |
| **AWS S3 + CloudFront** | `aws s3 sync` of a local build | `web` | `npm run build` | `dist` | `/` |

**Vercel** — the button clones the repository into your Git account with the Root
Directory already set to `web` and deploys. It needs no environment variables.

**Render** — the button reads `render.yaml`, which declares a static site rooted at `web`
and rebuilds when `web/`, `assets/` or `render.yaml` changes. Accept the defaults and
deploy.

**Netlify** — the button clones the whole repository with **Base directory** set to `web`;
`web/netlify.toml` supplies the build command and the `dist` publish directory. If you
import the repository by hand instead, set **Base directory** to `web`. Do not clone only
the `web/` subdirectory: the build copies the art and audio from `../assets`.

**GitHub Pages** — the checked-in [`.github/workflows/pages.yml`](.github/workflows/pages.yml)
builds and deploys on pushes to `main` that touch `web/` or `assets/`. Open
[Settings → Pages](https://github.com/ThatNoisy/BananaHop/settings/pages) and set **Source**
to **GitHub Actions** once, then run the
[Deploy browser edition](https://github.com/ThatNoisy/BananaHop/actions/workflows/pages.yml)
workflow whenever you want a manual deploy. The site appears at
`https://<user>.github.io/BananaHop/`. This is the only host that needs a subpath base
path; the workflow builds with `VITE_BASE=/BananaHop/` for you.

**Cloudflare Pages** — the link opens **Workers & Pages → Create → Pages**, where you
import the repository as a Pages project with Root directory `web`, Build command
`npm run build` and Build output directory `dist`. Cloudflare's green *Deploy to
Cloudflare* button deploys **Workers**, not Pages, and clones a single subdirectory, so it
cannot build this repository (the build reads `assets/` from next to `web/`).

**AWS S3 + CloudFront** — `cd web && VITE_BASE=/ npm run build`, then
`aws s3 sync dist/ s3://YOUR_BUCKET/ --delete`. Put CloudFront in front for HTTPS and
caching, with `index.html` as the default root object.

**Base path.** Use `VITE_BASE=/` for a root domain (Vercel, Render, Netlify, Cloudflare
Pages, Replit, S3, custom domain). Use `VITE_BASE=/BananaHop/` only when the site is
served from a repository subpath, as GitHub Pages does. If the base path is wrong, the
page loads but the JS/CSS assets 404.

If you forked the repository, replace `ThatNoisy/BananaHop` in the button links with your
own `user/repo`. The one caveat that applies to every host is licensing: the original
Kihon art/audio are not MIT, so a **public** deployment needs the rights holders'
permission no matter which host serves it.

The save (high score, totals, audio settings, reduced motion) lives in `localStorage`
under `bananahop.browser.v1`. Clearing site data resets it; the settings panel's **Reset
audio** button only resets volumes.

**Browser limitations:** the intro movie, account service and store screens are
intentionally not part of the web build. The original Kihon content remains subject to the
licensing restrictions in [`NOTICE`](NOTICE); the MIT grant covers the browser source code
only.

---

## QA recordings

### Browser clip

A 13-second capture of the browser build (desktop Chromium, 1280 × 720): menu → **Play** →
independent monkey, pig and smart jumps while collecting bananas → pause → resume. The
score and combo counter in the recording are live game state, not a mock-up.

<video src="docs/media/web-qa.webm" controls preload="metadata" width="100%"></video>

[Download/open the browser QA clip](docs/media/web-qa.webm) (WebM, 1280 × 720, ~0.9 MB).

**What this clip exercises:** menu, run start, keyboard input for both riders, banana
pickup/scoring, combo increase, pause overlay and resume. Audio is present in the game but
the capture is video-only; the sandbox has no speakers.

### Android clip

There is **no Android gameplay clip** in this repository. The ARM64 APK/AAB builds,
signature, SDK levels, ABI and 16 KB alignment were verified, and a temporary x86_64 QA
build installed and started its C# assembly on an Android 15 emulator, but the software
emulator could not render the game reliably (no KVM; SwiftShader Vulkan present failure).
Do not read the browser clip above as Android evidence. Use a physical ARM64 phone and the
checklist in [`docs/ANDROID_BUILD.md`](docs/ANDROID_BUILD.md) to record one.

### iPhone clip

There is **no iOS gameplay clip** in this repository. A genuine clip needs a Mac with
Xcode/a signed build and a physical iPhone, and neither is available in the Linux CI
environment. The browser clip is not an iOS substitute. The native iOS build and signing
steps are in [`docs/IOS_BUILD.md`](docs/IOS_BUILD.md); the unsigned-IPA route is in
[`docs/IOS_SIDELOAD.md`](docs/IOS_SIDELOAD.md).

---

## Troubleshooting quick reference

| Symptom | Cause and fix |
|---|---|
| Windows `.exe` launches and dies instantly | `BabyMonkey.sln` was missing at export time, so no managed payload shipped. Rebuild with the `.sln` present. |
| Godot export says a folder does not exist | Godot does not create parent directories. Create the output folder first: `New-Item -ItemType Directory -Force build\win64` in PowerShell, or `mkdir -p build/ios` / `mkdir -p build/android` in a shell. |
| Godot export fails on the standard editor | You are using the non-.NET build. Install Godot 4.7.2 **.NET/Mono** and match the export templates to 4.7.2. |
| iOS export stops with a macOS-only C# error | Godot's C# iOS exporter only runs on macOS. Use a Mac, the Actions IPA workflow, or skip iOS from Linux/Windows. |
| Xcode will not sign or install | Set a real Team ID (the preset ships `YOURTEAMID`), pick the Team in *Signing & Capabilities*, and enable Developer Mode on iOS 16+. |
| Android app installs but shows a black screen | The preset uses Mobile/Vulkan. Use a phone with a working Vulkan driver; an x86_64 emulator cannot run the arm64 package. |
| Browser page loads with no game or 404s | Wrong `VITE_BASE`. Use `/` for a root domain, `/BananaHop/` for a repository subpath. |
| Browser deploy fails with "package.json not found" | Netlify, Render or Cloudflare Pages is building from the repository root. Set the base/root directory to `web` (`web/netlify.toml` and `render.yaml` already do this for their buttons). |
| No sound in the browser | Browsers require a user gesture. Tap, click or press a key once (the header **SND** button unmutes); check the mute toggle and both volume sliders. |
| Save disappeared | Windows: `%APPDATA%\BabyMonkey\`. iPhone/Android: the app sandbox, removed with the app. Browser: `localStorage` site data. |

Longer troubleshooting tables live in [`docs/IOS_BUILD.md`](docs/IOS_BUILD.md),
[`docs/ANDROID_BUILD.md`](docs/ANDROID_BUILD.md) and [`web/README.md`](web/README.md).

---

## Project background

### Objective

Keep a mobile game from 2011 playable on hardware that exists today.

The original shipped for iOS 4.3 on 32-bit ARM. That platform is gone: the store listing
is gone, the binary will not run on a modern device, and the engine it was built on was
never released outside the studio. This project re-implements the game natively for
Windows x64, 64-bit ARM64 iPhone and 64-bit ARM64 Android, and separately for the browser,
reproducing the gameplay, the content and the feel without emulation.

Concretely: **61 C# files, ~21,000 lines**, driving 690 parsed asset entries of original
art, fonts, audio and level data, rendering at 1080p and above from a 480 × 320 source.

### Mission

Preservation, not remastering.

1. **Faithful behaviour.** Physics, timing, scoring, combo tiers, missions and seasonal
   themes follow the original rules — including the fixed simulation tick the original
   depended on.
2. **Original content untouched.** The art, audio and level data are the shipped
   originals, not recreations. Nothing is redrawn or re-recorded.
3. **Honest documentation.** Where the reconstruction had to guess, the repository says so
   — see [`docs/AUDIT_REPORT.md`](docs/AUDIT_REPORT.md).
4. **Runs forever.** A single portable executable with the runtime and assets embedded, so
   the game does not depend on a store, a service or a specific machine being online.

### Difficulties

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

## Credits

This port exists because of the people who made the original. Everything here is a
reconstruction wrapped around their work.

| Role | Credit |
|---|---|
| Original game design, art, animation, audio, level design | **Kihon** |
| Original engine | **Kata** — Kihon's in-house engine (`KataCC*` behaviour classes) |
| Original release | *Baby Monkey (Going Backwards on a Pig)*, iPhone / iOS, 2011 · bundle identifier `com.kihon.babymonkey` |

**On the original team.** The individual credits for the people who built the iPhone game
are preserved inside the game itself: the original credits screen ships untouched in this
repository as `assets/menus/Credits.kfab` and is rendered in-game under **Settings →
Credits**. Any credit for the original work belongs to those people and to Kihon. This
repository only re-implements the runtime around their content.

| Component | Credit / licence |
|---|---|
| Native port (C# re-implementation) | This repository |
| Browser port (TypeScript/Canvas 2D) | This repository |
| Engine and runtime | [Godot Engine](https://godotengine.org) 4.7.2 — MIT |
| Managed runtime | .NET 8 — MIT |
| Browser tooling | Vite, TypeScript, Vitest — MIT |

---

## Legal status

- No original engine binary, store backend or third-party SDK is redistributed or linked
  here.
- All original artwork, audio, text, level layouts and game design remain the property of
  their respective rights holders. This project claims no ownership over them.
- Original content is included solely for archival preservation and interoperability
  research.
- Provided as-is, without warranty. No commercial use is granted by this repository.
- The iOS, Android and browser targets do not change the licensing of the original
  content; a signed iOS build, an Android APK/AAB, or a hosted/deployed browser build may
  not be redistributed without the rights holders' permission.
- Rights holders may request removal of specific content from the repository owner.

The port's source code is released under the **MIT license** — see [`LICENSE`](LICENSE).
That grant covers the code only; the original game content in `assets/` is excluded from
it, as detailed in [`NOTICE`](NOTICE).
