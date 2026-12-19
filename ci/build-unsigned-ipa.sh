#!/usr/bin/env bash
# Build an unsigned arm64 IPA for Sideloadly/AltStore.
#
# Requirements: macOS with Xcode, .NET 8, Godot 4.7.2 .NET with the iOS
# export templates, and the .NET iOS workload. On CI, Godot is on PATH.
#
#   GODOT=/Applications/Godot_mono.app/Contents/MacOS/Godot \
#     ci/build-unsigned-ipa.sh
#
# The output is build/ios/BananaHop-unsigned.ipa. It is unsigned by design;
# the sideloading tool provides the signature and provisioning profile.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

GODOT="${GODOT:-godot}"
BUILD_DIR="build/ios"
XCODE_PROJECT="$BUILD_DIR/BabyMonkey.xcodeproj"
ARCHIVE="$BUILD_DIR/BananaHop.xcarchive"
IPA="$repo_root/$BUILD_DIR/BananaHop-unsigned.ipa"

for tool in dotnet xcodebuild zip; do
    if ! command -v "$tool" >/dev/null 2>&1; then
        echo "error: $tool not found" >&2
        exit 1
    fi
done
if ! command -v "$GODOT" >/dev/null 2>&1; then
    echo "error: Godot not found; set GODOT to the Godot .NET executable" >&2
    exit 1
fi

mkdir -p "$BUILD_DIR"

# Build and import first so the iOS export packs current resources.
dotnet build BabyMonkey.sln -c Release
"$GODOT" --headless --path . --import
"$GODOT" --headless --path . --export-release "iOS" "$XCODE_PROJECT"

# Archive without any Apple identity or provisioning profile. Sideloadly or
# AltStore re-signs the .app with the user's own Apple ID.
rm -rf "$ARCHIVE"
xcodebuild archive \
    -project "$XCODE_PROJECT" \
    -scheme BabyMonkey \
    -configuration Release \
    -sdk iphoneos \
    -destination "generic/platform=iOS" \
    -archivePath "$ARCHIVE" \
    CODE_SIGNING_ALLOWED=NO \
    CODE_SIGNING_REQUIRED=NO \
    CODE_SIGN_IDENTITY="" \
    PROVISIONING_PROFILE_SPECIFIER=""

app="$(find "$ARCHIVE/Products/Applications" -maxdepth 1 -name "*.app" -type d -print -quit)"
if [ -z "$app" ]; then
    echo "error: no .app produced by xcodebuild" >&2
    exit 1
fi

staging="$BUILD_DIR/ipa"
rm -rf "$staging" "$IPA"
mkdir -p "$staging/Payload"
cp -R "$app" "$staging/Payload/"
(cd "$staging" && zip -qry "$IPA" Payload)

echo "Unsigned IPA: $IPA"
