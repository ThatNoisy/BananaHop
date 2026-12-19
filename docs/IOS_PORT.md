# iOS 64-bit ARM64 Port

This document records the iOS portability audit and what the port changes. The
build, signing and install procedure is in [`IOS_BUILD.md`](IOS_BUILD.md); this
page covers why the port is viable and what it touches. It is an addition to the
existing Windows target; the gameplay code and the Windows export preset are
preserved.

> **Status:** source-level port complete, iOS export preset added, device build
> not executed in this repository's Linux CI environment. iOS C# export is still
> marked experimental by Godot. See [Verification limits](#5-verification-limits).

---

## 1. Is this realistically portable?

Yes. The game is a C#/.NET 8 project using Godot 4.7.2. Windows keeps the
existing GL Compatibility renderer; iOS uses Godot's Mobile renderer (Metal).
There is no native Windows code to replace:

- no `DllImport`, `LibraryImport`, `Marshal`, Win32, registry, WinForms, WPF,
  DirectX or COM calls;
- no Windows-only NuGet package;
- no Godot `.gdextension`, `addons/` plugin or third-party SDK;
- the only remaining `System.Diagnostics.Process` use is the desktop-only audio
  remastering tool; the memory probe is compiled out on mobile and uses a
  portable Godot API instead;
- saves, configuration and leaderboards already use Godot's `user://` namespace
  through `ProjectSettings.GlobalizePath`, so the same code works inside the iOS
  app sandbox;
- assets are loaded through `DirAccess`, `FileAccess` and `ResourceLoader`, which
  work both in the editor and inside a packed iOS `.pck`.

This is a native Godot iOS application, not an HTML5/Web export.

The two real constraints are external: **iOS exports require macOS with Xcode**
and **C# iOS support is experimental in Godot**. The original Kihon assets also
remain under their original rights, so this is a personal/archival device build
unless the rights holder authorizes wider distribution.

### Godot 4.7.2 C# iOS compatibility evidence

Checked before changing the build:

- `Godot.NET.Sdk/4.7.2` selects `PublishAot=true`,
  `PublishAotUsingRuntimePack=true` and `UseNativeAOTRuntime=true` for an
  `ios-*` runtime identifier.
- The same SDK roots `GodotSharp` and the game assembly for trimming, and defines
  `GODOT_IOS` / `GODOT_MOBILE`, which is why the desktop-only process code can be
  compiled out of the mobile assembly.
- The 4.7.2 iOS export template contains an `ios-arm64` `libgodot` framework,
  the Theora video decoder, and GLES3/Metal support.
- The 4.7.2 iOS exporter still rejects C# iOS export on a non-macOS host and
  labels C# iOS export experimental. That is a tooling restriction, not a
  missing C# runtime feature.

### Reference projects reviewed

| Reference | Finding | Decision for BananaHop |
|---|---|---|
| `AlparslanSemiz/godot-mobile-template` (Godot 4.7.2) | Xcode-project export, safe-area margins scaled from window to viewport pixels, Mobile renderer, 120 Hz frame-pacing notes, explicit touch-vs-emulated-mouse handling. | Adopted the iOS Mobile renderer, safe-area mapping and Xcode-project workflow. Kept the original 60 Hz deterministic simulation and existing C# input/menu code. |
| `iarafathsn/GodotSample-iOS` + `migueldeicaza/SwiftGodotKit` | Native SwiftUI embedding of a Godot `.pck` through `libgodot`, with a Swift-side app shell. | Not used: direct Godot iOS export keeps the existing C# assembly and avoids replacing the app shell. It remains a fallback if a future store/SDK integration needs a native container. |
| `nickmaukan/godot-mobile-example` | Web/mobile demo with custom touch controls; its virtual joystick explicitly errors when `emulate_mouse_from_touch` is enabled. | Confirms `emulate_mouse_from_touch=false` is correct for BananaHop, which already has its own touch and mouse paths. No joystick addon was imported. |

No reference project's GDScript, scenes, art or template code was copied into
BananaHop.

---

## 2. Audit scope

The current tree contains **61 C# files** (the earlier audit counted 60 before
`Scripts/Platform/GamepadProfile.cs` was added). All are listed below.

Legend:

| Mark | Meaning |
|---|---|
| **OK** | Portable as written; pure C# or cross-platform Godot APIs. |
| **Guard** | Contained desktop-only calls; guarded for mobile in this change. |
| **Tool** | Offline/developer tool; never runs in the shipped game. |
| **AOT** | Uses reflection-based `System.Text.Json`; covered by the AOT setting below and needs device confirmation. |

### Entry point and core

| File | Status | Notes |
|---|---|---|
| `Scripts/Main.cs` | Guard | Window/min-size/vsync/mouse APIs guarded; touch buttons and safe-area layout added. |
| `Scripts/AssetManager.cs` | OK | `DirAccess`/`FileAccess`/`ResourceLoader`; `Path` is name-only. |
| `Scripts/LevelManager.cs` | OK | `res://` paths, `FileAccess` parsers, no OS calls. |
| `Scripts/Hero.cs` | OK | Godot maths, drawing and audio only. |
| `Scripts/SpriteSheet.cs` | OK | Reads `.kss` through Godot `FileAccess`, textures through `ResourceLoader`. |
| `Scripts/PlistParser.cs` | OK | XML/plist parsing through Godot `FileAccess`. |
| `Scripts/Core/AccountManager.cs` | AOT | `user://` save paths; reflection JSON. |
| `Scripts/Core/ComboTracker.cs` | OK | Pure logic. |
| `Scripts/Core/DeterministicClock.cs` | OK | Pure logic. |
| `Scripts/Core/GameIdentity.cs` | Guard | Window title call skipped on mobile. |
| `Scripts/Core/GameLog.cs` | OK | `GD.Print`/`GD.PrintErr`. |
| `Scripts/Core/GameSession.cs` | OK | Pure logic. |
| `Scripts/Core/IntroSequence.cs` | OK | `VideoStreamPlayer` with Theora; Godot's iOS template includes `VideoStreamTheora`. |
| `Scripts/Core/LeaderboardManager.cs` | AOT | `user://` JSON file. |
| `Scripts/Core/MemoryAuditor.cs` | Guard | Desktop keeps `Process.WorkingSet64`; mobile uses `OS.GetStaticMemoryUsage()`. |
| `Scripts/Core/MissionManager.cs` | OK | Pure logic. |
| `Scripts/Core/ObjectPool.cs` | OK | Pure logic. |
| `Scripts/Core/ReplaySystem.cs` | OK | Pure logic. |
| `Scripts/Core/StateSnapshot.cs` | OK | Pure state. |
| `Scripts/Core/Telemetry.cs` | OK | Pure logic. |

### Content parsers and catalogues

| File | Status | Notes |
|---|---|---|
| `Scripts/Content/AssetCatalog.cs` | OK | Optional integrity check uses globalized paths; not used in the game loop. |
| `Scripts/Content/KAnimationParser.cs` | OK | Binary/text parse. |
| `Scripts/Content/KFabParser.cs` | OK | Binary/text parse. |
| `Scripts/Content/KParticleParser.cs` | OK | `FileAccess`/XML parse. |
| `Scripts/Content/KSceneParser.cs` | OK | Binary/text parse. |
| `Scripts/Content/QualityProfile.cs` | OK | Pure logic. |
| `Scripts/Content/SeasonalResolver.cs` | OK | System clock + `res://` paths. |
| `Scripts/Content/StoreCatalog.cs` | OK | Pure data. |

### Platform and input

| File | Status | Notes |
|---|---|---|
| `Scripts/Platform/GamepadProfile.cs` | OK | Godot `JoyButton` labels/detection. |
| `Scripts/Platform/IPlatformServices.cs` | OK | Pure interface. |
| `Scripts/Platform/InputBindingConfig.cs` | AOT | `user://` JSON config; key/gamepad enums. |
| `Scripts/Platform/InputDeviceContext.cs` | OK | Uses `OS.HasFeature("mobile")`/`"touchscreen"`. |
| `Scripts/Platform/InputRouter.cs` | OK | Multi-touch slots; release is now held until the last finger lifts. |
| `Scripts/Platform/LocalPlatform.cs` | AOT | `user://` leaderboard/cloud file; SHA-256. |
| `Scripts/Platform/UiMetrics.cs` | OK | Pure layout maths. |
| `Scripts/Platform/VirtualInput/VirtualAction.cs` | OK | Enum only. |
| `Scripts/Platform/VirtualInput/VirtualInputManager.cs` | OK | Unused alternative input layer; portable. |
| `Scripts/Platform/VirtualInput/VirtualPointer.cs` | OK | Struct only. |

### Debug, entities, physics and rendering

| File | Status | Notes |
|---|---|---|
| `Scripts/Debug/DebugOverlay.cs` | OK | Window-size query has viewport fallback. |
| `Scripts/Debug/ParserAuditor.cs` | Tool | `System.IO` directory walk only works with loose `res://` files; gated off on mobile. |
| `Scripts/Entities/BehaviorTree.cs` | OK | Unused, pure logic. |
| `Scripts/Entities/Fsm.cs` | OK | Unused, pure logic. |
| `Scripts/Physics/SpatialGrid.cs` | OK | Pure logic. |
| `Scripts/Rendering/CameraController.cs` | OK | Pure logic. |
| `Scripts/Rendering/CanvasDrawProxy.cs` | OK | `Node2D` draw callback. |
| `Scripts/Rendering/SpriteUpscaleMaterial.cs` | OK | Canvas shader; works with GLES3/Metal through Godot. |

### User-interface screens

| File | Status | Notes |
|---|---|---|
| `Scripts/UI/GlyphDictionary.cs` | OK | Includes touch labels; no OS calls. |
| `Scripts/UI/IUiScreen.cs` | OK | Interface. |
| `Scripts/UI/UiContext.cs` | OK | Data holder. |
| `Scripts/UI/UiDrawingUtils.cs` | OK | Drawing helpers. |
| `Scripts/UI/UiManager.cs` | OK | Unused alternate menu implementation. |
| `Scripts/UI/Screens/HelpCreditsScreen.cs` | OK | Drawing/input only. |
| `Scripts/UI/Screens/HudOverlay.cs` | OK | Drawing/input only. |
| `Scripts/UI/Screens/MainMenuScreen.cs` | OK | Drawing/input only. |
| `Scripts/UI/Screens/PauseGameOverScreen.cs` | OK | Drawing/input only. |
| `Scripts/UI/Screens/SettingsScreen.cs` | OK | Drawing/input only. |
| `Scripts/UI/Screens/StoreScreen.cs` | OK | Drawing/input only. |

### Offline tools

| File | Status | Notes |
|---|---|---|
| `Scripts/Tools/AssetAuditor.cs` | Tool | Desktop `System.IO` manifest tool; not referenced by the game. |
| `Scripts/Tools/AssetPipelineRunner.cs` | Tool | Desktop batch runner; not referenced by the game. |
| `Scripts/Tools/AudioRemaster.cs` | Tool | Launches `ffmpeg`; now returns softly on mobile. |
| `Scripts/Tools/TextureUpscaler.cs` | Tool | Desktop image remastering; not referenced by the game. |

### Dependencies and asset systems

| Item | iOS result |
|---|---|
| Godot 4.7.2 .NET / C# | Supported since Godot 4.2; experimental for iOS. |
| .NET 8 / NativeAOT | Required by the Godot iOS export; ARM64 device target. |
| NuGet packages | None beyond `Godot.NET.Sdk`; no restore of native Windows libraries. |
| Godot plugins/addons | None in this repository. |
| PNG textures | Standard imported `CompressedTexture2D`; the ETC2/ASTC setting is enabled for iOS export validation, but the current assets stay lossless. |
| Bitmap fonts | `.fnt` imported `FontFile`; cross-platform. |
| MP3/WAV audio | Godot `AudioStreamMP3`/`AudioStreamWAV`; cross-platform. The two music tracks are loaded through the same `.import`-aware audio cache as effects. |
| OGV intro video | Theora decoder is present in the iOS export template; confirm on device. |
| `.kfab`, `.kscene`, `.kss`, `.kata`, `.kparticle`, `.plist` | Raw assets read through `FileAccess`; packed by the iOS preset. |
| Save/config/leaderboards | `user://` sandbox; JSON files remain compatible with the Windows schema. |

### Music on iOS

The menu track (`BabyMonkeySynth.mp3`) and the in-run track
(`BabyMonkeyLoopable.mp3`) are ordinary imported MP3 resources, so they travel in
the iOS `.pck` with the rest of `assets/`. They are resolved through the
discovered audio cache rather than a second direct `ResourceLoader` lookup,
which keeps packed builds and loose editor runs on the same path. The project
also sets `audio/general/ios/session_category=3` (Playback), so music is audible
even when the iPhone ring/silent switch is on; normal device volume and the
in-game sound toggle still apply.

`AssetManager.DiscoverAudio` loads all 36 WAV effects plus both MP3 tracks. The
intro jingle, menu vocal, pepper bloop and witch explosion are triggered from
the same source events as the rest of the sound set, so no file under
`assets/audio` is left unused.

### Windows-specific findings and disposition

| Finding | Files | Disposition |
|---|---|---|
| `Process.GetCurrentProcess()` | `Core/MemoryAuditor.cs` | Compile-time split: desktop keeps it; mobile uses `OS.GetStaticMemoryUsage()`. `Process` throws on iOS. |
| Desktop window title, min size, vsync, screen, borderless, resolution | `Main.cs`, `Core/GameIdentity.cs` | Guarded with `OS.HasFeature("mobile")`; desktop path unchanged. |
| Mouse cursor hide/confine | `Main.cs` | No-op on mobile. |
| Mouse-wheel, right-click and clipboard UI | `Main.cs` | Desktop/account paths only; no iOS gameplay dependency. |
| `ffmpeg` process launch | `Tools/AudioRemaster.cs` | Offline tool; now refuses to launch on mobile. |
| `Directory.GetFiles` on `res://` | `Debug/ParserAuditor.cs` | Debug desktop audit only; gated off on mobile because packed assets are not a filesystem directory. |

No Windows-only blocker remains in the runtime path.

---

## 3. What was added for iOS

### Export preset

`export_presets.cfg` now has a second preset, `iOS`, alongside the untouched
`Windows Desktop` preset:

- `architectures/arm64=true`
- `application/targeted_device_family=0` (iPhone)
- `application/min_ios_version="14.0"`
- `application/export_project_only=true` (generate Xcode project, then sign in Xcode)
- bundle id `com.thatnoisy.bananahop`
- project version `1.0.0`

The team ID is deliberately a placeholder (`YOURTEAMID`). Replace it with your
10-character Apple Team ID; the exporter rejects an empty value. The app icon in
the repository is 512×512, so Godot upscales it for iOS; supply a native
1024×1024 icon before App Store submission.

### Touch gameplay

The original iPhone art already ships with `monkey_jump_btn.png` and
`pig_jump_btn.png` in `menus/ui_sprite_sheet.kss`. They are now drawn during
play on touch-capable devices, anchored inside the safe area:

- left button = monkey jump;
- right button = pig jump;
- taps anywhere on the left/right half still work as a forgiving fallback;
- both buttons support simultaneous multi-touch;
- releasing one of two fingers on the same button no longer releases the jump
  while the other finger is still down;
- the existing pause button stays at the top-left, inside the safe area.

This reproduces the original two-button iPhone control scheme. The desktop
"smart jump" remains available from the keyboard, mouse and gamepad.

### Safe area, orientation and display

- `display/window/handheld/orientation=4` = sensor landscape, so both landscape
  directions work on iPhone.
- `UpdateViewportMetrics` maps the iOS safe-area inset onto the existing
  `_currentSafeRect`; menus, HUD, pause and jump buttons use it.
- The mobile fallback uses the physical screen rect if the display server does
  not expose a desktop-style window rect.
- `input_devices/pointing/emulate_mouse_from_touch=false` prevents each touch
  from also being delivered as a mouse click (double jumps and double menu
  activation). `emulate_touch_from_mouse` is also disabled; the game has native
  mouse handling.
- `rendering/textures/vram_compression/import_etc2_astc=true` is required by the
  iOS exporter's project validation even though the current PNGs are imported
  losslessly.
- Desktop keeps the existing GL Compatibility renderer. iOS uses Godot's Mobile
  renderer (`renderer/rendering_method.mobile="mobile"`), which targets Metal on
  iPhone and keeps the custom canvas shader path intact. The reference mobile
  templates use the same renderer; the game was smoke-tested with it under
  Linux Vulkan, but Metal on a physical iPhone still needs confirmation.
- The Graphics Settings menu keeps the Windows display-mode/resolution/vsync
  rows, but those are inert on iOS; the OS owns the display mode, resolution and
  refresh rate. Quality, particles, parallax and texture-filter rows still work.

### Save behaviour on suspension

iOS can suspend or terminate an app without a close notification. The game now
saves the session and `config.json` when the app leaves the foreground
(`NotificationApplicationPaused`, focus-out) and resumes audio on
`NotificationApplicationResumed`/focus-in. The save schema and `user://` paths
are unchanged.

### NativeAOT and JSON

The iOS SDK publishes C# with NativeAOT and trims the assembly graph. Godot roots
the game assembly, and the project now explicitly sets
`JsonSerializerIsReflectionEnabledByDefault=true` so the existing
`System.Text.Json` save/config/leaderboard code keeps its reflection resolver.
This should be confirmed on a device; if a future Godot/.NET change disables
reflection, convert those files to `JsonSerializerContext` source generation
without changing the JSON field names.

---

## 4. Building, signing and installing

The end-to-end procedure — Mac and Xcode setup, every preset field, the export
command, Developer Mode, installing on the phone, the checks to run on device,
Ad Hoc/TestFlight/App Store and a symptom table — lives in
[`IOS_BUILD.md`](IOS_BUILD.md). What is specific to this port:

- the preset keeps **Export Project Only** on, so Godot writes
  `build/ios/BabyMonkey.xcodeproj` and Xcode owns signing;
- the export must run on macOS; the engine refuses a C# iOS export anywhere else
  (the message ends in `requires macOS`);
- the Xcode project links the NativeAOT framework and the `.pck` in place, so
  re-export after any C# or asset change rather than rebuilding stale output;
- the team ID (`YOURTEAMID` placeholder) and the bundle identifier are the only
  values you normally edit; the app icon in the repository is 512×512 and Godot
  upscales it, so supply a 1024×1024 icon before App Store submission.

Minimal command-line export once the team ID is filled in:

```bash
mkdir -p build/ios
dotnet build BabyMonkey.sln -c Release
/Applications/Godot_mono.app/Contents/MacOS/Godot --headless --path . --import
/Applications/Godot_mono.app/Contents/MacOS/Godot --headless --path . \
  --export-release "iOS" build/ios/BabyMonkey.xcodeproj
```

The output is `build/ios/BabyMonkey.xcodeproj` and `build/ios/BabyMonkey.pck`;
the NativeAOT framework and .NET publish output stay under `.godot/mono/` and are
referenced in place by the Xcode project.

The manual `Build unsigned iOS IPA` GitHub Actions workflow and the local Mac
`ci/build-unsigned-ipa.sh` script produce an unsigned IPA for
Sideloadly/AltStore without a team ID or provisioning profile. That path is
documented separately in [`IOS_SIDELOAD.md`](IOS_SIDELOAD.md); it is for personal
device installs, not for TestFlight or the App Store.

---

## 5. Verification limits

This repository is being prepared on Linux. Godot recognizes the new iOS preset
and its options, then stops at the engine's macOS-only C# iOS check before any
Xcode project is generated. No Mac, Xcode, signing identity or physical iPhone
is available here, so the following are **not** claimed as verified:

- a complete Godot-to-Xcode export on macOS;
- the GitHub Actions unsigned-IPA workflow (it needs a macOS runner, so it has
  not been executed from this Linux environment);
- signing and installation on a physical iPhone 14 Pro;
- NativeAOT `System.Text.Json` behaviour on device;
- Theora intro playback on device;
- the visual position of the touch buttons on a notched iPhone (the layout is
  safe-area based and uses the original 90×90 button art).

Those checks must be run on the target Mac/iPhone before treating the build as a
release. The Windows build, C# compile, asset import, headless startup and touch
router unit harness were exercised in this environment.

---

## 6. Licensing and attribution

The port code remains MIT-licensed. The original game content in `assets/` is
**not** MIT-licensed and is not owned by this repository.

- Original game design, art, animation, audio, level design: **Kihon**.
- Original engine: **Kata**.
- Original release: *Baby Monkey (Going Backwards on a Pig)*, iPhone/iOS, 2011,
  bundle identifier `com.kihon.babymonkey`.

The original credits screen (`assets/menus/Credits.kfab`) and all existing
attribution files are preserved. No asset was redrawn, re-recorded or replaced.
Do not redistribute a signed iOS build or the original assets without permission
from the rights holders. App Store distribution requires that permission.
