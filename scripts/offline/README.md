# Astrarium on a private WLAN

The pack is a snapshot. The host must remain awake and connected, but playback of packaged content needs no internet connection. Everyone on the allowed subnet can read the files over HTTP. Use a trusted network with no port forwarding. Reserve the Mac's address in DHCP.

From the project root with Python 3.11+, the local Gaia, heritage and terrain archives, generated Lula cues and UNESCO relief, and the Android toolchain available, build into a **new** directory.

```sh
pack="$HOME/Library/Application Support/Astrarium/OfflinePack"
node scripts/check-coaster-ride.mjs --catalog
(cd player && JAVA_HOME=/opt/homebrew/opt/openjdk@17 ~/.gradle/wrapper/dists/gradle-8.13-bin/*/gradle-8.13/bin/gradle -PheritageReliefDir="$PWD/../artifacts/hy320f/unesco/close" :projectorlauncher:assembleProjectorLocalOptimized)
python3 scripts/offline/pack.py "$pack"
python3 scripts/offline/pack.py "$pack" --verify
python3 scripts/offline/serve.py "$pack" --address 192.168.1.53/24
```

Replace the example IP and subnet with the host's Wi-Fi interface. Use the printed URL in a browser or enter the origin in the updated projector launcher's Host URL setting. Clear the setting to restore the default. The native launcher keeps executable code in the APK. Update the APK separately for changes to native playback. Test in Chrome with `node scripts/offline/check-browser.cjs http://192.168.1.53:8932`.

Use `python3 scripts/offline/pack.py "$pack" --update-core` after rebuilding web, music or launcher assets. This preserves the large archives. Use a fresh build to remove obsolete files or include newly mounted surveys. Check missing-models.json for unavailable models. The raw datasets are downloads, while interactive views use optimized assets. Remote imagery and online services are outside this pack.

## Installed macOS service

The user LaunchAgent runs a separate copy of serve.py from the WLAN directory beside OfflinePack. It starts at login. Stop it before running a foreground server on the same port. To change IP, edit the address in the plist between these commands and update clients.

```sh
label=institute.castalia.astrarium-wlan
launchctl bootout "gui/$(id -u)/$label"
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/$label.plist"
```
