# Astrarium Open Spatial Audio Baseline (v0.1)

Status: proposed architecture; not yet implemented or hardware-validated.

## Design decisions

- **Object-first scene graph:** every sound source retains its identity, audio asset, position, orientation, velocity, gain, start time and trajectory. World coordinates use right-handed metres; transform celestial coordinates into a listener-local frame before rendering.
- **Open interchange:** EBU ADM / BW64 for offline object-scene export where representable; do not assume arbitrary runtime events map directly to ADM.
- **Spatial soundfield:** first-order Ambisonics (FOA), ACN channel order and SN3D normalization, 48 kHz float32. Higher orders are optional and benchmarked, not required.
- **Preserve objects:** FOA is an intermediate bus, not the canonical scene representation. Keep direct object feeds for near-field, dialogue, LFE management and future renderers.
- **Render backends:** binaural headphones, stereo, 5.1, 7.1 PCM, and future height layouts. The actual channel layout is discovered and verified at runtime. Height outputs beyond eight channels need appropriate hardware.
- **Transport:** Astrarium PWA on HY320F sends timestamped commands via WebSocket over local Wi-Fi; Pi 4 holds audio assets and renders locally. Never depend on capture of Android playback.
- **Sync:** monotonic clocks, periodic clock-offset estimation, scheduled event times, and a configurable A/V offset; measure projector-to-speaker latency.
- **Pi 4:** Raspberry Pi OS 64-bit, ALSA/PipeWire output, HDMI to AV receiver. Verify receiver EDID, eight-channel PCM support and channel mapping with individual speaker tests.
- **Atmos:** not a live output promise. Dolby Atmos encoding requires separate licensed/compatible production or hardware. MPEG-H is a possible future interoperability investigation, not assumed royalty-free.
- **Libraries to evaluate:** OpenAL Soft for prototype object rendering; IEM/SPARTA for Ambisonics workflows; EBU EAR for ADM rendering/reference. Validate actual licenses and runtime integration before selecting a production engine.

## Wire protocol sketch

```json
{
  "version": 1,
  "type": "source.update",
  "id": "meteor-17",
  "atMs": 1730000000000,
  "position": {"x": 2.0, "y": 1.0, "z": -5.0},
  "velocity": {"x": -0.5, "y": 0, "z": 0},
  "gain": 0.8,
  "asset": "meteor-whoosh"
}
```

The timestamp above is illustrative. The protocol must define a common epoch and clock synchronization, plus explicit source create/start/update/stop and acknowledgement/error messages. Avoid arbitrary asset URLs; resolve trusted asset IDs.

## Prototype acceptance tests

1. Pi 4 reports receiver's supported PCM modes and identifies all physical channels with isolated pink-noise bursts.
2. HY320F PWA discovers/connects to the node on the LAN and triggers a sound without transmitting audio samples.
3. A source circles the listener continuously with no audible discontinuity; a source moving overhead is rendered on the best available layout, with documented limitations on 7.1.
4. A/V offset is measured and adjustable; packet jitter does not interrupt locally scheduled sounds.
5. Binaural, stereo and 7.1 backends use the same source-scene contract.
6. A reproducible offline FOA ACN/SN3D render and an ADM/BW64 export fixture are tested separately.

## Milestones

- M0: hardware HDMI EDID/channel validation.
- M1: network control + single sound object + 7.1 PCM prototype.
- M2: FOA ACN/SN3D bus + binaural/stereo/7.1 decoders.
- M3: trajectory scheduler, lip-sync and calibration UI.
- M4: ADM/BW64 export, higher-order and height-channel evaluation.

No changes to the existing projector app are required until M1 integration.
