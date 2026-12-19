# Building and installing on Android

Step-by-step instructions for turning this repository into a signed, installable
Android app. The research, feature audit and known gaps are in
[`ANDROID_PORT.md`](ANDROID_PORT.md); this page is the practical build guide.

The path is:

```
Godot .NET + Android SDK  --Gradle export-->  APK (sideload / device)
                                            \-> AAB (Google Play)
```

The game is a native Godot Android app. There is no Java/Kotlin gameplay to edit:
change the C# project, re-export, and Gradle packages the result.

---

## 1. What you need

| Item | Version / notes |
|---|---|
| OS | Linux, macOS or Windows. Android exports do **not** need a Mac. |
| Godot | **4.7.2 .NET/Mono** with its export templates. The standard (non-.NET) build cannot export the C# assembly. |
| .NET SDK | .NET 8 SDK (`dotnet --info` must work). |
| .NET workload | `android` (`dotnet workload install android`). |
| JDK | 17. JDK 21 may work with newer Gradle, but 17 is the tested baseline. |
| Android SDK | Platform 36, build-tools 36.0.0, platform-tools. |
| Gradle | Supplied by Godot's Android build template; no separate install is normally needed. |
| Device | Any 64-bit ARM Android 7.0+ phone with a working Vulkan driver. An emulator may work for a smoke test if its GPU/driver exposes Vulkan and it has an x86_64 QA build. |
| Disk | A few GB for the SDK, export templates and first Gradle build. |

The committed presets produce **arm64-v8a only**. The debug APK is roughly 100 MB
because it contains the Godot engine, the Mono runtime, the .NET assemblies and the
original assets; the release APK is somewhat smaller.

---

## 2. One-time SDK setup

### 2.1 Godot

Install **Godot 4.7.2 .NET** and, in the editor, **Editor → Manage Export Templates →
Download and Install**. Confirm the version:

```bash
godot --version
# expected: 4.7.2.stable.mono...
```

### 2.2 .NET and the Android workload

```bash
dotnet --version
dotnet workload install android
dotnet workload list        # "android" should be listed
```

### 2.3 JDK 17 and Android SDK

Install JDK 17 and set `JAVA_HOME`. Then install the SDK command-line tools and
packages. You can use Android Studio's SDK Manager instead of the command line; the
required packages are the same.

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME="$HOME/Android/Sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"

sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"
yes | sdkmanager --licenses
```

In Godot, open **Editor → Editor Settings → Export → Android** (or let Godot detect
the environment) and set:

- **Android SDK Path** — the folder containing `platform-tools`, `platforms`, etc.
- **Java SDK Path** — the JDK 17 folder.

On the command line, Godot reads `ANDROID_HOME` / `ANDROID_SDK_ROOT` and `JAVA_HOME`
when the editor settings are empty. If export says it cannot find the SDK, set the
paths explicitly in the editor rather than relying on the environment.

### 2.4 Project check

```bash
cd /path/to/BananaHop
dotnet build BabyMonkey.sln -c Release
godot --headless --path . --import
```

`--import` is not optional: the `.kfab`, `.kss`, fonts, audio and images must be
imported before Godot can pack them. The first import takes a minute or two.

---

## 3. Export presets

The repository has two editable Android presets in `export_presets.cfg`:

| Preset | Output | Use |
|---|---|---|
| `Android APK` | `build/android/BabyMonkey.apk` | Direct install, sideloading, device testing. |
| `Android AAB` | `build/android/BabyMonkey.aab` | Google Play upload. |

Both are configured as:

- **Architecture:** `arm64-v8a` only;
- **Minimum SDK:** 24 (Android 7.0);
- **Target SDK:** 36;
- **Package:** `com.thatnoisy.bananahop`;
- **Version:** `1.0.0`, code `1`;
- **Gradle build:** on, so an APK/AAB is produced rather than a prebuilt template;
- **Immersive mode / edge-to-edge:** on;
- **Permissions:** none.

Before a public release, change the version code and name. `version/code` must
increase for every Play upload; `version/name` is the user-visible version.

### Launcher icon

The preset uses:

- `assets/android/icon_192.png` — legacy launcher icon;
- `assets/android/icon_foreground_432.png` — adaptive foreground;
- `assets/android/icon_background_432.png` — adaptive background.

They are generated from the original `app_icon.png`. Replace them with a proper
1024 × 1024 master if you have one; keep the adaptive foreground inside the middle
safe zone (about 66% of the 432 px canvas) or Android will crop it.

---

## 4. Build an APK

Create the output folder before exporting. Godot refuses to create it implicitly.

### 4.1 First build: install the Gradle template

The first export must install the Android build template. Do this **in the same
Godot invocation as the export**:

```bash
mkdir -p build/android
godot --headless --path . \
  --install-android-build-template \
  --export-debug "Android APK" build/android/BabyMonkey-debug.apk
```

This creates `android/build/` (a complete Gradle project) and builds a debug APK.
Running `--install-android-build-template` on its own starts the editor instead of
exiting, so keep it on an export command.

Debug builds are signed with Godot's debug keystore. That is fine for a phone or
emulator; it is **not** accepted by Google Play.

### 4.2 Later builds

Once `android/build/` exists:

```bash
godot --headless --path . \
  --export-debug "Android APK" build/android/BabyMonkey-debug.apk

godot --headless --path . \
  --export-release "Android APK" build/android/BabyMonkey.apk
```

### 4.3 From the Godot editor

**Project → Export → Android APK → Export Project…**, choose
`build/android/BabyMonkey.apk`. Use **Export Debug** for a debug build or **Export
Release** for a release build. If the Android build template is missing, the editor
offers to install it first.

### 4.4 Output check

```bash
$ANDROID_HOME/build-tools/36.0.0/aapt2 dump badging build/android/BabyMonkey.apk \
  | grep -E 'package:|sdkVersion|targetSdkVersion|native-code'
```

Expected highlights:

```text
package: name='com.thatnoisy.bananahop' versionCode='1' versionName='1.0.0'
sdkVersion:'24'
targetSdkVersion:'36'
native-code: 'arm64-v8a'
```

There must be no `x86`, `x86_64` or `armeabi-v7a` in `native-code` for a shipping
build.

---

## 5. Install on a phone

### USB / adb

1. On the phone, enable **Developer options → USB debugging**.
2. Connect the cable and accept the RSA fingerprint prompt.
3. Check the device is visible:

   ```bash
   adb devices
   ```

4. Install and launch:

   ```bash
   adb install -r build/android/BabyMonkey.apk
   adb shell monkey -p com.thatnoisy.bananahop \
     -c android.intent.category.LAUNCHER 1
   ```

If an older copy with a different signing key is installed, uninstall it first:

```bash
adb uninstall com.thatnoisy.bananahop
adb install build/android/BabyMonkey.apk
```

### Copy the APK to the phone

Copy `BabyMonkey.apk` to the phone (USB, cloud drive, etc.), open it with the file
manager, and allow **Install unknown apps** for that file manager when prompted.
Android will warn that the app is from an unknown source; that is expected for a
sideloaded build.

### First launch

The game starts in sensor landscape, plays the intro (or skips after a tap), then
shows the main menu. Tap the left button for a monkey jump and the right button for a
pig jump. The Back gesture pauses during play and navigates back through menus.

Progress is stored inside the app sandbox. Uninstalling or **Clear storage** deletes
the save. There is no account and no network connection is used.

---

## 6. Release signing

You need a release keystore that you keep private. Generate one once:

```bash
keytool -genkeypair \
  -keystore ~/keystores/bananahop-release.keystore \
  -alias bananahop \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storetype PKCS12
```

Keep the `.keystore` and passwords out of the repository and out of CI logs. Godot
4.7 reads the release key from the export preset or from these environment
variables:

```bash
export GODOT_ANDROID_KEYSTORE_RELEASE_PATH="$HOME/keystores/bananahop-release.keystore"
export GODOT_ANDROID_KEYSTORE_RELEASE_USER="bananahop"
export GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD="your-store-password"
```

Then:

```bash
godot --headless --path . \
  --export-release "Android APK" build/android/BabyMonkey.apk
```

Verify the signer:

```bash
$ANDROID_HOME/build-tools/36.0.0/apksigner verify --print-certs \
  build/android/BabyMonkey.apk
```

The certificate DN should be yours, not `CN=Godot`/`CN=Android Debug`.

### GitHub Actions signing

The manual **Build Android APK/AAB** workflow uses repository secrets if they are
present:

| Secret | Meaning |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64 of the release `.keystore` file. |
| `ANDROID_KEYSTORE_USER` | Key alias. |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore/key password. |

If they are absent, the workflow still builds a debug-signed APK for sideloading;
it does not produce a Play-ready AAB.

Create the base64 value locally with:

```bash
base64 -w0 ~/keystores/bananahop-release.keystore
```

Never commit the keystore, the base64 text, or the passwords.

---

## 7. Build an AAB for Google Play

The `Android AAB` preset sets `gradle_build/export_format=1` and writes an App
Bundle. AAB export requires release signing.

```bash
mkdir -p build/android
godot --headless --path . \
  --export-release "Android AAB" build/android/BabyMonkey.aab
```

Check the bundle contains only ARM64 native libraries:

```bash
unzip -l build/android/BabyMonkey.aab | grep 'base/lib/'
```

Expected: entries under `base/lib/arm64-v8a/` only.

### Play Console checklist

1. Create the app in Google Play Console with package
   `com.thatnoisy.bananahop` (or change the preset to a package you control).
2. Complete the store listing, content rating, data safety and target-audience
   forms. The app requests **no permissions** and collects no data.
3. Upload the `.aab` to a testing track first.
4. Google Play re-signs the uploaded bundle with the app-signing key you register.
   Keep your upload keystore safe; losing it can prevent updates.
5. Increase `version/code` before every subsequent upload.
6. A public listing still requires rights-holder permission for the original Kihon
   art/audio. The repository's MIT licence covers the code, not the assets.

### 16 KB page sizes

Modern Android devices and Play require native libraries aligned for 16 KB pages.
Godot 4.7.2's Android templates are built for this. Verify an APK with:

```bash
$ANDROID_HOME/build-tools/36.0.0/zipalign -c -P 16 -v 4 build/android/BabyMonkey.apk
```

The command must finish with `Verification successful`.

---

## 8. Android Studio

After the first Gradle export, `android/build/` is a complete Gradle Android
project. You can open that folder in Android Studio to inspect the generated
manifest, resources and Gradle configuration. Do not put gameplay code there: the
folder is generated from Godot's template and is overwritten when the template is
reinstalled. Make gameplay changes in `Scripts/`, then re-export.

`android/` is in `.gitignore`; only `export_presets.cfg`, the icon assets and the CI
workflow are committed.

---

## 9. Device verification checklist

Run this once per phone before calling a build good:

- app installs and opens in landscape, with menu/buttons clear of the camera cutout
  and gesture bar;
- intro plays/skips without a black screen;
- left button/left half = monkey jump, right button/right half = pig jump;
- two fingers at once register both jumps, and holding a button does not stick;
- pause opens, resumes, and Back navigates instead of instantly killing the app;
- music starts on the menu and switches to the run loop; mute/volume work;
- bananas, coins, pepper, crashes and destructibles play their sounds;
- score, combo, missions, store and seasonal costumes behave like Windows/iOS;
- background the app and reopen: progress is still there and audio resumes;
- force-quit and relaunch: save/settings survive;
- rotate both landscape directions; portrait is not used;
- play for several minutes and watch for overheating, frame drops or audio
  underruns;
- check `adb logcat` for `GodotEngine` errors or missing assets.

---

## 10. Troubleshooting

| Symptom | Fix |
|---|---|
| `Export template not found` | Install Godot 4.7.2 **.NET** export templates, not the standard ones. |
| `Android SDK path is invalid` | Set **Editor Settings → Export → Android → Android SDK Path** to the folder containing `platform-tools`. Set `JAVA_HOME` to JDK 17. |
| `Could not find build tools` | Install `build-tools;36.0.0` and `platforms;android-36`. |
| `Gradle build failed` / no `android/build` | Run the export with `--install-android-build-template` (same command), then retry. |
| `Target folder does not exist` | `mkdir -p build/android` before exporting. |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | An older app with a different key is installed; uninstall it or use the same key. |
| `INSTALL_FAILED_NO_MATCHING_ABIS` | The APK is ARM64-only and the emulator is x86. Use a physical ARM64 phone or a temporary x86_64 QA build. Do not ship the QA build. |
| App closes immediately | Check `adb logcat` for `GodotEngine`/`mono` errors. Confirm the C# assembly was built (`dotnet build`) and the preset includes `arm64-v8a`. |
| No music | Raise media volume, check the in-game sound toggle, and confirm the MP3s are in the APK. Audio starts after the first tap. |
| Black screen after resume | Report it with the phone model, Android version and `adb logcat`; suspend/resume is device-specific. |
| Play rejects the AAB | It must be release-signed, have a higher version code than the previous upload, and use a unique package you control. |
| Play warns about 16 KB pages | Re-check with `zipalign -c -P 16`; rebuild with the official 4.7.2 templates if a custom template is in use. |

---

## 11. Verification limits

The repository's Linux environment built debug/release APKs and a release AAB,
verified ARM64-only packaging, valid signatures, SDK levels and 16 KB alignment,
and confirmed a temporary x86_64 QA build installs and starts its engine/C# assembly
in an Android 15 emulator. That QA build is not committed and is not the ARM64
release. The emulator could not render the game reliably because the host has no
KVM, SwiftShader's Vulkan device failed at present time, and a GL Compatibility
fallback hit Godot's GLES fragment-uniform limit. These are software-emulator
driver constraints; they do not replace a real-device test. It cannot prove:

- menu/gameplay rendering and touch ergonomics on a physical ARM64 phone;
- performance, thermal behavior or Vulkan driver correctness;
- speaker/headphone/Bluetooth routing;
- real notched-device safe-area geometry;
- suspend/resume under every vendor's power management;
- Google Play signing/upload, which needs your Play Console account.

There is no genuine Android gameplay clip in this repository. The browser QA
clip ([`media/web-qa.webm`](media/web-qa.webm)) is a different target and must not
be read as Android evidence.
