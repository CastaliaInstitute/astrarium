# Local HY320F performance build

The `localOptimized` variant uses release settings and the local Android debug signing key. It updates the existing app in place on projectors provisioned with the same key. Keep this build local. Public releases use their own signing configuration.

From the repository root, with Gradle 8.13, Node, the Android SDK and the prepared UNESCO close-flight directory available, build and install on the target selected by `ANDROID_SERIAL`.

```sh
gradle -p player -PheritageReliefDir="$PWD/artifacts/hy320f/unesco/close" :projectorlauncher:assembleLocalOptimized
apk=player/projectorlauncher/build/outputs/apk/localOptimized/projectorlauncher-localOptimized.apk
pkg=institute.castalia.astrarium.projector
adb -s "${ANDROID_SERIAL:?Set the projector serial}" install -r "$apk"
adb -s "$ANDROID_SERIAL" shell cmd package compile -m speed -f "$pkg"
adb -s "$ANDROID_SERIAL" shell dumpsys package "$pkg" | grep -A4 'Dexopt state'
adb -s "$ANDROID_SERIAL" shell am start -W -n "$pkg/.ProjectorActivity"
```

Check for `status=speed` on the primary ABI after each install. A successful compiler command alone can still leave the package at `verify`. The launch time measures Android activity startup. Web content can continue loading afterward.

This variant disables WebView debugging and Android `run-as`. For development, install the same-key debug APK with `-r` to retain application data.

## Display measurements

While Earth orbit is visible, sample the compositor window.

```sh
python3 scripts/measure_hy320.py --device "$ANDROID_SERIAL" --layer window --seconds 60
```

During a moving native UNESCO or Xibalba flight, sample the GLES SurfaceView.

```sh
python3 scripts/measure_hy320.py --device "$ANDROID_SERIAL" --layer gles --seconds 60
```

Window presentations include HUD updates. Compare the active scene and movement with the timestamp report. Drawer holds and completed tours can intentionally retain the last native frame. Keep screen captures outside the measured interval.
