# Instrument bridges

How the projector APK receives input from each instrument. All instruments
converge on the same page-level channel: `astrarium-midi` window events (plus
`astrarium-kano` for the wand), so the beat engine, mission pads, tempo sensor
and flight controls need no per-device code.

## Inventory

| Instrument | Path | Role label |
| --- | --- | --- |
| USB MIDI keyboard | ESP32-S3 USB→BLE bridge | Keyboard |
| KONIX wind instrument | ESP32-S3 USB→BLE bridge (class-compliant USB MIDI) | Wind |
| Bonvvie roll-up drum kit (9 pads + pedals) | ESP32-S3 USB→BLE bridge (class-compliant USB MIDI) | Drum pad |
| HOTAS (T.16000M / T.Flight) | AtomS3 running `atlas-usb-bridge` (BLE HID gamepad + BLE MIDI) | Flight stick |
| USB DDR dance pad | ESP32-S3 USB→BLE bridge | Dance pad |
| Native BLE MIDI devices | direct | as assigned |
| Kano Coding Wand | direct BLE GATT (no bridge, no MIDI service) | — (wand) |
| Kinect | Raspberry Pi 4 over the LAN | Dance pad |

## Bridge hardware

The HOTAS rides the existing AtomS3 (`CastaliaInstitute/atlas-usb-bridge`,
PlatformIO, Arduino BLE). The remaining bridges are two-USB-port ESP32-S3
DevKitC boards (ESP32-S3-DevKitC-1 style): the native OTG port (D+/D− on
GPIO19/20) hosts the instrument and supplies it 5 V from the board rail,
while the second USB-to-UART port powers the board, flashes the firmware
and carries the serial bench log — no OTG splitter, no external supply.
The bridge advertises the standard BLE MIDI service
`03b80e5a-ede8-4b33-a751-6ce34ec4c700` so Android's `MidiManager` opens it
with no APK changes. Firmware lives under `firmware/usb-ble-midi/` in the
atlas-projector checkout, built with ESP-IDF 5.5.1 like the 175C faces
(`. ~/esp/esp-idf-v5.5.1/export.sh`), NimBLE for the BLE side and the USB
host stack for the device side.

## MIDI mappings

### USB MIDI keyboard, wind instruments and drum kits

Class-compliant USB MIDI devices — the studio keyboard, the KONIX wind
instrument and the Bonvvie roll-up drum kit — pass through unchanged: notes,
CCs, pitch bend and program changes keep their source channel. The drum kit
already speaks GM drum notes on the drum channel, so its pads, pedals and
choke behavior need no translation. Wind instruments carry breath on CC2; the
local-sound engine follows it on the assigned channel, and the flight-stick
gate ignores it because the role is not "Flight stick". The role decides the
local-sound timbre.

### Flight stick

The AtomS3 bridge (`CastaliaInstitute/atlas-usb-bridge`) hosts the
T.16000M stick or T.Flight HOTAS over USB and emits, alongside its BLE HID
gamepad advertisement, MIDI 1.0 on channel 0 through the standard BLE MIDI
service:

- CC1 — stick pitch, 64 centered
- CC2 — stick roll, 64 centered
- CC11 — throttle lever, 0–127 mapped to 0–100 % thrust
- CC12 — throttle-lever rocker, 64 centered
- Notes 36–47 — buttons 1–12 (36 is the trigger)
- Notes 48–51 — hat north, east, south, west

Only sources with the "Flight stick" role steer the ship (`saucer-hotas.js`
gates on the role), so a keyboard's modulation wheel never flies the saucer.
The stick keeps the simulator's takeover rules: the throttle is reported only
when the lever moves, so a stationary lever cannot undo a throttle cut.

### Dance pad (USB DDR pad and Kinect)

Steps are drum-channel note-ons so every existing pad path works unchanged:
the beat engine turns them into throttle impulses, the tempo sensor measures
taps, and mission responses accept them.

- Notes 36/38/41/43 — left, right, up, down
- Extra panels map to adjacent GM drum notes

The Pi 4 emits the same note numbers from Kinect steps, so the PWA cannot tell
a Kinect stomp from a DDR pad.

## Kinect over the Raspberry Pi 4

The Pi is a network peer, not a BLE device. A small bridge script on the Pi
(sibling of `scripts/astrarium_usb.py`) connects to the projector host and
publishes events through the same room relay the 175C boards use:

- Step detection from the depth/weight centroid → dance-pad drum notes above.
- Arm raise or full-body lean → CC1/CC2 so a conductor can steer the transfer
  rides like a flight stick.
- The bridge reuses the `ASTRO1`-style room connection; no projector changes
  beyond the existing event channel.

Kinect model determines the Pi's USB budget: a Kinect for Xbox 360 (v1,
libfreenect) works on USB 2; an Xbox One Kinect (v2, libfrenect2) needs the
Pi's USB 3 port and more power. Decide at setup time.

## APK side (already in place)

- `BleMidiHub` scans for anything advertising the BLE MIDI service, connects
  through Android's `MidiManager`, and posts each message to the page with its
  saved role. Roles: Guitar, Keyboard, Wind, Drum pad, Dance pad, Flight stick.
- `KanoGatt` connects the wand directly; it appears in the same BLE MIDI panel
  when it wakes and advertises.
- The phone's local sound synthesizes live notes with the MuseScore General
  bank (SpessaSynth); the oscillator engine remains as fallback. The bank is
  packaged with the phone modules and served from assets.
- Astrarium synthesizes every soundtrack with the high-fidelity bank;
  recorded performances in the live mission catalog were replaced by their
  MIDI editions.

## Remaining bridge firmware phase

The HOTAS bridge is done (dual HID + BLE MIDI). What remains is the generic
passthrough bridge for the class-compliant USB MIDI instruments:

1. `firmware/usb-ble-midi/`: ESP-IDF project with a `board.h` for the DevKitC.
2. USB host class driver: USB MIDI event-packing passthrough (keyboard, KONIX
   wind, Bonvvie drum kit) with debounce clamps for the roll-up pads.
3. NimBLE peripheral: MIDI-BLE service writing packed timestamps per the
   MIDI-BLE spec, advertising the service UUID in the advertisement or scan
   response, requesting a 15 ms interval.
4. Bench checks: note-on latency, simultaneous devices, reconnect after the
   instrument sleeps, and the DDR dance-pad note map.
