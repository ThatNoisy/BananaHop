# Android 64-bit Port

This page records the research behind the Android target, what was ported, and what
still needs a physical phone. The practical build/sign/install guide is
[`ANDROID_BUILD.md`](ANDROID_BUILD.md); the shared gameplay audit is
[`AUDIT_REPORT.md`](AUDIT_REPORT.md).

> **Status:** native Android ARM64 target added, debug/release APK and Play AAB
> built successfully in a Linux CI environment. A temporary x86_64 QA build installs
> and starts its engine/C# assembly in an Android 15 emulator, but visual gameplay
> could not be validated there; physical-phone testing is still outstanding.

---

## 1. Original game research

### What existed

| Item | Finding |
|---|---|
| Original release | *Baby Monkey (Going Backwards on a Pig)*, Kihon Games, iPhone/iOS, July–August 2011, later updated to 1.4.0. |
| Original engine | **Kata**, Kihon's in-house engine (`KataCC*` behaviour classes). Never released. |
| Original source code | Not published. No legitimate public source repository for the 2011 game was found. |
| Original Android APK | **No Android release was found.** Kihon's 2011–2014 catalogue and press coverage list the game as iOS-only. There is no Play Store listing, 32-bit Android APK, or Android source to port. |
| Original iPhone binary | 32-bit ARM, iOS 4.2/4.3 era. It cannot run on a modern 64-bit iPhone and the App Store listing is gone. |
| Original Windows/PC version | None. The Windows build in this repository is the reconstructed port, not an original Kihon PC release. |
| Available legitimate code | This repository's C# reconstruction (originally `indina853/BananaHop`, continued in `ThatNoisy/BananaHop`) plus its browser edition. |
| Available assets | The reconstructed repository carries the original Kihon art, sprite atlases, fonts, audio, `.kfab`/`.kscene`/`.kss`/`.kata` data and credits screen. These are archival originals, not redrawn placeholders. |

### What this means for a port

There is no original Android binary to decompile, wrap, or ship. The realistic route
is therefore **not** "port the Android APK" and **not** "wrap the website". It is:

1. take the existing C#/Godot reconstruction that already reproduces the original
   rules and contains the original content;
2. build that native game for Android ARM64 rather than rewriting it in Java/Kotlin
   or replacing it with a generic runner;
3. keep the Windows and iOS targets intact;
4. verify the APK/AAB ABI, API level, controls, safe areas, lifecycle and offline
   behaviour.

This preserves the original gameplay more faithfully than a new Android-only
imitation, because the C# code already implements the measured 60 Hz physics,
spawn tables, scoring, combos, missions, seasonal content and asset parsers.

---

## 2. Is the reconstruction portable to Android?

Yes. The runtime is already a Godot 4.7.2 .NET game with no native Windows
dependency in the gameplay path:

- saves, configuration and leaderboards use Godot's `user://` paths;
- assets load through `DirAccess`, `FileAccess` and `ResourceLoader`, which work
  inside an Android APK/AAB;
- no `.gdextension`, `addons/`, third-party SDK, Win32 call, registry access or
  DirectX dependency is present;
- the only `System.Diagnostics.Process` uses are desktop-only offline tools and are
  compiled out with `GODOT_MOBILE`;
- the memory probe uses Godot's portable static-memory API on mobile;
- audio is ordinary Godot `AudioStreamWAV` / `AudioStreamMP3`;
- the existing iOS work already added multi-touch, safe-area layout, mobile
  lifecycle saves and desktop-API guards, all of which Android reuses.

Godot's Android exporter is supported on Linux, macOS and Windows. The .NET Android
workload supplies the Mono runtime and ABI-specific native libraries. No macOS or
Xcode is needed for Android.

---

## 3. Android target configuration

`export_presets.cfg` contains two presets, both added alongside the untouched
Windows and iOS presets:

| Preset | Format | Output | Signing |
|---|---|---|---|
| `Android APK` | APK | `build/android/BabyMonkey.apk` | debug or release keystore |
| `Android AAB` | Android App Bundle | `build/android/BabyMonkey.aab` | release keystore for Play |

Shared settings:

| Option | Value | Why |
|---|---|---|
| `architectures/arm64-v8a` | `true` | The requested modern 64-bit target. |
| `armeabi-v7a`, `x86`, `x86_64` | `false` | No 32-bit or desktop-emulator payload in the shipped preset. |
| `gradle_build/min_sdk` | `24` | Android 7.0+, a sensible floor for 64-bit phones. |
| `gradle_build/target_sdk` | `36` | Android 16 behavior and the current Google Play target requirement. |
| `package/unique_name` | `com.thatnoisy.bananahop` | Stable app identity; unlike the iOS bundle ID, this is the Android package. |
| `screen/immersive_mode` | `true` | Hides status/navigation bars during play. |
| `screen/edge_to_edge` | `true` | Modern full-screen layout; the game maps `DisplayServer.GetDisplaySafeArea()`. |
| `launcher_icons/*` | `assets/android/*` | 192 px legacy icon plus 432 px adaptive foreground/background generated from `app_icon.png`. |
| `permissions/*` | defaults (none) | The game needs no network, storage, location or account permission. |

`project.godot` sets `application/config/quit_on_go_back=false`. The Android Back
gesture is routed through `Main.DispatchGoBackRequest()` to the existing Escape
navigation instead of killing the process: during play it opens the pause menu, in
a submenu it goes back one level, and only on the root menu does it quit. This also
means the normal save-on-pause path runs before exit.

---

## 4. What was added for Android

| Area | Change |
|---|---|
| Build | `Android APK` / `Android AAB` presets, ARM64 only, API 24–36, Gradle build. |
| Icons | Legacy 192 px and adaptive 432 px launcher icons derived from the original `app_icon.png`. |
| Input | Reuses the existing two-button multi-touch path. Both fingers are tracked independently and a button stays held until the last finger on that side lifts. |
| Display | Reuses safe-area mapping, `canvas_items` stretch, `expand` aspect and sensor-landscape orientation. |
| Lifecycle | Reuses save-on-background and audio pause/resume; Android Back is now a navigation action. |
| Audio | No Android-specific audio code is needed; Godot handles the output device and both music tracks. |
| Offline | No network permission and no remote service. Saves are local. |
| Packaging | Play-ready AAB preset with release-signing hooks. |

The Windows GL Compatibility renderer and Windows preset are unchanged. iOS keeps
its Mobile/Metal renderer and Xcode workflow. Android uses the same Mobile renderer
as iOS, which means the device needs a working Vulkan driver; that is standard on
modern ARM64 phones but is on the physical-device checklist.

---

## 5. Gameplay preserved

The Android build is the same game, not a reduced mobile version:

- baby monkey riding backwards on the pig, with the pig running automatically;
- separate monkey and pig jump buttons, including simultaneous/multi-touch jumps
  and the smart jump;
- fixed 60 Hz simulation, jump arcs, coyote time, input buffering and rollback;
- bananas, ripe bananas, coins, gems, pepper boost and power-ups;
- combo/multiplier scoring, missions, high score and total counters;
- procedurally streamed areas from the original `Areas.kfab` data;
- original obstacles, destructibles, pits, hazards, parallax and particles;
- Halloween/Christmas seasonal costumes and the store;
- all 36 WAV effects and both MP3 music tracks;
- main menu, instructions, settings, pause, game over, replay and wings revive;
- original credits screen and Kihon attribution.

The only deliberate platform differences are Android navigation/immersive display
and local persistence instead of iOS Game Center/account services.

---

## 6. Not reproduced / intentionally absent

| Item | Status | Reason |
|---|---|---|
| Original Android APK | Not available | The 2011 game was iOS-only. |
| Kihon Kata engine | Not used | Proprietary, unreleased, 32-bit. The C# reconstruction is the portable equivalent. |
| Game Center leaderboard / achievements | Replaced by local leaderboard and mission progress | Android has no Game Center; no Google Play Games project is configured, and adding one would require a developer account and app ID. |
| Original in-app purchase backend | Not reproduced | The reconstruction's store uses local coins/bananas. No live payment SDK or account service is included. |
| iCade support | Not reproduced | It was an iOS accessory feature. Android gamepads still work through the existing Godot gamepad path. |
| Original iOS intro/account screens | Intro is included; account service is local/simulated | No Kihon backend or credentials exist. |
| 32-bit ARM / x86 release | Not shipped | ARM64 is the requested target. x86_64 was used only for emulator QA and is not in the committed presets. |

---

## 7. Verification performed

- `dotnet build BabyMonkey.sln -c Release` — 0 warnings, 0 errors.
- Godot 4.7.2 .NET import — clean.
- `Android APK` debug export — built, signed with the debug key.
- `Android APK` release export — built and signed with a local QA release key
  (not committed).
- `Android AAB` release export — built, ARM64-only native libraries.
- `aapt2 dump badging` — package `com.thatnoisy.bananahop`, min SDK 24, target SDK
  36, `native-code: 'arm64-v8a'`.
- `apksigner verify` — APK signature valid.
- `zipalign -c -P 16` — 16 KB page alignment check passed.
- Android 15 emulator — a temporary x86_64 QA build installed and the engine/C#
  assembly started (Godot logs, `LocalPlatform` authenticated), but **visual
  gameplay could not be validated** on this host. The emulator has no KVM and runs under slow TCG
  emulation; SwiftShader's Vulkan device failed at present time, and a temporary
  GL Compatibility QA build hit Godot's GLES fragment-uniform limit. Those are
  emulator/driver constraints, not an ARM64 build failure.
- **Still required on a physical ARM64 phone:** launch/menu rendering, touch
  jumps, pause/Back, audio, sustained frame rate, Vulkan driver behavior,
  heat/battery, speaker/headphone routing, cutout geometry and suspend/resume.

No Android gameplay clip is included, because a genuine clip could not be
captured here. The browser QA clip in [`media/web-qa.webm`](media/web-qa.webm)
is a separate target and is not presented as Android evidence.

---

## 8. Licensing

The Android port does not change the asset licence. The C# and Android build files
are MIT; the Kihon artwork, audio, fonts, level data and credits are not. An APK or
AAB contains those assets, so it may not be redistributed or uploaded to Google Play
without permission from the rights holders. See [`../NOTICE`](../NOTICE).
