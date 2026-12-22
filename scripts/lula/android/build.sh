#!/bin/bash
set -eu
D=$(cd "$(dirname "$0")" && pwd)
cd "$D/../../.."
export JAVA_HOME=$(/usr/libexec/java_home -v 22)
export PATH="$JAVA_HOME/bin:$PATH"
sdk=${ANDROID_HOME:-"$HOME/Library/Android/sdk"}
bt=$sdk/build-tools/35.0.0
jar=$sdk/platforms/android-35/android.jar
o=artifacts/videos/voices
mkdir -p "$o"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/classes" "$tmp/dex"
python3 "$D/prepare.py" "$tmp/assets"
cp "$tmp/assets/lines.json" "$o/"
"$bt/aapt2" link -I "$jar" --manifest "$D/AndroidManifest.xml" -A "$tmp/assets" -o "$tmp/base.apk"
javac --release 11 -cp "$jar" -d "$tmp/classes" "$D"/src/*.java
"$bt/d8" --min-api 26 --lib "$jar" --output "$tmp/dex" $(find "$tmp/classes" -name '*.class')
(cd "$tmp/dex" && zip -q "$tmp/base.apk" classes*.dex)
"$bt/zipalign" -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
"$bt/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android --out "$o/Nautilus-Voices.apk" "$tmp/aligned.apk"
"$bt/apksigner" verify "$o/Nautilus-Voices.apk"
