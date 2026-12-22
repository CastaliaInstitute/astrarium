# Astrarium · Waveshare ESP32-S3 Touch AMOLED 1.75C

USB bench firmware for a 466×466 CO5300 panel, CST9217 touch, 32 MB flash and octal PSRAM. Use a data cable. The computer runs the simulation and the board draws its own UI. The crew bridge uses USB. Microphone controls are off at startup.

## Try it

From the repository root with Python 3, numpy and pyserial installed, run

```sh
python3 scripts/astrarium_usb.py /dev/cu.usbmodem134101
```

Open the local URL it prints on the projector. This single-visitor mode binds to loopback and automatically follows a tap. Keep the process running. The loopback server only needs the UNESCO assets. It does not load a Gaia catalog. If the port name changes, use the current board device path.

For a supervised group, start the regular projector host as described in [the guide](../../docs/astrarium-communicator.md), open a UNESCO room and use the room code with the bridge instead. This preserves the pilot's vote and advance workflow.

```sh
python3 scripts/astrarium_usb.py /dev/cu.usbmodem134101 --server http://127.0.0.1:8900 --room ROOMCODE
```

Swipe across pictures to browse or tap the side chevrons. Tap a picture to choose. On arrival the board shows Fly. Hold a finger away from center to start steering. Move sideways to circle and vertically to climb or descend. Release to stop. In Drive, up and down move along the circular track. Touch the left or right side of the bottom strip to move through the screens. Return to Explore to choose a feature. After a feature, tap Fly again to return to all sites.

## USB crew

Pass two to seven distinct ports to a single bridge process. For example, on this bench run

```sh
python3.11 scripts/astrarium_usb.py /dev/cu.usbmodem11101 /dev/cu.usbmodem11201 /dev/cu.usbmodem11301
```

Open the printed projector URL. Each board starts on a different suggestion. Swipe or tap an arrow, then tap the center to join. A taken role is unavailable until released. Double-tap in the same spot to return to the role picker. This keeps the current role reserved until you leave or switch. Single taps wait briefly for a possible second tap. Tap Leave role at the bottom to free a seat. A long hold at the top is reserved for the separate voice controls described in VOICE.md.

Choose one Conductor. On Explore the Conductor sees the votes for the displayed option and taps to take the group there. The other roles vote with the same gesture. Without a Conductor the story waits. After arrival, Navigator opens a north-up local plan. Gold dots connect the camera marker to the mint site center. The bearing and simulated horizontal range assume a landscape projector. This is a direct course indicator for a guided orbit, not a road itinerary. Cartographer also opens Map, Scientist opens Science, and Explorer and Conductor open Explore.

Helm alone steers in USB crew mode. Hold and drag on Fly or Drive. The HUD shows bearing, range, speed, altitude and a reticle. Keep the updated shared screen visible for live 224 × 224 center crops of the simulator view. STILL indicates no recent frame. Communication opens Crew Radio. Swipe to choose a short callout and tap to show it on the shared screen for six seconds. This does not enable a microphone. Everyone can browse the bottom page controls. The first active touch holds steering until release or timeout.

Roles are temporary and local to this bridge. The separate --room mode keeps the web facilitator in control. Run `python3 scripts/check_astrarium_crew.py` for the three-peer regression test.

## Mission selection

Keep the printed shared screen open and visible on the projector. It also supplies the Conductor globe and Helm frames. The Conductor starts on Earth. Drag to rotate, pinch or use the + and − controls to change scale. Zoom out for Earth and Moon, Earth and Mars, then a schematic Solar System. Planet positions and sizes are illustrative. On Earth tap off center to zoom there. Tap the center to review the nearest site, then tap to launch. On the projector, pointer drag, pinch and wheel also change the view. Only Conductor launches a flight.

Tap MISSIONS on Earth or Explore for the full catalog. Swipe horizontally for one card, vertically for ten or vertically near either side for a hundred. The first four flights have custom site models, followed by 69 episode decisions and the other 1,269 terrain flights. Every site uses a geographic reference point, including representative stops for two multipart properties. Satellite imagery and elevation require network access. Outside the four custom sites the navigator shows a course grid without a model footprint.

## Contextual speech

Run the local crew bridge with a Python interpreter containing openai-whisper, torch, numpy, Pillow and pyserial. This bench uses Python 3.11 and the existing ~/.cache/whisper/base.en.pt. The model is local. Tap TALK and hold the middle of the screen until you see MIC ON. Speak, then release. A turn ends after six seconds. Tap the proposed action to confirm or tap Cancel. Board role, site, question and available options guide English recognition. A matching choice becomes a vote, or a final choice for Conductor. Map, navigation, science and Helm fly or drive can open instrument pages. Other speech can be shared as a short caption with explicit confirmation. Shared captions appear on the local projector for six seconds. Audio is processed in memory. No audio files or transcript logs are created by the speech bridge.

## Wireless application updates

Start the USB bridge and open [Crew devices](http://127.0.0.1:8951/projector/devices.html) on the host Mac from Projection controls. For a nondefault bridge port use that port with the same path. Use Chrome on the projector Mac. Confirm the active network or enter its name if macOS redacts it. Use a trusted 2.4 GHz WPA2 network. Hold bottom center for two seconds on the Astrolabe, then release, or choose Enable BLE for a USB-connected board. Select Connect via Bluetooth, choose the matching Astrolabe and enter its displayed code in the system prompt. Check for an assigned Wi-Fi address and Online status. USB fallback is also available. Clear the form afterwards. The board stores Wi-Fi details and a per-board key in its unencrypted NVS. The Mac keeps the key and last address in ~/.astrarium/paired. Re-pair after a key change. Keep physical access controlled.

Check confirms the board is reachable at its last reported address. Build the next release into build-voice/astrarium.bin. The projector validates the ESP32-S3 application image, its appended digest, project name and 3 MiB limit. Select Update for a different build, confirm, and keep power connected until the build is verified after restart. The firmware travels over HTTP on port 8075 with a single-use challenge and HMAC-SHA256 authorization. The image is not confidential. No Wi-Fi password is sent over HTTP. Keep this on a trusted LAN.

The board verifies the SHA-256 digest and application before changing the boot slot. A failed transfer leaves the running slot selected. These existing bootloaders do not guarantee rollback if the new firmware fails after reboot. Retain USB recovery backups and inspect the actual partition table and boot selection before any manual flash. The projector needs the local bridge running even for wireless transfers. Play still uses USB.

For a simulated OTA protocol test run `python3 scripts/check_crew_devices.py` after building.

## Read the instruments

- Fly and Drive show simulated speed in metres per second and camera height above the model base in metres. The server uses the model's horizontal span and a nominal landscape orbit. Speed excludes transitions and camera smoothing. These are not GPS, airspeed, height above terrain or sea-level readings.
- Map shows a north-up model footprint with a gold position marker at the camera azimuth. Its orbit radius is schematic. Map data comes from the model vertices. Mapped outlines © OpenStreetMap contributors, ODbL. See the guide for terrain and model attribution.
- Navigation shows reference coordinates, compass bearing toward the site and model height. Before motion starts there is no live altitude. Science has a short observation prompt per site.
- Offline supports picture browsing. A connected server is needed for voting, steering and live data.

## Build

Use ESP-IDF 5.5.1, Node, Python with Pillow and numpy, and the sibling astrolabe checkout with its 175C components installed. CMake uses the Astrolabe CO5300 driver and LVGL 9.5. Override ASTROLABE in CMake to point at another astrolabe175c directory.

```sh
cd firmware/175c
python3 pack.py
python3 pack_missions.py
node maps.mjs
. ~/esp/esp-idf-v5.5.1/export.sh
IDF_COMPONENT_MANAGER=0 idf.py -B build-voice -D SDKCONFIG="$PWD/build-voice/sdkconfig" build
```

Check target flash size, partition layout, boot selection and security status before installing. Preserve an owner-only backup. Avoid a whole-chip erase. The build's default partition layout is for Astrolabe 32 MB units. An existing compatible unencrypted app slot can be flashed directly.

## Checks

Run `python3 scripts/check_crew_globe.py` to validate all catalog destinations, episode transitions and isolated simulated speech turns.

Run python3 scripts/check_astrarium_usb.py from the project root to test the bridge on a pseudo-terminal. With the bridge stopped, python3 firmware/175c/check_display.py PORT OUTPUT_DIRECTORY reads rendered frames from the actual device with temporary example data. The USB header ASTRO1 H reports scene, site, stage, completed frames, contact count, touch probe status and page. Physical touch, display orientation and panel brightness require a hands-on check.

## Nautilus side displays

With the USB bridge running, open [Reality View on the projector host](http://127.0.0.1:8951/saucer-world.html?camera=reality&atlas=earth). Use the bridge's printed port if you changed it. Use 127.0.0.1 for the local device connection. On the public PWA, open Flight and select Connect Astrolabes. The local window on port 8951 asks before sharing display state with the Astrarium origin. Keep the window open while using the bridge.

The four side circles use a 466 × 466 backing canvas. Tap a circle to open its drawer. Use the expand icon to enlarge the dial and × to close the drawer. The bridge matches a board's current page to a station.

| Board page | Station |
| --- | --- |
| Fly or Drive | Flight |
| Map, Navigation or Globe | Navigation |
| Explore | Warp travel |
| Science or Radio | Science |

The PWA draws the instruments locally. The bridge publishes page, role, destination and available telemetry from the existing serial session. The display connection sends no screenshots, navigation commands or microphone data. Automatic matching uses the first board on a matching page. To pin a different board or browse pages without any hardware, enlarge the dial and use the selector. When a board drops out, the preview uses local Nautilus state.

Use `?camera=reality&atlas=earth&display=navigation` on a dedicated screen. Replace `navigation` with `flight`, `warp` or `science` for the other stations. The direct link fills the viewport. Tap the fullscreen icon to hide browser controls. For Android attached to this Mac over ADB, `adb reverse tcp:8951 tcp:8951` makes the loopback host available in Android Chrome while the connection remains active.

Run `node scripts/test_nautilus_mirrors.cjs` to check the published layout, or pass the local host URL as an argument. Set `LAYOUT=1` to isolate the responsive displays from the 3D renderer.
