# Unsigned IPA for sideloading

An unsigned `.ipa` is the app bundle zipped into `Payload/` without an Apple
signature. It cannot be installed on its own: a sideloading tool such as
Sideloadly or AltStore re-signs it with **your** Apple ID, then installs it on
your iPhone. That re-signing is also why a prebuilt IPA signed by someone else
would be useless.

This repository does not contain an `.ipa`. The app can only be built with
Xcode, and a game binary is not committed (see [Licensing](IOS_PORT.md#6-licensing-and-attribution)).
Instead, the repository has a manual GitHub Actions workflow that builds one for
you, plus a script for a Mac.

---

## 1. Build it with GitHub Actions (no Mac needed)

The workflow is [`.github/workflows/ios-unsigned-ipa.yml`](../.github/workflows/ios-unsigned-ipa.yml).
It uses a macOS runner, downloads Godot 4.7.2 .NET and its export templates,
exports the Xcode project, builds it with code signing disabled, and uploads the
IPA as a workflow artifact.

1. Open the repository on GitHub and go to **Actions**.
2. Select **Build unsigned iOS IPA** in the left sidebar.
3. Click **Run workflow**, choose the branch (normally `main`), and confirm.
4. Wait for the run to finish. The first run downloads about 1.4 GB of Godot and
   export templates and compiles the C# game with NativeAOT, so allow
   30–60 minutes.
5. Open the completed run and download the **BananaHop-unsigned-ipa** artifact.
   It contains `BananaHop-unsigned.ipa` (GitHub may wrap the artifact in a ZIP).

If the workflow is not listed yet, it becomes available after this file is on
the repository's default branch. For a private repository, macOS runner minutes
are billed by GitHub; for a public repository they are free.

> The artifact is an unsigned development build for your own device. Do not
> publish or redistribute it: the original Kihon assets are not MIT-licensed.

---

## 2. Build it on a Mac

If you already have the Mac setup from [`IOS_BUILD.md`](IOS_BUILD.md), run the
repository script with the Godot .NET executable:

```bash
cd /path/to/BananaHop
GODOT=/Applications/Godot_mono.app/Contents/MacOS/Godot \
  ci/build-unsigned-ipa.sh
```

The script builds the C# assembly, imports the assets, exports the Xcode
project, archives it with `CODE_SIGNING_ALLOWED=NO`, and zips the `.app` into
`build/ios/BananaHop-unsigned.ipa`. The exact commands are in
[`ci/build-unsigned-ipa.sh`](../ci/build-unsigned-ipa.sh) if you want to run
them by hand.

You do not need a team ID, certificate or provisioning profile for this build;
the preset's `YOURTEAMID` placeholder is enough because Xcode is not signing
anything.

---

## 3. Install it with Sideloadly or AltStore

The exact menus change between releases; the flow is the same:

1. Install [Sideloadly](https://sideloadly.io/) on Windows or macOS, or
   [AltStore](https://altstore.io/) with AltServer.
2. Connect the iPhone by cable, unlock it, and trust the computer.
3. On iOS 16 or newer, turn on **Settings → Privacy & Security → Developer
   Mode** and restart the phone.
4. Drag `BananaHop-unsigned.ipa` into Sideloadly (or use AltStore's **+**),
   enter your Apple ID, and start the install. Sideloadly signs the app with a
   free personal team.
5. On the iPhone, trust the developer under **Settings → General → VPN & Device
   Management → Developer App**.
6. Launch the game. A free Apple ID signature lasts 7 days; repeat the install
   to renew it. A paid developer account lasts longer.

The game runs as a normal native app: landscape, the two touch buttons, menus,
audio and `user://` saves all work. Deleting the app deletes its save.

### What this IPA cannot do

- It will not install through Finder, Apple Configurator or Xcode's device
  window without re-signing.
- It cannot be uploaded to TestFlight or the App Store. Those need a signed
  archive made with a paid Apple Developer account; use
  [`IOS_BUILD.md`](IOS_BUILD.md) for that route.
- It is not a substitute for the Windows build, which is unchanged.

If the install fails with a bundle-identifier conflict, let the sideloading tool
change the bundle ID, or change `application/bundle_identifier` in
`export_presets.cfg` and rebuild. Do not change it in Xcode only: the next Godot
export overwrites the Xcode project.
