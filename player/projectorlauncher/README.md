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

For a WebGL view, such as Earth with political boundaries enabled, sample the compositor window.

```sh
python3 scripts/measure_hy320.py --device "$ANDROID_SERIAL" --layer window --seconds 60
```

For the opening Earth orbit, wait for `Earth orbit ready` in the RealityGL log and confirm the globe and moving satellites are visible. The web renderer handles startup while the viewer transfers the existing Gaia and orbital attributes in chunks. The GLES pass uses the viewer’s matrices, orbit clock, point sizes and layer selections. Close zoom, distant zoom, extra map geometry and views without orbital objects use WebGL.

For native Earth orbit or a moving native UNESCO or Xibalba flight, sample the GLES SurfaceView.

```sh
python3 scripts/measure_hy320.py --device "$ANDROID_SERIAL" --layer gles --seconds 60
```

Window presentations include HUD updates. Compare the active scene and movement with the timestamp report. Drawer holds and completed tours can intentionally retain the last native frame. Keep screen captures outside the measured interval.

## Remote response timing

To measure a short D-pad Select, temporarily enable the RealityInput debug tag on the projector. Restore its previous value after sampling.

```sh
old=$(adb -s "$ANDROID_SERIAL" shell getprop log.tag.RealityInput)
adb -s "$ANDROID_SERIAL" shell setprop log.tag.RealityInput DEBUG
adb -s "$ANDROID_SERIAL" shell input keyevent 23
sleep 2
adb -s "$ANDROID_SERIAL" logcat -d -s RealityInput:D | tail
adb -s "$ANDROID_SERIAL" shell "setprop log.tag.RealityInput '$old'"
```

Times start at key release because holding Select invokes voice control. Queued measures elapsed time from the Android event timestamp to the activity’s Select handler. The handled time ends at the WebView script callback. Ready ends at the visual state callback, when a subsequent draw can include that DOM change. Neither measures physical input transport or panel scanout. Check the actual selection visually and report the first open separately from repeat opens.

For a 30 FPS flight on a nominal 60 Hz panel, check `two_refresh_pct` alongside FPS. A one-refresh frame followed by a three-refresh frame still averages two refreshes. `one_refresh` and `three_or_more` count the short and long intervals. `over_50ms` uses elapsed time independently of refresh rate. `observed_refresh_hz` estimates the display clock from presentation spacing and can differ from the nominal `refresh_hz`. It is a timing diagnostic and does not alter the renderer. Run `python3 scripts/test_measure_hy320.py` to check the calculation without a device.
