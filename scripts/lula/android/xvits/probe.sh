#!/bin/bash
set -eu
D=$(cd "$(dirname "$0")" && pwd)
cd "$1"
o=$2
export JAVA_HOME=$(/usr/libexec/java_home -v 22)
export PATH="$JAVA_HOME/bin:$PATH"
sdk=${ANDROID_HOME:-"$HOME/Library/Android/sdk"}
bt=$sdk/build-tools/35.0.0
jar=$sdk/platforms/android-35/android.jar
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{assets,classes,dex/lib}
cp -R jni/{arm64-v8a,armeabi-v7a} "$tmp/dex/lib/"
cp "$o"/model/*.{onnx,bin} "$tmp/assets/"
"$bt/aapt2" link -I "$jar" --manifest "$D/AndroidManifest.xml" -A "$tmp/assets" -0 onnx -o "$tmp/base.apk"
javac --release 11 -cp "$jar:classes.jar" -d "$tmp/classes" "$D/Probe.java"
"$bt/d8" --min-api 26 --lib "$jar" --output "$tmp/dex" classes.jar $(find "$tmp/classes" -name '*.class')
(cd "$tmp/dex" && zip -qr "$tmp/base.apk" classes*.dex lib)
"$bt/zipalign" -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
"$bt/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android --out "$o/Probe.apk" "$tmp/aligned.apk"
"$bt/apksigner" verify "$o/Probe.apk"
