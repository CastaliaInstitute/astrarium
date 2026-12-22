#!/bin/bash
set -eu
D=$(cd "$(dirname "$0")" && pwd)
cd "$D/../../../.."
o=$PWD/artifacts/videos/voices
cache=${PIPER_CACHE:-$HOME/.cache/lula-piper}
mkdir -p "$cache" "$o"
cd "$cache"
get(){
 if [ ! -f "$1" ]; then curl -fsSL --retry 3 "$2" -o "$1.tmp"; mv "$1.tmp" "$1"; fi
 echo "$3  $1" | shasum -a 256 -c -
}
name=Nautilus-Piper
if [ "${1:-}" = siblings ]; then
 name=Nautilus-Siblings
 mkdir -p siblings
 cd siblings
 url=https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/libritts_r/medium/en_US-libritts_r-medium
 get voice.onnx "$url.onnx" 10bb85e071d616fcf4071f369f1799d0491492ab3c5d552ec19fb548fac13195
 get voice.onnx.json "$url.onnx.json" b471dc60d2d8335e819c393d196d6fbf792817f40051257b269878505bc9afb3
 cd ..
else
url=https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/vctk/medium/en_GB-vctk-medium
get voice.onnx "$url.onnx" fc3d92d266b1a6c03af2a38215e0eee430ca7fb360f641d7c3dcb17c7670c0f3
get voice.onnx.json "$url.onnx.json" 8cc5a7678bf893c35cb6fde5d0812fb7e2b63e1eef54db250afd525277471f2d
fi
get ort.aar https://repo.maven.apache.org/maven2/com/microsoft/onnxruntime/onnxruntime-android/1.20.0/onnxruntime-android-1.20.0.aar 07a8f71ef890afed8c6087a56220e6d558a492804276ee2dd7cb7f6262242027
unzip -oq ort.aar
[ -d v ] || uv venv --python 3.11 v
uv pip install --python v/bin/python piper-tts==1.9.2
export JAVA_HOME=$(/usr/libexec/java_home -v 22)
export PATH="$JAVA_HOME/bin:$PATH"
sdk=${ANDROID_HOME:-"$HOME/Library/Android/sdk"}
bt=$sdk/build-tools/35.0.0
jar=$sdk/platforms/android-35/android.jar
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{assets,classes,dex/lib}
cp -R jni/{arm64-v8a,armeabi-v7a} "$tmp/dex/lib/"
if [ "$name" = Nautilus-Siblings ]; then
 cp siblings/voice.onnx "$tmp/assets/"
 v/bin/python "$D/siblings.py" siblings/voice.onnx "$o/Sleepyhead/episode.srt" "$tmp/assets/script.json"
 sed 's/lula.piper/lula.siblings/;s/Nautilus Piper/Nautilus Siblings/' "$D/AndroidManifest.xml" > "$tmp/AndroidManifest.xml"
 sed 's/lula.piper/lula.siblings/;s/British voices/Finn and Aleia/;s/Piper VCTK/Piper LibriTTS-R/;s/,"Mimo","Narrator"//;s/vctk1/libri1/' "$D/Piper.java" > "$tmp/Piper.java"
else
 cp "$D/AndroidManifest.xml" "$D/Piper.java" "$tmp/"
cp voice.onnx "$tmp/assets/"
v/bin/python "$D/prepare.py" voice.onnx "$o/lines.json" "$tmp/assets/script.json"
fi
(cd "$tmp" && shasum -a 256 assets/voice.onnx assets/script.json Piper.java | shasum -a 256 | cut -d' ' -f1 > assets/revision.txt)
"$bt/aapt2" link -I "$jar" --manifest "$tmp/AndroidManifest.xml" -A "$tmp/assets" -0 onnx -o "$tmp/base.apk"
javac --release 11 -cp "$jar:classes.jar" -d "$tmp/classes" "$tmp/Piper.java"
"$bt/d8" --min-api 26 --lib "$jar" --output "$tmp/dex" classes.jar $(find "$tmp/classes" -name '*.class')
(cd "$tmp/dex" && zip -qr "$tmp/base.apk" classes*.dex lib)
"$bt/zipalign" -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
"$bt/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android --out "$o/$name.apk" "$tmp/aligned.apk"
"$bt/apksigner" verify "$o/$name.apk"
