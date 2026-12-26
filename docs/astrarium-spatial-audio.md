# Astrarium spatial audio

The Astrarium Reality View soundtrack streams as 7.1 surround over WiFi to a
Raspberry Pi 4 and plays out of its HDMI port.

    Reality View (projector APK or browser)
      → Web Audio worklet renders 8 channels (FL FR FC LFE SL SR BL BR)
      → local WebSocket (127.0.0.1:8907)
      → SpatialLink (APK) or bridge.py (Mac) repacketizes to raw 16-bit PCM
      → RTP/UDP to the receiver, port 5004
      → GStreamer depayloads into PipeWire → HDMI

Each RTP packet carries 240 samples per channel (5 ms) of signed 16-bit
big-endian interleaved PCM at 48 kHz, payload type 96, about 6 Mbit/s.

## Receiver (Raspberry Pi 4)

Run once on the Pi, with the HDMI cable in the port nearest the USB-C plug:

    curl -sSL <repo-url>/scripts/astrarium_audio/pi-receiver-install.sh | sh

or copy `scripts/astrarium_audio/pi-receiver-install.sh` over and run it. It
installs GStreamer and PipeWire's plugin, and enables the
`astrarium-audio` service. Check it with

    systemctl status astrarium-audio

Set the AVR input to the HDMI source; it receives plain 8-channel PCM.

## Projector APK (sender)

`SpatialLink.java` runs a small WebSocket server on the projector and
forwards the mix to the receiver. In the projector settings (Menu key) check
**Spatial audio to Astrarium receiver** and set the receiver host
(default `pi4.local`). The WebView streams the mix whenever the Reality View
plays music: mission soundtrack, marimba cues, and ride music are tapped.

Build and install with the normal projector flow, then test:

    python3 scripts/astrarium_audio/bridge.py --tone

plays a distinct tone per channel so each speaker can be identified
(FL 262 · FR 330 · FC 392 · LFE 55 · SL 494 · SR 523 · BL 587 · BR 659 Hz).

## Browser test without the projector

Serve the PWA locally and open the Reality View with the spatial flag. On
the Mac run the bridge once (it both listens for the browser and sends RTP):

    python3 scripts/astrarium_audio/bridge.py

then open

    parent-pwa/saucer-world.html?camera=reality&atlas=earth&dimension=reality&astrariumSpatial=1

or point the browser at the projector page with
`astrariumBridge=ws://<mac>:8907` in the address when the bridge runs on
another machine.

## Preferences

| Preference       | Default    | Meaning                          |
| ---------------- | ---------- | -------------------------------- |
| spatialAudio     | off        | enable the spatial stream        |
| audioReceiver    | pi4.local  | receiver host for RTP            |

Port 8907 stays on the device loopback; only RTP leaves over UDP 5004.
