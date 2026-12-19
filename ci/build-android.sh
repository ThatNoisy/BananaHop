#!/usr/bin/env bash
# Build the native Android target. Produces an installable APK, plus a Play AAB
# when a release keystore is supplied through Godot's standard environment vars.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

GODOT_BIN="${GODOT_BIN:-godot}"
OUT_DIR="${ANDROID_OUT_DIR:-build/android}"
BUILD_TOOLS_VERSION="${ANDROID_BUILD_TOOLS_VERSION:-36.0.0}"
mkdir -p "$OUT_DIR"

echo "==> Godot: $("$GODOT_BIN" --version)"
echo "==> .NET:  $(dotnet --version)"

dotnet build BabyMonkey.sln -c Release
"$GODOT_BIN" --headless --path . --import

# The Gradle template must be installed on the first export. Keep the flag on
# the export command: running it alone starts the editor instead of quitting.
TEMPLATE_ARGS=()
if [ ! -d "$ROOT/android/build" ]; then
    TEMPLATE_ARGS+=(--install-android-build-template)
fi

APK_PATH="$OUT_DIR/BabyMonkey-debug.apk"
AAB_PATH=""

if [ -n "${GODOT_ANDROID_KEYSTORE_RELEASE_PATH:-}" ]; then
    if [ ! -f "$GODOT_ANDROID_KEYSTORE_RELEASE_PATH" ]; then
        echo "Release keystore not found: $GODOT_ANDROID_KEYSTORE_RELEASE_PATH" >&2
        exit 1
    fi

    APK_PATH="$OUT_DIR/BabyMonkey.apk"
    AAB_PATH="$OUT_DIR/BabyMonkey.aab"

    echo "==> Exporting release APK"
    "$GODOT_BIN" --headless --path . "${TEMPLATE_ARGS[@]}" \
        --export-release "Android APK" "$APK_PATH"

    echo "==> Exporting release AAB"
    "$GODOT_BIN" --headless --path . \
        --export-release "Android AAB" "$AAB_PATH"
else
    echo "==> No release keystore set; exporting a debug-signed APK only"
    "$GODOT_BIN" --headless --path . "${TEMPLATE_ARGS[@]}" \
        --export-debug "Android APK" "$APK_PATH"
fi

[ -f "$APK_PATH" ] || { echo "APK was not produced: $APK_PATH" >&2; exit 1; }
echo "==> Built $APK_PATH ($(du -h "$APK_PATH" | cut -f1))"

TOOLS="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}/build-tools/$BUILD_TOOLS_VERSION"
if [ -x "$TOOLS/aapt2" ]; then
    BADGING="$("$TOOLS/aapt2" dump badging "$APK_PATH")"
    echo "$BADGING" | grep -E "^package:|^sdkVersion:|^targetSdkVersion:|^native-code:"

    echo "$BADGING" | grep -q "native-code: 'arm64-v8a'" \
        || { echo "APK is not ARM64-only; check export_presets.cfg architectures." >&2; exit 1; }
    if echo "$BADGING" | grep -qE "native-code: .*'(armeabi|x86)"; then
        echo "APK contains a non-ARM64 ABI; check export_presets.cfg architectures." >&2
        exit 1
    fi
fi

if [ -x "$TOOLS/apksigner" ]; then
    "$TOOLS/apksigner" verify --print-certs "$APK_PATH" | head -4
fi

if [ -x "$TOOLS/zipalign" ]; then
    "$TOOLS/zipalign" -c -P 16 -v 4 "$APK_PATH" | tail -1
fi

if [ -n "$AAB_PATH" ]; then
    [ -f "$AAB_PATH" ] || { echo "AAB was not produced: $AAB_PATH" >&2; exit 1; }
    echo "==> Built $AAB_PATH ($(du -h "$AAB_PATH" | cut -f1))"

    if unzip -l "$AAB_PATH" | grep 'base/lib/' | grep -qv 'base/lib/arm64-v8a/'; then
        echo "AAB contains a non-ARM64 native library." >&2
        exit 1
    fi
fi
