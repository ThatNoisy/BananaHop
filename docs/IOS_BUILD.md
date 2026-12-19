# Building and installing on iPhone

Step-by-step instructions for turning this repository into a signed, installable
iOS app. The audit that explains *why* the project ports cleanly, the preset
values and the licensing rules are in [`IOS_PORT.md`](IOS_PORT.md); this page is
the practical build guide.

The path is always the same four steps:

```
Godot .NET (macOS)  --export-->  Xcode project  --Xcode build-->  signed .app  --Run/Archive-->  iPhone
```

Godot compiles the C# assembly for `ios-arm64` (NativeAOT), writes an Xcode
project, and Xcode does the signing, installing and archiving. Game code is
never edited in Xcode: change it in the repository, re-export, rebuild.

> C# iOS export is experimental in Godot and can only be exported from macOS.
> On Linux or Windows the exporter stops at
> `Exporting to an Apple Embedded platform when using C#/.NET ... requires macOS`.
> That message is expected, not a project error.

---

## 1. What you need

| Item | Version / notes |
|---|---|
| Mac | Apple Silicon or Intel, current macOS. A Mac is mandatory for C# iOS export. |
| Xcode | Free from the Mac App Store. Open it once, accept the licence, let it install its components. |
| .NET SDK | .NET 8 (`dotnet --info` must work). Needed by Godot's .NET and the iOS NativeAOT publish. |
| .NET workload | `ios` (`dotnet workload install ios`). The export publishes the C# assembly for `ios-arm64` with NativeAOT. |
| Godot | **4.7.2 .NET** (`Godot_mono.app`), not the standard build. Install the same version's export templates. |
| Apple ID | Free personal team is enough to run on your own iPhone. A paid Apple Developer Program membership is needed for Ad Hoc distribution, TestFlight and the App Store. |
| iPhone | iPhone 14 Pro or any arm64 iPhone running iOS 14 or newer, plus a USB cable. |

Disk: allow a few GB. The iOS export copies the Xcode project, the `.pck`, the
iOS framework and a NativeAOT build of the C# assembly.

---

## 2. One-time Mac setup

```bash
# Xcode command line tools must point at Xcode itself, not at /Library/Developer/CommandLineTools.
xcode-select -p
# Expected: /Applications/Xcode.app/Contents/Developer

# If it points somewhere else:
sudo xcode-select -s /Applications/Xcode.app

# .NET 8 SDK
dotnet --info

# iOS workload used by the NativeAOT publish
dotnet workload install ios

# Godot: use the .NET build (adjust the path if Godot is installed elsewhere)
/Applications/Godot_mono.app/Contents/MacOS/Godot --version
# Expected: 4.7.2.stable.mono...
```

Then, in Godot: **Editor → Manage Export Templates → Download and Install**.
The iOS templates are part of that download; without them the export stops with
`Export template not found`.

Check the project imports and compiles before involving iOS:

```bash
cd /path/to/BananaHop
dotnet build BabyMonkey.sln -c Release
/Applications/Godot_mono.app/Contents/MacOS/Godot --headless --path . --import
```

The import step is not optional: the game's `.kfab`, `.kscene`, `.kss`, audio
and font files must be imported before they can be packed for iOS.

---

## 3. Configure the iOS preset

Open the project in the Godot .NET editor and use **Project → Export**, then
select the existing **iOS** preset (do not add a new one — the repository
preset already carries the correct options). Under **Options**:

| Option | Repository value | Change it? |
|---|---|---|
| Application → App Store Team ID | `YOURTEAMID` | **Yes.** Your 10-character team ID, e.g. `ABCDE12XYZ`. Found on [developer.apple.com](https://developer.apple.com/account/resources/certificates/list) next to your name, or in Xcode under *Signing & Capabilities*. Not your name or email. |
| Application → Bundle Identifier | `com.thatnoisy.bananahop` | Only if it clashes with an existing App ID. Reverse-DNS, letters/digits/`.`/`-` only — no underscores or spaces. |
| Application → Short Version | `1.0.0` | Only when releasing a new marketing version. |
| Application → Version | `1.0.0` | **Yes for every upload.** This is the iOS build number and must increase each time you send a build to App Store Connect. |
| Application → Export Project Only | on | Keep on. Godot writes the Xcode project and Xcode owns signing. Turn it off only if you want Godot to call `xcodebuild` and produce the `.ipa`/`.xcarchive` itself. |
| Application → Release Method | Development | Development for device testing. Switch to App Store or Ad-Hoc only for distribution builds. |
| Application → Target Device Family | iPhone | Change to "iPhone & iPad" only if you actually want an iPad layout. |
| Application → Minimum iOS Version | `14.0` | Leave unless you raise the supported OS. |
| Architecture → arm64 | on | Keep on. The simulator is not a device build. |

Other presets: the **Windows Desktop** preset is untouched by any of this; it
still exports to `build/win64/BabyMonkey.exe`.

If you change the bundle identifier or team ID, change it here and re-export.
Editing it only in Xcode works until the next export, which regenerates the
Xcode project and overwrites your edit.

`export_presets.cfg` is tracked, so filling in your own team ID shows up as a
change to that file. Keep it out of commits (`git update-index --skip-worktree
export_presets.cfg` on your machine) or leave the `YOURTEAMID` placeholder in
the repository.

---

## 4. Export the Xcode project

### From the editor

**Project → Export → iOS → Export Project…**, then choose:

- **Path**: the folder `build/ios` (create it if needed — the exporter refuses a
  folder that does not exist);
- **File**: `BabyMonkey.xcodeproj`.

Godot prints the NativeAOT publish output as it works. The first export takes
several minutes; later exports are faster.

### From the command line

```bash
cd /path/to/BananaHop
mkdir -p build/ios
dotnet build BabyMonkey.sln -c Release
/Applications/Godot_mono.app/Contents/MacOS/Godot --headless --path . --import
/Applications/Godot_mono.app/Contents/MacOS/Godot --headless --path . \
  --export-release "iOS" build/ios/BabyMonkey.xcodeproj
```

Use `--export-debug` instead of `--export-release` for a debug build (it needs
the debug templates and is slower to run on device, but gives you a console).

If `Godot` reports it cannot find the .NET SDK, start it from a terminal where
`dotnet --info` works, or set `DOTNET_ROOT` to the SDK directory
(for example `DOTNET_ROOT=/usr/local/share/dotnet`).

### What a successful export looks like

```
build/ios/
├── BabyMonkey.xcodeproj/   # open this in Xcode
├── BabyMonkey.pck          # packed Godot resources and assets
└── ...                     # framework copies and bundle files Xcode links in
```

Two consequences worth remembering:

- the NativeAOT build of the C# assembly (`BabyMonkey_aot.xcframework`) and the
  .NET publish folders stay under `.godot/mono/` and are referenced **in place**
  by the Xcode project. Do not move or delete `.godot/mono/` (or run
  `git clean -xdf`) between exporting and building in Xcode;
- the `.pck` and the C# output are only refreshed by re-exporting. Building in
  Xcode alone will happily rebuild stale game code.

`build/` is in `.gitignore`. Never commit the exported project, a `.pck`, an
`.ipa`, a provisioning profile or a signing identity. If you only need an
unsigned IPA for sideloading, the manual GitHub Actions workflow does the export
and packaging for you — see [`IOS_SIDELOAD.md`](IOS_SIDELOAD.md).

---

## 5. Sign in Xcode

1. `open build/ios/BabyMonkey.xcodeproj`.
2. Select the project in the navigator, then the **BabyMonkey** target.
3. Open **Signing & Capabilities**.
4. Tick **Automatically manage signing**.
5. Choose your **Team** in the dropdown.
6. Check the **Bundle Identifier** matches the one in the Godot preset. If Xcode
   says it is already taken, pick another identifier in the preset and re-export.
7. If Xcode offers "Update to recommended settings", accept it.

Xcode creates (or fetches) a development certificate and provisioning profile
and registers the connected device. A free personal team signs for 7 days; a paid
team gets a one-year development profile.

**Manual signing** (paid team, CI, or a specific distribution profile): untick
automatic signing, select the certificate and profile explicitly, or set the
profile UUID in the Godot preset's *Provisioning Profile UUID (Release)* field.
Certificates and profiles belong in your Mac keychain, never in this repository.

---

## 6. Install and run on the iPhone

1. Connect the iPhone with a cable and unlock it. Tap **Trust** on the phone and
   enter the passcode.
2. On iOS 16 and newer: **Settings → Privacy & Security → Developer Mode → On**,
   then restart the phone and confirm. (The menu only appears after the phone
   has been connected to Xcode once.)
3. In Xcode's toolbar, select the iPhone as the run destination. It must not say
   "Any iOS Device" or a simulator.
4. Press **Run** (⌘R). Xcode builds the arm64 app, installs it and launches it.
5. If the app installs but refuses to open, trust the developer:
   **Settings → General → VPN & Device Management → Developer App → Trust**.

First launch is normal for this game: it starts in landscape, plays the intro
(if the Theora stream cannot start it falls back after its timeout), then shows
the main menu. Tap the left on-screen button for a monkey jump and the right one
for a pig jump; both work at the same time, and the pause button sits at the
top-left inside the safe area.

Free personal-team builds expire after 7 days: reconnect and press Run again to
re-sign. Paid development and Ad Hoc profiles last longer.

---

## 7. Check the device build

Run through this once per device before calling a build good:

- the game starts in landscape, with menus and buttons clear of the notch and
  the home indicator;
- the intro plays, or is skipped, without a black screen;
- touch: left button / left half = monkey jump, right button / right half = pig
  jump, two fingers at once both register, pause opens and closes;
- music: the menu theme starts on the main menu, the run loop starts on Play,
  returning to the menu swaps back, and both obey the in-game sound toggle;
- effects: starting a run plays the intro jingle, the menu Play action plays its
  vocal, and bananas, pepper, crashes, power-ups and destructible obstacles all
  make their source sounds;
- gameplay matches the Windows build: speed, jump arcs, score, combo tiers,
  missions, store and credits;
- background the app (swipe up), reopen it: the run is still there and audio
  resumes. Force-quit and relaunch: progress and settings are still there
  (`user://` lives inside the app sandbox under the `BabyMonkey` user directory);
- rotate the phone: both landscape directions work, portrait does not;
- device logs: **Xcode → Window → Devices and Simulators → Open Console**, or
  the debug console while running from Xcode.

Deleting the app deletes its sandbox, saves included. Use Xcode's
**Devices and Simulators → Download Container** first if a run matters.

---

## 8. Ad Hoc, TestFlight and App Store

All three start from **Product → Archive** in Xcode with the release scheme, then
**Distribute App** in the Organizer. Raise the preset's **Version** (build
number) for every upload, and set the preset's **Release Method** to match what
you are doing.

- **Ad Hoc** — register device UDIDs in the Apple Developer portal, create an Ad
  Hoc profile, sign with it, export the `.ipa`. Install with Apple Configurator,
  Finder or Xcode's **Devices and Simulators** window.
- **TestFlight / App Store** — requires a paid membership, a unique bundle ID and
  an App Store Connect app record. Archive, **Distribute App → App Store
  Connect → Upload**, then add the build to a TestFlight group or submit it for
  review. Godot's placeholder icon is 512×512, so supply a native 1024×1024 icon
  before submitting.
- **Godot-generated `.ipa`** — turn **Export Project Only** off, fill in the
  provisioning profile UUID and release method, and export; Godot then runs
  `xcodebuild -allowProvisioningUpdates` and leaves an `.xcarchive`/`.ipa` next
  to the project. The Xcode Organizer route is easier to debug.

---

## 9. Unsigned IPA for sideloading

A signed distribution build is not the same thing as an unsigned IPA that
Sideloadly or AltStore can re-sign with your own Apple ID. The repository has a
manual **Build unsigned iOS IPA** GitHub Actions workflow for that, and a
`ci/build-unsigned-ipa.sh` script for a local Mac. It needs no team ID,
certificate or provisioning profile, but it cannot be installed without a
sideloading tool and cannot be uploaded to TestFlight or the App Store.

Full steps: [`IOS_SIDELOAD.md`](IOS_SIDELOAD.md).

---

## 10. Common problems

| Symptom | Cause and fix |
|---|---|
| `Exporting to an Apple Embedded platform when using C#/.NET ... requires macOS` | You are exporting on Linux/Windows. Export on a Mac. |
| `Target folder does not exist or is inaccessible: "build/ios/"` | Create the folder first: `mkdir -p build/ios`. |
| `Export template not found` | Install the 4.7.2 **.NET** export templates in Godot (Editor → Manage Export Templates). |
| `Unexpected files found in the export destination directory ...xcodeproj` | The destination holds files Godot did not write. Delete `build/ios/BabyMonkey.xcodeproj` (or the whole `build/ios`) and export again. |
| `App Store Team ID not specified` | Replace `YOURTEAMID` in the preset with your 10-character team ID. |
| `JSON text did not start with array or object...` during export | The team ID field contains something that is not a 10-character code — usually the team *name* Xcode displays. |
| `xcode-select` / `iPhoneOS.sdk` errors, or `clang ... exited with code 1` | Xcode's tools are not selected: `sudo xcode-select -s /Applications/Xcode.app`, then re-export. |
| Xcode: *Signing for "BabyMonkey" requires a development team* | Pick a Team under **Signing & Capabilities**. |
| Xcode: bundle identifier unavailable | Change the bundle identifier in the Godot preset to something unique and re-export. |
| Xcode builds, app installs, will not launch | Trust the developer in Settings → General → VPN & Device Management; check the device console for the crash reason. |
| Missing types, or a build that behaves like an old version | Xcode is rebuilding stale output. Re-export from Godot after every C# or asset change; if you deleted `.godot/`, re-export before building. |
| App flashes and exits right after launch | Check the device console. The usual causes are an incomplete export (no `.pck` or AOT framework) or a `dotnet` publish that failed during export. |
| Intro stays black | The game falls back after its startup timeout; if it persists, confirm Theora playback in the device console. |
| Simulator shows a black screen or renders badly | The iOS simulator only supports the Compatibility renderer; this project uses the Mobile/Metal renderer. Test on a real iPhone. |
| Free-team build stops opening after a week | The 7-day development profile expired; reconnect and Run from Xcode again. |

---

## 11. Where this repository stops

The port, preset and touch controls are in the working tree, and the export was
verified as far as a non-Mac host allows (preset recognised, C# compile, import,
headless startup, Windows export). The Mac, Xcode, signing and device steps above
have not been executed by this repository, because no Mac or iPhone is available
to it. The unsigned-IPA GitHub Actions workflow and `ci/build-unsigned-ipa.sh`
also need a macOS runner/Xcode and have not been run here. See
[Verification limits](IOS_PORT.md#5-verification-limits).

The original Kihon assets are not MIT-licensed. A signed build may not be
redistributed or submitted to the App Store without the rights holders'
permission — see [Licensing](IOS_PORT.md#6-licensing-and-attribution).
