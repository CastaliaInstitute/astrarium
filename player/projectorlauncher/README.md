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

For a WebGL view, such as Earth with weather sprites enabled, sample the compositor window.

```sh
python3 scripts/measure_hy320.py --device "$ANDROID_SERIAL" --layer window --seconds 60
```

For the opening Earth orbit, wait for `Earth orbit ready` in the RealityGL log and confirm the globe and moving satellites are visible. The web renderer handles startup while the viewer transfers the existing Gaia and orbital attributes in chunks. The GLES pass uses the viewer’s matrices, orbit clock, point sizes and layer selections. The native pass supports the satellite chart or plain globe, either orbital population hidden, and political and transportation lines. The station preview copies the native surface. Close zoom, distant zoom, weather sprites and unsupported geometry still use WebGL. During line uploads the native globe keeps drawing completed layers. A new layer appears when its final chunk arrives.

Run `node player/projectorlauncher/test-orbit-layers.mjs` to check geometry transfers and layer toggles. With the debug APK on a test device, run `adb -s "$ANDROID_SERIAL" shell am instrument -w -e orbit true institute.castalia.astrarium.projector/.SurfaceCheck` to check GLES colors in an offscreen buffer. Instrumentation interrupts the running app. This check does not measure display timing.

For native Earth orbit or a moving native UNESCO or Xibalba flight, sample the GLES SurfaceView.

```sh
python3 scripts/measure_hy320.py --device "$ANDROID_SERIAL" --layer gles --seconds 60
```

The report includes the device model. For GLES, `renderer_intervals` summarizes complete RealityGL log intervals, or is null when unavailable. Changed samples count changes in the renderer's tracked values, which may include simulation time. They do not prove visible movement. Check the viewport and interval coverage before comparing runs. Window presentations include HUD updates. Compare the active scene and movement with the timestamp report. Drawer holds and completed tours can intentionally retain the last native frame. Keep screen captures outside the measured interval.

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

## Uncapped HY320F profiling

The localOptimized projector build accepts a temporary activity extra. Normal terrain flights already run at the panel cadence when rendering keeps up. Other scenes retain their existing pacing, including the 30 FPS orbit target. This test mode bypasses the application sleep and scheduled EGL presentation timestamp. Android still synchronizes buffer swaps to the panel. The native surface stays at 1920×1080. The mode keeps the display awake until the activity pauses or eight minutes elapse, then restores ordinary pacing and the idle timer.

Use a confirmed device and the ADB server to which it is connected. Launching with `-S` restarts the foreground projector app. Use ProjectorActivity for Earth or ChichenTourActivity for the guided passage.

```sh
pkg=institute.castalia.astrarium.projector
adb -s "${ANDROID_SERIAL:?Set the projector serial}" shell am start -S -W -n "$pkg/.ChichenTourActivity" --ez profileGles true
adb -s "$ANDROID_SERIAL" shell "logcat -d --pid=\$(pidof $pkg) -s RealityGL:I" | tail -20
```

Verify "Application frame cap off", the 1920×1080 surface, and changing frames on the intended scene. Sample with the GLES command above. Take screenshots between measurements. For a normal launch omit the extra.

```sh
adb -s "$ANDROID_SERIAL" shell am start -S -W -n "$pkg/.ProjectorActivity"
```


## UNESCO terrain checks

Build with `-PheritageReliefDir=/absolute/path/to/relief` to include the survey pack. The staging task uses Python 3 to index textured structures and verifies that the original triangle stream can be recovered byte for byte. It writes derived files only in the build directory.

From the repository root, check the packaged routes and the country picker with Pillow and Playwright plus Chrome installed.

```sh
apk=$(echo player/projectorlauncher/build/outputs/apk/projector/localOptimized/*.apk)
python3 scripts/check_projector_route.py "$apk"
node player/projectorlauncher/test-heritage-directory.cjs "$apk"
```

In Tours, choose **Choose a UNESCO destination** to select a country and site. Adult-led destinations require explicit selection. The automatic itinerary and next/previous controls skip them.

To profile a specific automatic tour start on a localOptimized build, supply its zero-based route index. This launch leaves the stored resume point intact. An adult-led index advances to the next automatic stop.

```sh
adb -s "$ANDROID_SERIAL" shell am start -S -W -n "$pkg/.ProjectorActivity" --ez profileGles true --ei unescoIndex 0
```

Capture SurfaceFlinger timings from the GLES layer and compare the native viewport and changed-frame counts. A route inventory or a short run at the start of the itinerary cannot establish sustained performance for other destinations.
